// Two bodies, a link between them and a thermometer. Each body is at one temperature
// throughout, and nothing is lost to the room. Energies are in J and times in s.
import { R } from "./thermo.js";
import { substances, energy, capacity, entropy, temperatureOf, rms, isGas, isSpins, down } from "./bodies.js";
import { atoms, kelvin, wallAtoms } from "./atoms.js";
import { boltzmann } from "./chances.js";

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
export const hottest = 1000; // how far a flame is let to heat anything but spins
/** What a hand can hold to a body. The heat is `G` times the difference between its own temperature and that
 *  of the body, so dry ice never cools anything below its own 194.7 K (NIST Chemistry WebBook). Both G are
 *  chosen for a lively picture. 0.8 W/K makes the torch one of 1.5 kW on a body at 300 K. With moving atoms,
 *  each atom under the tool gets a new speed at that temperature once in `after` seconds, on average. */
export const tools = {
  torch:{ name:"Blowtorch", T:2200, G:.8, after:4 },
  ice:{ name:"Dry ice", T:194.7, G:3, after:.8 },
};
export const sublimation = 572.6; // J that turn a gram of dry ice into gas: 25.2 kJ/mol over 44.01 g/mol
export const flips = 1; // how often in a second a spin forgets which way it was
export const perMole = 30; // atoms that stand for a mole

/** Heat in W from a body at Ta to one at Tb. */
export const flow = (G, Ta, Tb) => G*(Ta-Tb);
// Temperatures of spins go through infinity to negative ones, so there the flow is in proportion to the
// difference in 1/T. Around 300 K that is the same law.
const even = 300;
export const flowOf = (G, Ta, Tb, spins) => spins ? G*even*even*(1/Tb-1/Ta) : flow(G,Ta,Tb);
const makingOf = (G, Ta, Tb, spins) => spins ? flowOf(G,Ta,Tb,true)*(1/Tb-1/Ta) : making(G,Ta,Tb);
/** What −dU/d(1/T) is for a mole of spins, in J K. It has a limit where the temperature is infinite. */
const bulk = (key, T, d) => { const { gap } = substances[key]; return gap ? R*(gap/2/Math.cosh(gap/2/T))**2 : capacity(key,T,d)*T*T; };
/** Entropy that this flow makes, in W/K. It is never negative. */
export const making = (G, Ta, Tb) => G*(Ta-Tb)**2/(Ta*Tb);
/** The time in which the difference falls to 1/e, for constant heat capacities in J/K. */
export const settling = (G, Ca, Cb) => Ca*Cb/((Ca+Cb)*G);
/** The difference after t seconds, as long as both heat capacities are constant. */
export const difference = (G, Ca, Cb, gap, t) => gap*Math.exp(-t/settling(G,Ca,Cb));

