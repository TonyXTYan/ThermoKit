// One freely jointed chain in three dimensions: N links of one length, each free to point
// anywhere, between two junctions that are held apart. Distances are in links.
//
// A move takes two links and turns them about their sum. That leaves both ends where they
// are, and every shape is as likely as any other, so the chain wanders through the shapes
// that are left to it. Nothing pulls it back: a long chain is straight because few other
// shapes reach that far.
import { inverseLangevin } from "./rubber.js";

export const bins = 20;
// Turns in a second at 300 K for each link, and how far one goes. Both are for the eye: a
// real link turns many millions of times in a second.
const often = 120, far = .13, forget = 2.5;

export class Chain {
  constructor(links, share, { random }) {
    Object.assign(this,{ n:links, random, u:new Float64Array(3*links), seen:new Float64Array(bins), due:0 });
    const y = inverseLangevin(share), e = Math.exp(-2*y);
    for (let i=0;i<links;i++) {
      const r = random(), c = y<1e-6 ? 2*r-1 : 1+Math.log(r+(1-r)*e)/y, s = Math.sqrt(Math.max(0,1-c*c)), a = 2*Math.PI*random();
      this.u.set([s*Math.cos(a),s*Math.sin(a),c],3*i);
    }
    this.hold(share);
  }
  /** Move the far junction to this share of the full length, straight along z. */
  hold(share) {
    const { u, n } = this;
    this.share = share;
    for (let round=0;round<60;round++) {
      // Newton's method for the one shift of all links that puts the end in its place.
      let x = 0, y = 0, z = 0, xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0;
      for (let i=0;i<3*n;i+=3) {
        const a = u[i], b = u[i+1], c = u[i+2];
        x += a; y += b; z += c;
        xx += 1-a*a; yy += 1-b*b; zz += 1-c*c; xy -= a*b; xz -= a*c; yz -= b*c;
      }
      const p = -x, q = -y, r = share*n-z;
      if (Math.abs(p)+Math.abs(q)+Math.abs(r)<1e-11*n) return;
      const A = yy*zz-yz*yz, B = xz*yz-xy*zz, C = xy*yz-xz*yy, det = xx*A+xy*B+xz*C;
      let d = [(A*p+B*q+C*r)/det,(B*p+(xx*zz-xz*xz)*q+(xy*xz-xx*yz)*r)/det,(C*p+(xy*xz-xx*yz)*q+(xx*yy-xy*xy)*r)/det];
      const size = Math.hypot(...d);
      if (size>.5) d = d.map(v=>v*.5/size);
      for (let i=0;i<3*n;i+=3) {
        const a = u[i]+d[0], b = u[i+1]+d[1], c = u[i+2]+d[2], m = 1/Math.sqrt(a*a+b*b+c*c);
        u[i] = a*m; u[i+1] = b*m; u[i+2] = c*m;
      }
    }
  }
  turn(i,j,angle) {
    const { u } = this, a = 3*i, b = 3*j;
    let x = u[a]+u[b], y = u[a+1]+u[b+1], z = u[a+2]+u[b+2];
    const size = Math.sqrt(x*x+y*y+z*z);
    if (size<1e-9) return;
    x /= size; y /= size; z /= size;
    const c = Math.cos(angle), s = Math.sin(angle);
    for (const at of [a,b]) {
      const p = u[at], q = u[at+1], r = u[at+2], d = (x*p+y*q+z*r)*(1-c);
      const X = p*c+(y*r-z*q)*s+x*d, Y = q*c+(z*p-x*r)*s+y*d, Z = r*c+(x*q-y*p)*s+z*d, m = 1/Math.sqrt(X*X+Y*Y+Z*Z);
      u[at] = X*m; u[at+1] = Y*m; u[at+2] = Z*m;
    }
  }
  /** Wander for a time in seconds at temperature T. A hot chain moves faster, and is pulled no straighter. */
  wander(seconds,T) {
    const { n, random, u, seen } = this;
    this.due += seconds*n*often/2;
    const step = 2*far*Math.sqrt(T/300);
    for (;this.due>=1;this.due--) {
      const i = Math.floor(n*random()), j = (i+1+Math.floor((n-1)*random()))%n;
      this.turn(i,j,step*(2*random()-1)*Math.sqrt(3)/2);
    }
    const keep = Math.exp(-seconds/forget);
    for (let b=0;b<bins;b++) seen[b] *= keep;
    for (let i=2;i<3*n;i+=3) seen[Math.min(bins-1,Math.floor((u[i]+1)/2*bins))] += (1-keep)/n;
  }
  /** Where the joints are, from one junction to the other, in links. */
  joints() {
    const { u, n } = this, at = [[0,0,0]];
    for (let i=0;i<n;i++) at.push(at[i].map((v,k)=>v+u[3*i+k]));
    return at;
  }
  save() { return { u:[...this.u], seen:[...this.seen], due:this.due, share:this.share }; }
  load(data) {
    const fine = (list,n) => Array.isArray(list) && list.length===n && list.every(v=>Number.isFinite(v) && Math.abs(v)<=1.001);
    if (!data || !fine(data.u,3*this.n) || !fine(data.seen,bins) || !(data.due>=0 && data.due<1) || !(data.share>0 && data.share<1)) return false;
    for (let i=0;i<data.u.length;i+=3) if (!(Math.hypot(data.u[i],data.u[i+1],data.u[i+2])>.999999)) return false;
    this.u.set(data.u);
    this.seen.set(data.seen);
    this.due = data.due;
    this.share = data.share;
    return true;
  }
}

/** How often a link points at the angle with this cosine to the pull: 1/2 for all at rest. For a long chain. */
export function pointing(c,share) {
  const y = inverseLangevin(share);
  return y<1e-6 ? .5 : y*Math.exp(y*(c-1))/-Math.expm1(-2*y);
}
