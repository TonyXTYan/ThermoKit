import { rustFlight } from "./motion.js";

// Straight paths with elastic bounces. Places run from 0 to 1 in both directions.
// rust/motion/src/flight.rs has the same arithmetic and gives the same bits.
const bounce = x => 1-Math.abs(x-2*Math.floor(x/2)-1);

/** `start` has the places u0, v0 and the velocities du, dv of every particle. */
export function flight(start,na,engine) {
  const {u0,v0,du,dv} = start, count = u0.length;
  let rust = engine==="rust" ? rustFlight(start) : null;
  const jsLeft = (t,x,from,to) => {
    let n = 0;
    for (let i=from;i<to;i++) if (bounce(u0[i]+t*du[i])<x) n++;
    return n;
  };
  return {
    get engine() { return rust ? "Rust" : "JavaScript"; },
    use(name) { rust = name==="rust" ? rust ?? rustFlight(start) : null; },
    left(t,x) {
      const left = rust?.left ?? jsLeft;
      return [left(t,x,0,na),left(t,x,na,count)];
    },
    places(t) {
      const u = new Float64Array(count), v = new Float64Array(count);
      for (let i=0;i<count;i++) { u[i] = bounce(u0[i]+t*du[i]); v[i] = bounce(v0[i]+t*dv[i]); }
      return {u,v};
    },
    /** How many of the first na, and of the others, lie in each pixel. */
    cloud(t,width,height) {
      if (rust) return rust.cloud(t,na,width,height);
      const a = new Uint32Array(width*height), b = new Uint32Array(width*height);
      for (let i=0;i<count;i++) {
        const c = Math.min(width-1,Math.floor(bounce(u0[i]+t*du[i])*width)), r = Math.min(height-1,Math.floor(bounce(v0[i]+t*dv[i])*height));
        if (i<na) a[r*width+c]++;
        else b[r*width+c]++;
      }
      return [a,b];
    },
  };
}
