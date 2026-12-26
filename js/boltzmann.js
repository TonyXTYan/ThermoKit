// An exactly six-level canonical system. Each of the g distinct states at
// the first excited energy has the same weight. Other levels are singlets.
// T and gap = Δ/k_B are in kelvin. mean is in units of Δ, S and C in k_B.
export function boltzmann({ T=400, gap=250, g=3 }={}) {
  if (!(Number.isFinite(T) && T>0 && Number.isFinite(gap) && gap>0 && Number.isSafeInteger(g) && g>=1))
    throw new RangeError("Expected positive temperature, spacing and integer degeneracy");
  const x = gap/T;
  const weights = Array.from({length:6},(_,i)=>i===0 ? 1 : (i===1 ? g : 1)*Math.exp(-i*x));
  const excited = weights.slice(1).reduce((a,b)=>a+b,0);
  const Z = 1+excited;
  const prob = weights.map(w=>w/Z);
  const mean = prob.reduce((a,p,i)=>a+i*p,0);
  const variance = prob.reduce((a,p,i)=>a+(i-mean)**2*p,0);
  // βF = −log Z. Fluctuations give d⟨E⟩/dT at fixed level spacing.
  return {T,gap,g,Z,mean,S:Math.log1p(excited)+(mean ? x*mean : 0),
    C:variance ? x*(x*variance) : 0,prob};
}

// Independent preparations in the same heat bath, including the case where
// round-off leaves the last cumulative probability a little below one.
export function drawLevel(prob, random) {
  let u = random();
  for (let i=0; i<prob.length-1; i++) {
    u -= prob[i];
    if (u<0) return i;
  }
  return prob.length-1;
}
