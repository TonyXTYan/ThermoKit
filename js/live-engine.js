import { slider } from "./gamma.js";
import { prepare, atRest, revolve, held, resistance, names, geometry, rock, least } from "./engine-dynamics.js";

// A hand gives the wheel an impulse, torque times time, and not a speed: a heavy wheel
// gains less from the same push. The strength counts in rpm of the wheel that each
// engine has at first. A kick has this strength while the starting push is off.
export const flick = 60;
const usual = { gamma:.08, pancake:4e-4, syringes:6e-4 }; // kg·m²
export const impulseOf = (p, strength = p.push || flick) => (usual[p.drive] ?? 0)*strength*turn/60; // N·m·s
export const gainOf = (p, strength = p.push || flick) => { if (!keys[p.drive]) return strength; const [,,inertia,unit] = keys[p.drive]; return impulseOf(p,strength)/(p[inertia]*unit)*60/turn; }; // rpm

// A run of the engine, one turn after another, in the form that the lab draws.
// Specific values are per kilogram of the charge, as in the ideal engine.
const R = .287, cv = 2.5*R, cp = cv+R, turn = 2*Math.PI, n = 360;
const col = Object.fromEntries(names.map((name,i) => [name,i]));

// The settings of the lab, in the units of the model. Heat transfer and friction
// are in percent of what the design starts with.
const keys = { gamma:["hot","cold","inertia",1], pancake:["warm","cool","disc",1e-4], syringes:["flame","shade","lid",1e-4] };
export const settingKeys = drive => keys[drive];
// The hot wall, the cold wall, the inertia and its unit. Either side can be the hot one.
export const isSwapped = p => !!keys[p.drive] && p[keys[p.drive][1]]>p[keys[p.drive][0]];
export const rolesOf = p => { const [hot,cold,...more] = keys[p.drive]; return isSwapped(p) ? [cold,hot,...more] : keys[p.drive]; };
export function engineOf(p) {
  const [hot,cold,inertia,unit] = rolesOf(p);
  const engine = prepare(p.drive,{ hot:p[hot], cold:p[cold], inertia:p[inertia]*unit, lead:p.lead, recovery:p.regeneration, load:p.load, near:isSwapped(p) });
  engine.set.hotFilm = engine.set.film*p.hotFilm/100;
  engine.set.coldFilm = engine.set.film*p.coldFilm/100;
  engine.set.friction *= p.friction/100;
  // The sealed gamma engine has its crankcase at the mean pressure of its air, as such
  // engines do. Over a whole turn that does no work.
  if (!engine.rig.outside) {
    let mean = 0;
    for (let i=0;i<180;++i) { const q = geometry(engine.rig,p.lead,i*turn/180); mean += engine.set.charge*287/(q.hot/p[hot]+q.cold/p[cold])/180; }
    engine.rig = { ...engine.rig, outside:mean };
  }
  return engine;
}

function pathOf(engine, rows, stopped, number, ideal, kicked, pressed = 0) {
  const { rig, set } = engine, m = rows[0][col.hotAir]+rows[0][col.coldAir], last = rows.length-1, end = stopped===null ? 4*last/n : 4*stopped/turn;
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
    const headroom = rig.powerHead+rig.powerSweep*power, coldest = P*q.cold/(287*y[col.coldAir]), side = rig.near ? col.hotAir : col.coldAir;
    // The air of that side in the power bore. It turns before the piston does.
    const inBore = i => { const g = geometry(rig,set.lead,i*turn/n), part = rig.powerHead+rig.powerSweep*slider(i*turn/n-lag,rig.powerRod,rig.radius)[0]; return rows[i][side]*part/(rig.near ? g.hot : g.cold); };
    return { P:P/1e3, v, T:P*(q.hot+q.cold)/(287*m), hotT:P*q.hot/(287*y[col.hotAir]), coldT:coldest,
      vHot:q.hot/m, vCold:q.cold/m, hotMass:y[col.hotAir]/m, powerMass:P/1e3*headroom/m/(R*(rig.near ? set.hot : set.cold)), power, displacer:q.displacer,
      flow:(rows[x+1][col.hotAir]-rows[x][col.hotAir])/m*n/turn, powerFlow:(inBore(x+1)-inBore(x))/m*n/turn, u:inner(y,q), h:inner(y,q)*cp/cv, s:entropy(y,q)-s0,
      W, hotHeat, coldHeat, Q:hotHeat+coldHeat, stored:set.capacity*(y[col.matrix]-rows[0][col.matrix])*per, inventory:set.capacity*(y[col.matrix]-low)*per,
      angle, kinetic:y[col.kinetic], rpm:stopped!==null && t>=end ? 0 : Math.sqrt(2*y[col.kinetic]/set.inertia)*60/turn, loadWork:y[col.rubbed]+y[col.electric]+y[col.coil],
      seconds:y[col.time], quality:null, phase:"Air" };
  }
  const e = rows[last], per = 1/(1e3*m), speeds = rows.map(y => Math.sqrt(2*y[col.kinetic]/set.inertia)*60/turn);
  // The room behind the piston gets back what it gives over a whole turn, but not
  // over a part of one.
  const volume = a => { const q = geometry(rig,set.lead,a); return q.hot+q.cold; };
  const seconds = e[col.time], work = e[col.gasWork]-rig.outside*(volume(end*turn/4)-volume(0))+pressed;
  return { cycle:"stirling", real:true, drive:engine.drive, swapped:engine.swapped, number, stopped:stopped!==null, end, ideal, charge:1e3*m, hot:set.hot, cold:set.cold, lead:set.lead, inertia:set.inertia,
    regeneration:set.recovery, light:set.inertia, at, states:[0,1,2,3,4].map(at), kinds:["expansion","expansion","compression","compression"],
    minRpm:Math.min(...speeds), maxRpm:Math.max(...speeds), meanRpm:stopped!==null ? 0 : 60/seconds, seconds, capacity:Math.max(1e-9,set.capacity*(Math.max(...rows.map(y => y[col.matrix]))-low)*per),
    vMin:ideal.vMin, vMax:ideal.vMax, W:e[col.gasWork]*per, Q:e[col.gasWork]*per, heat:e[col.heatIn]*per, rejected:e[col.heatOut]*per, efficiency:e[col.gasWork]/e[col.heatIn], carnot:1-set.cold/set.hot,
    // In joules, of this turn.
    budget:{ work, friction:e[col.rubbed], electric:e[col.electric], coil:e[col.coil], wheel:e[col.kinetic]-rows[0][col.kinetic]-kicked, heatIn:e[col.heatIn], heatOut:e[col.heatOut] } };
}

