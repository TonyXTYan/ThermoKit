import { rustFlight } from "./motion.js";
import { factor } from "./touch.js";

// Straight paths with elastic bounces. Places run from 0 to 1 in every direction.
// rust/motion/src/flight.rs has the same arithmetic and gives the same bits.
const bounce = x => 1-Math.abs(x-2*Math.floor(x/2)-1);

/** `start` has the places u0, v0 and the velocities du, dv of every particle, and in three dimensions w0 and dw. */
export function flight(start,na,engine) {
  const {u0,v0,du,dv,w0,dw} = start, count = u0.length;
  let rust = engine==="rust" ? rustFlight(start) : null;
  const jsLeft = (t,x,from,to) => {
    let n = 0;
    for (let i=from;i<to;i++) if (bounce(u0[i]+t*du[i])<x) n++;
    return n;
  };
  return {
    get engine() { return rust ? "Rust" : "JavaScript"; },
    use(name) { rust = name==="rust" ? rust ?? rustFlight(start) : null; },
    /** Take up changes that somebody else has made to `start`. */
    refresh() { rust?.refresh(); },
    /** Change the particles in `who` by hand at time t: their speeds by the factor `by`, or their places to `to`. */
    touch({who,by,to},t) {
      who.forEach((i,n)=>{
        const f = by ? factor(by,du[i],dv[i]/2,w0 ? dw[i]/2 : 0) : 1;
        // Start the straight path anew from where the particle is, in the way that it goes.
        for (const [a,b,goal] of [[u0,du,to?.u],[v0,dv,to?.v],...(w0 ? [[w0,dw,to?.w]] : [])]) {
          const along = a[i]+t*b[i], phase = along-2*Math.floor(along/2);
          b[i] *= phase<1 ? f : -f;
          a[i] = (goal ? goal[n] : bounce(along))-t*b[i];
        }
      });
      start.edit = (start.edit ?? 0)+1;
      rust?.refresh();
      return true;
    },
    left(t,x) {
      const left = rust?.left ?? jsLeft;
      return [left(t,x,0,na),left(t,x,na,count)];
    },
    places(t) {
      const [u,v,w] = Array.from({length:w0 ? 3 : 2},()=>new Float64Array(count));
      for (let i=0;i<count;i++) {
        u[i] = bounce(u0[i]+t*du[i]);
        v[i] = bounce(v0[i]+t*dv[i]);
        if (w) w[i] = bounce(w0[i]+t*dw[i]);
      }
      return {u,v,w};
    },
    /** How many of the first na, and of the others, lie in each pixel. A lens looks at the box from elsewhere: see `see`. */
    cloud(t,width,height,lens) {
      if (rust) return rust.cloud(t,na,width,height,lens);
      const a = new Uint32Array(width*height), b = new Uint32Array(width*height);
      for (let i=0;i<count;i++) {
        const u = bounce(u0[i]+t*du[i]), v = bounce(v0[i]+t*dv[i]);
        let p = u*width, q = v*height;
        if (lens) {
          [p,q] = see(lens,u,v,bounce(w0[i]+t*dw[i]));
          if (!(p>=0 && p<width && q>=0 && q<height)) continue;
        }
        const k = Math.min(height-1,Math.floor(q))*width+Math.min(width-1,Math.floor(p));
        if (i<na) a[k]++;
        else b[k]++;
      }
      return [a,b];
    },
  };
}

/** Where a place shows in the picture, and how much nearer things look larger there. A lens has the middle of the picture, then
 * the share of u, v and w in its directions across, down and towards the eye, then one over the distance of the eye, or 0. */
export function see([x,y,xu,xv,xw,yu,yv,yw,zu,zv,zw,near],u,v,w) {
  const a = u-.5, b = v-.5, c = w-.5;
  const k = 1/(1-(zu*a+zv*b+zw*c)*near);
  return [x+(xu*a+xv*b+xw*c)*k,y+(yu*a+yv*b+yw*c)*k,k];
}
