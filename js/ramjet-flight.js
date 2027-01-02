import { passage, heatingLoss } from "./ramjet.js";

// A ramjet that flies level in air of 300 K and 100 kPa. Thrust against drag changes its
// speed: m dv/dt = F − D. Masses in kg, forces in N, speeds in m/s, heat in kJ per kg of air.
const R = .287, gamma = 1.4, cp = 3.5*R, ambientT = 300, ambientP = 100;
export const density = ambientP/(R*ambientT), sound = Math.sqrt(1000*gamma*R*ambientT); // kg/m³, m/s
export const inletArea = .1, boosterForce = 15000, brakeDrag = .8; // m², N, and a drag area as a share of the inlet
export const fastest = 5; // the model of the inlet ends at Mach 5
const fuelHeat = 43000; // kJ in a kilogram of kerosene

// How much total pressure the shocks of a good inlet leave, in the formula of the military
// specification MIL-E-5008B, which textbooks use. The setting multiplies it.
export const shockRecovery = M => M<=1 ? 1 : 1-.075*(M-1)**1.35;
// Mass flow through an area at Mach number M, as a multiple of Pt/√Tt: A*/A is this over its
// value at 1.
const flow = M => M/(1+M*M/5)**3;
const exitMach = ratio => Math.sqrt(Math.max(0,5*(ratio**(R/cp)-1)));

// What the engine does at one speed. \`throat\` is the area of a fixed nozzle throat as a
// share of the inlet, or 0 for a nozzle that always suits the flow.
export function engine(mach, { heat, recovery, throat = 0, lit = true }) {
  const u = mach*sound, tau = 1+mach*mach/5, Pt = tau**3.5, best = recovery/100*shockRecovery(mach);
  // Too slow: the heated air would not leave against the outside pressure.
  const burns = lit && heat>0 && Pt*best*heatingLoss(1+heat/(cp*ambientT*tau))>1, q = burns ? heat : 0, t = 1+q/(cp*ambientT*tau), loss = heatingLoss(t);
  let kept = best, share = 1;
  if (throat && mach>0) {
    // A fixed throat passes only so much of the hot air.
    const passes = kept => throat*kept*loss/Math.sqrt(t)*flow(Math.min(1,exitMach(Pt*kept*loss))), caught = flow(mach);
    if (passes(best)<caught) share = passes(best)/caught; // the rest spills round the inlet
    else {
      // Room to spare: the shock moves in and wastes pressure until the flow fits.
      let lo = Math.min(best,1/(Pt*loss)), hi = best;
      for (let i=0;i<50;++i) { const mid = (lo+hi)/2; if (passes(mid)<caught) lo = mid; else hi = mid; }
      kept = hi;
    }
  }
  const M = exitMach(Pt*kept*loss), exit = M*Math.sqrt(1000*gamma*R*ambientT*tau*t/(1+M*M/5)), air = share*density*u*inletArea;
  return { mach, q, burns, kept, share, exit, air, fuel:air*q/fuelHeat, thrust:air*(exit-u), total:ambientT*tau*t };
}
export const dragOf = (mach, drag, braked) => .5*density*(mach*sound)**2*inletArea*(drag+(braked ? brakeDrag : 0));
// Thrust less drag over the speeds of the plots, and the speeds at which they are equal.
// The engine returns to a steady one. It falls away from the other.
export function balance(p, more = {}) {
  const spare = M => engine(M,{ ...p, ...more }).thrust-dragOf(M,p.drag), out = [], n = 240;
  let was = spare(.05);
  for (let i=1;i<=n;++i) {
    const a = .05+(fastest-.05)*(i-1)/n, b = .05+(fastest-.05)*i/n, now = spare(b);
    if (was*now<0) {
      let lo = a, hi = b;
      for (let k=0;k<40;++k) { const mid = (lo+hi)/2; if (spare(mid)*was>0) lo = mid; else hi = mid; }
      out.push({ mach:(lo+hi)/2, steady:was>0 });
    }
    was = now;
  }
  return out;
}

// The liner of the burner follows the heat of its gas, and burns through at its limit.
const linerTime = 3; // s
export const settingsOf = p => ({ heat:p.heat, recovery:p.recovery, throat:p.nozzle==="fixed" ? p.throat : 0, drag:p.drag });
export const columns = ["seconds","mach","thrust","drag","liner","fuel"];

