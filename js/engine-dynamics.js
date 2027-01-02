import { linkage, slider } from "./gamma.js";
import { pancake, pancakeVolumes } from "./pancake.js";
import { syringes, syringeVolumes } from "./syringes.js";

// A Stirling engine that runs by itself. The air takes time to take in and give
// out heat, friction and a generator hold the wheel back, and its speed follows.
// SI units throughout, and every rate is per radian of the shaft. Two spaces
// share one pressure. Each has one temperature and trades heat with its wall at
// h A (wall − air), where h is `film`, or `hotFilm` and `coldFilm` for each side. Air that changes sides passes the regenerator.
const R = 287, cv = 2.5*R, cp = cv+R, g = cp/cv, turn = 2*Math.PI;
const room = 101325, samples = 360;
const cubic = volumes => Object.fromEntries(Object.entries(volumes).map(([name,v]) => [name,v/1e9])); // from mm³

// The gamma crank has no size of its own in the ideal model, only 600 mL for
// a gram. Its drawing then has this unit in metres.
const unit = Math.cbrt(6e-4/(Math.PI*linkage.displacerBore**2*2*linkage.radius));
const tube = 6e-4, power = tube*(linkage.powerBore/linkage.displacerBore)**2, stroke = 2*linkage.radius;
export const rigs = {
  gamma: {
    radius:linkage.radius, powerRod:linkage.powerRod, displacerRod:linkage.displacerRod, outside:0,
    swept:tube, powerSweep:power, hotDead:tube*linkage.hotGap/stroke, coldDead:tube*linkage.coldGap/stroke,
    powerHead:power*linkage.powerGap/stroke, duct:power*linkage.duct/stroke,
    bore:linkage.displacerBore*unit, powerBore:linkage.powerBore*unit, charge:1e-3,
    rated:900, push:90, leak:0,
  },
  pancake: {
    ...cubic(pancakeVolumes), radius:pancake.radius, powerRod:pancake.powerRod, displacerRod:pancake.displacerRod, outside:room,
    bore:pancake.chamber*pancake.unit/1e3, powerBore:pancake.bore*pancake.unit/1e3, flat:true,
    rated:200, push:60, leak:20,
  },
  syringes: {
    ...cubic(syringeVolumes), alpha:true, radius:syringes.radius, powerRod:syringes.rod, displacerRod:syringes.rod, outside:room,
    bore:syringes.bore*syringes.unit/1e3, powerBore:syringes.bore*syringes.unit/1e3,
    rated:400, push:60, leak:20,
  },
};

// Either end of the displacer can be the hot one. `near` in a rig says that it is the end
// with the power cylinder. The engine then turns the other way. Count its angle that way
// too: both sliders are even in the angle, so all that changes is that the displacer
// trails by the lead, and that the two spaces trade names.
//
// Volumes, their rates and the areas that trade heat at a shaft angle.
export function geometry(rig, lead, theta) {
  const phase = (rig.near ? -lead : lead)*Math.PI/180, lag = rig.alpha ? phase/2 : 0;
  const [p,dp] = slider(theta-lag,rig.powerRod,rig.radius), [d,dd] = slider(theta+phase-lag,rig.displacerRod,rig.radius);
  const hot = rig.hotDead+rig.swept*d, head = rig.powerHead+rig.powerSweep*p;
  const cold = (rig.alpha ? 0 : rig.swept*(1-d))+rig.coldDead+rig.duct+head;
  const end = Math.PI*rig.bore**2, side = 2/rig.bore; // the side of a bore is 2 V / r
  // The plates of the flat chamber do all its work. Round bores have a side too.
  const hotArea = rig.flat ? end : end+side*hot;
  const coldArea = rig.flat ? end : rig.alpha ? end+2/rig.powerBore*head : end+side*rig.swept*(1-d)+Math.PI*rig.powerBore**2+2/rig.powerBore*head;
  if (rig.near) return { hot:cold, cold:hot, dHot:rig.powerSweep*dp-rig.swept*dd, dCold:rig.swept*dd, hotArea:coldArea, coldArea:hotArea, power:p, displacer:d, dPower:rig.powerSweep*dp };
  return { hot, cold, dHot:rig.swept*dd, dCold:rig.powerSweep*dp-(rig.alpha ? 0 : rig.swept*dd), hotArea, coldArea, power:p, displacer:d, dPower:rig.powerSweep*dp };
}

