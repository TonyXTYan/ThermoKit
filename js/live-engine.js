import { slider } from "./gamma.js";
import { prepare, atRest, revolve, held, resistance, names, geometry } from "./engine-dynamics.js";

export const flick = 60; // rpm that a kick adds while the starting push is off

// A run of the engine, one turn after another, in the form that the lab draws.
// Specific values are per kilogram of the charge, as in the ideal engine.
const R = .287, cv = 2.5*R, cp = cv+R, turn = 2*Math.PI, n = 360;
const col = Object.fromEntries(names.map((name,i) => [name,i]));

// The settings of the lab, in the units of the model. Heat transfer and friction
// are in percent of what the design starts with.
const keys = { gamma:["hot","cold","inertia",1], pancake:["warm","cool","disc",1e-4], syringes:["flame","shade","lid",1e-4] };
export const settingKeys = drive => keys[drive];
export function engineOf(p) {
  const [hot,cold,inertia,unit] = keys[p.drive];
  const engine = prepare(p.drive,{ hot:p[hot], cold:p[cold], inertia:p[inertia]*unit, lead:p.lead, recovery:p.regeneration, load:p.load });
  engine.set.hotFilm = engine.set.film*p.hotFilm/100;
  engine.set.coldFilm = engine.set.film*p.coldFilm/100;
  engine.set.friction *= p.friction/100;
  return engine;
}

function pathOf(engine, rows, stopped, number, ideal, kicked) {
  const { rig, set } = engine, m = rows[0][col.hotAir]+rows[0][col.coldAir], last = rows.length-1, end = 4*last/n;
  const lag = rig.alpha ? set.lead*Math.PI/360 : 0;
  const low = Math.min(...rows.map(y => y[col.matrix])), entropy = (y,q) => {
    // Of both spaces, by the temperature of each and the one pressure.
    const part = (air,V) => air/m*(cp*Math.log(y[col.P]*V/(air*287)/300)-R*Math.log(y[col.P]/1e5));
    return part(y[col.hotAir],q.hot)+part(y[col.coldAir],q.cold);
  };
  const s0 = entropy(rows[0],geometry(rig,set.lead,0));
  const row = t => {
    const x = Math.min(t*n/4,last), i = Math.min(last-1,Math.floor(x)), f = x-i;
    return rows[i].map((v,j) => v+f*(rows[i+1][j]-v));
  };
  const inner = (y,q) => cv*y[col.P]*(q.hot+q.cold)/(287*m); // u = c_v T̄ in kJ/kg
  const u0 = inner(rows[0],geometry(rig,set.lead,0));
  function at(t) {
    if (!Number.isFinite(t) || t<0 || t>4) throw new RangeError("Position outside the cycle");
    const y = row(t), angle = Math.min(t,end)*turn/4, q = geometry(rig,set.lead,angle), P = y[col.P];
    const v = (q.hot+q.cold)/m, x = Math.min(last-1,Math.floor(Math.min(t*n/4,last)));
    const per = 1/(1e3*m), W = y[col.gasWork]*per, hotHeat = y[col.heatIn]*per, coldHeat = -(y[col.heatOut]+y[col.leaked])*per;
    const power = slider(angle-lag,rig.powerRod,rig.radius)[0];
    const headroom = rig.powerHead+rig.powerSweep*power, coldest = P*q.cold/(287*y[col.coldAir]);
    // The air of the cold side in the power bore. It turns before the piston does.
    const inBore = i => { const g = geometry(rig,set.lead,i*turn/n), part = rig.powerHead+rig.powerSweep*slider(i*turn/n-lag,rig.powerRod,rig.radius)[0]; return rows[i][col.coldAir]*part/g.cold; };
    return { P:P/1e3, v, T:P*(q.hot+q.cold)/(287*m), hotT:P*q.hot/(287*y[col.hotAir]), coldT:coldest,
      vHot:q.hot/m, vCold:q.cold/m, hotMass:y[col.hotAir]/m, powerMass:P/1e3*headroom/m/(R*set.cold), power, displacer:q.displacer,
      flow:(rows[x+1][col.hotAir]-rows[x][col.hotAir])/m*n/turn, powerFlow:(inBore(x+1)-inBore(x))/m*n/turn, u:inner(y,q), h:inner(y,q)*cp/cv, s:entropy(y,q)-s0,
      W, hotHeat, coldHeat, Q:hotHeat+coldHeat, stored:set.capacity*(y[col.matrix]-rows[0][col.matrix])*per, inventory:set.capacity*(y[col.matrix]-low)*per,
      angle, kinetic:y[col.kinetic], rpm:stopped!==null && t>=end ? 0 : Math.sqrt(2*y[col.kinetic]/set.inertia)*60/turn, loadWork:y[col.rubbed]+y[col.electric]+y[col.coil],
      seconds:y[col.time], quality:null, phase:"Air" };
  }
  const e = rows[last], per = 1/(1e3*m), speeds = rows.map(y => Math.sqrt(2*y[col.kinetic]/set.inertia)*60/turn);
  // The room behind the piston gets back what it gives over a whole turn, but not
  // over a part of one.
  const volume = a => { const q = geometry(rig,set.lead,a); return q.hot+q.cold; };
  const seconds = e[col.time], work = e[col.gasWork]-rig.outside*(volume(end*turn/4)-volume(0));
  return { cycle:"stirling", real:true, drive:engine.drive, number, stopped:stopped!==null, end, ideal, charge:1e3*m, hot:set.hot, cold:set.cold, lead:set.lead, inertia:set.inertia,
    regeneration:set.recovery, light:set.inertia, at, states:[0,1,2,3,4].map(at), kinds:["expansion","expansion","compression","compression"],
    minRpm:Math.min(...speeds), maxRpm:Math.max(...speeds), meanRpm:stopped!==null ? 0 : 60/seconds, seconds, capacity:Math.max(1e-9,set.capacity*(Math.max(...rows.map(y => y[col.matrix]))-low)*per),
    vMin:ideal.vMin, vMax:ideal.vMax, W:e[col.gasWork]*per, Q:e[col.gasWork]*per, heat:e[col.heatIn]*per, rejected:e[col.heatOut]*per, efficiency:e[col.gasWork]/e[col.heatIn], carnot:1-set.cold/set.hot,
    // In joules, of this turn.
    budget:{ work, friction:e[col.rubbed], electric:e[col.electric], coil:e[col.coil], wheel:e[col.kinetic]-rows[0][col.kinetic]-kicked, heatIn:e[col.heatIn], heatOut:e[col.heatOut] } };
}

