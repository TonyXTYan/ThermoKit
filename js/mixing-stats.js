import { meetings, contact } from "./discs.js";

// What statistical mechanics expects of the gas in the mixing lab, and the
// statistics that the lab collects to compare. The box is one wide, half as high
// and in three dimensions half as deep. At the start the velocity along each axis
// has variance one, so that kB T = 1 for particles of unit mass.

/** ln Γ(z) for z > 0 (Lanczos). */
export function logGamma(z) {
  const c = [676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];
  if (z<.5) return Math.log(Math.PI/Math.sin(Math.PI*z))-logGamma(1-z);
  const a = c.reduce((s,v,k)=>s+v/(z+k),.99999999999980993), t = z+6.5;
  return .5*Math.log(2*Math.PI)+(z-.5)*Math.log(t)-t+Math.log(a);
}
/** ln of the chance that k of n independent particles are in a share x of the box. */
export const logBinomial = (n,x,k) => logGamma(n+1)-logGamma(k+1)-logGamma(n-k+1)+k*Math.log(x)+(n-k)*Math.log1p(-x);

/** Half the mean speed along one axis where all have the same speed and any direction. */
export const evenFlux = dims => dims===3 ? Math.sqrt(3)/4 : Math.SQRT2/Math.PI;

/** Maxwell-Boltzmann distribution of speed, per unit speed. */
export const maxwell = (v,T,dims) => dims===3 ? Math.sqrt(2/Math.PI)*v*v*Math.exp(-v*v/(2*T))/T**1.5 : v*Math.exp(-v*v/(2*T))/T;
export const meanSpeed = (T,dims) => Math.sqrt((dims===3 ? 8/Math.PI : Math.PI/2)*T);

// Classes of speed that a gas in equilibrium fills equally. Each has an upper edge
// in v²/T. In three dimensions the edges follow from the integral of the distribution.
export const classes = 20;
function edgesOf(dims) {
  if (dims===2) return Array.from({length:classes-1},(_,k)=>-2*Math.log1p(-(k+1)/classes));
  const edges = [], h = 1e-4;
  let sum = 0;
  for (let v=0;edges.length<classes-1;v+=h) {
    sum += h*maxwell(v+h/2,1,3);
    while (edges.length<classes-1 && sum>=(edges.length+1)/classes) edges.push((v+h)**2);
  }
  return edges;
}
const edges = {};
/** Boltzmann's H per particle above its equilibrium value, from the speeds in those classes: Σ p ln(p/q), with equal shares q.
 * `squares` has the square of every speed. */
export function speedH(squares,dims) {
  const limits = edges[dims] ??= edgesOf(dims), n = squares.length, counts = new Uint32Array(classes);
  let T = 0;
  for (let i=0;i<n;i++) T += squares[i];
  T /= dims*n;
  for (let i=0;i<n;i++) {
    const e = squares[i]/T;
    let k = 0;
    while (k<classes-1 && e>=limits[k]) k++;
    counts[k]++;
  }
  return counts.reduce((s,c)=>c ? s+c/n*Math.log(c*classes/n) : s,0);
}
/** What chance leaves of it on average with n particles. The total and the temperature take one freedom each. */
export const chanceH = n => (classes-2)/(2*n);

// Centres reach the walls. Within one diameter of a wall some directions have no
// partner, which is a share 1/π of them in two dimensions and 1/4 in three.
const walled = (d,dims) => 1-(dims===3 ? 10/4 : 6/Math.PI)*d;
/** Enskog's rate of collisions of one particle in a crossing time. */
export const collisionRate = (count,d,eta,dims,T=1) => Math.sqrt(T)*meetings(count,d,dims)*contact(eta,dims)*walled(d,dims);
/** Enskog's coefficient of self-diffusion, in box widths squared per crossing time. */
export const diffusivity = (count,d,eta,dims) => (dims===3 ? 3*.25/(8*count*d*d) : .5/(2*count*d))/(Math.sqrt(Math.PI)*contact(eta,dims));

/** Mean squared displacement across the box without its walls: straight flight at first, then diffusion. */
export const wander = (t,D=Infinity) => D===Infinity ? t*t : 2*D*(t+D*Math.expm1(-t/D));
/** The same between walls a height L apart, for a Gaussian displacement of variance `free` and an even start. */
export function between(free,L=.5) {
  let sum = 0;
  for (let k=1;k<400;k+=2) sum += Math.exp(-k*k*Math.PI**2*free/(2*L*L))/k**4;
  return L*L*(1/6-16/Math.PI**4*sum);
}

