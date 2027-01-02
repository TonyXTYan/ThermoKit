import { flight } from "./flight.js";
import { discs, diameter, excess, filled } from "./discs.js";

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
export function expansion({mode,count,left,collide="off",attract=0,size=1,dim="2",compute="auto"},{random}) {
  const rate = 50, intervals = 6*rate;
  const tick = t => Math.floor(t*rate+Math.max(1e-8,Number.EPSILON*t*rate));
  const x = Math.round(count*left/100)/count;
  const na = mode==="vacuum" ? count : Math.round(x*count), nb = count-na;
  const ds = mixingEntropy(mode,count,x);
  const interacting = collide==="on", dims = +dim, fill = fillOf(size,dims);
  let start, gas;
  if (interacting) gas = discs({count,na,cut:x,well:attract,dims,fill},random,engine(compute));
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
  let last;
  function measure(t) {
    if (last?.t===t) return last;
    const [la,lb] = t===0 ? [na,0] : gas.left(t,x);
    const gap = mode==="same" ? deficit(la+lb,count-la-lb) : deficit(la,na-la)+deficit(lb,nb-lb);
    return last = {t,la,lb,change:t===0 ? 0 : ds-gap};
  }
  const trace = [measure(0)];
  return {
    t:0,
    advance(by) {
      const t = this.t+by, end = tick(t);
      if (!(by>0 && Number.isSafeInteger(end))) return;
      // The initial velocities give the exact positions at any time.
      for (let n=Math.max(tick(this.t)+1,end-intervals);n<=end;n++) {
        gas.run?.(n/rate);
        trace.push(measure(n/rate));
      }
      if (trace.length>intervals+1) trace.splice(0,trace.length-intervals-1);
      this.t = Math.abs(t-end/rate)<1e-10 ? end/rate : t;
      gas.run?.(this.t);
    },
    set(next,keys) {
      if (keys.some(k=>k!=="compute")) return false;
      gas.use(engine(next.compute),this.t);
      return true;
    },
    save() {
      return {t:this.t,...gas.save?.()};
    },
    load(data) {
      if (!Number.isFinite(data?.t) || data.t<0 || !Number.isSafeInteger(tick(data.t))) return false;
      if (interacting && !gas.load(data,data.t)) return false;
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
        diameter:interacting ? diameter(count,dims,fill) : 0,warming:interacting ? gas.warming : 0,
        extra:interacting ? volumeGain(mode,count,x,fill,dims) : 0,fill,trace:[...trace],...measure(t)};
    },
  };
}

/** Where every particle of a frame is, from 0 to 1 along the box, down it and, in three dimensions, into it. */
export function places(f) {
  return f.u ? {u:f.u,v:f.v,w:f.w} : flight(f.start,f.na).places(f.t);
}