// Friction is high where the parts hardly move, falls once they slide, and then
// grows slowly with the speed. `friction` is its torque at the rated speed.
//
// Generator: a magnet coupling k and a coil of resistance r on a load. With
// s = r/(r + load), its torque is k²ω s/r, and a share 1 − s of the power reaches
// the load. Only k²/r matters. It is set so that a short circuit at the rated
// speed would take the torque `grip`, in N·m.
// `brake` is the torque of a pad that a hand presses on the rim.
export const machines = {
  gamma:{ grip:6, friction:.5, film:120, brake:12 }, pancake:{ grip:4e-3, friction:1e-3, film:10, brake:.014 }, syringes:{ grip:2e-2, friction:3.5e-3, film:60, brake:.05 },
};
export const sticking = 1.5, sliding = .15; // the extra at rest, and the share of the rated speed over which it goes
export function resistance(rig, { friction, grip, load, brake=0, braked=false }, omega) {
  const u = omega/(rig.rated*turn/60), s = load/100;
  return { friction:friction*(.7+.3*u+sticking*Math.exp(-u/sliding))+(braked ? brake : 0), electric:grip*u*s*(1-s), coil:grip*u*s*s };
}

export const least = 1.2; // rad/s. A wheel slower than this stops

// State: pressure, air in the hot space, air in the cold space, temperature of
// the middle of the regenerator and half the difference between its ends, energy
// of the wheel, and totals of this turn.
//
// The regenerator has a straight profile of temperature between its ends, at
// M − D and M + D. A share of the air passes through it and leaves at the
// temperature of the end it leaves by. The rest goes round it unchanged. Air that
// enters at another temperature than that of its end heats or cools that end.
// Weigh the heat equation of the matrix, C ∂T/∂t = −ṁ cₚ ∂T/∂x + that heat, with 1
// and with 2x − 1. The first gives C M′ and with it the exact energy. The second
// gives C D′/3. Nothing holds the ends at the temperatures of the walls.
export const names = ["P","hotAir","coldAir","matrix","slope","kinetic","time","gasWork","heatIn","heatOut","rubbed","electric","coil","leaked"];
const at = Object.fromEntries(names.map((name,i) => [name,i]));
function rates(rig, set, theta, y, fixedSpeed, out, spin) {
  const { hot, cold, lead, recovery, film, hotFilm=film, coldFilm=film } = set, q = geometry(rig,lead,theta);
  // With `spin`, the signed speed of a wheel that hardly turns, the rates are for each
  // second instead of each radian.
  if (spin!==undefined) { q.dHot *= spin; q.dCold *= spin; }
  const P = y[0], mh = y[1], mc = y[2], warmEnd = y[3]+y[4], coolEnd = y[3]-y[4];
  const omega = spin!==undefined ? 1 : fixedSpeed ?? Math.sqrt(Math.max(2*y[5]/set.inertia,least*least)); // it stops below that
  const Th = P*q.hot/(mh*R), Tc = P*q.cold/(mc*R), e = recovery/100;
  const Qh = hotFilm*q.hotArea*(hot-Th)/omega, Qc = coldFilm*q.coldArea*(cold-Tc)/omega;
  // Air leaks past the power piston, in at the cold temperature or out.
  // Grease seals it while nothing moves.
  const lost = rig.leak && spin!==0 ? set.charge/(room*rig.leak)*(P-rig.outside)/omega : 0;
  const carried = lost*cp*(lost>0 ? rig.near ? Th : Tc : cold), fromHot = rig.near ? carried : 0;
  // First law of each space: V P′/(γ−1) + γ P V′/(γ−1) = heat + enthalpy in.
  // Both have the same P′, which gives the flow between them.
  const k = g/(g-1), h = (Qh-fromHot-k*P*q.dHot)/q.hot, c = (Qc-(carried-fromHot)-k*P*q.dCold)/q.cold;
  const inward = c>h; // towards the hot space
  const intoHot = inward ? Tc+e*(warmEnd-Tc) : Th, intoCold = inward ? Tc : Th-e*(Th-coolEnd);
  const flow = (c-h)/(cp*(intoHot/q.hot+intoCold/q.cold));
  const dV = q.dHot+q.dCold;
  out[0] = (g-1)*(h+flow*cp*intoHot/q.hot);
  out[1] = rig.near ? flow-lost : flow;
  out[2] = rig.near ? -flow : -flow-lost;
  out[3] = -flow*cp*(intoHot-intoCold)/set.capacity;
  out[4] = 3*Math.abs(flow)*cp*e*(inward ? coolEnd-Tc : Th-warmEnd)/set.capacity;
  out[6] = 1/omega;
  out[7] = P*dV;
  out[8] = Qh;
  out[9] = -Qc;
  const pace = spin===undefined ? omega : Math.abs(spin), by = spin===undefined ? 1 : pace, torque = resistance(rig,set,pace);
  out[5] = (P-rig.outside)*dV-(torque.friction+torque.electric+torque.coil)*by;
  out[10] = torque.friction*by;
  out[11] = torque.electric*by;
  out[12] = torque.coil*by;
  out[13] = carried;
  // How fast the air of the quicker space follows its wall, for the step size.
  return Math.max(hotFilm*q.hotArea/mh,coldFilm*q.coldArea/mc)/(cv*omega);
}
const size = names.length, k1 = new Float64Array(size), k2 = new Float64Array(size), k3 = new Float64Array(size), k4 = new Float64Array(size), mid = new Float64Array(size);
function step(rig, set, theta, y, width, speed) {
  const quick = rates(rig,set,theta,y,speed,k1), parts = Math.min(600,Math.max(1,Math.ceil(quick*width/.8))), d = width/parts;
  for (let j=0;j<parts;++j) {
    const a = theta+j*d;
    if (j) rates(rig,set,a,y,speed,k1);
    for (let i=0;i<size;++i) mid[i] = y[i]+d/2*k1[i];
    rates(rig,set,a+d/2,mid,speed,k2);
    for (let i=0;i<size;++i) mid[i] = y[i]+d/2*k2[i];
    rates(rig,set,a+d/2,mid,speed,k3);
    for (let i=0;i<size;++i) mid[i] = y[i]+d*k3[i];
    rates(rig,set,a+d,mid,speed,k4);
    for (let i=0;i<size;++i) y[i] += d/6*(k1[i]+2*k2[i]+2*k3[i]+k4[i]);
  }
}

