// Van der Waals coexistence parametrised by the ratio of free volumes
// r=(g-b)/(l-b). See VanDerWaals.coexist_iff_ratio. All returned values
// are reduced by their critical values, as in phases.js.
export function coexistenceByRatio(r) {
  if (!Number.isFinite(r) || r < 1) throw new RangeError("Expected a finite ratio of at least one");
  if (r === 1) return {temp:1, p:1, liquid:1, vapour:1};
  // 1−T/Tc is asymptotic to (r−1)²/36. Reserve several ulps to
  // distinguish two stable roots from the critical inflection reliably.
  if (r-1 < 24*Math.sqrt(Number.EPSILON))
    throw new RangeError("Ratio too close to criticality to resolve");
  const z = (r-1)/(r+1);
  let x; // (l-b)/b
  if (z < .25) {
    // x = [z-(1-z²)atanh z]/[(1+z)(atanh z-z)]. Cancel z³ before
    // evaluating the two power series. The omitted tail scales as z^28.
    let numerator=0, denominator=0;
    for (let k=14; k>=1; --k) {
      numerator = numerator*z*z + 2/((2*k-1)*(2*k+1));
      denominator = denominator*z*z + 1/(2*k+1);
    }
    x = numerator / ((1+z)*denominator);
  } else {
    // Divide both polynomials by r² to retain the low-temperature branch.
    const a=1/r, u=Math.log(r);
    x=(1-a*a-2*a*u)/((1+a)*u-2*(1-a));
  }
  const y=r*x, l=1+x, g=1+y;
  const temp=(27/8)*(x/l)*(y/g)*(1/l+1/g);
  const p=27*((x*y-1)/g)/(l*l)/g;
  if (!(temp < 1 && p < 1)) throw new RangeError("Ratio too close to criticality to resolve");
  return {temp,p,liquid:l/3,vapour:g/3};
}
