import { rustDiscs } from "./motion.js";
import { factor, shift } from "./touch.js";

// Hard discs with an optional square-well attraction, moved from one event to
// the next. Nothing is integrated in small steps, so the energy is exact up to
// rounding. The box is one wide and half as high. In three dimensions it is also
// half as deep and the discs are spheres. Each has unit mass, and energies are in
// units of kB times the initial temperature.
//
// Predictions use only the state stored at the last collision of each disc.
// Replaying from a saved state therefore gives the same collisions bit for bit.
//
// The engine below is also in Rust, in rust/motion/src/discs.rs. Both use only
// operations with one correct rounding, in the same order, so their results are
// identical. Change them together. In two dimensions z and its velocity stay 0.

export const filled = .05;   // the usual fraction of the box that the discs or spheres fill
export const reach = 1.5;    // the width of the well in disc diameters
const height = .5;
export const diameter = (count,dims=2,fill=filled) => dims===3 ? Math.cbrt(6*fill*height*height/(Math.PI*count)) : Math.sqrt(4*fill*height/(Math.PI*count));

// Free energy of hard discs above the ideal gas, per disc in kB T. It integrates
// Z = (1+η²/8)/(1−η)² (Henderson, Mol. Phys. 30, 971, 1975) from zero density.
// For spheres, from Z = (1+η+η²−η³)/(1−η)³ (Carnahan and Starling, J. Chem. Phys. 51, 635, 1969).
export const excess = (eta,dims=2) => dims===3 ? eta*(4-3*eta)/(1-eta)**2 : 9/8*eta/(1-eta)-7/8*Math.log1p(-eta);

// Second virial coefficient of the pair potential over the disc diameter squared, or the
// sphere diameter cubed.
export const secondVirial = (well,range=reach,dims=2) => (dims===3 ? 2/3 : 1/2)*Math.PI*(1-(range**dims-1)*Math.expm1(well));
// Mean potential energy per disc in kB T to second virial order, at area fraction
// eta and a well of depth `well` in kB T.
export const bondEnergy = (eta,well,range=reach,dims=2) => -(dims===3 ? 4 : 2)*eta*(range**dims-1)*well*Math.exp(well);
/** How much more often discs meet than at low density, from the same equations of state. */
export const contact = (eta,dims=2) => dims===3 ? (1-eta/2)/(1-eta)**3 : (1-7*eta/16)/(1-eta)**2;
/** Collisions of one disc in a crossing time at low density. */
export const meetings = (count,d,dims=2) => dims===3 ? 4*Math.sqrt(Math.PI)*count/(height*height)*d*d : 2*Math.sqrt(Math.PI)*count/height*d;

const clampCell = (v,n) => Math.max(0,Math.min(n-1,Math.floor(v*n)));
// Cells of about two discs each, and no narrower than the reach of a pair. A gas
// that starts in a share of the box is crowded at first and sparse later.
function grid(count,least,dims,share=1) {
  const side = Math.max(1.01*least,dims===3 ? Math.cbrt(2*share*height*height/count) : Math.sqrt(2*share*height/count));
  const across = Math.max(1,Math.floor(height/side));
  return [Math.max(1,Math.floor(1/side)),across,dims===3 ? across : 1];
}
function* near(at,n) { for (let k=Math.max(0,at-1);k<=Math.min(n-1,at+1);k++) yield k; }

// The surface of a disc stops at the partition, so that no two overlap when it is
// lifted. Nothing is behind it in an expansion into vacuum, and there, as at the
// outer walls, it stops the centres.
const wall = ({count,na,d}) => na>0 && na<count ? d/2 : 0;