// A wheel that hardly turns, over some seconds. It can stand, give way to the air and
// swing back, so this follows time and not the angle. `w` has the angle since the start
// of the turn and the speed in rad/s. It ends early when the wheel has come round.
export function rock({ rig, set }, y, w, seconds) {
  let left = seconds;
  while (left>1e-9) {
    const q = geometry(rig,set.lead,w.angle), air = (y[0]-rig.outside)*(q.dHot+q.dCold);
    if (!w.speed && Math.abs(air)>resistance(rig,set,0).friction) w.speed = Math.sign(air)*1e-6;
    const pace = Math.abs(w.speed), drag = resistance(rig,set,pace), slow = drag.friction+drag.electric+drag.coil;
    const quick = rates(rig,set,w.angle,y,undefined,k1,w.speed);
    const d = Math.min(left,pace ? 2e-3 : .02,.5/quick,pace ? .01/pace : 1);
    // Half a step of the wheel, a step of the air at the speed between, and the other half.
    const turnBy = (time, pressure) => {
      if (!w.speed) return;
      const p = geometry(rig,set.lead,w.angle), pull = (pressure-rig.outside)*(p.dHot+p.dCold), next = w.speed+time*(pull-Math.sign(w.speed)*slow)/set.inertia;
      w.speed = next*w.speed>0 ? next : 0;
    };
    turnBy(d/2,y[0]);
    const was = w.angle;
    rates(rig,set,was,y,undefined,k1,w.speed);
    for (let i=0;i<size;++i) mid[i] = y[i]+d/2*k1[i];
    rates(rig,set,was+w.speed*d/2,mid,undefined,k2,w.speed);
    for (let i=0;i<size;++i) y[i] += d*k2[i];
    w.angle = was+w.speed*d;
    turnBy(d/2,y[0]);
    y[5] = set.inertia*w.speed**2/2;
    left -= d;
    if (w.angle<0) w.angle += turn;
    if (w.angle>=turn && w.speed>0) { w.angle -= turn; w.round = true; break; }
  }
  return seconds-left;
}

// The air at rest: both spaces at the temperature of their walls.
export function atRest(rig, set, speed, theta=0) {
  const q = geometry(rig,set.lead,theta), y = new Float64Array(size);
  y[0] = set.charge*R/(q.hot/set.hot+q.cold/set.cold);
  y[1] = y[0]*q.hot/(R*set.hot);
  y[2] = y[0]*q.cold/(R*set.cold);
  y[3] = (set.hot+set.cold)/2;
  y[4] = (set.hot-set.cold)/2;
  y[5] = set.inertia*(speed*turn/60)**2/2;
  return y;
}
// The charge in kg with which isothermal air has the pressure of the room on average.
export function charge(rig, set) {
  if (rig.charge) return rig.charge;
  let mean = 0;
  for (let i=0;i<180;++i) { const q = geometry(rig,set.lead,i*turn/180); mean += R/(q.hot/set.hot+q.cold/set.cold)/180; }
  return room/mean;
}
// `near` says that the space at the power piston is the hot one.
export function prepare(drive, { near=false, ...given }) {
  const rig = near && !rigs[drive].alpha ? { ...rigs[drive], near } : rigs[drive], set = { ...machines[drive], ...given };
  set.charge ??= charge(rig,set);
  set.capacity = 12*set.charge*cp; // of the regenerator, in J/K
  return { rig, set };
}

