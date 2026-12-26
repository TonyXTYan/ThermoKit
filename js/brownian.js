// Stokes–Einstein diffusion of a spherical tracer with no slip in bulk fluid.
// Radius in μm, viscosity in mPa s. Return D in μm²/s from SI base units.
export function diffusion(T,radius,viscosity) {
  if (![T,radius,viscosity].every(x=>Number.isFinite(x) && x>0)) throw new RangeError("Invalid diffusion settings");
  return 1.380649e-23*T*1e12/(6*Math.PI*radius*1e-6*viscosity*1e-3);
}

// A microscope sees two coordinates of each independent 3D Brownian motion.
// Exact Gaussian increments on a 20 ms time grid. All tracers start at zero.
export function suspension({bath,radius,viscosity,tracers},{random}) {
  const D = diffusion(bath,radius,viscosity), sigma = Math.sqrt(2*D/50);
  const xy = new Float64Array(2*tracers);
  const trace = [{time:0,x:0,y:0,msd:0}];
  function step() {
    let sum = 0;
    for (let i=0;i<xy.length;i+=2) {
      const r = sigma*Math.sqrt(-2*Math.log1p(-random())), a = 2*Math.PI*random();
      xy[i] += r*Math.cos(a);
      xy[i+1] += r*Math.sin(a);
      sum += xy[i]**2+xy[i+1]**2;
    }
    trace.push({time:trace.length/50,x:xy[0],y:xy[1],msd:sum/tracers});
  }
  return {
    t:0,
    advance(by) {
      this.t += by;
      while (trace.length<=Math.floor(this.t*50+1e-8)) step();
    },
    frame() {
      const {time,msd} = trace.at(-1);
      return {t:this.t,D,tracers,time,msd,theory:4*D*time,xy:[...xy],trace:[...trace]};
    },
  };
}