/** The temperature that bodies { key, n, U } and C J/K at Tt share in the end. */
export function common(list, dims, probe) {
  const total = list.reduce((s,b) => s+b.U,0)+(probe ? thermometer.C*probe : 0);
  if (list.some(b => isSpins(b.key))) {
    // The energy falls all the way as 1/T grows, from the hottest below zero to the coldest above it.
    let lo = list.every(b => isSpins(b.key)) && !probe ? -.1 : 1e-5, hi = .1;
    for (let k=0;k<70;k++) {
      const x = (lo+hi)/2;
      if (list.reduce((s,b) => s+b.n*energy(b.key,1/x,dims),probe ? thermometer.C/x : 0)>total) lo = x; else hi = x;
    }
    return 2/(lo+hi);
  }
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
  const guess = bodies.map(b => b.T), spins = bodies.some(b => isSpins(b.key));
  const warm = (i, U) => guess[i] = temperatureOf(bodies[i].key,U/bodies[i].n,dims,guess[i]);
  const on = (s, h) => {
    const G = s.joined ? conductance(s.link) : 0, at = s.probe==="a" ? 0 : s.probe==="b" ? 1 : -1;
    const slope = (ua, ub, ut) => {
      const a = warm(0,ua), b = warm(1,ub), q = G && flowOf(G,a,b,spins);
      if (at<0) return [q,0,G && makingOf(G,a,b,spins)];
      const from = at ? b : a, Tt = ut/thermometer.C;
      return [q,flowOf(thermometer.G,from,Tt,spins),(G && makingOf(G,a,b,spins))+makingOf(thermometer.G,from,Tt,spins)];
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
  const dims = +params.dim, small = micro(params), keys = [params.ma,params.mb];
  // Simulated atoms are whole ones, so that both gases and the wall count energy in one unit.
  const n = [params.na,params.nb].map(n => small ? Math.max(1,Math.round(perMole*n))/perMole : n);
  // Two temperatures that nobody knows yet. One pair in three is equal.
  const pick = () => 200+10*Math.floor(66*random());
  let T0 = [params.ta,params.tb];
  if (params.show==="hidden") { const a = pick(), b = pick(); T0 = [a,random()<1/3 ? a : b]; }
  const box = small && atoms(keys.map((key,i) => ({ mass:substances[key].mass/substances.helium.mass, count:Math.round(perMole*n[i]), T:T0[i] })),dims,random);
  // The energy unit of the atoms in J, which stand for many more.
  const unit = R*kelvin/perMole;
  const first = T0.map((T,i) => n[i]*energy(keys[i],T,dims)), spins = keys.some(isSpins);
  const s = { U:[...first], Ut:thermometer.C*thermometer.start, q:0, taken:0, made:0, hand:[0,0], gone:0, pulsed:0, real:0, way:[0,0],
    joined:params.joined==="on", link:params.link, probe:params.probe, seen:[null,null], since:null, met:null, changed:false };
  const bodies = keys.map((key,i) => ({ key, n:n[i], T:T0[i] }));
  const step = stepper(bodies,dims);
  const lapse = () => small ? 1 : links[s.link].lapse;
  const warm = i => small ? box.temperature(i) : bodies[i].T = temperatureOf(keys[i],s.U[i]/n[i],dims,bodies[i].T);
  let T = T0.slice(), mean = T0.slice();
  // How often each speed was seen of late, for atoms that are simulated.
  const bins = 40, tall = 5; // up to 5 km/s
  let speeds = [new Float64Array(bins),new Float64Array(bins)];
  const metre = small && Math.sqrt(R*kelvin/(substances.helium.mass/1000)); // m/s in one unit
  // One atom of A, one of B and one of the wall, and how often each had how much energy of motion in a plane.
  const lone = { wide:2, bins:40, kept:40 };
  const ones = small && [0,box.count[0],box.count[0]+box.count[1]+Math.floor(wallAtoms(dims)/2+(dims===3 ? 3 : 0))].map(i => ({ i, seen:new Float64Array(lone.bins), sum:0, all:0 }));
  if (small && s.joined) box.join(true);
  // Some of the spins, one by one. At a steady rate each forgets what it was, and is then down with the chance that
  // the temperature gives (the heat-bath rule), so they flip more the hotter it is. `at` is when a spin last flipped.
  // With hidden temperatures they do as at 400 K, or their number would tell.
  let hidden = params.show==="hidden";
  const often = (key, T) => down(key,hidden ? 400 : T);
  const drawn = i => { const p = often(keys[i],T0[i]); return { down:Uint8Array.from({ length:Math.round(perMole*n[i]) },() => random()<p), at:new Float64Array(Math.round(perMole*n[i])).fill(-1) }; };
  const some = keys.map((key,i) => isSpins(key) ? drawn(i) : null);
  function flip(t) {
    for (const [i,one] of some.entries()) if (one) {
      const p = often(keys[i],T[i]), forgets = -Math.expm1(-flips*grid);
      for (let k=0;k<one.down.length;k++) {
        if (random()>=forgets) continue;
        const next = random()<p ? 1 : 0;
        if (next!==one.down[k]) { one.down[k] = next; one.at[k] = t+random()*grid; }
      }
    }
  }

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
  const hold = t => { base = { t, s:copy(s), T:[...T] }; };
  function go(to) {
    const by = to-base.t;
    if (!(by>0)) return;
    if (small) {
      box.run(Math.round(to/box.step),k => {
        if (k%24) return;
        const r = 24*box.step;
        for (const i of [0,1]) mean[i] += (box.temperature(i)-mean[i])*Math.min(1,r);
        for (const one of ones.slice(0,s.joined ? 3 : 2)) {
          const e = box.motion(one.i)*kelvin*boltzmann, b = Math.floor(e/lone.wide), less = 1-r/lone.kept;
          for (let b=0;b<lone.bins;b++) one.seen[b] *= less;
          if (b<lone.bins) one.seen[b] += r;
          one.sum = one.sum*less+e*r;
          one.all = one.all*less+r;
        }
        if (k%240===0) for (const i of [0,1]) {
          const fade = Math.exp(-.1/15);
          for (let b=0;b<bins;b++) speeds[i][b] *= fade;
          for (const v of box.speeds(i)) { const b = Math.floor(v*metre/1000/tall*bins); if (b<bins) speeds[i][b]++; }
        }
      });
      s.real = base.s.real+by;
    } else {
      Object.assign(s,copy(base.s));
      T = [...base.T];
      for (const i of [0,1]) bodies[i].T = T[i];
      step.from(T);
      // Fine enough for the thermometer, and for the link where it is alone.
      const long = by*lapse(), G = s.joined ? conductance(s.link) : 0;
      const quick = Math.min(s.probe==="off" ? Infinity : lapse()>1 ? .5 : .25, G ? .05*(spins ? settling(G*even*even,...[0,1].map(i => n[i]*bulk(keys[i],T[i],dims))) : settling(G,...[0,1].map(i => n[i]*capacity(keys[i],T[i],dims)))) : Infinity);
      const parts = Math.max(1,Math.ceil(long/quick-1e-9));
      for (let k=0;k<parts;k++) step(s,long/parts);
      s.real += long;
      for (const i of [0,1]) if (isGas(keys[i])) s.way[i] += flight(rms(keys[i],T[i],dims),dims)*by;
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
    if (s.joined || s.probe!=="off" || s.changed || !(sim.t>0)) return false;
    if (small) { box.zero(); s.changed = true; }
    Object.assign(s,{ real:0, q:0 });
    sim.t = tick = 0;
    for (const one of some) one?.at.fill(-1);
    note(0);
    trace = [sample()];
    return true;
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
        flip(next);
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
      hidden = next.show==="hidden";
      // Which was hotter when they were joined, as 1/T, which also orders spins that are hotter than any gas.
      // Two that began at one temperature count as even if only the thermometer came in between.
      if (next.joined==="on" && !s.joined) s.met = { a:1/T[0], b:1/T[1], even:T0[0]===T0[1] && !s.pulsed && s.hand.every(q => q===0) };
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
    /** Hold a tool to a body for `dt` seconds on the screen, or to the atoms `who` if they are simulated.
     *  `pulse` flips all spins of a side instead. Returns whether anything is different now: a tool that
     *  misses every atom has still used up chances, and may have started the clock. */
    touch({ tool, side, who, dt, pulse }) {
      if (pulse!==undefined ? !isSpins(keys[pulse]) : small ? !who?.length : !(side===0 || side===1)) return false;
      const began = begin(this);
      const got = [0,0];
      if (pulse!==undefined) {
        got[pulse] = n[pulse]*R*substances[keys[pulse]].gap-2*s.U[pulse];
        s.pulsed += got[pulse];
        const one = some[pulse];
        for (let k=0;k<one.down.length;k++) { one.down[k] ^= 1; one.at[k] = this.t; }
      } else {
        const { T:Tt, G, after } = tools[tool];
        if (small) box.strike(who,Tt,1-Math.exp(-dt/after),hottest).forEach((e,i) => { got[i] = e*unit; });
        else {
          const key = keys[side], now = T[side];
          if (isSpins(key)) {
            // What takes in heat changes much with the temperature, so go in small steps, and never past that of the tool.
            const goal = n[side]*energy(key,Tt,dims), most = Math.sign(goal-s.U[side]), steps = Math.min(200,Math.ceil(20*dt));
            let U = s.U[side];
            for (let k=0;k<steps;k++) {
              const at = temperatureOf(key,U/n[side]), C = n[side]*bulk(key,at,dims);
              U += C*(1/at-1/Tt)*-Math.expm1(-G*even*even*dt/steps/C);
              if ((goal-U)*most<=0) { U = goal; break; }
            }
            got[side] = U-s.U[side];
          }
          else {
            const C = n[side]*capacity(key,now,dims), most = Math.max(s.U[side],n[side]*energy(key,hottest,dims));
            got[side] = Math.min(most-s.U[side],C*(Tt-now)*-Math.expm1(-G*dt/C));
          }
        }
        if (tool==="ice") s.gone += Math.max(0,-got[0]-got[1])/sublimation;
      }
      for (const i of [0,1]) {
        if (!got[i]) continue;
        if (!small) s.U[i] += got[i];
        T[i] = warm(i);
        if (small) { s.U[i] = n[i]*energy(keys[i],T[i],dims); mean[i] += got[i]/(n[i]*dims/2*R); }
        if (pulse===undefined) s.hand[i] += got[i];
        // What was measured before no longer holds.
        if (!s.joined) s.seen[i] = null;
      }
      s.changed = true;
      trace[trace.length-1] = { ...sample(), t:trace.at(-1).t };
      look();
      note(this.t);
      return began || !!small || got.some(Boolean);
    },
    keep() { return s.changed ? { ...this.save(true) } : undefined; },
    revive(data) {
      if (!this.load(data)) return false;
      s.changed = true;
      return true;
    },
    save(short) {
      if (small) return { t:this.t, s:copy(s), T:[...T], mean:[...mean], box:box.save(short), ...(!short && { speeds:speeds.map(a => Array.from(a)), ones:ones.map(({ seen, sum, all }) => ({ seen:Array.from(seen), sum, all })) }) };
      return { t:this.t, from:base.t, s:{ ...copy(base.s), changed:s.changed }, T:[...base.T],
        ...(spins && { some:some.map(one => one && one.down.join("")), ...(!short && { at:some.map(one => one && Array.from(one.at)) }) }) };
    },
    load(data) {
      const d = data?.s, pair = a => Array.isArray(a) && a.length===2 && a.every(Number.isFinite);
      if (!Number.isFinite(data?.t) || data.t<0 || data.t>1e9 || !d || !pair(d.U) || !pair(d.hand) || !pair(d.way) || !(Array.isArray(data.T) && data.T.length===2) || !(Array.isArray(d.mark) && d.mark.length===4 && d.mark.every(Number.isFinite)) || !Array.isArray(d.seen)) return false;
      if (![d.Ut,d.q,d.taken,d.made,d.real].every(Number.isFinite) || !(d.Ut>0)) return false;
      const from = data.from ?? data.t, per = d.U.map((U,i) => U/n[i]), low = keys.map(key => isSpins(key) ? 0 : energy(key,50,dims)), high = keys.map(key => isSpins(key) ? R*substances[key].gap : energy(key,spins ? 9000 : 1200,dims));
      if (!(from>=0 && from<=data.t && data.t-from<=grid+1e-6) || !data.T.every((T,i) => isSpins(keys[i]) || T>20 && T<9000)) return false;
      if (!per.every((u,i) => u>=low[i] && u<=high[i]) && !small) return false;
      if (!Object.hasOwn(links,d.link) || !["a","b","off"].includes(d.probe)) return false;
      if (small && (!pair(data.mean) || !box.load(data.box))) return false;
      Object.assign(s,copy({ ...d, seen:[0,1].map(i => Number.isFinite(d.seen[i]) ? d.seen[i] : null), joined:!!d.joined, changed:!!d.changed, gone:d.gone>0 ? d.gone : 0, met:[d.met?.a,d.met?.b].every(Number.isFinite) ? { a:d.met.a, b:d.met.b, even:!!d.met.even } : null, pulsed:Number.isFinite(d.pulsed) ? d.pulsed : 0 }));
      if (small) {
        mean = [...data.mean];
        if (data.speeds) speeds = data.speeds.map(a => Float64Array.from(a));
        data.ones?.forEach(({ seen, sum, all },k) => Object.assign(ones[k],{ seen:Float64Array.from(seen), sum, all }));
      }
      for (const [i,one] of some.entries()) if (one) {
        const text = data.some?.[i], at = data.at?.[i];
        if (typeof text==="string" && text.length===one.down.length && /^[01]*$/.test(text)) one.down.set([...text].map(Number));
        if (Array.isArray(at) && at.length===one.at.length && at.every(Number.isFinite)) one.at.set(at); else one.at.fill(-1);
      }
      T = data.T.map((T,i) => isSpins(keys[i]) ? temperatureOf(keys[i],s.U[i]/n[i]) : T);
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
        // With atoms all numbers come from the smoothed temperature, so that they add up.
        const now = read(i), key = keys[i], U = small ? n[i]*energy(key,now,dims) : s.U[i];
        return { key, n:n[i], T:now, U, gained:U-first[i], dS:n[i]*(entropy(key,now,dims)-entropy(key,T0[i],dims)), start:T0[i], seen:s.seen[i], hand:s.hand[i], ...(small && { speeds:speeds[i] }), ...(some[i] && { spins:{ down:Uint8Array.from(some[i].down), at:Float64Array.from(some[i].at) } }) };
      };
      const a = side(0), b = side(1), G = s.joined ? conductance(s.link) : 0, reading = s.Ut/thermometer.C;
      // The bodies that touch settle at one temperature. What stands alone stays as it is.
      const list = [{ key:keys[0], n:n[0], U:s.U[0] },{ key:keys[1], n:n[1], U:s.U[1] }];
      const at = small || s.probe==="off" ? undefined : reading;
      const eq = !s.joined ? undefined : small ? box.level : common(list,dims,at);
      return { t:this.t, real:s.real, lapse:lapse(), dims, small, a, b, joined:s.joined, link:s.link, G, q:small ? s.hand[0]-a.gained : s.q, met:s.met ?? { a:1/T0[0], b:1/T0[1], even:T0[0]===T0[1] }, taken:s.taken, made:s.made, changed:s.changed, since:s.since,
        spins, gone:s.gone, pulsed:s.pulsed, flow:small ? undefined : G && flowOf(G,a.T,b.T,spins), eq, still:s.joined && !small && (spins ? Math.abs(1/a.T-1/b.T)<5e-7 : Math.abs(a.T-b.T)<.05), probe:{ at:small ? "off" : s.probe, T:reading }, way:[...s.way], mark:[...s.mark], Us:[...s.U], trace:[...trace],
        ...(small && { places:box.places(), count:box.count, total:box.energy*unit, lone:{ ...lone, ones } }), };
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
  const { rows, then, on } = known, fine = f.spins ? Math.max(20,probe.at==="off" ? 0 : Math.ceil(10*long)) : Math.max(1,Math.ceil(long/(probe.at==="off" ? long : long>1 ? 1.25 : .5)));
  while (rows.at(-1)[0]<until) {
    for (let j=0;j<fine;j++) on(then,long/fine);
    const was = rows.at(-1);
    rows.push([was[0]+long,...[0,1].map(i => temperatureOf(keys[i],then.U[i]/f[i ? "b" : "a"].n,dims,was[i+1])),then.Ut/thermometer.C]);
  }
  if (rows.length>8*span) rows.splice(0,rows.length-4*span);
  return [now,...rows.filter(([t]) => t>f.real && t<=until)];
}