// Whether a state can be that of an engine: finite, with air in both spaces.
// The hottest and the coldest wall, in K, that each engine stands before it breaks.
// No two parts are the same: each breaks up to `scatter` kelvin from there.
export const scatter = 10;
export const limits = { gamma:[1600,200], pancake:[1000,200], syringes:[1000,200] };
// Where the wheel stands at first: just past dead centre, in degrees. The air has a
// short lever there, so its pressure can rise before the wheel gives way.
const sprung = { key:"", good:[] };
export const parked = { gamma:7, pancake:5, syringes:2.3 };
// The bulb on the generator. Its glass warms with the power it gets, towards `bulbLimit` at
// the power here, and melts there. Each is about 85% of the most that its engine can make
// with every setting at its best, which is hundreds of times what it makes at first.
export const bulbLimit = 1000, bulbMelts = { gamma:1420, pancake:.74, syringes:9.5 };
// The brake pad: a thin one, which warms by so many joules a kelvin. It grips less as it
// gets hot, cools within some tens of seconds, and cracks near `padLimit`.
export const padLimit = 1000;
const ambient = 295, padCapacity = { gamma:5.7, pancake:.007, syringes:.028 };
export const padGrip = T => Math.max(.35,Math.min(1,1-.65*(T-450)/550));
const carry = 120; // rpm at which a hand turns a wheel that the air holds back
const totals = ["time","gasWork","heatIn","heatOut","rubbed","electric","coil","leaked"].map(name => names.indexOf(name));
// Whether two turns start alike: the air, the regenerator and the wheel.
const same = (a,b) => a.every((v,i) => i>=totals[0] || Math.abs(v-b[i])<=1e-10*Math.abs(v));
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
    this.padHeat = 0; // J, since the brake went on
    this.newPad();
    this.bulb = { T:ambient, melted:0 };
    this.push();
  }
  get path() { return this.turn.path; }
  // The wheel stands, or will at the end of this turn. One that rocks does neither.
  get stalled() { return this.loose ? !this.loose.speed : this.turn.stopped; }
  get standing() { return this.stalled && this.t>=this.path.end; }
  // Near standstill the wheel can stand, give way and swing back. `loose` is then its
  // angle and speed with the state of the air, followed in time by `rock`.
  // `from` is where the balance of this turn starts: the energy of the wheel and the angle.
  #loosen(y, angle, from = { kinetic:y[col.kinetic], angle }) {
    this.loose = { y, angle, speed:0, calm:0, track:[], from };
    this.#show();
  }
  // What the plots and the drawing see of it: a turn that has come this far.
  #show() {
    const { y, angle, speed } = this.loose, last = Math.max(1,Math.round(angle*n/turn));
    this.turn = { rows:Array(last+1).fill(y.slice()), path:null, stopped:false, after:y };
    const path = this.turn.path = pathOf(this.engine,this.turn.rows,angle,this.number,this.reference,this.kicked), at = path.at;
    path.stopped = !speed;
    path.loose = true; // its samples are all the state of this moment
    path.meanRpm = path.minRpm = path.maxRpm = Math.abs(speed)*60/turn;
    path.at = t => ({ ...at(t), rpm:path.meanRpm });
    const { rig, set } = this.engine, { from } = this.loose, room = a => { const q = geometry(rig,set.lead,a); return q.hot+q.cold; };
    path.budget.work = y[col.gasWork]-rig.outside*(room(angle)-room(from.angle))+this.pressed;
    path.budget.wheel = y[col.kinetic]-from.kinetic-this.kicked;
    this.t = path.end;
  }
  #rock(seconds) {
    const w = this.loose, { y } = w;
    for (let left=seconds;left>1e-9;) {
      const was = y.slice(), { hand } = w, pace = carry*turn/60;
      if (hand) w.speed = hand.way*pace;
      const from = w.angle;
      const by = rock(this.engine,y,w,hand ? Math.min(left,.004,Math.max(1e-6,hand.left/pace)) : Math.min(left,1/60));
      left -= by;
      if (!y.every(Number.isFinite)) { this.push(); return; }
      const power = name => (y[col[name]]-was[col[name]])/by, { heatIn, electric } = this.path.budget;
      const work = (y[col.kinetic]-was[col.kinetic])/by+power("rubbed")+power("electric")+power("coil");
      if (w.speed || was[col.kinetic]) this.past.push([this.before+y[col.time],Math.abs(w.speed)*60/turn,power("heatIn"),power("heatOut"),work,power("rubbed"),power("coil"),power("electric"),work-power("rubbed")-power("coil")-power("electric"),heatIn>0 ? Math.min(1,Math.max(0,electric/heatIn)) : 0]);
      // Time stands still with the wheel, so that a long rest leaves no gap in the plots.
      if (!w.speed && !was[col.kinetic]) { y[col.time] = was[col.time]; w.calm = Math.abs(y[col.P]/was[col.P]-1)<1e-7 ? w.calm+1 : 0; } else w.calm = 0;
      if (hand) {
        // The hand makes up for what the air takes, and lets go past dead centre.
        const gone = Math.abs(w.angle-from);
        hand.left -= Math.min(gone,turn-gone);
        const done = hand.left<1e-4, before = y[col.kinetic];
        w.speed = hand.way*(done ? hand.rpm*turn/60 : pace);
        y[col.kinetic] = this.engine.set.inertia*w.speed**2/2;
        this.kicked += y[col.kinetic]-before;
        if (done) w.hand = null;
      }
      if (w.round) {
        w.round = false;
        this.before += y[col.time];
        this.marks.push([this.before,++this.number]);
        this.#fresh();
        this.recent = [];
        for (const i of totals) y[i] = 0;
        w.from = { kinetic:y[col.kinetic], angle:0 };
        if (!hand && w.speed>1.5*least) {
          // It has come round with some speed. From here it goes turn by turn.
          const start = y;
          this.previous = this.path;
          this.loose = null;
          this.start = Float64Array.from(start);
          this.#compute();
          this.t = 0;
          this.#mark();
          this.#go(left);
          return;
        }
      }
      if (w.calm>3) break;
    }
    this.#show();
    w.track.push(this.path.at(this.path.end));
    if (w.track.length>600) w.track.splice(0,100);
  }
  // Nothing moves and the air has settled, so there is nothing new to draw.
  get idle() { return !!this.loose && !this.loose.speed && this.loose.calm>3; }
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
    this.turn = { rows:all, path:pathOf(this.engine,all,stopped,this.number,this.reference,this.kicked,this.pressed), stopped:stopped!==null, after:y, engine:this.engine, whole:!from && stopped===null };
  }
  #tune(params) {
    this.params = params;
    this.engine = engineOf(params);
    this.engine.drive = params.drive;
    this.engine.swapped = isSwapped(params);
    this.engine.set.brake *= this.gripped = padGrip(this.pad.T);
    Object.assign(this.engine.set,{ hot:this.engine.set.hot+this.heat.hot, cold:this.engine.set.cold+this.heat.cold, braked:this.braked });
    if (this.bulb.melted) this.engine.set.load = 0; // its circuit is open
    this.reference = this.ideal(params);
  }
  // Where the engine is now: the sample, those before it and its state.
  #here() {
    const from = Math.min(n,Math.round(this.t*n/4),this.turn.rows.length-1), y = Float64Array.from(this.turn.rows[from]);
    return { from, past:this.turn.rows.slice(0,from), y };
  }
  // Energy that a hand gives or takes at once is not the air's work. At the very start
  // of a turn it is simply what the turn starts with.
  // The turn goes on from sample `from`. What hands did later in it, before the position
  // was moved back, never happens then, so the list ends here.
  #jump(from, y, was) {
    const { given } = this;
    this.presses = this.presses.filter(([at]) => at<=from);
    this.given = Array.from({length:from+1},(_,i) => given[Math.min(i,given.length-1)]);
    if (from) this.given[from] += y[col.kinetic]-was;
    else this.start = Float64Array.from(y);
  }
  // The energy that hands gave the wheel in this turn: in all, and up to each sample.
  get kicked() { return this.given.at(-1); }
  set kicked(energy) { this.given = [energy]; }
  // A balance starts here.
  #fresh() { this.given = [0]; this.presses = []; }
  // New walls give the sealed engine another pressure in its crankcase. What the piston did
  // against the old one, up to sample `from`, stays as it was.
  #press(was, from, moved) { const by = this.engine.rig.outside-was; if (by) this.presses.push([from,by*moved]); }
  get pressed() { return this.presses.reduce((sum,[,work]) => sum+work,0); }
  #speed(y) { return Math.sqrt(Math.max(0,2*y[col.kinetic]/this.engine.set.inertia))*60/turn; }
  // From rest, with the air at the temperatures of the walls. With no push it stands still.
  push() {
    this.#tune(this.params);
    this.start = atRest(this.engine.rig,this.engine.set,gainOf(this.params,this.params.push));
    this.loose = null;
    this.number = 1;
    this.before = 0;
    this.#fresh();
    this.whole = this.previous = null;
    this.t = 0;
    this.past = [];
    this.marks = [[0,1]]; // when each turn began
    this.recent = []; // the budgets of the last whole turns
    if (this.params.push) this.#compute();
    else this.#park();
    this.#mark();
  }
  // A hand turns the crank to where it stands at first, with fresh air in the engine.
  #park(angle = parked[this.params.drive]*turn/360) {
    this.#loosen(atRest(this.engine.rig,this.engine.set,0,angle),angle);
  }
  // Stand there, with air that has taken on the temperatures of the walls.
  standAt(angle) { this.#leave(); this.#park(angle); this.#mark(); }
  // The turn that ends here, if the wheel has moved in it, goes into the record.
  #leave() {
    const moved = this.number>1 || this.path.seconds>0;
    if (!this.loose) this.#record();
    this.before += this.loose ? this.loose.y[col.time] : this.path.seconds;
    if (moved) this.marks.push([this.before,++this.number]);
    this.t = 0;
    this.#fresh();
    this.loose = null;
  }
  // A flick of the hand, by its impulse, or to gain so many revolutions a minute.
  // A wheel that stands goes on from where it has come to rest.
  // A hand flicks the wheel the same way round every time. With the sides swapped that is
  // against the way in which the engine turns: it slows, comes to rest and goes back.
  #against(rpm) {
    if (!this.loose) {
      if (this.standing) this.#settleDown();
      else {
        const { y } = this.#here(), it = Float64Array.from(y), speed = this.#speed(y), angle = this.t*turn/4;
        this.#record(Math.min(this.turn.rows.length-1,Math.round(this.t*n/4)));
        this.before += y[col.time];
        for (const i of totals) it[i] = 0;
        this.marks.push([this.before,++this.number]);
        this.#fresh();
        this.recent = [];
        this.#loosen(it,angle);
        this.loose.speed = speed*turn/60;
      }
    }
    const { loose:w } = this, was = w.y[col.kinetic], flicked = (w.hand?.rpm ?? 0)+rpm;
    w.calm = 0;
    // From rest the air has to throw the wheel back with enough speed to go on by itself.
    // Where it would not, the hand first turns it on to where it will.
    const way = w.hand || !w.speed ? this.#springs(flicked) : 0;
    w.hand = way ? { left:way, rpm:flicked, way:-1 } : null;
    w.speed = way ? -carry*turn/60 : (w.speed && !(w.speed<0 && flicked>rpm) ? w.speed : 0)-flicked*turn/60;
    w.y[col.kinetic] = this.engine.set.inertia*w.speed**2/2;
    this.kicked += w.y[col.kinetic]-was;
    this.#show();
    this.#mark();
  }
  // How far the hand turns the wheel, in radians, before a flick from which it springs back
  // and then runs. 0 if it does so from here, or from nowhere.
  #springs(rpm) {
    const places = 24, { rig, set } = this.engine, key = JSON.stringify([this.params,this.heat,rpm]);
    const runs = angle => {
      const y = atRest(rig,set,0,angle), w = { angle, speed:-rpm*turn/60 };
      for (let i=0,rounds=0,calm=0;i<150 && calm<3;++i) {
        rock(this.engine,y,w,1/25);
        calm = w.speed ? 0 : calm+1;
        if (w.round) { w.round = false; if (++rounds>1 && w.speed>1.5*least) return true; }
      }
      return false;
    };
    if (sprung.key!==key) Object.assign(sprung,{ key, good:Array.from({length:places},(_,i) => runs(i*turn/places)) });
    const { good } = sprung, here = Math.round(this.loose.angle/turn*places), is = i => good[((i%places)+places)%places];
    if (!good.includes(true) || (is(here) && is(here-1) && is(here+1))) return 0;
    // The first place on the way with room on both sides, or else the first of all.
    const on = Array.from({length:places},(_,i) => i+1), stop = on.find(i => is(here-i) && is(here-i-1) && is(here-i+1)) ?? on.find(i => is(here-i));
    return ((this.loose.angle-(here-stop)*turn/places)%turn+turn)%turn;
  }
  kick(rpm = gainOf(this.params)) {
    if (this.engine.swapped) return this.#against(rpm);
    if (this.standing) {
      if (!this.loose) this.#settleDown();
      this.loose.calm = 0;
      this.loose.track = [this.path.at(this.path.end)];
      // Where the air would only throw the wheel back, a hand first turns it on to
      // just past dead centre, against the air, and flicks it there.
      const { angle } = this.loose, easy = parked[this.params.drive]*turn/360;
      if (Math.abs(angle-easy)>.02 && !this.#passes(rpm)) this.loose.hand = { left:(angle<easy ? easy : easy+turn)-angle, rpm:0, way:1 };
    }
    if (this.loose?.hand) {
      // More kicks on the way add to the flick.
      const { loose:w } = this, was = w.y[col.kinetic];
      w.hand.rpm += rpm;
      w.speed = carry*turn/60;
      w.y[col.kinetic] = this.engine.set.inertia*w.speed**2/2;
      this.kicked += w.y[col.kinetic]-was;
      return this.#show();
    }
    if (this.loose) {
      const was = this.loose.y[col.kinetic];
      this.loose.speed += rpm*turn/60;
      this.loose.y[col.kinetic] = this.engine.set.inertia*this.loose.speed**2/2;
      this.kicked += this.loose.y[col.kinetic]-was;
      return this.#show();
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
  // Whether a flick from here takes the wheel round to the start of the next turn.
  #passes(rpm) {
    const w = { angle:this.loose.angle, speed:rpm*turn/60 }, y = this.loose.y.slice();
    y[col.kinetic] = this.engine.set.inertia*w.speed**2/2;
    for (let i=0;i<90 && !w.round && w.speed>0;++i) rock(this.engine,y,w,1/30);
    return !!w.round;
  }
  // A hand on the wheel.
  stop() {
    if (this.loose) {
      this.loose.hand = null;
      this.kicked -= this.loose.y[col.kinetic];
      this.loose.speed = this.loose.y[col.kinetic] = 0;
      return this.#show();
    }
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
    // At the very end of a turn it is the next one that changes.
    if (!this.loose && !this.turn.stopped && Math.round(this.t*n/4)>=n) { this.#next(); this.t = 0; }
    const { from, y } = this.#here(), resting = this.standing, speed = this.#speed(y), { inertia } = this.engine.set;
    let { past } = this.#here();
    const before = this.engine.swapped, here = this.loose ?? { y, angle:this.t*turn/4, speed:resting ? 0 : speed*turn/60 }, temperatures = this.path.at(this.t), { outside } = this.engine.rig;
    const room = (lead, angle) => { const q = geometry(this.engine.rig,lead,angle); return q.hot+q.cold; }, { lead } = this.engine.set;
    const moved = this.loose ? room(lead,this.loose.angle)-room(lead,this.loose.from.angle) : room(lead,from*turn/n)-room(lead,0);
    this.#tune(params);
    if (before!==this.engine.swapped) { this.#mirror(here,temperatures); return true; }
    if (changed.includes("push")) { this.push(); return true; }
    if (this.loose) {
      const { y, angle, speed } = this.loose;
      if (resting && (this.number===1 && !this.path.seconds)) {
        // It has not moved yet, so it starts with these settings. What hands do counts on top.
        if (changed.length) { this.#park(); this.#mark(); return true; }
      } else if (changed.includes("lead")) {
        // The cranks turn on the shaft. The air keeps its mass and its temperatures.
        const old = this.path.at(this.path.end), air = y[col.hotAir]+y[col.coldAir], q = geometry(this.engine.rig,this.engine.set.lead,angle);
        y[col.P] = 287*air/(q.hot/old.hotT+q.cold/old.coldT);
        y[col.hotAir] = y[col.P]*q.hot/(287*old.hotT);
        y[col.coldAir] = air-y[col.hotAir];
      }
      if (!changed.includes("lead")) this.#press(outside,0,moved);
      // Another wheel takes over at the same speed. A hand brings its energy, not the air.
      const was = y[col.kinetic];
      y[col.kinetic] = this.engine.set.inertia*speed**2/2;
      this.kicked += y[col.kinetic]-was;
      this.loose.calm = 0;
      this.#show();
      return true;
    }
    if (changed.includes("lead")) { this.#turnCranks(resting,y[col.kinetic]); this.#mark(); return true; }
    if (from>=n) return true;
    // Another wheel takes over at the same speed.
    const kinetic = resting ? 0 : this.engine.set.inertia*(speed*turn/60)**2/2;
    const was = y[col.kinetic], ratio = this.engine.set.inertia/inertia;
    y[col.kinetic] = kinetic;
    this.#jump(from,y,was);
    this.#press(outside,from,moved);
    // What the turn did so far keeps its speeds, so the energies there become those
    // of the new wheel. That moves the start of the turn's balance too.
    if (ratio!==1 && from) {
      const first = past[0][col.kinetic];
      this.given = this.given.map((v,i) => v+(i<from ? (ratio-1)*(past[i][col.kinetic]-first) : (1-ratio)*first));
      past = past.map(row => { const it = Float64Array.from(row); it[col.kinetic] *= ratio; return it; });
    }
    this.#compute(from,past,y);
    if (resting) this.t = this.path.end;
    this.#mark();
    return true;
  }
  // The other side is the hot one now. Nothing moves, but the two spaces swap names and
  // the angle counts the other way, so a wheel that turned on goes backwards for the model.
  #mirror({ y, angle, speed }, { hotT, coldT }) {
    const it = Float64Array.from(y), turned = (turn-angle)%turn, air = y[col.hotAir]+y[col.coldAir], q = geometry(this.engine.rig,this.engine.set.lead,turned);
    if (!this.loose) this.#record(Math.min(this.turn.rows.length-1,Math.round(this.t*n/4)));
    this.before += y[col.time];
    for (const i of totals) it[i] = 0;
    it[col.P] = 287*air/(q.hot/coldT+q.cold/hotT);
    it[col.hotAir] = it[col.P]*q.hot/(287*coldT);
    it[col.coldAir] = air-it[col.hotAir];
    it[col.slope] = -y[col.slope];
    it[col.kinetic] = this.engine.set.inertia*speed**2/2;
    this.marks.push([this.before,++this.number]);
    this.#fresh();
    this.recent = [];
    this.#loosen(it,turned);
    this.loose.speed = -speed;
    this.#show();
    this.#mark();
  }
  // Another lead moves the pistons at once. The air keeps its temperatures and spreads
  // out between the two spaces at one pressure, and the turn is worked out again from
  // its start, since its earlier part belongs to the old lead.
  // A flame or ice held to a wall, and a pad on the rim. The engine goes on from there.
  touch({ hot=this.heat.hot, cold=this.heat.cold, braked=this.braked }) {
    if (this.pad.cracked) braked = false;
    const [most,least] = limits[this.params.drive], [hotKey,coldKey] = rolesOf(this.params);
    hot = Math.round(Math.min(Math.max(0,most+scatter-this.params[hotKey]),Math.max(0,hot)));
    cold = Math.round(Math.max(Math.min(0,least-scatter-this.params[coldKey]),Math.min(0,cold)));
    if (hot===this.heat.hot && cold===this.heat.cold && braked===this.braked) return false;
    this.heat = { hot, cold };
    if (braked && !this.braked) this.padHeat = 0;
    this.braked = braked;
    return this.set(this.params,[]);
  }
  #turnCranks(resting, kinetic) {
    const { rig, set } = this.engine;
    if (resting) {
      this.start = atRest(rig,set,0);
      this.t = 0;
      this.#fresh();
      this.#compute();
      return;
    }
    const y = Float64Array.from(this.start), old = this.turn.path, air = y[col.hotAir]+y[col.coldAir], q = geometry(rig,set.lead,0), first = old.at(0);
    y[col.P] = 287*air/(q.hot/first.hotT+q.cold/first.coldT);
    y[col.hotAir] = y[col.P]*q.hot/(287*first.hotT);
    y[col.coldAir] = air-y[col.hotAir];
    y[col.kinetic] = kinetic;
    this.start = y;
    this.#fresh();
    this.#compute();
    this.t = Math.min(this.t,this.path.end);
  }
  #next() {
    this.previous = this.path;
    this.recent = [...this.recent.slice(-23),this.path.budget];
    this.#record();
    this.before += this.path.seconds;
    this.start = this.turn.after;
    this.marks.push([this.before,++this.number]);
    this.#fresh();
    // At a steady speed each turn is the one before, so there is nothing to work out.
    const { engine, whole, rows, after } = this.turn;
    if (whole && engine===this.engine && same(rows[0],after)) this.turn = {...this.turn, path:{...this.path, number:this.number}};
    else this.#compute();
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
  #record(last = this.turn.rows.length-1) {
    this.past.push(...this.#through(last));
    // After very many turns keep only the ends of every swing in the older half,
    // so that each stays as wide as it was.
    if (this.past.length>80000) this.past = [...thinned(this.past.slice(0,40000),1000),...this.past.slice(40000)];
  }
  // The columns of `traced` since the push, up to now.
  get history() {
    if (this.loose) return [...this.past,[this.before+this.loose.y[col.time],Math.abs(this.loose.speed)*60/turn,...(this.loose.speed ? this.past.at(-1)?.slice(2) ?? traced.slice(2).map(() => 0) : traced.slice(2).map(() => 0))]];
    const last = this.turn.rows.length-1, now = Math.min(last,Math.round(this.t*n/4)), still = this.standing;
    const list = [...this.past,...this.#through(still ? last : now)];
    if (still) list.push([list.at(-1)[0],...traced.slice(1).map(() => 0)]);
    return list;
  }
  // A change starts a new curve. The piston draws it until it has been round once.
  #mark() { this.changed = { number:this.number, t:this.t }; }
  trace() {
    if (this.loose) {
      const { track } = this.loose, last = track.length-1;
      return last>0 && this.loose.calm<=3 ? [{ path:{ at:t => track[Math.round(last*t/4)] }, from:0, to:4 }] : null;
    }
    const { number, t } = this.changed, turns = this.number-number;
    if (this.stalled ? turns>1 : turns>1 || (turns===1 && this.t>=t)) return null;
    if (!turns) return [{ path:this.path, from:Math.min(t,this.t), to:this.t }];
    return [{ path:this.previous, from:t, to:4 },{ path:this.path, from:0, to:this.t }];
  }
  // So many seconds of the engine's own time.
  get turns() { return this.number-1+(this.loose ? this.loose.angle/turn : this.t/4); }
  run(seconds) {
    // In short steps too while the bulb takes power, as that can change quickly.
    for (;seconds>.1 && this.power>.2*bulbMelts[this.params.drive];seconds-=.1) this.run(.1);
    this.#light(seconds);
    // With the brake on, in short steps, since its grip changes as it warms.
    for (;this.braked && seconds>1e-9;) {
      const by = Math.min(seconds,.04);
      this.#rub(by);
      this.coolPad(by);
      seconds -= by;
      if (this.pad.T>=this.pad.limit) { this.pad.cracked = this.pad.T; this.braked = false; this.set(this.params,[]); }
      else if (Math.abs(padGrip(this.pad.T)-this.gripped)>.01) this.set(this.params,[]);
    }
    if (!(seconds>1e-9)) return;
    this.#go(seconds);
    this.coolPad(seconds);
  }
  // Without a load the wheel has run away in the meantime, and would melt the next bulb at
  // once. So it goes back to the speed that it had.
  newBulb() {
    const { rpm } = this.bulb;
    this.bulb = { T:ambient, melted:0 };
    this.set(this.params,[]);
    const { from, past, y } = this.#here(), was = y[col.kinetic], now = this.#speed(y); // rpm
    if (this.loose || this.standing || !(rpm<now)) return;
    y[col.kinetic] *= (rpm/now)**2;
    this.#jump(from,y,was);
    this.#compute(from,past,y);
  }
  // The electric power of this turn, in watts.
  get power() { const { seconds, budget } = this.path; return this.loose || this.standing || !(seconds>0) ? 0 : budget.electric/seconds; }
  #light(seconds) {
    const { bulb } = this, end = bulb.melted ? ambient : ambient+(bulbLimit-ambient)*this.power/bulbMelts[this.params.drive];
    bulb.T = end+(bulb.T-end)*Math.exp(-seconds/4);
    if (bulb.T>=bulbLimit && !bulb.melted) { bulb.melted = bulb.T = bulbLimit; bulb.rpm = this.path.meanRpm; this.set(this.params,[]); }
  }
  newPad() { this.pad = { T:ambient, limit:padLimit+scatter*(2*Math.random()-1), cracked:0 }; }
  coolPad(seconds) { this.pad.T = ambient+(this.pad.T-ambient)*Math.exp(-seconds/15); }
  #rub(seconds) {
    const from = this.turns;
    this.#go(seconds);
    // The pad has the same torque at any speed, so its heat is that times the angle.
    let by = Math.abs(this.turns-from);
    if (this.loose && by>.5) by = Math.abs(1-by); // it swung back over the start of a turn
    const heat = this.engine.set.brake*turn*by;
    this.padHeat += heat;
    this.pad.T += heat/padCapacity[this.params.drive];
  }
  // What the pad turns to heat now, in watts.
  get padPower() { return this.braked ? this.engine.set.brake*this.path.at(this.t).rpm*turn/60 : 0; }
  // From a turn in which the wheel has stopped to a wheel that stands there.
  #settleDown() {
    const { rows } = this.turn, y = Float64Array.from(rows.at(-1)), angle = this.path.end*turn/4;
    this.#record();
    y[col.kinetic] = 0;
    this.#loosen(y,angle,{ kinetic:rows[0][col.kinetic], angle:0 });
  }
  #go(seconds) {
    if (this.loose) return this.#rock(seconds);
    // All of the time passes, however many turns that takes.
    while (true) {
      const now = this.path.at(this.t).seconds, left = this.path.seconds-now;
      if (seconds<left) {
        let low = this.t, high = this.path.end;
        const goal = now+seconds;
        for (let j=0;j<24;++j) { const mid = (low+high)/2; if (this.path.at(mid).seconds<goal) low = mid; else high = mid; }
        this.t = (low+high)/2;
        return;
      }
      seconds -= left;
      if (this.stalled) {
        // The wheel has come to a stop there. Now the air may push it on or back.
        this.#settleDown();
        return this.#rock(seconds);
      }
      this.#next();
      this.t = 0;
    }
  }
  // On to the speed that it keeps, or to where it stops.
  settle(most=4000) {
    let steady = 0; // turns in a row
    for (let i=0;i<600 && this.loose && !this.idle;++i) this.run(.1);
    for (let i=0;i<most && !this.stalled && !this.loose;++i) {
      const before = this.path.meanRpm, { seconds } = this.path;
      // The bulb and the pad have that time too. Stop shortly before a bulb melts, which
      // is not to be missed.
      this.#light(seconds);
      this.coolPad(seconds);
      if (this.bulb.T>.9*bulbLimit && this.power>bulbMelts[this.params.drive]) break;
      this.#next();
      steady = Math.abs(this.path.meanRpm-before)<4e-6*before ? steady+1 : 0;
      if (steady>12) break;
    }
    this.changed = { number:-1, t:0 };
    this.t = this.loose || this.stalled ? this.path.end : 0;
  }
  // An engine that never left rest has no turn to be a part of.
  seek(t) { this.t = this.loose ? this.path.end : Math.min(t,this.path.end); }
  advance(by) { this.seek(this.t+by); }
  frame() {
    const leg = Math.min(3,Math.floor(this.t));
    return { path:this.path, gas:this.path.at(this.t), t:this.t, leg, kind:this.path.kinds[leg], live:this, whole:this.stalled || this.loose ? this.whole : null, trace:this.trace() };
  }
}

