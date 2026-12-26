// Stokes–Einstein diffusion of a spherical tracer with no slip in bulk fluid.
// Radius in μm, viscosity in mPa s. Return D in μm²/s from SI base units.
export function diffusion(T,radius,viscosity) {
  if (![T,radius,viscosity].every(x=>Number.isFinite(x) && x>0)) throw new RangeError("Invalid diffusion settings");
  return 1.380649e-23*T*1e12/(6*Math.PI*radius*1e-6*viscosity*1e-3);
}

// A microscope sees two coordinates of each independent 3D Brownian motion.
// Exact Gaussian increments on a 20 ms time grid. All tracers start at zero.
export function suspension({bath,radius,viscosity,tracers},{random}) {
  const rate = 50, intervals = 6*rate;
  const tick = t => Math.floor(t*rate+Math.max(1e-8,Number.EPSILON*t*rate));
  const D = diffusion(bath,radius,viscosity), sigma = Math.sqrt(2*D/rate);
  const xy = new Float64Array(2*tracers);
  function step() {
    for (let i=0;i<xy.length;i+=2) {
      const r = sigma*Math.sqrt(-2*Math.log1p(-random())), a = 2*Math.PI*random();
      xy[i] += r*Math.cos(a);
      xy[i+1] += r*Math.sin(a);
    }
  }
  function measure(n) {
    let sum = 0;
    for (let i=0;i<xy.length;i+=2) sum += xy[i]**2+xy[i+1]**2;
    return {time:n/rate,x:xy[0],y:xy[1],msd:sum/tracers};
  }
  const trace = [measure(0)];
  return {
    t:0,
    advance(by) {
      const t = this.t+by, end = tick(t);
      if (!(by>0 && Number.isSafeInteger(end))) return;
      // Keep integrating from the original release even after its trace expires.
      for (let n=tick(this.t)+1;n<=end;n++) {
        step();
        if (n>=end-intervals) trace.push(measure(n));
      }
      if (trace.length>intervals+1) trace.splice(0,trace.length-intervals-1);
      this.t = Math.abs(t-end/rate)<1e-10 ? end/rate : t;
    },
    save() {
      return {t:this.t,xy:[...xy]};
    },
    load(data) {
      if (!Number.isFinite(data?.t) || data.t<0 || !Number.isSafeInteger(tick(data.t))
        || !Array.isArray(data.xy) || data.xy.length!==xy.length) return false;
      const n = tick(data.t);
      // For a JS number below 1, Box–Muller gives r ≤ σ√(106 ln 2) < 9σ.
      for (const v of data.xy) if (!Number.isFinite(v) || Math.abs(v)>9*sigma*n) return false;
      this.t = data.t;
      xy.set(data.xy);
      trace.length = 0;
      trace.push(measure(n));
      return true;
    },
    frame() {
      const {time,msd} = trace.at(-1);
      return {t:this.t,D,tracers,time,msd,theory:4*D*time,xy:[...xy],trace:[...trace]};
    },
  };
}
