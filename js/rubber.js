// A rubber band as a network of freely jointed chains. The pull comes from entropy: an
// ideal chain has the same energy whatever its shape, and fewer shapes the longer it is.
//
// One free energy gives everything here, so the first and second laws hold by construction:
//   F(λ,T) = C T (1 − ln(T/T₀)) + ν k T w(λ/g(T)),
// where λ is the length over the resting length at T₀, w the strain energy of one chain in
// units of kT, and g(T) = 1 + a(T − T₀) the ordinary expansion, which is 1 when it is off.
// The network is the eight-chain model of E. M. Arruda and M. C. Boyce, J. Mech. Phys.
// Solids 41, 389 (1993). For few links in use it is the Gaussian network, f ∝ T(λ − 1/λ²).

const k = 1.380649e-23, avogadro = 6.02214076e23;
export const gravity = 9.80665;
const gas = k*avogadro;
/** Natural rubber. One link is a Kuhn segment of cis-polyisoprene at 298 K (C. Svaneborg and R. Everaers,
 * arXiv:1808.03509, table 1). Heat per volume: Z. Xie et al., arXiv:1604.02686. */
export const natural = Object.freeze({ link:.934e-9, molar:.12860, density:910, heat:1.8e6, expansion:6.6e-4 });
/** A band of a common size, laid flat: 90 mm long, 3 mm wide and 1 mm thick, with two strands. */
export const common = Object.freeze({ length:.09, width:3e-3, thick:1e-3, strands:2 });
export const reference = 300;

/** L(y) = coth y − 1/y, the mean share of its full length that a chain under the pull y kT/b has. */
export function langevin(y) {
  if (Math.abs(y)<.02) { const s = y*y; return y*(1/3-s*(1/45-s*(2/945-s/4725))); }
  return 1/Math.tanh(y)-1/y;
}
const slopeOf = y => { if (Math.abs(y)<.02) { const s = y*y; return 1/3-s*(1/15-s*2/189); } const q = 1/Math.sinh(y); return 1/(y*y)-q*q; };
/** The pull on a chain that has the share x of its full length, in units of kT/b. */
export function inverseLangevin(x) {
  if (!(x>=0 && x<1)) throw new RangeError("A chain has from 0 to 1 of its full length");
  let y = x*(3-x*x)/(1-x*x); // A. Cohen, Rheol. Acta 30, 270 (1991), within 5%
  for (let i=0;i<30;i++) {
    const next = y-(langevin(y)-x)/slopeOf(y);
    if (Math.abs(next-y)<=1e-15*Math.max(1,y)) return next;
    y = next;
  }
  return y;
}
// ln(y/sinh y) without overflow
const logRatio = y => y<1e-3 ? -y*y/6 : Math.log(2*y)-y-Math.log1p(-Math.exp(-2*y));
/** What a chain of N links loses in entropy when it has the share x of its full length, in units of k. */
export const shapesLost = (x,N) => { const y = inverseLangevin(x); return N*(x*y+logRatio(y)); };

/** How much longer a chain between two junctions is, where the band is λ times as long and keeps its volume. */
export const chainStretch = e => Math.sqrt((e*e+2/e)/3);
/** The share of its full length that such a chain has. At rest it is 1/√N, the size of a free coil. */
export const share = (e,N) => chainStretch(e)/Math.sqrt(N);
/** The strain energy of one chain over kT, and its slope. Both are 0 at rest. */
export const strain = (e,N) => shapesLost(share(e,N),N)-shapesLost(1/Math.sqrt(N),N);
export const strainSlope = (e,N) => { const x = share(e,N); return inverseLangevin(x)/(3*x)*(e-1/(e*e)); };
/** The slope of a Gaussian network, which never runs out of length. */
export const springSlope = e => e-1/(e*e);
/** The stretch at which its chains have the share x of their full length. */
export function reach(N,x=.92) {
  const target = 3*N*x*x;
  let e = Math.sqrt(target);
  for (let i=0;i<40;i++) e -= (e*e+2/e-target)/(2*e-2/(e*e));
  return e;
}