// Torque of the air at a few steady speeds, for the plot of the balance.
// `hands` is what they do to it now: the heat on each wall in K, and the torque of a pad.
export function torques(p, speeds, { hot = 0, cold = 0, brake = 0 } = {}) {
  const engine = engineOf(p), { set } = engine;
  Object.assign(set,{ hot:set.hot+hot, cold:set.cold+cold, brake, braked:brake>0 });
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
// How many kicks in quick succession start this engine from rest, at the angle where it
// stands at first or at another one: 1 to 6, or 0 if
// none of these do. Between two kicks there is a fifth of a second.
export function kicksNeeded(p, makeIdeal, angle) {
  const rpm = gainOf(p);
  for (const count of [1,2,3,4,5,6]) {
    const live = new LiveEngine({...p,push:0},makeIdeal);
    if (angle!==undefined) live.standAt(angle);
    live.kick(rpm);
    for (let i=1;i<count;++i) { live.run(.2); live.kick(rpm); }
    // Long enough to tell a wheel that runs down from one that settles.
    const turns = live.number+400;
    let before = 0, same = 0;
    // Its first turn is followed in time, until it comes round or comes to rest.
    for (let i=0;i<100 && live.loose && !live.idle;++i) live.run(.1);
    while (!live.loose && !live.stalled && live.number<turns && same<12) {
      live.run(live.path.seconds);
      same = Math.abs(live.path.meanRpm-before)<4e-4*before ? same+1 : 0;
      before = live.path.meanRpm;
    }
    if (!live.loose && !live.stalled) return count;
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
// Which setting an axis of the map stands for: one of the lab, or the hotter or colder side.
export const mapKeyOf = (p, name) => name==="hotT" ? rolesOf(p)[0] : name==="coldT" ? rolesOf(p)[1] : name;
// Whether more of it helps the engine, 1, or less of it, −1. A lead has no such order.
export const mapSense = name => ["load","friction","coldT"].includes(name) ? -1 : 1;
// For each of `values` of the setting `across`, the speeds at `levels` of the setting `up`,
// and the limits of `up` at which the engine starts and keeps going. Where it never does,
// these are infinitely far away.
export class RunningMap {
  constructor(p, across, values, levels, up = "hotT") {
    Object.assign(this,{ across, values, levels, up, sense:mapSense(up), columns:[] });
    this.job = this.#work(p);
  }
  get done() { return this.columns.length===this.values.length; }
  get share() { return this.columns.length/this.values.length; }
  *#work(p) {
    const { up, across, levels, sense } = this, [hot,cold] = rolesOf(p), best = sense>0 ? levels.toReversed() : levels, never = sense*Infinity;
    for (const value of this.values) {
      const speeds = [], given = level => { const it = { ...p, [mapKeyOf(p,across)]:value, [mapKeyOf(p,up)]:level }; it[hot] = Math.max(it[hot],it[cold]); return it; }, at = level => engineOf(given(level));
      const first = at(best[0]), y = atRest(first.rig,first.set,first.rig.rated);
      let keep = never, dead = false;
      for (const level of best) {
        if (!dead) {
          // The air that has leaked stays out. Only the setting changes.
          const before = Float64Array.from(y), rpm = outcome(at(level),y);
          speeds.push(rpm);
          if (rpm) keep = level;
          else {
            dead = true;
            for (let i=0,low=level;i<5 && Number.isFinite(keep);++i) {
              const mid = (low+keep)/2, z = Float64Array.from(before);
              if (outcome(at(mid),z)) { keep = mid; before.set(z); } else low = mid;
            }
          }
          yield;
        } else speeds.push(0);
      }
      if (sense>0) speeds.reverse();
      let low = best.at(-1), high = best[0], start = never;
      const goes = level => { const q = given(level), e = engineOf(q); return outcome(e,atRest(e.rig,e.set,gainOf(q)))>0; };
      if (goes(low)) start = low;
      else if (goes(high)) {
        for (let i=0;i<7;++i) { const mid = (low+high)/2; if (goes(mid)) high = mid; else low = mid; yield; }
        start = high;
      }
      this.columns.push({ value, speeds, keep:sense>0 ? Math.min(keep,start) : Math.max(keep,start), start });
      yield;
    }
  }
  work(milliseconds) {
    const until = performance.now()+milliseconds;
    while (!this.done && performance.now()<until) this.job.next();
  }
}
