// Grand canonical occupations of one ideal, non-degenerate orbital. Hold
// x = (E−μ)/(k_B T) positive so all three laws are defined at the same x.
export function quantum({x=.8}={}) {
  if (!Number.isFinite(x) || x<=0) throw new RangeError("Expected (E−μ)/(k_B T) > 0");
  const mb = Math.exp(-x);
  return {x,be:mb/-Math.expm1(-x),mb,fd:mb/(1+mb)};
}

// Probabilities of exactly n particles in the orbital, in the three
// ensembles. The classical ideal gas has its Gibbs factor 1/n!.
export function occupancyProb({x,mb,fd}, n) {
  if (!Number.isSafeInteger(n) || n<0) throw new RangeError("Expected a non-negative occupation number");
  let poisson = Math.exp(-mb);
  for (let i=1; i<=n && poisson>0; i++) poisson *= mb/i;
  return {be:-Math.expm1(-x)*Math.exp(-n*x),mb:poisson,fd:n===0 ? 1-fd : n===1 ? fd : 0};
}

// Invert the geometric CDF and sample a Poisson count by unit-rate
// exponential arrivals up to time mb. mb ≤ 1, so the loop stays short.
export function drawOccupations({x,mb,fd}, random) {
  const be = Math.floor(-Math.log1p(-random())/x);
  let n = 0, product = 1;
  const limit = Math.exp(-mb);
  while ((product *= random())>limit) n++;
  return {be,mb:n,fd:Number(random()<fd)};
}
