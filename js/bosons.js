// N indistinguishable, non-interacting bosons in five non-degenerate
// orbitals of energies 0, Δ, 2Δ, 3Δ, 4Δ. Each occupation vector counts
// once. The energy shell q is in units of Δ and theta = k_B T/Δ.
function distribution(counts) {
  const total = counts.reduce((sum,c)=>sum+c,0);
  const prob = counts.map(c=>c/total);
  const mean = prob.reduce((sum,p,n)=>sum+n*p,0);
  const variance = prob.reduce((sum,p,n)=>sum+p*(n-mean)**2,0);
  return {prob,mean,variance};
}

export function bosons({N=6,theta=2,q=4}={}) {
  if (!(Number.isInteger(N) && N>=1 && N<=20 && Number.isFinite(theta) && theta>0
        && Number.isInteger(q) && q>=0 && q<=4*N))
    throw new RangeError("Expected 1–20 bosons, positive reduced temperature and integer shell in [0, 4N]");
  const counts = Array.from({length:4*N+1},()=>Array(N+1).fill(0));
  const examples = [];
  function place(remaining,energy,ns) {
    const level = ns.length;
    if (level===4) {
      const shell = energy+4*remaining;
      counts[shell][ns[0]]++;
      if (shell===q) examples.push([...ns,remaining]);
      return;
    }
    for (let n=0;n<=remaining;n++) place(remaining-n,energy+level*n,[...ns,n]);
  }
  place(N,0,[]);
  const thermal = Array(N+1).fill(0);
  const weights = counts.map((row,k)=>{
    const w = Math.exp(-k/theta);
    row.forEach((c,n)=>{ thermal[n]+=c*w; });
    return w*row.reduce((sum,c)=>sum+c,0);
  });
  // Count directly on each shell, even if its Gibbs weight underflows.
  const fixed = distribution(counts[q]), canonical = distribution(thermal);
  const energy = distribution(weights);
  let within = 0, between = 0;
  counts.forEach((row,k)=>{
    const group = distribution(row);
    within += energy.prob[k]*group.variance;
    between += energy.prob[k]*(group.mean-canonical.mean)**2;
  });
  return {N,theta,q,examples,fixed,canonical,energy,within,between};
}
