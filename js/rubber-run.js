// The rubber band lab as it runs: one band in a hand or under a weight, or a wheel of them
// that cools a box. Time is in seconds and real, but for the links of the chain, which are
// far too fast to see. Every step is a stretch that lets no heat through, which is
// reversible, and then a flow of heat, which is not.
import { band, balance, energy, entropy, gravity, isentrope, pull, reach, reference, shapeEntropy, share, inner, warmth } from "./rubber.js";
import { Chain } from "./chain.js";

const tick = .01, every = 10, window = 120;
/** Heat through each square metre of its surface for a kelvin, in W/(m² K): an estimate for each, not a measurement. */
export const films = Object.freeze({ none:0, still:10, fan:50, water:600 });
/** The wheel: bands on it, the heat that warms the box by a kelvin in J/K, and what leaks through its walls in W/K. */
export const wheel = Object.freeze({ bands:12, box:20, leak:.1 });
export const most = (links) => Math.floor(10*reach(links))/10;
const slow = .1; // resting lengths in a second

/** How long the band at this angle is. It is longest at the top, 90°, and shortest at the bottom. */
export function wheelStretch({ low, high },angle) {
  const R = (high+low)/2, d = (high-low)/2;
  return Math.sqrt(R*R+d*d+2*R*d*Math.sin(angle));
}
/** Whether it is in the box then. The box covers half of the wheel, and `lag` turns it from where the bands get shorter. */
export const inBox = (angle,lag=0) => Math.cos(angle-lag*Math.PI/180)<0;

// What it does by itself until somebody takes it: a snap, a wait, and letting go.
const show = [[1.5,1.5],[11,6],[10,1.5]], round = show.reduce((sum,[seconds])=>sum+seconds,0);
function shown(t,top) {
  let s = t%round;
  for (const [seconds,l] of show) { if (s<seconds) return Math.min(l,top); s -= seconds; }
  return show[0][1];
}

