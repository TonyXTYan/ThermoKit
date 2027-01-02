// Two levels (0, Δ), thermal start, x = Δ/(k_B T). A symmetric bit
// error affects the report only. Its copy repeats even a wrong report.
// Work is positive out, in k_B T, and information uses natural logarithms.
// Bernoulli D(p+shift || p). Subtract the cancelling linear terms
// analytically and use the series near zero, including a blind report.
function klTerm(z) {
  if (z<=-1) return 1;
  if (Math.abs(z)<.01) {
    const tail = 1/30+z*(-1/42+z/56);
    return z*z*(1/2+z*(-1/6+z*(1/12+z*(-1/20+z*tail))));
  }
  return (1+z)*Math.log1p(z)-z;
}
const divergence = (p,shift) => p*klTerm(shift/p)+(1-p)*klTerm(-shift/(1-p));

export function feedback({x=1,error=0,act="copy"}={}) {
  if (!(Number.isFinite(x) && x>0 && x<=30 && Number.isFinite(error)
        && error>=0 && error<=.5 && ["read","copy","never"].includes(act)))
    throw new RangeError("Expected 0 < Δ/kT ≤ 30, a bit error in [0, ½] and a feedback time");
  const bias = Math.tanh(x/2); // 1-2p even when p rounds to 1/2
  const p = x<1 ? (1-bias)/2 : 1/(1+Math.exp(x));
  const contrast = 1-2*error, shift = p*contrast;
  const report = error+shift;
  // An excited report warrants a swap only if its posterior favours
  // excitation. A ground report never warrants one for x > 0.
  const swap = act!=="never" && p>error;
  const final = swap ? error : p;
  const work = swap ? x*(x<1 ? (contrast-bias)/2 : p-error) : 0;
  // h(r)-h(e) = (r-e) log((1-r)/r) + D(e || r). Both terms are
  // non-negative, even when the two entropies would round to the same value.
  const information = shift*Math.log1p(bias*contrast/report)+divergence(report,-shift);
  const posterior = [p*error/(1-report),p*(1-error)/report];
  // Evaluate each final posterior minus p before rounding the posterior.
  const covariance = (1-p)*shift;
  const ground = -covariance/(1-report);
  const excited = (swap ? error*bias-p*shift : covariance)/report;
  const residual = (1-report)*divergence(p,ground)+report*divergence(p,excited);
  return {x,error,act,p,report,posterior,swap,final,work,information,residual,
    rounds:[{gain:information,work:act==="read" ? work : 0},
      {gain:0,work:act==="copy" ? work : 0}]};
}
