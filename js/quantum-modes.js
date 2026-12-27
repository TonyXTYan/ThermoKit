import { quantum } from "./quantum.js";

function checked(result) {
  if (!Object.values(result).every(Number.isFinite))
    throw new RangeError("Result outside the finite floating-point range");
  return result;
}

// A single spin-resolved orbital in the grand canonical ensemble.
// x = (energy − chemical potential)/(k_B T). logZ is the natural
// logarithm of the grand partition function. Both moments count particles.
export function quantumMode({statistics,x}={}) {
  if (!Number.isFinite(x)) throw new RangeError("Expected a finite reduced energy");
  if (statistics==="bose") {
    // The unrestricted geometric sum converges only for x > 0.
    const {be:mean,mb:q} = quantum({x});
    const logZ = x<Math.LN2 ? -Math.log(-Math.expm1(-x)) : -Math.log1p(-q);
    return {statistics,x,...checked({mean,variance:mean*(1+mean),logZ})};
  }
  if (statistics!=="fermi") throw new RangeError("Expected bose or fermi statistics");
  // Use the hole probability on the filled side. Subtracting a rounded
  // mean from one would lose the fluctuations for x below about −37.
  const q = Math.exp(-Math.abs(x));
  const mean = (x<0 ? 1 : q)/(1+q);
  const variance = q/(1+q)**2;
  const logZ = Math.max(0,-x)+Math.log1p(q);
  return {statistics,x,mean,variance,logZ};
}

// Finite list of independent, non-interacting orbitals. Each level's
// degeneracy counts distinct modes at its energy, including spin. Energies,
// mu and kT share one energy unit. The number of particles can fluctuate.
// Per-level mean, variance and logZ refer to one of the degenerate modes.
export function quantumGas({statistics,levels,mu,kT}={}) {
  if (!Array.isArray(levels) || !levels.length || !Number.isFinite(mu)
      || !Number.isFinite(kT) || kT<=0)
    throw new RangeError("Expected energy levels, finite mu and positive kT");
  let meanNumber=0, numberVariance=0, meanEnergy=0, logZ=0;
  const modes = [];
  for (const level of levels) {
    const {energy,degeneracy=1} = level ?? {};
    if (!Number.isFinite(energy) || !Number.isSafeInteger(degeneracy) || degeneracy<1)
      throw new RangeError("Expected finite energy and positive integer degeneracy");
    const mode = quantumMode({statistics,x:(energy-mu)/kT});
    modes.push({energy,degeneracy,...mode});
    meanNumber += degeneracy*mode.mean;
    numberVariance += degeneracy*mode.variance;
    meanEnergy += (degeneracy*mode.mean)*energy;
    logZ += degeneracy*mode.logZ;
  }
  return {statistics,mu,kT,levels:modes,...checked({meanNumber,numberVariance,meanEnergy,logZ})};
}

// Planck's law per ordinary frequency (Hz), positive T (K), zero chemical
// potential, vacuum energy removed. Two polarisations give 8πν²/c³ modes
// per m³ per Hz. Isotropic radiance Bν = c uν/(4π).
// SI outputs are J per mode, J/(m³ Hz) and W/(m² sr Hz), respectively.
const h = 6.62607015e-34, k = 1.380649e-23, c = 299792458;
export function photonSpectrum({T,frequency}={}) {
  if (!Number.isFinite(T) || T<=0 || !Number.isFinite(frequency) || frequency<=0)
    throw new RangeError("Expected positive temperature and frequency");
  const x = (h/k)*(frequency/T);
  const {be:mean} = quantum({x});
  // Work in logs when exp(−x) is subnormal. Even when occupation rounds
  // to zero, the density of modes can still lift a spectrum into range.
  const logMean = -x-Math.log(-Math.expm1(-x));
  const logEnergy = Math.log(h)+Math.log(frequency)+logMean;
  const logDensity = Math.log(8*Math.PI/c**3)+2*Math.log(frequency)+logEnergy;
  const meanEnergy = Math.exp(logEnergy);
  const density = Math.exp(logDensity);
  const radiance = Math.exp(logDensity+Math.log(c/(4*Math.PI)));
  return checked({T,frequency,x,mean,meanEnergy,density,radiance});
}