// One turn from a state, which moves on. Returns the samples, and where the wheel
// stopped if it did: once it has less than `least` of speed left.
// `from` takes it on from a part of a turn, whose totals then count too.
export function revolve({rig,set}, y, { speed, keep=true, n=samples, from=0 } = {}) {
  if (!from) for (let i=6;i<size;++i) y[i] = 0;
  const rows = keep ? [Float64Array.from(y)] : null, width = turn/n;
  let stopped = null;
  if (speed===undefined && y[5]<set.inertia*least*least/2) return { rows, stopped:from*width, totals:null };
  for (let i=from;i<n;++i) {
    const before = speed===undefined ? Float64Array.from(y) : null;
    step(rig,set,i*width,y,width,speed);
    if (speed===undefined && !(y[5]>=set.inertia*least*least/2)) {
      // It has not the energy for this step, so it stands at the last one.
      // What is left of its energy goes into the friction that stops it.
      y.set(before);
      y[10] += y[5];
      y[5] = 0;
      if (rows) rows[rows.length-1] = Float64Array.from(y);
      stopped = i*width;
      break;
    }
    rows?.push(Float64Array.from(y));
  }
  return { rows, stopped, totals:Object.fromEntries(names.slice(6).map(name => [name,y[at[name]]])) };
}

// The turn that repeats when the shaft is held at a speed. Trust it while the air
// drives the wheel. Where the air brakes it hard, only the sign is right. Newton's method on the
// state at the start of a turn. A sealed engine keeps its charge.
export function held(engine, rpm, { n=120 } = {}) {
  const speed = rpm*turn/60, { rig, set } = engine, y = atRest(rig,set,rpm);
  const free = rig.leak ? [0,1,2,3,4] : [0,1,3,4], scale = [y[0],y[1],y[2],y[3],y[3]];
  const after = x => { const z = Float64Array.from(y); free.forEach((i,j) => { z[i] = x[j]*scale[i]; }); if (!rig.leak) z[2] = set.charge-z[1]; 
    const { totals } = revolve(engine,z,{speed,keep:false,n}); return { x:free.map(i => z[i]/scale[i]), totals }; };
  const miss = (x, end) => x.map((v,i) => end.x[i]-v), worst = m => Math.max(...m.map(Math.abs));
  // Let it run for some turns, then jump to where the turn repeats. Where a jump
  // does not bring it nearer, run on instead.
  const few = 6;
  for (let i=0;i<few;++i) revolve(engine,y,{speed,keep:false,n});
  let x = free.map(i => y[i]/scale[i]), end = after(x);
  for (let round=0;round<60;++round) {
    const gap = miss(x,end), size = worst(gap);
    if (size<1e-8) break;
    const tilt = 1e-5, columns = x.map((_,j) => { const t = after(x.map((v,i) => v+(i===j ? tilt : 0))); return t.x.map((v,i) => (v-end.x[i])/tilt-(i===j ? 1 : 0)); });
    const move = solve(x.map((_,i) => columns.map(c => c[i])),gap.map(v => -v)), next = x.map((v,i) => v+move[i]);
    // Too far a jump can find a turn that repeats but that the engine never comes to.
    const near = move.every((v,i) => Math.abs(v)<.25*Math.max(.2,Math.abs(x[i])));
    const trial = near && next[0]>0 && next[1]>0 ? after(next) : null;
    if (trial && worst(miss(next,trial))<size) { x = next; end = trial; }
    else for (let i=0;i<few;++i) { x = end.x; end = after(x); }
  }
  return end.totals;
}
function solve(a, b) {
  const m = a.map((row,i) => [...row,b[i]]), n = b.length;
  for (let i=0;i<n;++i) {
    let p = i;
    for (let j=i+1;j<n;++j) if (Math.abs(m[j][i])>Math.abs(m[p][i])) p = j;
    [m[i],m[p]] = [m[p],m[i]];
    for (let j=0;j<n;++j) if (j!==i) { const f = m[j][i]/m[i][i]; for (let k=i;k<=n;++k) m[j][k] -= f*m[i][k]; }
  }
  return m.map((row,i) => row[n]/row[i]);
}

// The first two turns after a push, in mJ: energy of the wheel at their end, work
// of the air and heat in. The checks in other languages work these out again.
export function opening(drive, given, n=720) {
  // With the first wall colder than the second, the engine turns the other way.
  const { hot, cold } = given, engine = prepare(drive,{ ...given, hot:Math.max(hot,cold), cold:Math.min(hot,cold), near:cold>hot }), y = atRest(engine.rig,engine.set,given.push);
  let work = 0, heat = 0;
  for (let i=0;i<2;++i) {
    const { totals, stopped } = revolve(engine,y,{keep:false,n});
    if (stopped) throw new RangeError("The engine stops");
    work += totals.gasWork;
    heat += totals.heatIn;
  }
  return [1e3*y[at.kinetic],1e3*work,1e3*heat];
}
