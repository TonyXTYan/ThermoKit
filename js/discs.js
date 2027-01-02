// Hard discs with an optional square-well attraction, moved from one event to
// the next. Nothing is integrated in small steps, so the energy is exact up to
// rounding. The box is one wide and half as high. Each disc has unit mass and
// energies are in units of kB times the initial temperature.
//
// Predictions use only the state stored at the last collision of each disc.
// Replaying from a saved state therefore gives the same collisions bit for bit.

export const filled = .05;   // the fraction of the box that the discs cover
export const reach = 1.5;    // the width of the well in disc diameters
const height = .5;
export const diameter = count => Math.sqrt(4*filled*height/(Math.PI*count));

// Free energy of hard discs above the ideal gas, per disc in kB T. It integrates
// Z = (1+η²/8)/(1−η)² (Henderson, Mol. Phys. 30, 971, 1975) from zero density.
export const excess = eta => 9/8*eta/(1-eta)-7/8*Math.log1p(-eta);

// Second virial coefficient of the pair potential over the disc diameter squared.
export const secondVirial = (well,range=reach) => Math.PI/2*(1-(range*range-1)*Math.expm1(well));
// Mean potential energy per disc in kB T to second virial order, at area fraction
// eta and a well of depth `well` in kB T.
export const bondEnergy = (eta,well,range=reach) => -2*eta*(range*range-1)*well*Math.exp(well);

