import { exactRing, sampleRing, finiteSizeScan } from "./ising-benchmark.js";
import { analyseSeries, splitRhat } from "./uncertainty.js";
import { isingCritical } from "./ising.js";

// Retain compact results for scans. The raw series can still be obtained
// through sampleRing or finiteSizeScan and passed directly to analyseSeries.
function estimate(values, method) {
  const { acf, ...summary } = analyseSeries(values, {method, includeAcf:false});
  return summary;
}

// Start from opposite polarisations to make trapping visible. Keep the
// chains separate so a mean near zero cannot hide two frozen phases.
export function compareRing({size, temp, field = 0, coupling = 1,
  burnIn = 200, samples = 2000, stride = 1, seed = 1}) {
  if (!Number.isSafeInteger(samples) || samples < 4 || !Number.isInteger(seed)
      || seed < 0 || seed > 0xffffffff) throw new RangeError("Invalid samples or seed");
  const settings = {size, temp, field, coupling, burnIn, samples, stride};
  const exact = exactRing(settings);
  const runs = ["metropolis","bath"].map((sampler,i) => {
    const chains = ["up","down"].map((start,j) => {
      const runSeed = (seed + 2*i + j) >>> 0;
      return {start, seed:runSeed, series:sampleRing({...settings, sampler, start, seed:runSeed})};
    });
    const compare = key => ({
      exact: exact[key],
      rhat: splitRhat(chains.map(c => c.series[key])),
      chains: chains.map(({start, seed, series}) => {
        const stats = estimate(series[key]);
        return {start, seed, ...stats, error:stats.mean - exact[key]};
      }),
    });
    return {sampler, energy:compare("energy"), m:compare("m")};
  });
  return {settings, exact, runs};
}

// Zero-field square lattice. Test the known 2D exponents ν=1, β=1/8,
// γ=7/4, rather than fitting them from a few small lattices.
export function scalingScan(settings) {
  if ((settings.field ?? 0) !== 0 || (settings.samples ?? 1000) < 4)
    throw new RangeError("Scaling requires zero field and at least four observations");
  const method = settings.sampler === "bath" ? "batch" : "geyer";
  return finiteSizeScan({...settings, keepSeries:true}, ({series, ...point}) => {
    const {size, temp, absM} = point;
    // At zero field the exact finite-volume mean is zero even for a
    // cold lattice. A trapped run's squared sample mean biases the usual
    // connected estimator downwards. Retain both quantities.
    const response = series.m.map(m => size**2 * m**2 / temp);
    const diagnostics = {
      energy:estimate(series.energy, method), m:estimate(series.m, method),
      absM:estimate(series.m.map(Math.abs), method), response:estimate(response, method),
    };
    return {...point, diagnostics,
      scaledTemperature: size * (temp / isingCritical - 1),
      scaledMagnetisation: size ** (1/8) * absM,
      symmetrySusceptibility: diagnostics.response.mean,
      scaledSusceptibility: diagnostics.response.mean / size ** (7/4),
    };
  });
}
