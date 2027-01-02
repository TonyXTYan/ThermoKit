import { combustion, loop } from "./brayton.js";

// A gas turbine that runs by itself: one shaft carries the compressor, the turbine and a
// generator. Flow, pressure and speed follow from each other, so it can fail to start, surge
// or get too hot. Masses in kg/s, powers in W, temperatures in K, speeds as a share of the
// design speed.
const R = 287, k = 2/7, cp = R/k, T0 = 300, P0 = 1e5;
// The gas before the turbine (K), the air (kg/s) and the shaft (rad/s) at full speed.
export const hottest = 1500;
export const airflow = 10;
export const designSpin = 10000*Math.PI/30;
export const top = 1.2; // the speed at which the trip shuts off the fuel
const starterTorque = 1500, starterEnds = .5, frictionShare = .01, bladeTime = 4; // N m, a speed, a share of the turbine's power, s
const passage = .005, chamber = 1; // m: area over length of the flow path, and m³ of pressed air

// The head of a compressor against its flow at one speed, after Moore and Greitzer (1986).
// Both are 1 at the design point. \`u\` is 1.5 there and 1 at the peak, left of which the flow
// breaks down. The work that the blades do falls in a straight line, by Euler's equation, and
// touches the head at the design point, where the efficiency is best.
export const peakFlow = .8;
const still = .7, rise = (1-still)/1.5625, slope = 1.875*rise/.4;
export const headOf = phi => { const u = phi/.4-1; return still+rise*(1+1.5*u-.5*u**3); };
export const workOf = phi => 1+slope*(1-Math.max(-.2,Math.min(1.9,phi)));

// The machine as it was built: what it does at full speed with its fuel valve at 100%.
export function built({ ratio = 10, compressor = 85, turbine = 90, fuel = "methane", vane = "auto", guard = "on" } = {}) {
  const head = cp*T0*(ratio**k-1), squeeze = head/(compressor/100), T2 = T0+squeeze/cp;
  const drop = 1-ratio**-k, gross = cp*hottest*drop*turbine/100, lhv = combustion(fuel,3).lhv*1000;
  const swallow = airflow*Math.sqrt(hottest)/(P0*Math.sqrt(ratio*ratio-1)); // the ellipse of Stodola
  return { ratio, head, open:vane==="open", limited:guard==="on", squeeze, drop, gross, turbine:turbine/100, lhv, swallow, T2,
    feed:airflow*cp*(hottest-T2)/lhv, net:airflow*(gross-squeeze), friction:frictionShare*airflow*gross };
}
const slow = .04; // below this the blades do next to nothing
// Guide vanes that turn with the speed. They narrow the way in while the shaft is slow,
// because the air is hardly pressed then and the last stages can't pass it all.
export function vanes(it, n) {
  const ratio = (1+n*n*it.head/(cp*T0))**(1/k);
  return n>=1 ? 1 : Math.min(1,Math.max(.12,Math.sqrt((ratio*ratio-1)/(it.ratio**2-1)*hottest/(950+550*n*n))/n));
}
// How much air the compressor meets for its speed, compared with the design point.
const meets = (it, n, flow) => { const s = Math.max(slow,n); return flow/airflow/s/(it.open ? 1 : vanes(it,s)); };
export const pressed = (it, n, flow) => P0*Math.max(.2,1+Math.max(slow,n)**2*headOf(meets(it,n,flow))*(it.head/(cp*T0)))**(1/k);
export const squeezed = (it, n, flow) => it.squeeze*n*n*workOf(meets(it,n,flow)); // J/kg
// The least flow at one speed before the compressor surges.
export const surgeFlow = (it, n) => peakFlow*airflow*n*(it.open ? 1 : vanes(it,n));
export const swallowed = (it, P, T, opening = 1) => opening*it.swallow*Math.sqrt(Math.max(0,P*P-P0*P0)/T);
// Work from a kilogram of hot gas. Blades do best at half the speed of the gas that meets them.
export function given(it, n, P, T) {
  const drop = 1-(P0/Math.max(P,P0))**k, pace = drop>1e-9 ? n/Math.sqrt(T*drop/(hottest*it.drop)) : 0;
  return { work:cp*T*drop*it.turbine*Math.max(-.5,2*pace-pace*pace), push:drop>1e-9 ? cp*T*drop*it.turbine*(2-pace)*pace/Math.max(1e-6,n) : 0, pace };
}
// A limiter on the valve gives less fuel while the air is hardly pressed, as real engines do.
const metered = (it, feed, P) => it.limited ? Math.min(feed,1.1*it.feed*P/(P0*it.ratio)) : feed;
// The flame can use no more fuel than the air has oxygen for.
const flameHeat = (it, feed, flow, fuel) => { const air = Math.max(.02*airflow,flow); return Math.min(feed*it.lhv/air,combustion(fuel,1).heat*1000); };