// Whether a state can be that of an engine: finite, with air in both spaces.
// The hottest and the coldest that hands can make the walls, in K.
export const bearable = { gamma:[2000,120], pancake:[700,120], syringes:[1280,120] };
export const shatters = 1273; // K, where the glass of a syringe gives up in this lab
const sound = y => y.every(Number.isFinite) && y[col.P]>0 && y[col.hotAir]>0 && y[col.coldAir]>0;

export const traced = ["seconds","speed","heatIn","heatOut","work","friction","coil","electric","wheel","efficiency"];
// The points of each group at which any column is lowest or highest.
function thinned(points, groups) {
  const size = Math.ceil(points.length/groups), out = [];
  for (let i=0;i<points.length;i+=size) {
    const last = Math.min(points.length,i+size), keep = new Set();
    for (let k=1;k<traced.length;++k) {
      let low = i, high = i;
      for (let j=i+1;j<last;++j) { if (points[j][k]<points[low][k]) low = j; if (points[j][k]>points[high][k]) high = j; }
      keep.add(low).add(high);
    }
    for (const j of [...keep].sort((a,b) => a-b)) out.push(points[j]);
  }
  return out;
}
// The lowest and the highest of each group of neighbours, in the order in which they come.
export function swings(points, groups) {
  const size = Math.ceil(points.length/groups);
  if (size<3) return points;
  const out = [];
  for (let i=0;i<points.length;i+=size) {
    let low = points[i], high = points[i];
    for (let j=i+1;j<Math.min(points.length,i+size);++j) { if (points[j][1]<low[1]) low = points[j]; if (points[j][1]>high[1]) high = points[j]; }
    out.push(...(low===high ? [low] : low[0]<high[0] ? [low,high] : [high,low]));
  }
  return out;
}

