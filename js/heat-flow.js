// Two bodies, a link between them and a thermometer. Each body is at one temperature
// throughout, and nothing is lost to the room. Energies are in J and times in s.
import { R } from "./thermo.js";
import { substances, energy, capacity, entropy, temperatureOf, rms } from "./bodies.js";
import { atoms, kelvin } from "./atoms.js";

// A link 5 mm long and 0.1 cm² across. Its conductance is k A / L, with conductivities k in
// W/(m K) near 300 K (Incropera and DeWitt, tables A.1 and A.3) that are taken as constant.
// A slow link plays as a time-lapse, joined or not: `lapse` seconds go by in one on the screen.
const shape = 1e-5/5e-3;
export const links = {
  copper:{ name:"Copper", k:401, lapse:1 },
  steel:{ name:"Steel", k:14.9, lapse:30 },
  glass:{ name:"Glass", k:1.4, lapse:300 },
};
export const conductance = link => links[link].k*shape;
/** A thermometer with a heat capacity of 0.5 J/K that takes about a second to settle. */
export const thermometer = { C:.5, G:.5, start:300 };
export const coldest = 100, hottest = 1000; // how far a hand can cool or heat
export const perMole = 30; // atoms that stand for a mole

/** Heat in W from a body at Ta to one at Tb. */
export const flow = (G, Ta, Tb) => G*(Ta-Tb);
/** Entropy that this flow makes, in W/K. It is never negative. */
export const making = (G, Ta, Tb) => G*(Ta-Tb)**2/(Ta*Tb);
/** The time in which the difference falls to 1/e, for constant heat capacities in J/K. */
export const settling = (G, Ca, Cb) => Ca*Cb/((Ca+Cb)*G);
/** The difference after t seconds, as long as both heat capacities are constant. */
export const difference = (G, Ca, Cb, gap, t) => gap*Math.exp(-t/settling(G,Ca,Cb));

/** The temperature that bodies { key, n, U } and C J/K at Tt share in the end. */
export function common(list, dims, probe) {
  const total = list.reduce((s,b) => s+b.U,0)+(probe ? thermometer.C*probe : 0);
  let T = total/list.reduce((s,b) => s+b.n*dims/2*R,probe ? thermometer.C : 0);
  for (let k=0;k<60;k++) {
    let U = probe ? thermometer.C*T : 0, C = probe ? thermometer.C : 0;
    for (const b of list) { U += b.n*energy(b.key,T,dims); C += b.n*capacity(b.key,T,dims); }
    const next = Math.max(T/2,T-(U-total)/C);
    if (Math.abs(next-T)<1e-11*T) return next;
    T = next;
  }
  return T;
}

// One step of the classical Runge–Kutta method for the energies of A, B and the thermometer,
// and the entropy made. What one body loses another gains, so the energy is exact.
function stepper(bodies, dims) {
  const guess = bodies.map(b => b.T);
  const warm = (i, U) => guess[i] = temperatureOf(bodies[i].key,U/bodies[i].n,dims,guess[i]);
  return (s, h) => {
    const G = s.joined ? conductance(s.link) : 0, at = s.probe==="a" ? 0 : s.probe==="b" ? 1 : -1;
    const slope = (ua, ub, ut) => {
      const a = warm(0,ua), b = warm(1,ub), q = G && flow(G,a,b);
      if (at<0) return [q,0,G && making(G,a,b)];
      const from = at ? b : a, Tt = ut/thermometer.C;
      return [q,flow(thermometer.G,from,Tt),(G && making(G,a,b))+making(thermometer.G,from,Tt)];
    };
    const on = (k, f) => slope(s.U[0]-f*(k[0]+(at===0 ? k[1] : 0)),s.U[1]+f*(k[0]-(at===1 ? k[1] : 0)),s.Ut+f*k[1]);
    const k1 = slope(s.U[0],s.U[1],s.Ut), k2 = on(k1,h/2), k3 = on(k2,h/2), k4 = on(k3,h);
    const [q,p,made] = [0,1,2].map(i => h/6*(k1[i]+2*k2[i]+2*k3[i]+k4[i]));
    s.U[0] -= q+(at===0 ? p : 0);
    s.U[1] += q-(at===1 ? p : 0);
    s.Ut += p;
    s.q += q;
    s.taken += p;
    s.made += made;
  };
}

