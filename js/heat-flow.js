// Two bodies, a link between them and a thermometer. Each body is at one temperature
// throughout, and nothing is lost to the room. Energies are in J and times in s.
import { R } from "./thermo.js";
import { substances, energy, capacity, entropy, temperatureOf, rms } from "./bodies.js";
import { atoms, kelvin } from "./atoms.js";

// A link 5 mm long and 0.1 cm² across. Its conductance is k A / L, with conductivities k in
// W/(m K) at 300 K that are taken as constant: pure copper, AISI 304 stainless steel and Pyrex
// (Çengel, property tables A-3 and A-8).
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
  const on = (s, h) => {
    const G = s.joined ? conductance(s.link) : 0, at = s.probe==="a" ? 0 : s.probe==="b" ? 1 : -1;
    const slope = (ua, ub, ut) => {
      const a = warm(0,ua), b = warm(1,ub), q = G && flow(G,a,b);
      if (at<0) return [q,0,G && making(G,a,b)];
      const from = at ? b : a, Tt = ut/thermometer.C;
      return [q,flow(thermometer.G,from,Tt),(G && making(G,a,b))+making(thermometer.G,from,Tt)];
    };
    const to = (k, f) => slope(s.U[0]-f*(k[0]+(at===0 ? k[1] : 0)),s.U[1]+f*(k[0]-(at===1 ? k[1] : 0)),s.Ut+f*k[1]);
    const k1 = slope(s.U[0],s.U[1],s.Ut), k2 = to(k1,h/2), k3 = to(k2,h/2), k4 = to(k3,h);
    const [q,p,made] = [0,1,2].map(i => h/6*(k1[i]+2*k2[i]+2*k3[i]+k4[i]));
    s.U[0] -= q+(at===0 ? p : 0);
    s.U[1] += q-(at===1 ? p : 0);
    s.Ut += p;
    s.q += q;
    s.taken += p;
    s.made += made;
  };
  // The same start gives the same numbers to the last digit.
  on.from = Ts => Ts.forEach((T,i) => { guess[i] = T; });
  return on;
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

  // Time goes on from the last sample or the last change, however it is cut into frames,
  // so that anyone gets the same numbers.
  const copy = a => ({ ...a, U:[...a.U], hand:[...a.hand], way:[...a.way], seen:[...a.seen], mark:a.mark && [...a.mark] });
  let base;
  const hold = t => { base = { t, s:copy(s), T:[...T], at:small ? box.temperature(0) : 0 }; };
  function go(to) {
    const by = to-base.t;
    if (!(by>0)) return;
    const { way:_, ...was } = base.s;
    if (small) {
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
      s.q = was.q+(base.at-box.temperature(0))*n[0]*dims/2*R;
      s.real = was.real+by;
    } else {
      Object.assign(s,copy(base.s));
      T = [...base.T];
      for (const i of [0,1]) bodies[i].T = T[i];
      step.from(T);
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
  // The state after the last thing that a visitor did. All that follows comes from it.
  const note = t => { s.mark = [s.real,...s.U,s.Ut]; hold(t); };
  note(0);
  // Nothing happens before a visitor does something, so the clock starts with that.
  function begin(sim) {
    if (s.joined || s.probe!=="off" || s.changed || !(sim.t>0)) return;
    if (small) { box.zero(); s.changed = true; }
    Object.assign(s,{ real:0, q:0 });
    sim.t = tick = 0;
    note(0);
    trace = [sample()];
  }
  return {
    t:0, end:Infinity,
    advance(by) {
      const end = this.t+by, last = index(end);
      while (tick<last) {
        const next = +((tick+1)*grid).toFixed(6);
        go(next);
        tick++;
        trace.push(sample());
        hold(next);
      }
      go(end);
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
      look();
      if (this.t>0) s.changed = true;
      note(this.t);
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
      s.changed = true;
      trace[trace.length-1] = { ...sample(), t:trace.at(-1).t };
      look();
      note(this.t);
      return true;
    },
    keep() { return s.changed ? { ...this.save(true) } : undefined; },
    revive(data) {
      if (!this.load(data)) return false;
      s.changed = true;
      return true;
    },
    save(short) {
      if (small) return { t:this.t, s:copy(s), T:[...T], mean:[...mean], box:box.save(short), ...(!short && { speeds:speeds.map(a => Array.from(a)) }) };
      return { t:this.t, from:base.t, s:{ ...copy(base.s), changed:s.changed }, T:[...base.T] };
    },
    load(data) {
      const d = data?.s, pair = a => Array.isArray(a) && a.length===2 && a.every(Number.isFinite);
      if (!Number.isFinite(data?.t) || data.t<0 || data.t>1e9 || !d || !pair(d.U) || !pair(d.hand) || !pair(d.way) || !pair(data.T) || !(Array.isArray(d.mark) && d.mark.length===4 && d.mark.every(Number.isFinite)) || !Array.isArray(d.seen)) return false;
      if (![d.Ut,d.q,d.taken,d.made,d.real].every(Number.isFinite) || !(d.Ut>0)) return false;
      const from = data.from ?? data.t, per = d.U.map((U,i) => U/n[i]), low = keys.map(key => energy(key,50,dims)), high = keys.map(key => energy(key,1200,dims));
      if (!(from>=0 && from<=data.t && data.t-from<=grid+1e-6) || !data.T.every(T => T>20 && T<3000)) return false;
      if (!per.every((u,i) => u>=low[i] && u<=high[i]) && !small) return false;
      if (!Object.hasOwn(links,d.link) || !["a","b","off"].includes(d.probe)) return false;
      if (small && (!pair(data.mean) || !box.load(data.box))) return false;
      Object.assign(s,copy({ ...d, seen:[0,1].map(i => Number.isFinite(d.seen[i]) ? d.seen[i] : null), joined:!!d.joined, changed:!!d.changed }));
      if (small) {
        mean = [...data.mean];
        if (data.speeds) speeds = data.speeds.map(a => Float64Array.from(a));
      }
      T = [...data.T];
      for (const i of [0,1]) bodies[i].T = T[i];
      T = [warm(0),warm(1)];
      hold(from);
      tick = index(data.t);
      go(data.t);
      this.t = data.t;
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
      const eq = !s.joined ? undefined : small ? box.level : common(list,dims,at);
      return { t:this.t, real:s.real, lapse:lapse(), dims, small, a, b, joined:s.joined, link:s.link, G, q:s.q, taken:s.taken, made:s.made, changed:s.changed, since:s.since,
        flow:small ? undefined : G && flow(G,a.T,b.T), eq, still:s.joined && !small && Math.abs(a.T-b.T)<.05, probe:{ at:small ? "off" : s.probe, T:reading }, way:[...s.way], mark:[...s.mark], Us:[...s.U], trace:[...trace],
        ...(small && { places:box.places(), count:box.count, total:box.energy*unit[0] }), };
    },
  };
}

let known = null;
/** How a frame goes on if nobody touches it: [real seconds, A, B, thermometer]. It is worked out once for
 *  each change by hand, on one grid of times, so that the curve stands still while time passes. */
export function onward(f, until) {
  if (f.small || !(until>f.real)) return [];
  const { a, b, dims, lapse:long, joined, link, probe } = f, keys = [a.key,b.key], now = [f.real,a.T,b.T,probe.T];
  const name = [...keys,a.n,b.n,dims,joined,link,probe.at,...f.mark].join();
  if (known?.name!==name || known.rows[0][0]>f.real) {
    // After a long time it starts from here, which gives the same.
    const [real,ua,ub,ut] = (f.real-f.mark[0])/long<4*span ? f.mark : [f.real,...f.Us,thermometer.C*probe.T];
    const bodies = [a,b].map((body,i) => ({ key:body.key, n:body.n, T:temperatureOf(body.key,[ua,ub][i]/body.n,dims,body.T) }));
    known = { name, on:stepper(bodies,dims), bodies, then:{ U:[ua,ub], Ut:ut, q:0, taken:0, made:0, joined, link, probe:probe.at }, rows:[[real,bodies[0].T,bodies[1].T,ut/thermometer.C]] };
  }
  const { rows, then, on } = known, fine = Math.max(1,Math.ceil(long/(probe.at==="off" ? long : long>1 ? 1.25 : .5)));
  while (rows.at(-1)[0]<until) {
    for (let j=0;j<fine;j++) on(then,long/fine);
    const was = rows.at(-1);
    rows.push([was[0]+long,...[0,1].map(i => temperatureOf(keys[i],then.U[i]/f[i ? "b" : "a"].n,dims,was[i+1])),then.Ut/thermometer.C]);
  }
  if (rows.length>8*span) rows.splice(0,rows.length-4*span);
  return [now,...rows.filter(([t]) => t>f.real && t<=until)];
}