// The engine with a memory. `params` are those of the lab and `ideal(params)` gives
// the ideal cycle that its loop is drawn against.
export class LiveEngine {
  constructor(params, ideal) {
    this.ideal = ideal;
    this.t = 0;
    this.end = 4;
    this.params = params;
    this.heat = { hot:0, cold:0 }; // what hands have added to the walls, in K
    this.braked = false;
    this.push();
  }
  get path() { return this.turn.path; }
  get stalled() { return this.turn.stopped; }
  get seconds() { return this.before+this.path.at(this.t).seconds; }
  // The turn from sample `from` on, after the samples that are there already.
  #compute(from = 0, past = [], y = Float64Array.from(this.start)) {
    const { rows, stopped } = revolve(this.engine,y,{from}), all = [...past,...rows];
    if (all.length===1) all.push(Float64Array.from(all[0]));
    // Never go on from numbers that make no sense. Start again from rest instead.
    if (!sound(all.at(-1)) && !this.mending) {
      this.mending = true;
      this.push();
      this.mending = false;
      return;
    }
    // While the wheel stands there is no turn to draw, so keep the last whole one.
    if (this.turn && !this.turn.stopped) this.whole = from ? this.previous ?? this.turn.path : this.turn.path;
    this.turn = { rows:all, path:pathOf(this.engine,all,stopped,this.number,this.reference,this.kicked), stopped:stopped!==null, after:y };
  }
  #tune(params) {
    this.params = params;
    this.engine = engineOf(params);
    this.engine.drive = params.drive;
    Object.assign(this.engine.set,{ hot:this.engine.set.hot+this.heat.hot, cold:this.engine.set.cold+this.heat.cold, braked:this.braked });
    this.reference = this.ideal(params);
  }
  // Where the engine is now: the sample, those before it and its state.
  #here() {
    const from = Math.min(n,Math.round(this.t*n/4),this.turn.rows.length-1), y = Float64Array.from(this.turn.rows[from]);
    return { from, past:this.turn.rows.slice(0,from), y };
  }
  // Energy that a hand gives or takes at once is not the air's work. At the very start
  // of a turn it is simply what the turn starts with.
  #jump(from, y, was) {
    if (from) this.kicked += y[col.kinetic]-was;
    else this.start = Float64Array.from(y);
  }
  #speed(y) { return Math.sqrt(Math.max(0,2*y[col.kinetic]/this.engine.set.inertia))*60/turn; }
  // From rest, with the air at the temperatures of the walls. With no push it stands still.
  push() {
    this.#tune(this.params);
    this.start = atRest(this.engine.rig,this.engine.set,this.params.push);
    this.number = 1;
    this.before = this.kicked = 0;
    this.whole = this.previous = null;
    this.t = 0;
    this.past = [];
    this.marks = [[0,1]]; // when each turn began
    this.#compute();
    this.#mark();
  }
  // A flick of the hand that makes the wheel faster by so many revolutions a minute.
  // A wheel that stands is first brought to the start of a turn, as for the push.
  // Meanwhile the air and the regenerator take on the temperatures of the walls.
  kick(rpm = this.params.push || flick) {
    if (this.stalled && this.t>=this.path.end) {
      const fresh = this.number===1 && this.path.end<.1;
      if (!fresh) this.#record();
      this.before += this.path.seconds;
      if (!fresh) this.marks.push([this.before,++this.number]);
      this.kicked = this.t = 0;
      this.start = atRest(this.engine.rig,this.engine.set,rpm);
      this.#compute();
      this.#mark();
      return;
    }
    const { from, past, y } = this.#here(), { set } = this.engine;
    if (from>=n) { this.#next(); this.t = 0; return this.kick(rpm); }
    const was = y[col.kinetic], speed = this.#speed(y);
    y[col.kinetic] = set.inertia*((speed+rpm)*turn/60)**2/2;
    this.#jump(from,y,was);
    this.#compute(from,past,y);
    this.t = from*4/n;
    this.#mark();
  }
  // A hand on the wheel.
  stop() {
    const { from, past, y } = this.#here(), was = y[col.kinetic];
    y[col.kinetic] = 0;
    this.#jump(from,y,was);
    this.#compute(from,past,y);
    this.t = this.path.end;
  }
  // New settings act on the engine from here on. One that stands stays where it is,
  // unless it is the push that is new.
  set(params, changed) {
    if (changed.includes("drive") || changed.includes("physics")) return false;
    const { from, y } = this.#here(), resting = this.stalled && this.t>=this.path.end, speed = this.#speed(y), { inertia } = this.engine.set;
    let { past } = this.#here();
    this.#tune(params);
    if (changed.includes("push")) { this.push(); return true; }
    if (changed.includes("lead")) { this.#turnCranks(resting,y[col.kinetic]); this.#mark(); return true; }
    if (from>=n) return true;
    // Another wheel takes over at the same speed.
    const kinetic = resting ? 0 : this.engine.set.inertia*(speed*turn/60)**2/2;
    const was = y[col.kinetic], ratio = this.engine.set.inertia/inertia;
    y[col.kinetic] = kinetic;
    this.#jump(from,y,was);
    // What the turn did so far keeps its speeds, so the energies there become those
    // of the new wheel. That moves the start of the turn's balance too.
    if (ratio!==1 && from) {
      this.kicked += past[0][col.kinetic]*(1-ratio);
      past = past.map(row => { const it = Float64Array.from(row); it[col.kinetic] *= ratio; return it; });
    }
    this.#compute(from,past,y);
    if (resting) this.t = this.path.end;
    this.#mark();
    return true;
  }
  // Another lead moves the pistons at once. The air keeps its temperatures and spreads
  // out between the two spaces at one pressure, and the turn is worked out again from
  // its start, since its earlier part belongs to the old lead.
  // A flame or ice held to a wall, and a pad on the rim. The engine goes on from there.
  touch({ hot=this.heat.hot, cold=this.heat.cold, braked=this.braked }) {
    const [most,least] = bearable[this.params.drive], [hotKey,coldKey] = keys[this.params.drive];
    hot = Math.round(Math.min(most-this.params[hotKey],Math.max(0,hot)));
    cold = Math.round(Math.max(least-this.params[coldKey],Math.min(0,cold)));
    if (hot===this.heat.hot && cold===this.heat.cold && braked===this.braked) return false;
    this.heat = { hot, cold };
    this.braked = braked;
    return this.set(this.params,[]);
  }
  #turnCranks(resting, kinetic) {
    const { rig, set } = this.engine;
    if (resting) {
      this.start = atRest(rig,set,0);
      this.t = this.kicked = 0;
      this.#compute();
      return;
    }
    const y = Float64Array.from(this.start), old = this.turn.path, air = y[col.hotAir]+y[col.coldAir], q = geometry(rig,set.lead,0), first = old.at(0);
    y[col.P] = 287*air/(q.hot/first.hotT+q.cold/first.coldT);
    y[col.hotAir] = y[col.P]*q.hot/(287*first.hotT);
    y[col.coldAir] = air-y[col.hotAir];
    y[col.kinetic] = kinetic;
    this.start = y;
    this.kicked = 0;
    this.#compute();
    this.t = Math.min(this.t,this.path.end);
  }
  #next() {
    this.previous = this.path;
    this.#record();
    this.before += this.path.seconds;
    this.start = this.turn.after;
    this.marks.push([this.before,++this.number]);
    this.kicked = 0;
    this.#compute();
  }
  // The speed through a turn, not only its mean: the wheel gains on the way out and
  // gives back on the way in. 24 points a turn follow that closely. Each point has the
  // columns of `traced`: the powers in watts at that moment, and the share of the heat
  // of the whole turn that left as electricity.
  #through(last) {
    const { rows } = this.turn, { rig, set } = this.engine, out = [], { heatIn, electric } = this.path.budget;
    const volume = i => { const q = geometry(rig,set.lead,i*turn/n); return q.hot+q.cold; };
    const share = heatIn>0 ? Math.min(1,Math.max(0,electric/heatIn)) : 0;
    const point = i => {
      const a = Math.max(0,i-1), b = Math.min(rows.length-1,i+1), time = rows[b][col.time]-rows[a][col.time];
      const power = name => time>0 ? (rows[b][col[name]]-rows[a][col[name]])/time : 0;
      const work = time>0 ? power("gasWork")-rig.outside*(volume(b)-volume(a))/time : 0, friction = power("rubbed"), coil = power("coil"), electricity = power("electric");
      out.push([this.before+rows[i][col.time],this.#speed(rows[i]),power("heatIn"),power("heatOut"),work,friction,coil,electricity,work-friction-coil-electricity,share]);
    };
    for (let i=0;i<last;i+=n/24) point(i);
    point(last);
    return out;
  }
  #record() {
    this.past.push(...this.#through(this.turn.rows.length-1));
    // After very many turns keep only the ends of every swing in the older half,
    // so that each stays as wide as it was.
    if (this.past.length>80000) this.past = [...thinned(this.past.slice(0,40000),1000),...this.past.slice(40000)];
  }
  // The columns of `traced` since the push, up to now.
  get history() {
    const last = this.turn.rows.length-1, now = Math.min(last,Math.round(this.t*n/4)), still = this.stalled && this.t>=this.path.end;
    const list = [...this.past,...this.#through(still ? last : now)];
    if (still) list.push([list.at(-1)[0],...traced.slice(1).map(() => 0)]);
    return list;
  }
  // A change starts a new curve. The piston draws it until it has been round once.
  #mark() { this.changed = { number:this.number, t:this.t }; }
  trace() {
    const { number, t } = this.changed, turns = this.number-number;
    if (this.stalled ? turns>1 : turns>1 || (turns===1 && this.t>=t)) return null;
    if (!turns) return [{ path:this.path, from:Math.min(t,this.t), to:this.t }];
    return [{ path:this.previous, from:t, to:4 },{ path:this.path, from:0, to:this.t }];
  }
  // So many seconds of the engine's own time.
  run(seconds) {
    for (let i=0;i<80;++i) {
      const now = this.path.at(this.t).seconds, left = this.path.seconds-now;
      if (seconds<left) {
        let low = this.t, high = this.path.end;
        const goal = now+seconds;
        for (let j=0;j<24;++j) { const mid = (low+high)/2; if (this.path.at(mid).seconds<goal) low = mid; else high = mid; }
        this.t = (low+high)/2;
        return;
      }
      if (this.stalled) { this.t = this.path.end; return; }
      seconds -= left;
      this.#next();
      this.t = 0;
    }
  }
  // On to the speed that it keeps, or to where it stops.
  settle(most=4000) {
    let steady = 0; // turns in a row
    for (let i=0;i<most && !this.stalled;++i) {
      const before = this.path.meanRpm;
      this.#next();
      steady = Math.abs(this.path.meanRpm-before)<4e-6*before ? steady+1 : 0;
      if (steady>12) break;
    }
    this.changed = { number:-1, t:0 };
    this.t = this.stalled ? this.path.end : 0;
  }
  // An engine that never left rest has no turn to be a part of.
  seek(t) { this.t = this.stalled && this.path.end<.1 ? this.path.end : Math.min(t,this.path.end); }
  advance(by) { this.seek(this.t+by); }
  frame() {
    const leg = Math.min(3,Math.floor(this.t));
    return { path:this.path, gas:this.path.at(this.t), t:this.t, leg, kind:this.path.kinds[leg], live:this, whole:this.stalled ? this.whole : null, trace:this.trace() };
  }
}

// Torque of the air at a few steady speeds, for the plot of the balance.
export function torques(p, speeds) {
  const engine = engineOf(p);
  // Once the air brakes the wheel it does so at every higher speed too.
  let braking = false;
  return speeds.map(rpm => { const drag = resistance(engine.rig,engine.set,rpm*turn/60);
    const air = braking ? 0 : held(engine,rpm,{n:90}).gasWork/turn;
    braking ||= air<0;
    return { rpm, air:Math.max(0,air), friction:drag.friction, generator:drag.electric+drag.coil }; });
}

// Where an engine runs. For each value across, cool a running engine step by step
// until it stops: that is the coolest it runs at. Then look for the coolest wall at
// which the push gets it going from rest. Work is cut up, so that the page stays quick.
// How many kicks in quick succession start this engine from rest: 1, 2, 3, or 0 if
// none of these do. Between two kicks there is a fifth of a second.
export function kicksNeeded(p, makeIdeal) {
  const rpm = p.push || flick;
  for (const count of [1,2,3]) {
    const live = new LiveEngine({...p,push:0},makeIdeal);
    live.kick(rpm);
    for (let i=1;i<count;++i) { live.run(.2); live.kick(rpm); }
    // Long enough to tell a wheel that runs down from one that settles.
    const turns = live.number+400;
    let before = 0, same = 0;
    while (!live.stalled && live.number<turns && same<12) {
      live.run(live.path.seconds);
      same = Math.abs(live.path.meanRpm-before)<4e-4*before ? same+1 : 0;
      before = live.path.meanRpm;
    }
    if (!live.stalled) return count;
  }
  return 0;
}
function outcome(engine, y, turns=800) {
  // At its peak the speed stands still for a moment too, so look back a few turns.
  const back = 12, past = [];
  for (let i=0;i<turns;++i) {
    const { totals, stopped } = revolve(engine,y,{keep:false,n:90});
    if (stopped!==null) return 0;
    const now = 60/totals.time;
    if (i>=back && Math.abs(now-past[i-back])<8e-4*now && Math.abs(now-past[i-back/2])<4e-4*now) return now;
    past.push(now);
  }
  return past.at(-1);
}
export class RunningMap {
  constructor(p, across, values, temperatures) {
    Object.assign(this,{ across, values, temperatures, columns:[] });
    this.job = this.#work(p);
  }
  get done() { return this.columns.length===this.values.length; }
  get share() { return this.columns.length/this.values.length; }
  *#work(p) {
    const [hot] = keys[p.drive], down = this.temperatures.toReversed();
    for (const value of this.values) {
      const given = { ...p, [this.across]:value }, speeds = [], at = T => engineOf({...given,[hot]:T});
      let engine = at(down[0]), y = atRest(engine.rig,engine.set,engine.rig.rated), keep = Infinity, dead = false;
      for (const T of down) {
        if (!dead) {
          // The air that has leaked stays out. Only the wall changes.
          engine.set.hot = T;
          const before = Float64Array.from(y), rpm = outcome(engine,y);
          speeds.unshift(rpm);
          if (rpm) keep = T;
          else {
            dead = true;
            for (let i=0,low=T;i<5 && keep<Infinity;++i) {
              const mid = (low+keep)/2, z = Float64Array.from(before);
              engine.set.hot = mid;
              if (outcome(engine,z)) { keep = mid; before.set(z); } else low = mid;
            }
          }
          yield;
        } else speeds.unshift(0);
      }
      let low = this.temperatures[0], high = down[0], start = Infinity;
      const goes = T => { const e = at(T); return outcome(e,atRest(e.rig,e.set,p.push || flick))>0; };
      if (goes(low)) start = low;
      else if (goes(high)) {
        for (let i=0;i<7;++i) { const mid = (low+high)/2; if (goes(mid)) high = mid; else low = mid; yield; }
        start = high;
      }
      this.columns.push({ value, speeds, keep:Math.min(keep,start), start });
      yield;
    }
  }
  work(milliseconds) {
    const until = performance.now()+milliseconds;
    while (!this.done && performance.now()<until) this.job.next();
  }
}