const grid = .1, span = 45; // one sample in a tenth of a second on the screen, kept for 45 s
export const clock = { end:span, step:grid };
export const monatomic = p => substances[p.ma].kind==="atoms" && substances[p.mb].kind==="atoms";
export const micro = p => p.how==="atoms" && monatomic(p);
// Slow enough for the eye, in half a side of a box: in a second on the screen helium at 300 K goes 1.5.
export const flight = (v, dims) => v/Math.sqrt(dims)/540;

export function heatFlow(params, { random }) {
  const dims = +params.dim, small = micro(params), keys = [params.ma,params.mb], n = [params.na,params.nb];
  // Two temperatures that nobody knows yet. One pair in three is equal.
  const pick = () => 200+10*Math.floor(66*random());
  let T0 = [params.ta,params.tb];
  if (params.show==="hidden") { const a = pick(), b = pick(); T0 = [a,random()<1/3 ? a : b]; }
  const box = small && atoms(keys.map((key,i) => ({ mass:substances[key].mass/substances.helium.mass, count:Math.round(perMole*n[i]), T:T0[i] })),dims,random);
  // The energy unit of the atoms in J for each body, which has more moles than atoms here.
  const unit = small && n.map((n,i) => n*R*kelvin/box.count[i]);
  const first = T0.map((T,i) => n[i]*energy(keys[i],T,dims));
  const s = { U:[...first], Ut:thermometer.C*thermometer.start, q:0, taken:0, made:0, hand:[0,0], real:0, way:[0,0],
    joined:params.joined==="on", link:params.link, probe:params.probe, seen:[null,null], since:null, changed:false };
  const bodies = keys.map((key,i) => ({ key, n:n[i], T:T0[i] }));
  const step = stepper(bodies,dims);
  const lapse = () => small ? 1 : links[s.link].lapse;
  const warm = i => small ? box.temperature(i) : bodies[i].T = temperatureOf(keys[i],s.U[i]/n[i],dims,bodies[i].T);
  let T = T0.slice(), mean = T0.slice();
  // How often each speed was seen of late, for atoms that are simulated.
  const bins = 40, tall = 5; // up to 5 km/s
  let speeds = [new Float64Array(bins),new Float64Array(bins)];
  const metre = small && Math.sqrt(R*kelvin/(substances.helium.mass/1000)); // m/s in one unit
  if (small && s.joined) box.join(true);

  function read(i) { return small ? mean[i] : T[i]; }
  // The thermometer has settled once it is within half a kelvin of what it touches.
  function look() {
    const i = s.probe==="a" ? 0 : s.probe==="b" ? 1 : -1;
    if (small || i<0) return;
    const now = s.Ut/thermometer.C;
    if (Math.abs(now-T[i])<.5) s.seen[i] = now;
  }
  const sample = () => ({ t:+(tick*grid).toFixed(6), real:s.real, a:T[0], b:T[1], p:small ? NaN : s.Ut/thermometer.C, q:s.q });
  let tick = 0, trace = [sample()];
  look();
  const index = t => Math.floor(t/grid+1e-7);

  // From one moment on the screen to another, within one sample.
  function go(from, to) {
    const by = to-from;
    if (!(by>0)) return;
    if (small) {
      const loss = box.temperature(0);
      box.run(Math.round(to/box.step),k => {
        if (k%24) return;
        const r = 24*box.step;
        for (const i of [0,1]) mean[i] += (box.temperature(i)-mean[i])*Math.min(1,r);
        if (k%240===0) for (const i of [0,1]) {
          const fade = Math.exp(-.1/15);
          for (let b=0;b<bins;b++) speeds[i][b] *= fade;
          for (const v of box.speeds(i)) { const b = Math.floor(v*metre/1000/tall*bins); if (b<bins) speeds[i][b]++; }
        }
      });
      const now = box.temperature(0);
      s.q += (loss-now)*n[0]*dims/2*R;
      s.real += by;
    } else {
      // Fine enough for the thermometer, and for the link where it is alone.
      const long = by*lapse(), G = s.joined ? conductance(s.link) : 0;
      const quick = Math.min(s.probe==="off" ? Infinity : lapse()>1 ? .5 : .25, G ? .05*settling(G,...[0,1].map(i => n[i]*capacity(keys[i],T[i],dims))) : Infinity);
      const parts = Math.max(1,Math.ceil(long/quick-1e-9));
      for (let k=0;k<parts;k++) step(s,long/parts);
      s.real += long;
      for (const i of [0,1]) if (substances[keys[i]].kind!=="solid") s.way[i] += flight(rms(keys[i],T[i],dims),dims)*by;
    }
    T = [warm(0),warm(1)];
    if (small) s.U = T.map((T,i) => n[i]*energy(keys[i],T,dims));
    look();
  }
  // How it goes on if nobody touches it, worked out once for each change by hand.
  let future = null;
  // Nothing happens before a visitor does something, so the clock starts with that.
  function begin(sim) {
    if (s.joined || s.probe!=="off" || s.changed || !(sim.t>0)) return;
    if (small) { box.zero(); s.changed = true; }
    Object.assign(s,{ real:0, q:0 });
    sim.t = tick = 0;
    trace = [sample()];
  }
  return {
    t:0, end:Infinity,
    advance(by) {
      const end = this.t+by, last = index(end);
      let at = this.t;
      while (tick<last) {
        const next = +((tick+1)*grid).toFixed(6);
        go(at,next);
        at = next;
        tick++;
        trace.push(sample());
      }
      go(at,end);
      if (trace.length>span/grid+1) trace.splice(0,trace.length-span/grid-1);
      this.t = end;
    },
    /** What a visitor can change while time goes on. Anything else prepares two new bodies. */
    set(next, changed) {
      // To show hidden temperatures is no new start: the settings take over what was hidden.
      if (changed.includes("show") && next.show==="shown") Object.assign(next,{ ta:T0[0], tb:T0[1] });
      else if (changed.includes("show")) return false;
      if (changed.some(k => !["joined","link","probe","show"].includes(k))) return false;
      if (next.joined==="on" || next.probe!=="off") begin(this);
      s.joined = next.joined==="on";
      s.link = next.link;
      s.probe = next.probe;
      if (s.joined && s.since===null && s.real>0) s.since = s.real;
      if (box) box.join(s.joined);
      future = null;
      look();
      if (this.t>0) s.changed = true;
      return true;
    },
    /** Heat or cool a body by hand, by so many J. Returns whether that did anything. */
    touch({ side, by }) {
      begin(this);
      const key = keys[side], low = Math.min(s.U[side],n[side]*energy(key,coldest,dims)), high = Math.max(s.U[side],n[side]*energy(key,hottest,dims));
      let got;
      if (small) got = box.heat(side,by/unit[side],coldest,hottest)*unit[side];
      else {
        const goal = Math.min(high,Math.max(low,s.U[side]+by));
        got = goal-s.U[side];
        s.U[side] = goal;
      }
      if (!got) return false;
      T[side] = warm(side);
      if (small) { s.U[side] = n[side]*energy(key,T[side],dims); mean[side] = T[side]; }
      s.hand[side] += got;
      future = null;
      s.changed = true;
      trace[trace.length-1] = { ...sample(), t:trace.at(-1).t };
      look();
      return true;
    },
    keep() { return s.changed ? { ...this.save(true) } : undefined; },
    revive(data) {
      if (!this.load(data)) return false;
      s.changed = true;
      return true;
    },
    save(short) {
      return { t:this.t, s:JSON.parse(JSON.stringify(s)), ...(small && { mean:[...mean], box:box.save(short), ...(!short && { speeds:speeds.map(a => Array.from(a)) }) }) };
    },
    load(data) {
      future = null;
      const d = data?.s, pair = a => Array.isArray(a) && a.length===2 && a.every(Number.isFinite);
      if (!Number.isFinite(data?.t) || data.t<0 || data.t>1e9 || !d || !pair(d.U) || !pair(d.hand) || !pair(d.way) || !Array.isArray(d.seen)) return false;
      if (![d.Ut,d.q,d.taken,d.made,d.real].every(Number.isFinite) || !(d.Ut>0)) return false;
      const per = d.U.map((U,i) => U/n[i]), low = keys.map(key => energy(key,50,dims)), high = keys.map(key => energy(key,1200,dims));
      if (!per.every((u,i) => u>=low[i] && u<=high[i]) && !small) return false;
      if (!Object.hasOwn(links,d.link) || !["a","b","off"].includes(d.probe)) return false;
      if (small && (!pair(data.mean) || !box.load(data.box))) return false;
      Object.assign(s,{ ...d, U:[...d.U], hand:[...d.hand], way:[...d.way], seen:[0,1].map(i => Number.isFinite(d.seen[i]) && d.seen[i]!==null ? d.seen[i] : null), joined:!!d.joined, changed:!!d.changed });
      if (small) {
        mean = [...data.mean];
        if (data.speeds) speeds = data.speeds.map(a => Float64Array.from(a));
      }
      for (const i of [0,1]) bodies[i].T = T0[i];
      T = [warm(0),warm(1)];
      this.t = data.t;
      tick = index(data.t);
      trace = [sample()];
      return true;
    },
    frame() {
      const side = i => {
        const now = read(i), key = keys[i], d = s.U[i]-first[i];
        return { key, n:n[i], T:now, U:small ? n[i]*energy(key,now,dims) : s.U[i], gained:d, dS:n[i]*(entropy(key,now,dims)-entropy(key,T0[i],dims)), start:T0[i], seen:s.seen[i], hand:s.hand[i], ...(small && { speeds:speeds[i] }) };
      };
      const a = side(0), b = side(1), G = s.joined ? conductance(s.link) : 0, reading = s.Ut/thermometer.C;
      // The bodies that touch settle at one temperature. What stands alone stays as it is.
      const list = [{ key:keys[0], n:n[0], U:s.U[0] },{ key:keys[1], n:n[1], U:s.U[1] }];
      const at = small || s.probe==="off" ? undefined : reading;
      const eq = s.joined ? common(list,dims,at) : undefined;
      const state = { U:[...s.U], Ut:s.Ut, q:0, taken:0, made:0, joined:s.joined, link:s.link, probe:s.probe, real:s.real };
      return { t:this.t, real:s.real, lapse:lapse(), dims, small, a, b, joined:s.joined, link:s.link, G, q:s.q, taken:s.taken, made:s.made, changed:s.changed, since:s.since,
        flow:small ? undefined : G && flow(G,a.T,b.T), eq, still:s.joined && !small && Math.abs(a.T-b.T)<.05, probe:{ at:small ? "off" : s.probe, T:reading }, way:[...s.way], trace:[...trace],
        ...(small && { places:box.places(), count:box.count, wall:true, energy:box.energy }),
        /** How it goes on from here if nobody touches it: [real seconds, A, B, thermometer]. */
        ahead(until) {
          if (small || !(until>state.real)) return [];
          // One grid of times for the whole window, so that the curve stands still while time passes.
          if (!future || future.at(-1)[0]<until) {
            const long = lapse(), then = structuredClone(state), on = stepper([{ ...bodies[0], T:a.T },{ ...bodies[1], T:b.T }],dims);
            const fine = Math.max(1,Math.ceil(long/(s.probe==="off" ? long : long>1 ? 1.25 : .5))), last = until+span/4*long;
            future = [[state.real,a.T,b.T,reading]];
            while (future.at(-1)[0]<last) {
              for (let j=0;j<fine;j++) on(then,long/fine);
              const was = future.at(-1);
              future.push([was[0]+long,...[0,1].map(i => temperatureOf(keys[i],then.U[i]/n[i],dims,was[i+1])),then.Ut/thermometer.C]);
            }
          }
          return [[state.real,a.T,b.T,reading],...future.filter(([t]) => t>state.real && t<=until)];
        } };
    },
  };
}
