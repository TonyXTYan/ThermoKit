// Changes to a gas by hand: some particles get faster or slower, or are put
// somewhere else. Speeds are in units of the thermal speed along one axis.
export const fastest = 6, slowest = .02;

/** The factor for one particle, so that heating and cooling stop at those speeds. */
export function factor(by,...v) {
  const speed = Math.hypot(...v);
  if (!speed) return 1;
  return by>1 ? Math.max(1,Math.min(by,fastest/speed)) : Math.min(1,Math.max(by,slowest/speed));
}

/** Put solid particles at new places, those in front first. One that would overlap another goes half the way or stays.
 * `at` has the coordinates of every particle and is changed. The particles in `who` want to go to the same places in `to`. */
export function shift(at,d,who,to) {
  const dims = at.length, side = 1.001*d, key = p => p.reduce((k,v)=>k*4096+Math.floor(v/side)+1,0);
  const where = i => at.map(a=>a[i]), cells = new Map();
  const put = i => { const k = key(where(i)); cells.has(k) ? cells.get(k).push(i) : cells.set(k,[i]); };
  const take = i => { const list = cells.get(key(where(i))); list.splice(list.indexOf(i),1); };
  for (let i=0;i<at[0].length;i++) put(i);
  const free = (p,self) => {
    for (let n=0;n<3**dims;n++) {
      const beside = cells.get(key(p.map((v,k)=>v+(Math.floor(n/3**k)%3-1)*side)));
      if (beside?.some(j=>j!==self && p.reduce((s,v,k)=>s+(v-at[k][j])**2,0)<d*d*(1+1e-9))) return false;
    }
    return true;
  };
  const way = to.map((a,k)=>a.reduce((s,v,n)=>s+v-at[k][who[n]],0));
  const ahead = n => way.reduce((s,w,k)=>s+w*at[k][who[n]],0);
  for (const n of [...who.keys()].sort((a,b)=>ahead(b)-ahead(a))) {
    const i = who[n], from = where(i), goal = to.map(a=>a[n]);
    take(i);
    for (const p of [goal,goal.map((v,k)=>(v+from[k])/2)]) if (free(p,i)) { p.forEach((v,k)=>{ at[k][i] = v; }); break; }
    put(i);
  }
}