/**
 * A band of `size` with `links` in each chain. Joining the chains more often makes them shorter and more of them.
 * Four chains meet in a junction. The junctions move too, which halves the stiffness (the phantom network).
 */
export function band({ links, expands=false }, size=common, stuff=natural) {
  if (!(links>=4)) throw new RangeError("A chain needs a few links");
  const area = size.width*size.thick*size.strands, volume = area*size.length, moles = stuff.density/(links*stuff.molar)/2;
  return Object.freeze({ N:links, length:size.length, area, volume, mass:volume*stuff.density, heat:volume*stuff.heat, chains:moles*avogadro*volume,
    nk:moles*gas*volume, modulus:moles*gas*reference, a:expands ? stuff.expansion/3 : 0, link:stuff.link,
    around:2*(size.width+size.thick)*size.strands*size.length });
}
const grown = (b,T) => 1+b.a*(T-reference);
/** The stretch of the chains. A band that has gone slack is at rest. */
export const inner = (b,l,T) => Math.max(1,l/grown(b,T));
/** The pull of the band in N, at l times its resting length. */
export const pull = (b,l,T) => { const g = grown(b,T); return b.nk*T*strainSlope(inner(b,l,T),b.N)/(g*b.length); };
/** What its stretch takes from the entropy of the shapes, in J/K, and the entropy of the whole band, from 0 at rest at 300 K. */
export const shapeEntropy = (b,l,T) => -b.nk*strain(inner(b,l,T),b.N);
export function entropy(b,l,T) {
  const e = inner(b,l,T);
  return b.heat*Math.log(T/reference)+shapeEntropy(b,l,T)+(b.a ? b.nk*T*strainSlope(e,b.N)*e*b.a/grown(b,T) : 0);
}
/** Its internal energy in J, from 0 at rest at 300 K. Without ordinary expansion stretching doesn't change it. */
export const energy = (b,l,T) => b.heat*(T-reference)+(b.a ? b.nk*T*T*strainSlope(inner(b,l,T),b.N)*inner(b,l,T)*b.a/grown(b,T) : 0);
/** The heat that warms it by a kelvin at one length, in J/K. */
export const warmth = (b,l,T) => { if (!b.a) return b.heat; const d = .01; return (energy(b,l,T+d)-energy(b,l,T-d))/(2*d); };

/** The temperature after a stretch from l to m that lets no heat through. */
export function isentrope(b,l,T,m) {
  const s = entropy(b,l,T);
  let to = T*Math.exp(b.nk*(strain(inner(b,m,T),b.N)-strain(inner(b,l,T),b.N))/b.heat);
  if (!b.a) return to;
  for (let i=0;i<20;i++) {
    const step = (entropy(b,m,to)-s)*to/warmth(b,m,to);
    to -= step;
    if (Math.abs(step)<1e-12*to) break;
  }
  return to;
}
/** The length at which it carries a load of `force` in N. */
export function balance(b,force,T) {
  let lo = 1, hi = reach(b.N,.995)*grown(b,T);
  if (pull(b,hi,T)<=force) return hi;
  for (let i=0;i<60;i++) { const mid = (lo+hi)/2; if (pull(b,mid,T)<force) lo = mid; else hi = mid; }
  return (lo+hi)/2;
}
/** Where warming at a fixed length leaves the pull as it is. Below it the band behaves like other solids. */
export function inversion(b,T=reference) {
  if (!b.a) return 1;
  const change = l => pull(b,l,T+.01)-pull(b,l,T-.01);
  let lo = 1.0001, hi = 2;
  for (let i=0;i<60;i++) { const mid = (lo+hi)/2; if (change(mid)<0) lo = mid; else hi = mid; }
  return (lo+hi)/2;
}