// The steady flow at a held speed, or null where the compressor would surge.
export function steady(it, n, feed, fuel, opening = 1) {
  const spare = flow => { const P = pressed(it,n,flow), T = T0+(squeezed(it,n,flow)+flameHeat(it,metered(it,feed,P),flow,fuel))/cp; return swallowed(it,P,T,opening)-flow; };
  let lo = surgeFlow(it,n), hi = lo*1.9/peakFlow;
  if (!(n>0) || spare(lo)<0) return null;
  for (let i=0;i<50;++i) { const mid = (lo+hi)/2; if (spare(mid)>0) lo = mid; else hi = mid; }
  const flow = (lo+hi)/2, P = pressed(it,n,flow), c = squeezed(it,n,flow), heat = flameHeat(it,metered(it,feed,P),flow,fuel), T = T0+(c+heat)/cp;
  return { n, flow, P, T, heat, takes:flow*c, gives:flow*given(it,n,P,T).work };
}
export const loadOf = (it, n, load) => load/100*it.net*n*n; // a generator that feeds heaters
export const frictionOf = (it, n) => it.friction*n*n;
// Where the shaft neither gains nor loses speed.
export function balance(params) {
  const it = built(params), feed = params.throttle/100*it.feed, out = [], spare = n => { const s = steady(it,n,feed,params.fuel,params.opening/100); return s && s.gives-s.takes-frictionOf(it,n)-loadOf(it,n,params.load); };
  let was = null, before = 0;
  for (let n=.1;n<=1.3+1e-9;n+=.0125) {
    const now = spare(n);
    if (was!==null && now!==null && was*now<0) {
      let lo = before, hi = n;
      for (let i=0;i<30;++i) { const mid = (lo+hi)/2, v = spare(mid); if (v===null || v*was>0) lo = mid; else hi = mid; }
      out.push({ n:(lo+hi)/2, steady:was>0 });
    }
    was = now; before = n;
  }
  return out;
}

