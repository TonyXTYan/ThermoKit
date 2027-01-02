import { flight } from "./flight.js";
import { discs, diameter, excess, filled } from "./discs.js";
import { collect, speedH, diffusivity, farthest, passages, turnings } from "./mixing-stats.js";

// Thermodynamic entropy difference in kB, ideal gas in an insulated rigid
// container. For two filled chambers equal density makes x both the volume
// fraction on the left and its mole fraction. The vacuum starts on the right.
export function mixingEntropy(mode,n,x) {
  if (!(Number.isSafeInteger(n) && n>0 && Number.isFinite(x) && x>0 && x<1)) throw new RangeError("Invalid expansion settings");
  if (mode==="same") return 0;
  if (mode==="vacuum") return -n*Math.log(x);
  if (mode==="distinct") return -n*(x*Math.log(x)+(1-x)*Math.log1p(-x));
  throw new RangeError("Unknown mixing mode");
}

// What the volume of the discs adds to the gain in kB when the gas thins out.
// Two gases of equal discs at equal density gain nothing extra by mixing.
export const volumeGain = (mode,n,x,eta=filled,dims=2) => mode==="vacuum" ? n*(excess(eta/x,dims)-excess(eta,dims)) : 0;

// The fraction of the box that particles fill at `size` times the usual radius,
// and the largest such size. The crowded side starts no fuller than 40% in two
// dimensions or 30% in three, where discs placed at random still find room.
export const fillOf = (size,dims) => filled*size**dims;
export function largest({mode,left,count,dim}) {
  const share = mode==="vacuum" ? Math.round(count*left/100)/count : 1;
  return Math.floor(((dim==="3" ? .3 : .4)*share/filled)**(1/dim)*20+1e-9)/20;
}

// Rust moves the particles unless JavaScript is asked for. Both give the same bits.
const engine = compute => compute==="js" ? "js" : "rust";