// Place the discs at random without overlap, each on its own side. A crowded start
// can leave no room for the last ones, and then the whole of it is drawn again.
export function place({count,na,cut,d,dims},random) {
  const gap = wall({count,na,d});
  const [x,y,vx,vy,,z,vz] = Array.from({length:7},()=>new Float64Array(count));
  const [nx,ny,nz] = grid(count,d,dims), d2 = d*d;
  let cells = Array.from({length:nx*ny*nz},()=>[]), tries = 0;
  const free = (i,column,row,layer) => {
    for (const l of near(layer,nz)) for (const r of near(row,ny)) for (const c of near(column,nx)) {
      for (const j of cells[(l*ny+r)*nx+c]) if ((x[i]-x[j])**2+(y[i]-y[j])**2+(z[i]-z[j])**2<d2) return false;
    }
    return true;
  };
  for (let i=0;i<count;i++) {
    const speed = Math.sqrt(-2*Math.log1p(-random())), angle = 2*Math.PI*random();
    vx[i] = speed*Math.cos(angle); vy[i] = speed*Math.sin(angle);
    if (dims===3) vz[i] = Math.sqrt(-2*Math.log1p(-random()))*Math.cos(2*Math.PI*random());
    for (;;) {
      x[i] = i<na ? random()*(cut-gap) : cut+gap+random()*(1-cut-gap);
      y[i] = random()*height;
      if (dims===3) z[i] = random()*height;
      const column = clampCell(x[i],nx), row = clampCell(y[i]/height,ny), layer = clampCell(z[i]/height,nz);
      if (!free(i,column,row,layer)) {
        if (++tries<5000) continue;
        cells = cells.map(()=>[]);
        i = -1;
        tries = 0;
        break;
      }
      tries = 0;
      cells[(layer*ny+row)*nx+column].push(i);
      break;
    }
  }
  return [x,y,vx,vy,,z,vz];
}

/** u runs along the box from 0 to 1, v down it and w into it. `cut` confines the first `na` discs to its left and the others to its right until time 0. */
export function discs(settings,random,engine="js") {
  const {count,na,cut,well,dims=2,fill=filled} = settings, d = diameter(count,dims,fill);
  const all = {...settings,dims,d,cells:grid(count,well>0 ? reach*d : d,dims,na===count ? cut : 1)}, columns = dims===3 ? 7 : 5;
  const start = place(all,random);
  let gas = engine==="rust" && rustDiscs(all,start) || jsDiscs(all,start);
  let energy0 = gas.kinetic(), past = 0;
  // Let each side settle behind its wall, for some ten collisions a disc. Bonds
  // release energy, so bring the temperature back to where it began each time.
  const rest = 10/meetings(count,d,dims)*(na===count ? cut : 1);
  gas.settle(rest,well>0 ? 4 : 1);
  // Every disc as fast as every other, in the direction that it has.
  if (settings.equal) {
    const saved = gas.save(), [,,vx,vy,,,vz] = saved.state;
    for (let i=0;i<count;i++) {
      const v2 = vx[i]*vx[i]+vy[i]*vy[i]+(vz ? vz[i]*vz[i] : 0), f = v2>0 ? Math.sqrt(dims/v2) : 0;
      if (!f) { vx[i] = Math.sqrt(dims); continue; } // at rest it has no direction
      vx[i] *= f; vy[i] *= f;
      if (vz) vz[i] *= f;
    }
    gas.load(saved,0);
    energy0 = gas.kinetic();
  }

  return {
    d,
    get engine() { return gas.engine; },
    get warming() { return gas.kinetic()/energy0-1; },
    get energy() { return dims/2*gas.kinetic()-well*gas.save().pairs.length/2/count; },
    get hits() { return past+gas.hits(); },
    squares:() => gas.squares(),
    lines:() => gas.lines(),
    run:t => gas.run(t),
    left:(t,x) => [gas.left(t,x,0,na),gas.left(t,x,na,count)],
    places:t => gas.places(t),
    save:() => ({...gas.save(),hits:past+gas.hits()}),
    /** Change the particles in `who` by hand at time t: their speeds by the factor `by`, or their places to `to`, from 0 to 1. */
    touch({who,by,to},t) {
      const {state,pairs} = gas.save(), [x,y,vx,vy,since,z,vz] = state;
      for (const i of who) {
        x[i] += vx[i]*(t-since[i]); y[i] += vy[i]*(t-since[i]);
        if (z) z[i] += vz[i]*(t-since[i]);
        since[i] = t;
        if (!by) continue;
        const f = factor(by,vx[i],vy[i],z ? vz[i] : 0);
        vx[i] *= f; vy[i] *= f;
        if (z) vz[i] *= f;
      }
      let bonds = pairs;
      if (to) {
        const at = gas.places(t), all = [at.u,at.v.map(v=>v*height),...(z ? [at.w.map(w=>w*height)] : [])], moved = new Set(who);
        shift(all,d,who,[to.u,to.v.map(v=>v*height),...(z ? [to.w.map(w=>w*height)] : [])]);
        for (const i of who) { x[i] = all[0][i]; y[i] = all[1][i]; if (z) z[i] = all[2][i]; }
        if (well>0) {
          bonds = [];
          for (let k=0;k<pairs.length;k+=2) if (!moved.has(pairs[k]) && !moved.has(pairs[k+1])) bonds.push(pairs[k],pairs[k+1]);
          for (const i of moved) for (let j=0;j<count;j++) {
            if (j===i || moved.has(j) && j<i || all.reduce((s,a)=>s+(a[i]-a[j])**2,0)>=(reach*d)**2) continue;
            bonds.push(Math.min(i,j),Math.max(i,j));
          }
        }
      }
      past += gas.hits();
      return gas.load({state,pairs:bonds},t);
    },
    /** Carry on with the other engine from where this one is, at time t. */
    use(name,t) {
      if (gas.engine===(name==="rust" ? "Rust" : "JavaScript")) return;
      const other = name==="rust" ? rustDiscs(all,[]) : jsDiscs(all,[]);
      const so = past+gas.hits();
      if (other?.load(gas.save(),t)) { gas = other; past = so; }
    },
    load(data,t) {
      const {state,pairs,hits=0} = data ?? {};
      if (!Number.isSafeInteger(hits) || hits<0) return false;
      if (!Array.isArray(state) || state.length!==columns || !Array.isArray(pairs) || pairs.length%2 || pairs.length>count*most) return false;
      if (!state.every(a=>Array.isArray(a) && a.length===count && a.every(Number.isFinite))) return false;
      if (!state[0].every(v=>v>-1e-6 && v<1+1e-6) || !state[1].every(v=>v>-1e-6 && v<height+1e-6)
        || !state[2].every(v=>Math.abs(v)<1e3) || !state[3].every(v=>Math.abs(v)<1e3)
        || !state[4].every(v=>v>=0 && v<=t+1e-6)) return false;
      if (dims===3 && (!state[5].every(v=>v>-1e-6 && v<height+1e-6) || !state[6].every(v=>Math.abs(v)<1e3))) return false;
      const bonds = new Uint8Array(count);
      for (let k=0;k<pairs.length;k+=2) {
        const [i,j] = [pairs[k],pairs[k+1]];
        if (!Number.isInteger(i) || !Number.isInteger(j) || i<0 || i>=j || j>=count || ++bonds[i]>most || ++bonds[j]>most) return false;
      }
      if (!gas.load(data,t)) return false;
      past = hits;
      return true;
    },
  };
}

