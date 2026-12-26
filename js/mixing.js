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

const bounce = x => 1-Math.abs(x-2*Math.floor(x/2)-1);

// Straight paths and elastic bounces in a two-dimensional rectangular box.
// Time is measured in box widths travelled at the one-axis thermal speed.
// Initial Cartesian velocities are independent unit normal variates.
export function expansion({mode,count,left},{random}) {
  const rate = 50, intervals = 6*rate;
  const tick = t => Math.floor(t*rate+Math.max(1e-8,Number.EPSILON*t*rate));
  const x = Math.round(count*left/100)/count;
  const na = mode==="vacuum" ? count : Math.round(x*count), nb = count-na;
  const ds = mixingEntropy(mode,count,x);
  const initial = Array.from({length:count},(_,i)=>{
    const a = i<na, speed = Math.sqrt(-2*Math.log1p(-random())), angle = 2*Math.PI*random();
    return {a,u:a ? random()*x : x+random()*(1-x),v:random(),
      du:speed*Math.cos(angle),dv:2*speed*Math.sin(angle)};
  });
  // A coarse partition only sees how many of each species occupy each side.
  // Stirling's leading entropy reduces to minus a sum of binary divergences
  // from uniform density. Combining counts first erases artificial labels.
  function deficit(l,r) {
    if (!l && !r) return 0;
    return (l ? l*Math.log(l/((l+r)*x)) : 0) + (r ? r*Math.log(r/((l+r)*(1-x))) : 0);
  }
  function measure(t) {
    let la = 0, lb = 0;
    for (const p of initial) if (bounce(p.u+t*p.du)<x) p.a ? la++ : lb++;
    const gap = mode==="same" ? deficit(la+lb,count-la-lb) : deficit(la,na-la)+deficit(lb,nb-lb);
    return {t,la,lb,change:t===0 ? 0 : ds-gap};
  }
  const trace = [measure(0)];
  return {
    t:0,
    advance(by) {
      const t = this.t+by, end = tick(t);
      if (!(by>0 && Number.isSafeInteger(end))) return;
      // The initial velocities give the exact positions at any time.
      for (let n=Math.max(tick(this.t)+1,end-intervals);n<=end;n++) trace.push(measure(n/rate));
      if (trace.length>intervals+1) trace.splice(0,trace.length-intervals-1);
      this.t = Math.abs(t-end/rate)<1e-10 ? end/rate : t;
    },
    save() {
      return {t:this.t};
    },
    load(data) {
      if (!Number.isFinite(data?.t) || data.t<0 || !Number.isSafeInteger(tick(data.t))) return false;
      this.t = data.t;
      trace.length = 0;
      trace.push(measure(tick(data.t)/rate));
      return true;
    },
    frame() {
      const {t} = this;
      const particles = initial.map(p=>({a:p.a,u:bounce(p.u+t*p.du),v:bounce(p.v+t*p.dv)}));
      return {mode,x,count,na,nb,ds,particles,trace:[...trace],...measure(t)};
    },
  };
}
