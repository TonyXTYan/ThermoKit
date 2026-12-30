// Two levels (0, Δ), thermal start, x = Δ/(k_B T). A symmetric bit
// error affects the report only. Its copy repeats even a wrong report.
// Work is positive out, in k_B T, and information uses natural logarithms.
const entropy = p => p===0 ? 0 : -p*Math.log(p)-(1-p)*Math.log1p(-p);
const divergence = (a,b) => a===0 ? 0 : a*Math.log(a/b);

export function feedback({x=1,error=0,act="copy"}={}) {
  if (!(Number.isFinite(x) && x>0 && x<=30 && Number.isFinite(error)
        && error>=0 && error<=.5 && ["read","copy","never"].includes(act)))
    throw new RangeError("Expected 0 < Δ/kT ≤ 30, a bit error in [0, ½] and a feedback time");
  const p = 1/(1+Math.exp(x));
  const report = p*(1-error)+(1-p)*error;
  // An excited report warrants a swap only if its posterior favours
  // excitation. A ground report never warrants one for x > 0.
  const swap = act!=="never" && p>error;
  const final = swap ? error : p;
  const work = x*(p-final);
  const information = Math.max(0,entropy(report)-entropy(error));
  const posterior = [p*error/(1-report),p*(1-error)/report];
  // Roundoff in the two cancelling logarithms can give a negative
  // relative entropy for a nearly uninformative observation.
  const residual = Math.max(0,posterior.reduce((sum,r,i)=>{
    const q = swap && i===1 ? 1-r : r;
    return sum+(i ? report : 1-report)*(divergence(q,p)+divergence(1-q,1-p));
  },0));
  return {x,error,act,p,report,posterior,swap,final,work,information,residual,
    rounds:[{gain:information,work:act==="read" ? work : 0},
      {gain:0,work:act==="copy" ? work : 0}]};
}