export class RamjetFlight {
  #drawn = null;
  constructor(params) { this.end = 4; this.params = params; this.restart(); }
  restart() {
    this.#drawn = null;
    this.t = 0;
    this.seconds = 0;
    this.speed = this.params.release*sound;
    this.lit = true;
    this.boosting = this.braking = false;
    this.fuel = this.distance = 0;
    this.burnt = 0; // K at which the liner gave way
    this.now = this.#engine();
    this.liner = this.now.total;
    this.past = [];
    this.#note();
  }
  get mach() { return this.speed/sound; }
  #engine(speed = this.speed) { return engine(Math.max(0,speed)/sound,{ ...settingsOf(this.params), lit:this.lit && !this.burnt }); }
  get drag() { return dragOf(this.mach,this.params.drag,this.braking); }
  get boost() { return this.boosting ? boosterForce : 0; }
  get acceleration() { return (this.now.thrust+this.boost-this.drag)/this.params.mass; }
  // Nothing moves, so there is nothing new to draw.
  get idle() { return this.speed<=0 && !this.boosting && Math.abs(this.liner-this.now.total)<.5; }
  #push(speed) { return (this.#engine(speed).thrust+this.boost-dragOf(Math.max(0,speed)/sound,this.params.drag,this.braking))/this.params.mass; }
  // `shown` is how much of it passes on the screen, for the parcel that is followed in slow motion.
  run(seconds, shown = seconds) {
    for (let left=seconds;left>1e-9;) {
      const dt = Math.min(left,1/60), u = this.speed;
      const a = this.#push(u), b = this.#push(u+a*dt/2), c = this.#push(u+b*dt/2), d = this.#push(u+c*dt);
      const next = Math.min(fastest*sound,Math.max(0,u+dt*(a+2*b+2*c+d)/6));
      // Slower than a walk with nothing that pushes: it has come down.
      this.speed = next<1 && !this.boosting && next<=u ? 0 : next;
      this.distance += dt*(u+this.speed)/2;
      this.now = this.#engine();
      this.fuel += dt*this.now.fuel;
      this.liner = this.now.total+(this.liner-this.now.total)*Math.exp(-dt/linerTime);
      if (!this.burnt && this.liner>=this.params.liner) this.burnt = this.liner;
      this.seconds += dt;
      left -= dt;
      if (this.seconds-this.past.at(-1)[0]>=.05) this.#note();
    }
    this.t = (this.t+shown)%4;
    this.#drawn = null;
  }
  #note() {
    this.past.push([this.seconds,this.mach,this.now.thrust+this.boost,this.drag,this.liner,this.now.fuel]);
    // Every second point of the older half goes, so that a long flight stays small.
    if (this.past.length>4000) this.past = this.past.filter((_,i) => i>2000 || i%2===0);
  }
  get history() { const it = [this.seconds,this.mach,this.now.thrust+this.boost,this.drag,this.liner,this.now.fuel]; return this.past.at(-1)[0]<this.seconds ? [...this.past,it] : this.past; }
  // Hands: the booster, the brake, the flame and a new liner.
  act(name, on) {
    if (name==="boost") this.boosting = on;
    else if (name==="brake") this.braking = on;
    else if (name==="flame" && this.burnt) { this.burnt = 0; this.liner = ambientT; this.lit = true; }
    else if (name==="flame") this.lit = !this.lit;
    else if (name==="again") return this.restart();
    this.#drawn = null;
    this.now = this.#engine();
    this.#note();
  }
  set(params, changed) {
    if (changed.includes("mode")) return false;
    this.params = params;
    this.#drawn = null;
    if (changed.includes("release")) { this.restart(); return true; }
    this.now = this.#engine();
    return true;
  }
  seek(t) { this.t = Math.min(4,Math.max(0,t)); }
  advance(by) { this.seek(this.t+by); }
  frame() {
    const { t, now } = this, leg = Math.min(3,Math.floor(t)), mach = Math.max(.001,this.mach);
    // Air that has too little pressure left to leave stops in the duct, at the pressure outside.
    const least = 1/((1+mach*mach/5)**3.5*heatingLoss(1+now.q/(cp*ambientT*(1+mach*mach/5))));
    const path = this.#drawn ??= passage(mach,now.q,100*Math.max(least,now.kept));
    return { path, t, leg, kind:path.kinds[leg], gas:path.at(t), crankTime:null, going:this };
  }
}