export function rubberRun(first,{ random }) {
  let p, b, chain, s, sum, history = [], touched = false;
  const fridge = () => p.scene==="fridge";
  // Work done on it, heat into it, the entropy that the room gains, and for the fridge the
  // heat that the bands take from the box, give to the room, and that leaks back.
  const fresh = () => ({ W:0, Q:0, room:0, cold:0, out:0, leak:0 });
  function build(settings) {
    p = settings;
    b = band({ links:p.links, expands:p.expands==="on" });
  }
  const at = angle => wheelStretch(p,angle);
  function start() {
    touched = false;
    s = { n:0, l:0, v:0, T:reference, box:p.room, angle:0, Ts:[], turn:null, last:null, tugged:0 };
    if (fridge()) {
      s.Ts = Array.from({length:wheel.bands},()=>p.room);
      s.l = at(0);
      s.T = p.room;
      s.turn = { ...fresh(), from:0 };
    } else s.l = p.hold==="weight" ? 1 : p.auto==="on" ? shown(0,most(p.links)) : p.stretch;
    sum = fresh();
    begin();
    chain = new Chain(b.N,share(inner(b,s.l,s.T),b.N),{random});
    history = [note()];
  }
  // The energy and entropy of all that is followed: the band, or the bands and the box.
  function whole() {
    const all = fridge() ? s.Ts.map((T,i)=>[at(s.angle+i*2*Math.PI/wheel.bands),T]) : [[s.l,s.T]];
    return { U:all.reduce((n,[l,T])=>n+energy(b,l,T),fridge() ? wheel.box*(s.box-reference) : 0), S:all.reduce((n,[l,T])=>n+entropy(b,l,T),fridge() ? wheel.box*Math.log(s.box/reference) : 0) };
  }
  function begin() { const { U, S } = whole(); sum = { ...fresh(), U, S, from:s.n }; }

  // Heat from what is around the band, for one step at a fixed length. Gives the heat in.
  function warm(l,T,around,film,seconds) {
    if (!film) return [T,0];
    const C = b.heat, to = around+(T-around)*Math.exp(-film*b.around*Math.sqrt(l)*seconds/C);
    return [to,energy(b,l,to)-energy(b,l,T)];
  }
  function oneBand() {
    const was = s.l, top = most(p.links), quick = p.hold==="weight" || p.hand==="quick";
    let work = 0, lost = 0;
    if (p.hold==="weight" && !p.pulled) {
      // The weight and the band, with a little friction that stays in the band as heat.
      const m = Math.max(.02,p.load/1000), L = b.length, parts = 5, h = tick/parts, drag = .5*Math.sqrt(m*b.modulus*b.area/L);
      for (let i=0;i<parts;i++) {
        const F = pull(b,s.l,s.T), before = s.l;
        s.v += h*(p.load/1000*gravity-F-drag*s.v)/m;
        s.l += h*s.v/L;
        if (s.l<1) { s.l = 1; s.v = Math.max(0,s.v); }
        if (s.l>top*1.04) { s.l = top*1.04; s.v = Math.min(0,s.v); }
        const to = isentrope(b,before,s.T,s.l);
        work += energy(b,s.l,to)-energy(b,before,s.T);
        const rub = drag*Math.abs(s.v*(s.l-before)*L);
        s.T = to+rub/warmth(b,s.l,to);
        lost += energy(b,s.l,s.T)-energy(b,s.l,to);
      }
    } else {
      const aim = p.hold==="weight" ? Math.min(p.pulled,top) : p.auto==="on" ? shown(s.n*tick,top) : Math.min(p.stretch,top), gap = aim-s.l;
      s.l += !quick ? Math.sign(gap)*Math.min(Math.abs(gap),slow*tick) : Math.abs(gap)<1e-4 ? gap : gap*(1-Math.exp(-tick/.06));
      const to = isentrope(b,was,s.T,s.l);
      work = energy(b,s.l,to)-energy(b,was,s.T);
      s.T = to;
      s.v = 0;
    }
    const [to,heat] = warm(s.l,s.T,p.room,films[p.air],tick);
    s.T = to;
    sum.W += work+lost;
    sum.Q += heat;
    sum.room -= heat/p.room;
  }
  function turnWheel() {
    const step = p.rpm*2*Math.PI/60*tick, was = s.angle, kelvin = s.box;
    s.angle += step;
    let heat = 0, out = 0, work = 0;
    for (let i=0;i<wheel.bands;i++) {
      const a = was+i*2*Math.PI/wheel.bands, l = at(a), m = at(a+step), to = isentrope(b,l,s.Ts[i],m);
      work += energy(b,m,to)-energy(b,l,s.Ts[i]);
      const boxed = inBox(a+step,p.lag), [then,Q] = warm(m,to,boxed ? kelvin : p.room,films[p.air],tick);
      if (boxed) heat += Q; else out -= Q;
      s.Ts[i] = then;
    }
    const leak = wheel.leak*(p.room-s.box)*tick;
    s.box += (leak-heat)/wheel.box;
    for (const it of [sum,s.turn]) {
      it.W += work; it.cold += heat; it.out += out; it.leak += leak; it.Q += leak-out; it.room += (out-leak)/p.room;
    }
    if (Math.abs(s.angle-s.turn.from)>=2*Math.PI) {
      s.last = { W:s.turn.W, cold:s.turn.cold, out:s.turn.out, leak:s.turn.leak, seconds:(s.n+1-(s.turn.began ?? 0))*tick, box:s.box };
      s.turn = { ...fresh(), from:s.angle, began:s.n+1 };
    }
    s.T = s.Ts[0];
    s.l = at(s.angle);
  }
  function note() {
    return { t:s.n*tick, l:s.l, T:s.T, F:pull(b,s.l,s.T), S:entropy(b,s.l,s.T), box:s.box, room:p.room, angle:s.angle };
  }
  function step() {
    if (fridge()) turnWheel(); else oneBand();
    s.n++;
    chain.hold(Math.min(.985,share(inner(b,s.l,s.T),b.N)));
    chain.wander(tick,s.T);
    if (s.n%every===0) {
      history.push(note());
      if (history.length>window*100/every+1) history.shift();
    }
  }
  build(first);
  start();
  const count = t => Math.floor(t/tick+1e-6);
  return {
    t:0,
    advance(by) {
      const t = this.t+by, end = count(t);
      if (!(by>0 && Number.isSafeInteger(end))) return;
      while (s.n<end) step();
      this.t = t;
    },
    set(settings,keys) {
      const was = b;
      if (!s.n || keys.includes("scene")) return false; // a new start
      touched = true;
      build(settings);
      if (keys.some(key=>["links","expands"].includes(key)) || fridge() && keys.some(key=>["low","high"].includes(key))) {
        // Another band at the same temperature. What was counted belongs to the old one.
        const top = most(p.links);
        s.l = fridge() ? at(s.angle) : Math.min(s.l,top);
        s.v = 0;
        if (was.N!==b.N) chain = new Chain(b.N,share(inner(b,s.l,s.T),b.N),{random});
        begin();
        if (fridge()) { s.turn = { ...fresh(), from:s.angle, began:s.n }; s.last = null; }
      }
      if (keys.includes("rpm") || keys.includes("lag")) { s.turn = { ...fresh(), from:s.angle, began:s.n }; }
      if (keys.includes("hold")) { s.v = 0; begin(); }
      if (p.pulled) s.tugged = 1;
      return true;
    },
    // A run that a hand has changed is kept whole in a link.
    keep() { return touched ? this.save() : null; },
    revive(data) { return touched = this.load(data); },
    act(key) {
      touched = true;
      if (key==="count") begin();
      if (key==="same") { s.box = p.room; s.Ts.fill(p.room); begin(); s.turn = { ...fresh(), from:s.angle, began:s.n }; s.last = null; }
    },
    save() { return { t:this.t, s:structuredClone(s), sum:{...sum}, chain:chain.save() }; },
    load(data) {
      const fine = v => v===null || v===undefined || typeof v==="number" && Number.isFinite(v) || Array.isArray(v) && v.length<=wheel.bands && v.every(fine) || typeof v==="object" && !Array.isArray(v) && Object.values(v).every(fine);
      const { s:then, sum:total } = data ?? {};
      if (!(Number.isFinite(data?.t) && data.t>=0 && then && total && fine(then) && fine(total))) return false;
      if (then.n!==count(data.t) || !(then.l>=1 && then.l<=1.05*most(p.links)) || !(then.T>100 && then.T<900) || fridge() && !(then.Ts?.length===wheel.bands && then.Ts.every(T=>T>100 && T<900) && then.box>100 && then.box<900 && then.turn)) return false;
      if (!chain.load(data.chain)) return false;
      this.t = data.t;
      s = structuredClone(then);
      sum = {...total};
      history = [note()];
      return true;
    },
    frame() {
      const { l, T } = s, e = inner(b,l,T), F = pull(b,l,T), { U, S } = whole();
      return { t:this.t, scene:p.scene, band:b, l, T, F, v:s.v, S:entropy(b,l,T), shape:shapeEntropy(b,l,T), share:share(e,b.N), slack:e===1 && l>1, room:p.room, top:most(p.links), untried:!s.tugged,
        load:p.load/1000*gravity, rest:p.hold==="weight" && !fridge() ? balance(b,p.load/1000*gravity,T) : null,
        joints:chain.joints(), act:key=>this.act(key), seen:Array.from(chain.seen), history:[...history],
        count:{ ...sum, since:(s.n-sum.from)*tick, dU:U-sum.U, dS:S-sum.S },
        ...(fridge() ? { angle:s.angle, box:s.box, Ts:[...s.Ts], last:s.last } : {}) };
    },
  };
}