/** When points that bounce between 0 and 1 pass x after time a and up to b: [time, particle, 1 into the left or −1 out of it]. */
export function passages(x,u0,du,a,b) {
  const list = [];
  for (let i=0;i<u0.length;i++) {
    const v = du[i], s = u0[i]+a*v, e = u0[i]+b*v, lo = Math.min(s,e), hi = Math.max(s,e);
    // Unfolded, the path is straight and passes x at 2k+x on its way right and at 2k−x on its way left.
    for (const [c,way] of [[x,-1],[-x,1]]) for (let k=Math.ceil((lo-c)/2);2*k+c<=hi;k++) if (v) list.push([(2*k+c-u0[i])/v,i,v>0 ? way : -way]);
  }
  return list.sort((p,q)=>p[0]-q[0]);
}
/** The same for solid particles from their straight paths at a and at b: place, velocity and time for each. One that has
 * turned in between was on its old path until then. */
export function turnings(x,before,after,a,b) {
  const list = [];
  const leg = (i,at,v,since,from,to) => {
    const s = at+v*(from-since), e = at+v*(to-since);
    if (to>from && (s<x)!==(e<x)) list.push([Math.max(from,Math.min(to,since+(x-at)/v)),i/3,e<x ? 1 : -1]);
  };
  for (let i=0;i<after.length;i+=3) {
    const turn = Math.max(a,after[i+2]);
    leg(i,before[i],before[i+1],before[i+2],a,turn);
    leg(i,after[i],after[i+1],after[i+2],turn,b);
  }
  return list.sort((p,q)=>p[0]-q[0]);
}

/** What the mean squared displacement comes to between those walls, from these places between 0 and 1. An even start gives L²/6. */
export const farthest = (places,L=.5) => L*L*(1/12+places.reduce((s,v)=>s+(v-.5)**2,0)/places.length);

/** log10 of the mean time between returns to the numbers on each side at the start, in crossing times, for points.
 * It is one over the rate at which the last particle crosses back. `flux` is half the mean speed along the box. */
export function logReturn(mode,count,x,flux=1/Math.sqrt(2*Math.PI)) {
  let log;
  if (mode==="vacuum") log = Math.log(count*flux)+(count-1)*Math.log(x);
  else if (mode==="distinct") log = Math.log(flux*count*2)+(x*count)*Math.log(x)+(1-x)*count*Math.log1p(-x);
  else {
    // One species only has to restore its number. From one fewer a particle comes
    // in from the right, and from one more one goes out. Both are as likely.
    log = Math.log(2*flux*count)+logBinomial(count,x,x*count);
  }
  return -log/Math.LN10;
}

// Ticks for the displacement, evenly spread on a log scale up to six crossings.
const moments = [...new Set(Array.from({length:45},(_,k)=>Math.round(300**(k/44))))];
/** Everything that the lab collects while the clock runs. It is part of a saved state, so going back in time undoes it. */
export function collect({count,x,rate,wait}) {
  const sigma = Math.sqrt(count*x*(1-x)), width = Math.max(1,Math.round(sigma/5));
  const lo = Math.max(0,Math.floor(count*x-4.5*sigma)), many = Math.ceil((Math.min(count,Math.ceil(count*x+4.5*sigma))-lo+1)/width);
  let since, counts, samples, returns, watched, home, spread;
  const whole = n => Number.isSafeInteger(n) && n>=0;
  const restart = (t,at=true) => {
    since = t; counts = Array(many).fill(0); samples = returns = watched = 0; home = at; spread = [];
  };
  restart(0);
  return {
    restart,
    get since() { return since; },
    /** Whether the displacement is due at tick n. */
    due:n => moments.includes(n-Math.floor(since*rate+1e-8)),
    displaced(t,value) { spread.push([t-since,value]); },
    /** The number on the left at a tick. Neighbouring ticks are much alike, so take every fifth. */
    count(n,t,left) {
      if (n%5 || t<since+wait) return;
      counts[Math.max(0,Math.min(many-1,Math.floor((left-lo)/width)))]++;
      samples++;
    },
    /** Whether the gas is as at the start. */
    look(now) {
      if (now && !home) returns++;
      home = now;
    },
    watch(by) { watched += by; },
    save:() => ({since,counts:[...counts],returns,watched,home,spread:spread.map(p=>[...p])}),
    load(data,t) {
      const ok = data && Number.isFinite(data.since) && data.since>=0 && data.since<=t && Array.isArray(data.counts) && data.counts.length===many
        && data.counts.every(whole) && whole(data.returns) && Number.isFinite(data.watched) && data.watched>=0 && typeof data.home==="boolean"
        && Array.isArray(data.spread) && data.spread.length<=moments.length && data.spread.every(p=>Array.isArray(p) && p.length===2 && p.every(v=>Number.isFinite(v) && v>=0));
      if (!ok) return restart(t);
      ({since,returns,watched,home} = data);
      counts = [...data.counts]; spread = data.spread.map(p=>[...p]);
      samples = counts.reduce((a,b)=>a+b,0);
    },
    frame:() => ({since,counts:[...counts],samples,returns,watched,spread:spread.map(p=>[...p]),lo,width,sigma,from:since+wait}),
  };
}
