// What temperature means for chances: how the number of arrangements answers to a little
// energy, and which way heat goes in single collisions. Energies are in zJ (10⁻²¹ J).
export const boltzmann = 1.380649e-2; // zJ/K

/** By what factor a packet of energy changes the number of arrangements of a large body at T. */
export const gain = (packet, T) => Math.exp(packet/(boltzmann*T));

/** The mean energy that passes in one head-on collision is this share of k_B (Ta − Tb). It is 1 for equal masses. */
export const passes = (ma, mb) => 4*ma*mb/(ma+mb)**2;

/** Heat from an atom of A to one of B in one head-on collision, both drawn from the Maxwell distribution
 *  and weighted by how fast they meet. Forward and backward heat are both exponential, with the means
 *  `on` and `back` in zJ. Their difference is the mean heat, and 1/back − 1/on = 1/k_B Tb − 1/k_B Ta. */
export function tails(Ta, Tb, ma, mb) {
  const share = passes(ma,mb), a = boltzmann*Ta, b = boltzmann*Tb, half = share*(a-b)/2, root = Math.sqrt(half*half+share*a*b);
  return { on:root+half, back:root-half };
}
/** The chance that the heat of n collisions together goes from B to A. It is that of at least n heads in
 *  2n − 1 throws of a coin that shows heads with the chance for one collision. */
export function backwards(n, Ta, Tb, ma, mb) {
  const { on, back } = tails(Ta,Tb,ma,mb), x = back/(on+back), m = 2*n-1;
  if (x>.5) return 1-backwards(n,Tb,Ta,mb,ma);
  let term = n*Math.log(x)+(n-1)*Math.log1p(-x), sum = 0;
  for (let j=1;j<n;j++) term += Math.log((m-j+1)/j);
  term = Math.exp(term);
  for (let j=n;j<=m && term>0;j++) {
    sum += term;
    term *= (m-j)/(j+1)*x/(1-x);
    if (term<1e-17*sum) break;
  }
  return sum;
}
/** What n random collisions add up to, apart from the temperatures and the masses: [Σ r²/2, Σ r z]. */
export function throws(n, random) {
  let half = 0, cross = 0;
  for (let i=0;i<n;i++) {
    const e = -Math.log1p(-random()), z = Math.sqrt(-2*Math.log1p(-random()))*Math.cos(2*Math.PI*random());
    half += e;
    cross += Math.sqrt(2*e)*z;
  }
  return [half,cross];
}
/** The heat from A to B in zJ of such collisions at two temperatures. */
export function heatOf([half,cross], Ta, Tb, ma, mb) {
  const share = passes(ma,mb), a = boltzmann*Ta, b = boltzmann*Tb;
  return share*(a-b)*half+Math.sqrt(share*a*b)*cross;
}
