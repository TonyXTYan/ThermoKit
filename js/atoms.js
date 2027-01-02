// Two gases on either side of a shared wall of atoms on springs. All of them are points
// that push each other away when they come close, so heat crosses the wall only when an
// atom of a gas hits an atom of the wall, and that one later hits an atom of the other gas.
//
// Units: the side of a box, the mass of a helium atom and k_B times 300 K. Helium at 300 K
// then has a mean square speed of 1 along each axis, and the unit of time is the time in
// which it crosses a box at that speed. Box A goes from x = 0 to 1, box B from 1 to 2.
export const kelvin = 300;
const step = 1/2400;           // of the unit of time
const edge = .02;              // the other walls turn an atom round at this distance
const stiff = 5e4;             // of every contact: overlapping by s takes the energy stiff s³/3
const wallMass = 3.2, spring = 1500; // between helium and argon, so that it passes on energy from either
const skin = .05;
const layout = { 2:{ rows:10, gas:.04, wall:.12 }, 3:{ rows:6, gas:.08, wall:.2 } };
export const wallAtoms = dims => layout[dims].rows**(dims-1);

/** `gases` are two of { mass, count, T }, with the mass in helium atoms and T in kelvin. */
export function atoms(gases, dims, random) {
  const { rows, gas:size, wall:reach } = layout[dims], [first,second] = gases.map(g => g.count), n = first+second, w = rows**(dims-1), all = n+w;
  const mass = Float64Array.from({length:all},(_,i) => i<first ? gases[0].mass : i<n ? gases[1].mass : wallMass);
  const at = new Float64Array(dims*all), v = new Float64Array(dims*all), force = new Float64Array(dims*all), home = new Float64Array(dims*w);
  const normal = () => Math.sqrt(-2*Math.log1p(-random()))*Math.cos(2*Math.PI*random());
  const of = [[0,first],[first,n]];
  let steps = 0, joined = false, pairs = [], marks = new Float64Array(dims*n), potential = 0;

  // The atoms of a gas start far enough from each other, and with exactly the energy of their temperature.
  for (const [side,[from,to]] of of.entries()) {
    for (let i=from;i<to;i++) for (let tries=0;;tries++) {
      const clear = reach+.01, x = edge+(1-edge-clear)*random();
      const p = [side ? 2-x : x,...Array.from({length:dims-1},() => edge+(1-2*edge)*random())];
      let free = true;
      for (let j=from;free && j<i;j++) { let r = 0; for (let k=0;k<dims;k++) r += (at[dims*j+k]-p[k])**2; free = r>size*size; }
      if (free || tries>2000) { at.set(p,dims*i); break; }
    }
    for (let i=from;i<to;i++) for (let k=0;k<dims;k++) v[dims*i+k] = normal();
    scale(from,to,gases[side].T/kelvin*dims/2*(to-from));
  }
  for (let i=0;i<w;i++) {
    home[dims*i] = 1;
    home[dims*i+1] = (i%rows+.5)/rows;
    if (dims===3) home[dims*i+2] = (Math.floor(i/rows)+.5)/rows;
  }
  at.set(home,dims*n);

  function kinetic(from, to) {
    let sum = 0;
    for (let i=from;i<to;i++) { let s = 0; for (let k=0;k<dims;k++) s += v[dims*i+k]**2; sum += mass[i]*s; }
    return sum/2;
  }
  function scale(from, to, energy) {
    const now = kinetic(from,to), by = now>0 ? Math.sqrt(energy/now) : 0;
    for (let i=dims*from;i<dims*to;i++) v[i] *= by;
  }
  // Pairs of one gas that could meet before an atom has gone half the skin.
  function neighbours() {
    pairs = [];
    const far = (size+skin)**2;
    for (const [from,to] of of) for (let i=from;i<to;i++) for (let j=i+1;j<to;j++) {
      const a = at[dims*i]-at[dims*j];
      if (a*a>=far) continue;
      let r = a*a;
      for (let k=1;k<dims;k++) r += (at[dims*i+k]-at[dims*j+k])**2;
      if (r<far) pairs.push(i,j);
    }
    marks.set(at.subarray(0,dims*n));
  }
  function moved() {
    const far = (skin/2)**2;
    for (let i=0;i<n;i++) { let r = 0; for (let k=0;k<dims;k++) r += (at[dims*i+k]-marks[dims*i+k])**2; if (r>far) return true; }
    return false;
  }
  function push(i, j, near) {
    let r = 0;
    for (let k=0;k<dims;k++) r += (at[dims*i+k]-at[dims*j+k])**2;
    if (r>=near*near || r===0) return;
    r = Math.sqrt(r);
    const f = stiff*(near-r)**2/r;
    potential += stiff*(near-r)**3/3;
    for (let k=0;k<dims;k++) { const d = f*(at[dims*i+k]-at[dims*j+k]); force[dims*i+k] += d; force[dims*j+k] -= d; }
  }
  function forces() {
    force.fill(0);
    potential = 0;
    for (let p=0;p<pairs.length;p+=2) push(pairs[p],pairs[p+1],size);
    const close = reach+(joined ? .12 : 0), wide = Math.ceil(close*rows);
    for (let i=0;i<n;i++) {
      if (Math.abs(at[dims*i]-1)>=close) continue;
      const row = Math.floor(at[dims*i+1]*rows), deep = dims===3 ? Math.floor(at[dims*i+2]*rows) : 0;
      for (let a=Math.max(0,row-wide);a<=Math.min(rows-1,row+wide);a++) {
        if (dims===2) push(i,n+a,reach);
        else for (let b=Math.max(0,deep-wide);b<=Math.min(rows-1,deep+wide);b++) push(i,n+a+rows*b,reach);
      }
    }
    if (joined) for (let i=0;i<dims*w;i++) {
      const d = at[dims*n+i]-home[i];
      force[dims*n+i] -= spring*d;
      potential += spring*d*d/2;
    }
  }
  // Velocity Verlet, which keeps the energy within a narrow band for ever.
  function one() {
    const moving = joined ? all : n;
    for (let i=0;i<moving;i++) for (let k=0;k<dims;k++) {
      const c = dims*i+k;
      v[c] += force[c]/mass[i]*step/2;
      at[c] += v[c]*step;
      if (i>=n) continue;
      const lo = k ? edge : i<first ? edge : 1, hi = k ? 1-edge : i<first ? 1 : 2-edge;
      if (at[c]<lo) { at[c] = 2*lo-at[c]; v[c] = Math.abs(v[c]); }
      else if (at[c]>hi) { at[c] = 2*hi-at[c]; v[c] = -Math.abs(v[c]); }
    }
    if (moved()) neighbours();
    forces();
    for (let i=0;i<moving;i++) for (let k=0;k<dims;k++) v[dims*i+k] += force[dims*i+k]/mass[i]*step/2;
    steps++;
  }
  neighbours();
  forces();
  return {
    step, dims, count:[first,second], mass,
    /** To this many steps from the start. `each` is called after every step. */
    run(to, each) { while (steps<to) { one(); each?.(steps); } },
    get steps() { return steps; },
    /** The steps count from here on. */
    zero() { steps = 0; },
    /** The mean kinetic energy of the atoms of a gas as a temperature, in kelvin. */
    temperature(side) { const [from,to] = of[side]; return kelvin*2*kinetic(from,to)/(dims*(to-from)); },
    /** Everything that is conserved while nobody touches it, in k_B times 300 K. */
    get energy() { return kinetic(0,n)+(joined ? kinetic(n,all) : 0)+potential; },
    /** The temperature at which everything that moves has its share of the energy. An atom of the wall has two shares, for its speed and for its springs. */
    get level() { return kelvin*2*this.energy/(dims*(n+(joined ? 2*w : 0))); },
    get joined() { return joined; },
    /** Let go of the atoms of the wall, or hold them. They start with the energy that the two gases will share. */
    join(on) {
      if (on===joined) return;
      at.set(home,dims*n);
      v.fill(0,dims*n);
      if (on) {
        for (let i=dims*n;i<dims*all;i++) v[i] = normal();
        scale(n,all,w*dims*2*kinetic(0,n)/(dims*n));
      }
      joined = on;
      forces();
    },
    /** Each of the gas atoms `who` gets a new speed at T kelvin with this chance, as if it had met an atom of
     *  something at that temperature. A gas that is at `most` or above takes no more heat. Returns what each gas got. */
    strike(who, T, chance, most = Infinity) {
      const got = [0,0], full = of.map(([from,to],side) => T>this.temperature(side) && this.temperature(side)>=most);
      for (const i of who) {
        const side = i<first ? 0 : 1;
        if (!(i>=0 && i<n) || full[side] || random()>=chance) continue;
        const was = kinetic(i,i+1), wide = Math.sqrt(T/kelvin/mass[i]);
        for (let k=0;k<dims;k++) v[dims*i+k] = wide*normal();
        got[side] += kinetic(i,i+1)-was;
      }
      return got;
    },
    /** The energy of one atom's motion in a plane, in k_B times 300 K. On average it is its temperature. */
    motion:i => mass[i]*(v[dims*i]**2+v[dims*i+1]**2)/2,
    /** Where everything is: the two gases first, then the wall. */
    places:() => at,
    speeds(side) { const [from,to] = of[side]; return Array.from({length:to-from},(_,i) => Math.hypot(...v.subarray(dims*(from+i),dims*(from+i+1)))); },
    // Nine figures are enough to go on from, and keep a link short.
    save:(short) => ({ steps, joined, at:Array.from(at,x => short ? +x.toFixed(6) : x), v:Array.from(v,x => short ? +x.toPrecision(7) : x), ...(!short && { marks:Array.from(marks) }) }),
    load(data) {
      const list = a => Array.isArray(a) && a.length===dims*all && a.every(x => Number.isFinite(x) && Math.abs(x)<1e3);
      if (!Number.isSafeInteger(data?.steps) || data.steps<0 || !list(data.at) || !list(data.v)) return false;
      if (!data.at.every((x,c) => x>=-.5 && x<=(c%dims ? 1.5 : 2.5))) return false;
      ({ steps } = data);
      joined = !!data.joined;
      at.set(data.at);
      v.set(data.v);
      neighbours();
      forces();
      return true;
    },
  };
}