// Straight paths and elastic bounces in a rectangular box of two or three dimensions.
// Time is measured in box widths travelled at the one-axis thermal speed.
// Initial Cartesian velocities are independent unit normal variates.
// With `collide` on, the particles are hard discs and `attract` is the depth of
// a well around each, in units of kB times the initial temperature.
export function expansion({mode,count,left,collide="off",attract=0,size=1,dim="2",launch="thermal",compute="auto"},{random}) {
  // A jump of more than 50 crossings leaves out the statistics of all but its end.
  const rate = 50, intervals = 6*rate, long = 50*rate;
  const tick = t => Math.floor(t*rate+Math.max(1e-8,Number.EPSILON*t*rate));
  const x = Math.round(count*left/100)/count;
  const na = mode==="vacuum" ? count : Math.round(x*count), nb = count-na;
  const ds = mixingEntropy(mode,count,x);
  const interacting = collide==="on", dims = +dim, fill = fillOf(size,dims);
  let start, gas;
  if (interacting) gas = discs({count,na,cut:x,well:attract,dims,fill,equal:launch==="equal"},random,engine(compute));
  else {
    const [u0,v0,du,dv,w0,dw] = Array.from({length:2*dims},()=>new Float64Array(count));
    for (let i=0;i<count;i++) {
      const speed = Math.sqrt(-2*Math.log1p(-random())), angle = 2*Math.PI*random();
      u0[i] = i<na ? random()*x : x+random()*(1-x);
      v0[i] = random();
      du[i] = speed*Math.cos(angle);
      dv[i] = 2*speed*Math.sin(angle);
      if (w0) {
        w0[i] = random();
        dw[i] = 2*Math.sqrt(-2*Math.log1p(-random()))*Math.cos(2*Math.PI*random());
      }
    }
    // All equally fast, each in the direction that it has.
    if (launch==="equal") for (let i=0;i<count;i++) {
      const v2 = du[i]**2+dv[i]**2/4+(dw ? dw[i]**2/4 : 0), f = v2>0 ? Math.sqrt(dims/v2) : 0;
      if (!f) { du[i] = Math.sqrt(dims); continue; } // at rest it has no direction
      du[i] *= f; dv[i] *= f;
      if (dw) dw[i] *= f;
    }
    start = w0 ? {u0,v0,du,dv,w0,dw} : {u0,v0,du,dv};
    gas = flight(start,na,engine(compute));
  }
  // A coarse partition only sees how many of each species occupy each side.
  // Stirling's leading entropy reduces to minus a sum of binary divergences
  // from uniform density. Combining counts first erases artificial labels.
  function deficit(l,r) {
    if (!l && !r) return 0;
    return (l ? l*Math.log(l/((l+r)*x)) : 0) + (r ? r*Math.log(r/((l+r)*(1-x))) : 0);
  }
  // What somebody has changed by hand: the energy put in, in kB times the
  // temperature at the start, and for free particles the energy before that.
  let touched = false, added = 0, warming = 0, energy0;
  function energy() {
    if (interacting) return count*gas.energy;
    let e = 0;
    for (let i=0;i<count;i++) e += start.du[i]**2+start.dv[i]**2/4+(start.dw ? start.dw[i]**2/4 : 0);
    return e/2;
  }
  // The speeds of free particles only change by hand.
  let freeH;
  const unevenness = () => interacting ? speedH(gas.squares(),dims) : freeH ??= speedH(squares({start}),dims);
  // Statistics over time. They begin once the gas has had time to spread, which
  // takes longest where many collisions leave only diffusion.
  const wait = interacting ? Math.max(2,Math.ceil(3/(Math.PI**2*diffusivity(count,diameter(count,dims,fill),fill,dims)))) : 2;
  const stats = collect({count,x,rate,wait});
  // A few particles return to one side often, and briefly. Every passage of the
  // old partition counts. Solid ones turn between ticks, so follow their paths closely.
  const watching = count<=100, looks = watching && interacting ? 8 : 1;
  const home = ([la,lb]) => mode==="same" ? la+lb===na : la===na && lb===0;
  let paths = watching && interacting && gas.lines();
  function watch(k) {
    const a = Math.max(stats.since,(k-1)/(rate*looks)), b = k/(rate*looks), was = sides(a);
    let list;
    if (interacting) { const now = gas.lines(); list = turnings(x,paths,now,a,b); paths = now; }
    else list = passages(x,start.u0,start.du,a,b);
    for (const [,i,way] of list) { was[i<na ? 0 : 1] += way; stats.look(home(was)); }
    stats.look(home(gas.left(b,x)));
    stats.watch(b-a);
  }
  // How many are on the left at a, from the paths that held then.
  function sides(a) {
    if (!interacting) return gas.left(a,x);
    const n = [0,0];
    for (let i=0;i<count;i++) if (paths[3*i]+paths[3*i+1]*(a-paths[3*i+2])<x) n[i<na ? 0 : 1]++;
    return n;
  }
  // Displacements are measured across the box, where the gas is even from the start.
  let across = gas.places(0).v, from = 0, limit = 1/24;
  function displacement(t) {
    const {v} = gas.places(t);
    let sum = 0;
    for (let i=0;i<count;i++) sum += (v[i]-across[i])**2;
    return sum/4/count;
  }
  function observe(n) {
    const t = n/rate, now = measure(t);
    stats.count(n,t,now.la+now.lb);
    if (stats.since===from && stats.due(n)) stats.displaced(t,displacement(t));
    trace.push(now);
  }
  function anew(t) {
    stats.restart(t,home(t===0 ? [na,0] : gas.left(t,x)));
    // A link to a gas changed by hand has these places too, so keep them short.
    across = gas.places(t).v.map(v=>Math.round(v*1e6)/1e6);
    limit = farthest(across);
    from = t;
    freeH = undefined;
    if (paths) paths = gas.lines();
  }
  let last;
  function measure(t) {
    if (last?.t===t) return last;
    const [la,lb] = t===0 ? [na,0] : gas.left(t,x);
    const gap = mode==="same" ? deficit(la+lb,count-la-lb) : deficit(la,na-la)+deficit(lb,nb-lb);
    return last = {t,la,lb,change:t===0 ? 0 : ds-gap,h:unevenness(),hits:interacting ? gas.hits : 0};
  }
  const trace = [measure(0)];
  return {
    t:0,
    advance(by) {
      const t = this.t+by, end = tick(t);
      if (!(by>0 && Number.isSafeInteger(end))) return;
      // The initial velocities give the exact positions at any time.
      const fine = t => Math.floor(t*rate*looks+Math.max(1e-7,Number.EPSILON*t*rate*looks));
      for (let k=Math.max(fine(this.t)+1,(end-long)*looks),stop=fine(t);k<=stop;k++) {
        const at = k/(rate*looks);
        gas.run?.(at);
        if (watching) watch(k);
        if (k%looks===0) observe(k/looks);
      }
      if (trace.length>intervals+1) trace.splice(0,trace.length-intervals-1);
      this.t = Math.abs(t-end/rate)<1e-10 ? end/rate : t;
      gas.run?.(this.t);
    },
    set(next,keys) {
      if (keys.some(k=>k!=="compute" && k!=="pace")) return false;
      if (keys.includes("compute")) gas.use(engine(next.compute),this.t);
      return true;
    },
    /** Change the gas by hand now. `who` lists particles, and `by` or `to` says what happens to them. */
    touch({who,by,to}) {
      const {t} = this;
      // A closed partition keeps each particle on its own side.
      const gap = interacting && nb ? diameter(count,dims,fill)/2 : 1e-9;
      if (to && t===0) to = {...to,u:to.u.map((u,n)=>who[n]<na ? Math.min(u,x-gap) : Math.max(u,x+gap))};
      const before = energy();
      energy0 ??= before;
      if (!who.length || !gas.touch({who,by,to},t)) return false;
      const after = energy();
      anew(t);
      touched = true;
      added += after-before;
      if (!interacting) warming = after/energy0-1;
      last = undefined;
      return true;
    },
    /** A gas changed by hand cannot be had from its seed. This is all of it, and `revive` takes it back. */
    keep() {
      if (!touched) return;
      return {t:this.t,added,stats:stats.save(),across:Array.from(across),...(interacting ? gas.save() : {energy0,start:Object.values(start).filter(ArrayBuffer.isView).map(a=>Array.from(a))})};
    },
    revive(data) {
      if (!Number.isFinite(data?.t) || data.t<0 || data.t>1e9 || !Number.isFinite(data.added)) return false;
      if (interacting) { if (!gas.load(data,data.t)) return false; }
      else {
        const own = Object.values(start), {start:given,energy0:e} = data;
        if (!(e>0 && e<1e12) || !Array.isArray(given) || given.length!==own.length) return false;
        if (!given.every((a,k)=>Array.isArray(a) && a.length===count && a.every(v=>Number.isFinite(v) && Math.abs(v)<(k===2 || k===3 || k===5 ? 100 : 1e12)))) return false;
        own.forEach((a,k)=>a.set(given[k]));
        start.edit = 1;
        gas.refresh();
        energy0 = e;
        warming = energy()/e-1;
      }
      ({added} = data);
      touched = true;
      last = undefined;
      this.t = data.t;
      anew(data.t);
      const {across:places} = data;
      // Without the places that displacements are measured from, count anew.
      if (Array.isArray(places) && places.length===count && places.every(v=>Number.isFinite(v) && v>=0 && v<=1)) {
        stats.load(data.stats,data.t);
        if (stats.since===data.stats?.since) { across = Float64Array.from(places); from = stats.since; limit = farthest(across); }
      }
      trace.length = 0;
      trace.push(measure(data.t));
      return true;
    },
    save() {
      return {t:this.t,...gas.save?.(),stats:stats.save()};
    },
    load(data) {
      if (!Number.isFinite(data?.t) || data.t<0 || !Number.isSafeInteger(tick(data.t))) return false;
      if (interacting && !gas.load(data,data.t)) return false;
      stats.load(data.stats,data.t);
      if (paths) paths = gas.lines();
      last = undefined;
      this.t = data.t;
      trace.length = 0;
      trace.push(measure(tick(data.t)/rate));
      return true;
    },
    frame() {
      const {t} = this;
      // The first na particles began on the left. Places are worked out only
      // where they are needed, which for a large free gas is never.
      return {mode,dims,x,count,na,nb,ds,start,...(interacting && gas.places(t)),engine:gas.engine,
        diameter:interacting ? diameter(count,dims,fill) : 0,warming:interacting ? gas.warming : warming,touched,added,
        extra:interacting ? volumeGain(mode,count,x,fill,dims) : 0,fill,...(interacting && {squares:gas.squares()}),stats:{...stats.frame(),limit,looked:watching},trace:[...trace],...measure(t)};
    },
  };
}

/** Where every particle of a frame is, from 0 to 1 along the box, down it and, in three dimensions, into it. */
export function places(f) {
  return f.u ? {u:f.u,v:f.v,w:f.w} : flight(f.start,f.na).places(f.t);
}

/** The square of the speed of every particle of a frame. Free ones are worked out once for each change by hand. */
export function squares({start,squares:given}) {
  if (given) return given;
  const kept = known.get(start);
  if (kept && kept.edit===start.edit) return kept.all;
  const {du,dv,dw,edit} = start, all = Float64Array.from(du,(v,i)=>v*v+dv[i]**2/4+(dw ? dw[i]**2/4 : 0));
  known.set(start,{edit,all});
  return all;
}
const known = new WeakMap();