export const columns = ["seconds","speed","gas","blades","power","flow","ratio"];
export class TurbineRun {
  #drawn = null;
  #full = null;
  constructor(params) { this.end = 4; this.params = params; this.restart(); }
  restart() {
    this.#drawn = null;
    this.it = built(this.params);
    this.t = this.seconds = this.angle = 0;
    const from = this.params.begin==="running" ? balance(this.params).findLast(b => b.steady) ?? { n:1 } : null;
    this.lit = !!from;
    this.starting = this.tripped = false;
    this.melted = this.made = this.fuel = 0;
    this.surges = []; // when the flow last turned round
    const s = from && steady(this.it,from.n,this.feed,this.params.fuel,this.params.opening/100);
    this.n = from?.n ?? 0;
    this.flow = s?.flow ?? (from ? airflow : 0); // full speed, where no speed would hold
    this.P = s?.P ?? (from ? P0*this.it.ratio : P0);
    this.now = this.#look();
    this.blades = this.now.T;
    this.past = [];
    this.#note();
  }
  get feed() { return this.lit && !this.melted && !this.tripped ? this.params.throttle/100*this.it.feed : 0; }
  get rpm() { return this.n*designSpin*30/Math.PI; }
  get surging() { return this.surges.length>0 && this.seconds-this.surges.at(-1)<1.2; }
  // The corners of the loop at full speed.
  get reach() {
    const { it, params } = this, T4 = hottest-it.gross/cp;
    return this.#full ??= loop({ T2:it.T2, T3:Math.max(hottest,params.blades), T4, ratio:it.ratio, fuel:params.fuel, compressor:params.compressor, turbine:params.turbine }).states;
  }
  // Nothing turns and nothing burns.
  get idle() { return this.n<1e-4 && !this.starting && !this.feed && Math.abs(this.blades-T0)<1; }
  #look(n = this.n, flow = this.flow, P = this.P) {
    const { it, params } = this, c = squeezed(it,n,flow), feed = metered(it,this.feed,P), heat = flameHeat(it,feed,flow,params.fuel), T = T0+(c+heat)/cp;
    const out = swallowed(it,P,T,params.opening/100), g = given(it,n,P,T), wheel = this.melted ? .25 : 1;
    const spin = Math.max(n,1e-3)*designSpin, takes = Math.abs(flow)*c, gives = wheel*out*g.work;
    const torque = wheel*out*g.push/designSpin-takes/spin-(frictionOf(it,n)+loadOf(it,n,params.load))/spin+(this.starting && n<starterEnds ? starterTorque : 0);
    return { c, heat, feed, T, out, takes, gives, work:g.work, torque, load:loadOf(it,n,params.load), pressure:pressed(it,n,flow) };
  }
  #rates(n, flow, P) {
    const s = this.#look(Math.max(0,n),flow,P);
    return [s.torque/this.params.inertia/designSpin,passage*(s.pressure-P),1.4*R*Math.max(T0,T0+s.c/cp)*(flow-s.out)/chamber];
  }
  run(seconds, shown = seconds) {
    for (let left=seconds;left>1e-9;) {
      const { n, flow, P } = this, s = Math.max(slow,n), d = .01*airflow;
      // The steeper the compressor, the shorter the step.
      const steep = passage*Math.abs(pressed(this.it,s,flow+d)-pressed(this.it,s,flow-d))/(2*d), dt = Math.min(left,1/400,1.4/steep);
      const y = [n,flow,P], a = this.#rates(...y), b = this.#rates(...y.map((v,i) => v+a[i]*dt/2)), c = this.#rates(...y.map((v,i) => v+b[i]*dt/2)), e = this.#rates(...y.map((v,i) => v+c[i]*dt));
      const next = y.map((v,i) => v+dt*(a[i]+2*b[i]+2*c[i]+e[i])/6);
      this.n = Math.max(0,next[0]);
      this.flow = Math.max(-.5*airflow*s,Math.min(2*airflow,next[1]));
      this.P = Math.max(.5*P0,next[2]);
      this.angle = (this.angle+this.n*dt)%1e6;
      this.now = this.#look();
      this.made += dt*this.now.load;
      this.fuel += dt*this.now.feed;
      this.blades += (this.now.T-this.blades)*(1-Math.exp(-dt/bladeTime));
      this.seconds += dt;
      if (flow>0 && this.flow<=0 && n>.15) this.surges = [...this.surges.slice(-9),this.seconds];
      if (!this.melted && this.blades>=this.params.blades) this.melted = this.blades;
      if (this.n>=top) this.tripped = true;
      left -= dt;
      if (this.seconds-this.past.at(-1)[0]>=.05) this.#note();
    }
    this.t = (this.t+shown)%4;
    this.#drawn = null;
  }
  #note() {
    this.past.push(this.#row());
    if (this.past.length>4000) this.past = this.past.filter((_,i) => i>2000 || i%2===0);
  }
  #row() { return [this.seconds,this.n,this.now.T,this.blades,this.now.load,this.flow,this.P/P0]; }
  get history() { return this.past.at(-1)[0]<this.seconds ? [...this.past,this.#row()] : this.past; }
  act(name, on) {
    if (name==="start") this.starting = on;
    else if (name==="fuel" && this.melted) { this.melted = 0; this.blades = T0; this.lit = false; }
    else if (name==="fuel") { this.lit = this.tripped || !this.lit; this.tripped = false; }
    else if (name==="again") return this.restart();
    this.#drawn = null;
    this.now = this.#look();
    this.#note();
  }
  set(params, changed) {
    if (changed.includes("mode")) return false;
    this.params = params;
    this.#drawn = null;
    if (changed.includes("begin")) { this.restart(); return true; }
    this.it = built(params);
    this.#full = null;
    this.now = this.#look();
    return true;
  }
  seek(t) { this.t = Math.min(4,Math.max(0,t)); }
  advance(by) { this.seek(this.t+by); }
  // The air that goes through now, as the loop of the lab.
  frame() {
    const { t, now, params } = this, leg = Math.min(3,Math.floor(t));
    this.#drawn ??= (() => {
      const T2 = T0+Math.max(0,now.c)/cp, most = (T2/T0)**(1/k), ratio = Math.max(1,Math.min(most,this.P/P0));
      const T4 = Math.max(now.T*ratio**-k,now.T-Math.max(0,now.work)/cp);
      return loop({ T2, T3:now.T, T4, ratio, fuel:params.fuel, compressor:params.compressor, turbine:params.turbine });
    })();
    // The plots keep the axes of the machine at full speed, so that nothing jumps.
    this.#drawn.reach ??= this.reach;
    return { path:this.#drawn, t, leg, kind:this.#drawn.kinds[leg], gas:this.#drawn.at(t), crankTime:null, going:this };
  }
}