/** u runs along the box from 0 to 1, y up to 1/2. `cut` confines the first `na` discs to its left and the others to its right. */
export function discs({count,na,cut,well},random) {
  const d = diameter(count), d2 = d*d, R = well>0 ? reach*d : d, R2 = R*R, jump = 4*well;
  const x = new Float64Array(count), y = new Float64Array(count), vx = new Float64Array(count), vy = new Float64Array(count);
  const since = new Float64Array(count), stamp = new Uint32Array(count);
  const side = Math.max(1.01*R,Math.sqrt(2*height/count));
  const nx = Math.max(1,Math.floor(1/side)), ny = Math.max(1,Math.floor(height/side));
  const column = new Int32Array(count), row = new Int32Array(count);
  const head = new Int32Array(nx*ny), next = new Int32Array(count), prev = new Int32Array(count);
  const bonds = new Set();
  let walls = cut, energy0 = 1;

  // A binary heap with the next event of each disc. An event is out of date
  // once either disc has collided since.
  let size = 0, room = 4*count+64;
  let when = new Float64Array(room), one = new Int32Array(room), two = new Int32Array(room), s1 = new Uint32Array(room), s2 = new Uint32Array(room);
  function push(t,i,j) {
    if (size===room) {
      room *= 2;
      const grow = old => { const a = new old.constructor(room); a.set(old); return a; };
      when = grow(when); one = grow(one); two = grow(two); s1 = grow(s1); s2 = grow(s2);
    }
    let k = size++;
    while (k) {
      const up = (k-1)>>1;
      if (when[up]<=t) break;
      when[k] = when[up]; one[k] = one[up]; two[k] = two[up]; s1[k] = s1[up]; s2[k] = s2[up];
      k = up;
    }
    when[k] = t; one[k] = i; two[k] = j; s1[k] = stamp[i]; s2[k] = j<0 ? 0 : stamp[j];
  }
  function pop() {
    const last = --size, t = when[last];
    let k = 0;
    for (;;) {
      let c = 2*k+1;
      if (c>=last) break;
      if (c+1<last && when[c+1]<when[c]) c++;
      if (when[c]>=t) break;
      when[k] = when[c]; one[k] = one[c]; two[k] = two[c]; s1[k] = s1[c]; s2[k] = s2[c];
      k = c;
    }
    when[k] = t; one[k] = one[last]; two[k] = two[last]; s1[k] = s1[last]; s2[k] = s2[last];
  }

  const key = (i,j) => i<j ? i*count+j : j*count+i;
  function enter(i) {
    const c = row[i]*nx+column[i], h = head[c];
    prev[i] = -1; next[i] = h;
    if (h>=0) prev[h] = i;
    head[c] = i;
  }
  function leave(i) {
    if (prev[i]>=0) next[prev[i]] = next[i];
    else head[row[i]*nx+column[i]] = next[i];
    if (next[i]>=0) prev[next[i]] = prev[i];
  }
  const clampCell = (v,n) => Math.max(0,Math.min(n-1,Math.floor(v*n)));

  function meeting(a,b) {
    const i = a<b ? a : b, j = a<b ? b : a;
    const t = Math.max(since[i],since[j]);
    const wx = vx[j]-vx[i], wy = vy[j]-vy[i];
    const dx = x[j]+vx[j]*(t-since[j])-x[i]-vx[i]*(t-since[i]), dy = y[j]+vy[j]*(t-since[j])-y[i]-vy[i]*(t-since[i]);
    const rv = dx*wx+dy*wy, rr = dx*dx+dy*dy;
    // Only right at the edge does the distance leave any doubt.
    const inside = well>0 && (rr<R2*(1-1e-9) || rr<R2*(1+1e-9) && bonds.has(i*count+j));
    if (rv>=0 && !inside) return Infinity;
    const vv = wx*wx+wy*wy;
    if (rv<0) {
      const hit = rv*rv-vv*(rr-(inside ? d2 : R2));
      if (hit>=0) return t+Math.max(0,(-rv-Math.sqrt(hit))/vv);
      if (!inside) return Infinity;
    }
    return t+Math.max(0,(-rv+Math.sqrt(Math.max(0,rv*rv-vv*(rr-R2))))/vv);
  }
  // The next event of disc i: another disc, a wall or the edge of its cell.
  // Stored states do not change at a cell edge.
  function find(i) {
    const lo = walls!==null && i>=na ? walls : 0, hi = walls!==null && i<na ? walls : 1;
    let tx = Infinity, ty = Infinity;
    if (vx[i]>0) tx = Math.min((hi-x[i])/vx[i],column[i]<nx-1 ? ((column[i]+1)/nx-x[i])/vx[i] : Infinity);
    else if (vx[i]<0) tx = Math.min((lo-x[i])/vx[i],column[i]>0 ? (column[i]/nx-x[i])/vx[i] : Infinity);
    if (vy[i]>0) ty = ((row[i]+1)*height/ny-y[i])/vy[i];
    else if (vy[i]<0) ty = (row[i]*height/ny-y[i])/vy[i];
    let best = Math.min(tx,ty), what = -1;
    if (tx<=ty) {
      const wall = vx[i]>0 ? hi : lo, edge = (column[i]+(vx[i]>0 ? 1 : 0))/nx;
      const hit = vx[i]>0 ? wall<=edge || column[i]===nx-1 : wall>=edge || column[i]===0;
      what = hit ? -1 : -2;
    } else what = (vy[i]>0 ? row[i]===ny-1 : row[i]===0) ? -3 : -4;
    best += since[i];
    const r1 = Math.min(ny-1,row[i]+1), c1 = Math.min(nx-1,column[i]+1);
    for (let r=Math.max(0,row[i]-1);r<=r1;r++) for (let c=Math.max(0,column[i]-1);c<=c1;c++) {
      for (let j=head[r*nx+c];j>=0;j=next[j]) if (j!==i) {
        const t = meeting(i,j);
        if (t<best) { best = t; what = j; }
      }
    }
    push(best,i,what);
  }
  function move(i,t) {
    x[i] += vx[i]*(t-since[i]);
    y[i] += vy[i]*(t-since[i]);
    since[i] = t;
    stamp[i]++;
  }
  function collide(i,j,t) {
    move(i,t); move(j,t);
    let dx = x[j]-x[i], dy = y[j]-y[i];
    const r = Math.hypot(dx,dy);
    dx /= r; dy /= r;
    const v = (vx[j]-vx[i])*dx+(vy[j]-vy[i])*dy;
    let after = -v;
    if (well>0) {
      const k = key(i,j);
      if (!bonds.has(k)) { bonds.add(k); after = -Math.sqrt(v*v+jump); }
      // Within the well, a pair is at the core or at the outer edge.
      else if (v>0 && v*v>jump) { bonds.delete(k); after = Math.sqrt(v*v-jump); }
    }
    const half = (after-v)/2;
    vx[j] += half*dx; vy[j] += half*dy; vx[i] -= half*dx; vy[i] -= half*dy;
    find(i); find(j);
  }
  function plan(t) {
    size = 0;
    head.fill(-1);
    for (let i=0;i<count;i++) {
      column[i] = clampCell(x[i]+vx[i]*(t-since[i]),nx);
      row[i] = clampCell((y[i]+vy[i]*(t-since[i]))/height,ny);
      enter(i);
    }
    for (let i=0;i<count;i++) find(i);
  }
  function run(end) {
    while (size && when[0]<=end) {
      const t = when[0], i = one[0], j = two[0];
      const mine = s1[0]===stamp[i], current = mine && (j<0 || s2[0]===stamp[j]);
      pop();
      if (!current) { if (mine) find(i); }
      else if (j>=0) collide(i,j,t);
      else if (j===-1 || j===-3) {
        move(i,t);
        if (j===-1) vx[i] = -vx[i];
        else vy[i] = -vy[i];
        find(i);
      } else {
        leave(i);
        if (j===-2) column[i] += vx[i]>0 ? 1 : -1;
        else row[i] += vy[i]>0 ? 1 : -1;
        enter(i);
        find(i);
      }
    }
  }
  const kinetic = () => { let e = 0; for (let i=0;i<count;i++) e += vx[i]*vx[i]+vy[i]*vy[i]; return e/(2*count); };
  const settleAt = t => {
    for (let i=0;i<count;i++) {
      x[i] += vx[i]*(t-since[i]); y[i] += vy[i]*(t-since[i]);
      since[i] = 0;
    }
  };

  // Place the discs at random without overlap, each on its own side.
  head.fill(-1);
  for (let i=0;i<count;i++) {
    const a = i<na, speed = Math.sqrt(-2*Math.log1p(-random())), angle = 2*Math.PI*random();
    vx[i] = speed*Math.cos(angle); vy[i] = speed*Math.sin(angle);
    for (let clear=false;!clear;) {
      x[i] = a ? random()*cut : cut+random()*(1-cut);
      y[i] = random()*height;
      column[i] = clampCell(x[i],nx); row[i] = clampCell(y[i]/height,ny);
      clear = true;
      for (let r=Math.max(0,row[i]-1);clear && r<=Math.min(ny-1,row[i]+1);r++) for (let c=Math.max(0,column[i]-1);clear && c<=Math.min(nx-1,column[i]+1);c++) {
        for (let j=head[r*nx+c];j>=0;j=next[j]) {
          const rr = (x[i]-x[j])**2+(y[i]-y[j])**2;
          if (rr<d2) { clear = false; break; }
        }
      }
    }
    enter(i);
  }
  if (well>0) for (let i=0;i<count;i++) for (let r=Math.max(0,row[i]-1);r<=Math.min(ny-1,row[i]+1);r++) for (let c=Math.max(0,column[i]-1);c<=Math.min(nx-1,column[i]+1);c++) {
    for (let j=head[r*nx+c];j>=0;j=next[j]) if (j>i && (x[i]-x[j])**2+(y[i]-y[j])**2<R2) bonds.add(i*count+j);
  }
  // Let each side settle behind its wall, for some ten collisions a disc. Bonds
  // release energy, so bring the temperature back to where it began each time.
  const start = kinetic(), rounds = well>0 ? 4 : 1, rest = 10/(2*Math.sqrt(Math.PI)*count/height*d)*(na===count ? cut : 1);
  for (let k=0;k<rounds;k++) {
    plan(0);
    run(rest);
    settleAt(rest);
    if (well>0) {
      const scale = Math.sqrt(start/kinetic());
      for (let i=0;i<count;i++) { vx[i] *= scale; vy[i] *= scale; }
    }
  }
  energy0 = start;
  walls = null;
  plan(0);

  return {
    d, run,
    get warming() { return kinetic()/energy0-1; },
    get energy() { return kinetic()-well*bonds.size/count; },
    u:(i,t) => Math.max(0,Math.min(1,x[i]+vx[i]*(t-since[i]))),
    v:(i,t) => Math.max(0,Math.min(1,(y[i]+vy[i]*(t-since[i]))/height)),
    save:() => ({state:[x,y,vx,vy,since].map(a=>Array.from(a)),bonds:[...bonds]}),
    load(data,t) {
      const {state,bonds:held} = data ?? {};
      if (!Array.isArray(state) || state.length!==5 || !Array.isArray(held) || held.length>count*20) return false;
      if (!state.every(a=>Array.isArray(a) && a.length===count && a.every(Number.isFinite))) return false;
      if (!state[0].every(v=>v>-1e-6 && v<1+1e-6) || !state[1].every(v=>v>-1e-6 && v<height+1e-6)
        || !state[2].every(v=>Math.abs(v)<1e3) || !state[3].every(v=>Math.abs(v)<1e3)
        || !state[4].every(v=>v>=0 && v<=t+1e-6)) return false;
      if (!held.every(k=>Number.isSafeInteger(k) && k>=0 && k<count*count && Math.floor(k/count)<k%count)) return false;
      [x,y,vx,vy,since].forEach((a,i)=>a.set(state[i]));
      bonds.clear();
      for (const k of held) bonds.add(k);
      stamp.fill(0);
      plan(t);
      return true;
    },
  };
}