const most = 32; // bonds to a disc: more than can lie between one and one and a half diameters
function jsDiscs({count,na,cut,well,d,dims,cells},start) {
  const d2 = d*d, R = well>0 ? reach*d : d, R2 = R*R, jump = 4*well;
  const [x,y,vx,vy,since,z,vz] = Array.from({length:7},(_,k)=>start[k] ?? new Float64Array(count));
  const stamp = new Uint32Array(count), [nx,ny,nz] = cells;
  const column = new Int32Array(count), row = new Int32Array(count), layer = new Int32Array(count);
  const head = new Int32Array(nx*ny*nz), next = new Int32Array(count), prev = new Int32Array(count);
  const bonds = new Set(), gap = wall({count,na,d});
  let walls = cut, hits = 0;
  // Nothing acts through the partition while it is closed.
  const apart = (i,j) => walls!==null && (i<na)!==(j<na);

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
    const c = (layer[i]*ny+row[i])*nx+column[i], h = head[c];
    prev[i] = -1; next[i] = h;
    if (h>=0) prev[h] = i;
    head[c] = i;
  }
  function leave(i) {
    if (prev[i]>=0) next[prev[i]] = next[i];
    else head[(layer[i]*ny+row[i])*nx+column[i]] = next[i];
    if (next[i]>=0) prev[next[i]] = prev[i];
  }

  function meeting(a,b) {
    const i = a<b ? a : b, j = a<b ? b : a;
    const t = Math.max(since[i],since[j]);
    const wx = vx[j]-vx[i], wy = vy[j]-vy[i], wz = vz[j]-vz[i];
    const dx = x[j]+vx[j]*(t-since[j])-x[i]-vx[i]*(t-since[i]), dy = y[j]+vy[j]*(t-since[j])-y[i]-vy[i]*(t-since[i]);
    const dz = z[j]+vz[j]*(t-since[j])-z[i]-vz[i]*(t-since[i]);
    const rv = dx*wx+dy*wy+dz*wz, rr = dx*dx+dy*dy+dz*dz;
    // Only right at the edge does the distance leave any doubt.
    const inside = well>0 && (rr<R2*(1-1e-9) || rr<R2*(1+1e-9) && bonds.has(i*count+j));
    if (rv>=0 && !inside) return Infinity;
    const vv = wx*wx+wy*wy+wz*wz;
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
    const lo = walls!==null && i>=na ? walls+gap : 0, hi = walls!==null && i<na ? walls-gap : 1;
    let tx = Infinity, ty = Infinity, tz = Infinity;
    if (vx[i]>0) tx = Math.min((hi-x[i])/vx[i],column[i]<nx-1 ? ((column[i]+1)/nx-x[i])/vx[i] : Infinity);
    else if (vx[i]<0) tx = Math.min((lo-x[i])/vx[i],column[i]>0 ? (column[i]/nx-x[i])/vx[i] : Infinity);
    if (vy[i]>0) ty = ((row[i]+1)*height/ny-y[i])/vy[i];
    else if (vy[i]<0) ty = (row[i]*height/ny-y[i])/vy[i];
    if (vz[i]>0) tz = ((layer[i]+1)*height/nz-z[i])/vz[i];
    else if (vz[i]<0) tz = (layer[i]*height/nz-z[i])/vz[i];
    let best = Math.min(tx,ty), what = -1;
    if (tx<=ty) {
      const wall = vx[i]>0 ? hi : lo, edge = (column[i]+(vx[i]>0 ? 1 : 0))/nx;
      const hit = vx[i]>0 ? wall<=edge || column[i]===nx-1 : wall>=edge || column[i]===0;
      what = hit ? -1 : -2;
    } else what = (vy[i]>0 ? row[i]===ny-1 : row[i]===0) ? -3 : -4;
    if (tz<best) { best = tz; what = (vz[i]>0 ? layer[i]===nz-1 : layer[i]===0) ? -5 : -6; }
    best += since[i];
    const l1 = Math.min(nz-1,layer[i]+1), r1 = Math.min(ny-1,row[i]+1), c1 = Math.min(nx-1,column[i]+1);
    for (let l=Math.max(0,layer[i]-1);l<=l1;l++) for (let r=Math.max(0,row[i]-1);r<=r1;r++) for (let c=Math.max(0,column[i]-1);c<=c1;c++) {
      for (let j=head[(l*ny+r)*nx+c];j>=0;j=next[j]) if (j!==i && !apart(i,j)) {
        const t = meeting(i,j);
        if (t<best) { best = t; what = j; }
      }
    }
    push(best,i,what);
  }
  function move(i,t) {
    x[i] += vx[i]*(t-since[i]);
    y[i] += vy[i]*(t-since[i]);
    z[i] += vz[i]*(t-since[i]);
    since[i] = t;
    stamp[i]++;
  }
  function collide(i,j,t) {
    move(i,t); move(j,t);
    let dx = x[j]-x[i], dy = y[j]-y[i], dz = z[j]-z[i];
    const r = Math.sqrt(dx*dx+dy*dy+dz*dz);
    dx /= r; dy /= r; dz /= r;
    const v = (vx[j]-vx[i])*dx+(vy[j]-vy[i])*dy+(vz[j]-vz[i])*dz;
    let after = -v;
    if (well>0) {
      const k = key(i,j);
      if (!bonds.has(k)) { bonds.add(k); after = -Math.sqrt(v*v+jump); }
      // Within the well, a pair is at the core or at the outer edge.
      else if (v>0 && v*v>jump) { bonds.delete(k); after = Math.sqrt(v*v-jump); }
      else if (v<0) hits++;
    } else hits++;
    const half = (after-v)/2;
    vx[j] += half*dx; vy[j] += half*dy; vx[i] -= half*dx; vy[i] -= half*dy;
    vz[j] += half*dz; vz[i] -= half*dz;
    find(i); find(j);
  }
  function sort(t) {
    head.fill(-1);
    for (let i=0;i<count;i++) {
      column[i] = clampCell(x[i]+vx[i]*(t-since[i]),nx);
      row[i] = clampCell((y[i]+vy[i]*(t-since[i]))/height,ny);
      layer[i] = clampCell((z[i]+vz[i]*(t-since[i]))/height,nz);
      enter(i);
    }
  }
  function plan(t) {
    size = 0;
    sort(t);
    for (let i=0;i<count;i++) find(i);
  }
  function run(end) {
    while (size && when[0]<=end) {
      const t = when[0], i = one[0], j = two[0];
      const mine = s1[0]===stamp[i], current = mine && (j<0 || s2[0]===stamp[j]);
      pop();
      if (!current) { if (mine) find(i); }
      else if (j>=0) collide(i,j,t);
      else if (j===-1 || j===-3 || j===-5) {
        move(i,t);
        if (j===-1) vx[i] = -vx[i];
        else if (j===-3) vy[i] = -vy[i];
        else vz[i] = -vz[i];
        find(i);
      } else {
        leave(i);
        if (j===-2) column[i] += vx[i]>0 ? 1 : -1;
        else if (j===-4) row[i] += vy[i]>0 ? 1 : -1;
        else layer[i] += vz[i]>0 ? 1 : -1;
        enter(i);
        find(i);
      }
    }
  }
  const kinetic = (from=0,to=count) => { let e = 0; for (let i=from;i<to;i++) e += vx[i]*vx[i]+vy[i]*vy[i]+vz[i]*vz[i]; return e/(dims*(to-from)); };
  // At time 0, every pair in reach is bound unless the partition is between them.
  function bind() {
    sort(0);
    for (let i=0;i<count;i++) for (const l of near(layer[i],nz)) for (const r of near(row[i],ny)) for (const c of near(column[i],nx)) {
      for (let j=head[(l*ny+r)*nx+c];j>=0;j=next[j]) if (j>i && !apart(i,j) && (x[i]-x[j])**2+(y[i]-y[j])**2+(z[i]-z[j])**2<R2) bonds.add(key(i,j));
    }
  }
  const along = (i,t) => Math.max(0,Math.min(1,x[i]+vx[i]*(t-since[i])));

  return {
    engine:"JavaScript",
    run, kinetic:() => kinetic(),
    /** Meetings of two hard cores since time 0 or the last load. */
    hits:() => hits,
    /** The straight path of each disc along the box: its place, its velocity and when it was there. */
    lines() {
      const all = new Float64Array(3*count);
      for (let i=0,n=0;i<count;i++) { all[n++] = x[i]; all[n++] = vx[i]; all[n++] = since[i]; }
      return all;
    },
    /** The square of every speed. */
    squares:() => Float64Array.from(vx,(v,i)=>v*v+vy[i]*vy[i]+vz[i]*vz[i]),
    settle(rest,rounds) {
      if (well>0) bind();
      const sides = [[0,na],[na,count]].filter(([a,b])=>b>a), begin = sides.map(s=>kinetic(...s));
      for (let k=0;k<rounds;k++) {
        plan(0);
        run(rest);
        for (let i=0;i<count;i++) {
          x[i] += vx[i]*(rest-since[i]); y[i] += vy[i]*(rest-since[i]); z[i] += vz[i]*(rest-since[i]);
          since[i] = 0;
        }
        if (well>0) {
          sides.forEach(([a,b],n)=>{
            const scale = Math.sqrt(begin[n]/kinetic(a,b));
            for (let i=a;i<b;i++) { vx[i] *= scale; vy[i] *= scale; vz[i] *= scale; }
          });
        }
      }
      // Lift it. Pairs across it that are in reach now attract each other.
      walls = null;
      if (well>0) bind();
      hits = 0;
      plan(0);
    },
    left(t,cut,from,to) {
      let n = 0;
      for (let i=from;i<to;i++) if (along(i,t)<cut) n++;
      return n;
    },
    places(t) {
      const [u,v,w] = Array.from({length:dims},()=>new Float64Array(count));
      for (let i=0;i<count;i++) {
        u[i] = along(i,t);
        v[i] = Math.max(0,Math.min(1,(y[i]+vy[i]*(t-since[i]))/height));
        if (w) w[i] = Math.max(0,Math.min(1,(z[i]+vz[i]*(t-since[i]))/height));
      }
      return {u,v,w};
    },
    save:() => ({state:[x,y,vx,vy,since,...(dims===3 ? [z,vz] : [])].map(a=>Array.from(a)),
      pairs:[...bonds].sort((a,b)=>a-b).flatMap(k=>[Math.floor(k/count),k%count])}),
    load({state,pairs},t) {
      state.forEach((a,k)=>[x,y,vx,vy,since,z,vz][k].set(a));
      bonds.clear();
      for (let k=0;k<pairs.length;k+=2) bonds.add(key(pairs[k],pairs[k+1]));
      walls = null;
      stamp.fill(0);
      hits = 0;
      plan(t);
      return true;
    },
  };
}
