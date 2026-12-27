import { acceptance, squareIsing } from "./ising.js";

// A path with fixed endpoints carries the log of its total weight and the
// conditional means and variances of E/T and total magnetisation M.
// Joining paths with a fixed intermediate spin adds independent quantities.
function join(a, b) {
  return {
    offset: a.offset + b.offset, log: a.log + b.log, e: a.e + b.e, m: a.m + b.m,
    varE: a.varE + b.varE, varM: a.varM + b.varM,
  };
}

// Sum over either value of a spin. Use total variance to avoid subtracting
// two nearly equal second moments in the low-temperature limit.
function mix(a, b) {
  // An odd antiferromagnetic ring must contain a parallel pair. Keep this
  // unavoidable cost separate so the tiny field splitting of two frustrated
  // ground states survives even when that cost dwarfs the temperature.
  if (a.offset > b.offset) [a, b] = [b, a];
  const offset = a.offset, gap = b.offset - offset;
  if (gap) b = { ...b, log: b.log - gap, e: b.e + gap };
  if (a.log < b.log) [a, b] = [b, a];
  const r = Math.exp(b.log - a.log), p = 1 / (1 + r), q = r * p;
  if (r === 0) return { ...a, offset };
  return {
    offset, log: a.log + Math.log1p(r),
    e: a.e + q * (b.e - a.e),
    m: a.m + q * (b.m - a.m),
    varE: p * a.varE + q * b.varE + p * q * (a.e - b.e) ** 2,
    varM: p * a.varM + q * b.varM + p * q * (a.m - b.m) ** 2,
  };
}

function multiply(a, b) {
  const entry = (i, j) => mix(join(a[i][0], b[0][j]), join(a[i][1], b[1][j]));
  return [[entry(0, 0), entry(0, 1)], [entry(1, 0), entry(1, 1)]];
}

function checkRing(size, temp, field, coupling) {
  if (!Number.isSafeInteger(size) || size < 1 || !(temp > 0) ||
      ![temp, field, coupling].every(Number.isFinite)) throw new RangeError("Invalid ring settings");
}

/** Exact finite-ring canonical averages, kB = 1. All but logZ are per spin.
 * The ring has N directed successor bonds, even when N = 1 or 2. */
export function exactRing({ size, temp, field = 0, coupling = 1 }) {
  checkRing(size, temp, field, coupling);
  // Measure each energy from the most favourable bond. A small field then
  // survives even when adding it directly to the coupling would round it away.
  const h = Math.abs(field) / temp, j = coupling / temp;
  // Subtract nearly cancelling terms before rounding the reduced energies.
  const split = 2 * coupling + Math.abs(field);
  const gap = Number.isFinite(split) ? split / temp : 2 * j + h;
  const base = Math.min(j, -j - h);
  const edge = (offset, e, m) => ({ offset, log: -e, e, m, varE: 0, varM: 0 });
  const parallel = Math.max(0, -gap), opposite = edge(0, Math.max(0, gap), 0);
  let power = [[edge(parallel, 0, 1), opposite], [opposite, edge(parallel, 2 * h, -1)]];
  let product;
  for (let n = size; n > 0; n = Math.floor(n / 2)) {
    if (n % 2) product = product ? multiply(product, power) : power;
    if (n > 1) power = multiply(power, power);
  }
  const trace = mix(product[0][0], product[1][1]);
  const result = {
    logZ: trace.log - base * size - trace.offset,
    energy: (base + (trace.offset + trace.e) / size) * temp,
    m: (field < 0 ? -1 : 1) * trace.m / size,
    susceptibility: trace.varM / size / temp,
    heatCapacity: trace.varE / size,
  };
  if (!Object.values(result).every(Number.isFinite)) throw new RangeError("Ring exceeds numerical range");
  return result;
}

// PCG RXS-M-XS 32-bit output permutation of a full-period linear congruential
// generator. Use bin centres to avoid an exact zero in probability comparisons.
function generator(seed) {
  return () => {
    seed = (Math.imul(seed, 747796405) + 2891336453) >>> 0;
    const x = Math.imul((seed >>> ((seed >>> 28) + 4)) ^ seed, 277803737);
    return (((x ^ (x >>> 22)) >>> 0) + .5) / 2 ** 32;
  };
}

function checkRun({ seed, start, sampler, samples, burnIn, stride }) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff ||
      !["random", "up", "down"].includes(start) || !["bath", "metropolis"].includes(sampler) ||
      ![samples, burnIn, stride].every(Number.isSafeInteger) ||
      samples < 1 || samples > 1e7 || burnIn < 0 || stride < 1) throw new RangeError("Invalid sampling settings");
}

function checkLength(n, burnIn, samples, stride) {
  if ((1 + 2 * (burnIn + samples * stride)) * n >= 2 ** 32)
    throw new RangeError("Run exceeds random stream length");
}

function record(sweep, burnIn, samples, stride) {
  const energy = new Float64Array(samples), m = new Float64Array(samples);
  for (let i = 0; i < burnIn; i++) sweep();
  for (let i = 0; i < samples; i++) {
    let state;
    for (let j = 0; j < stride; j++) state = sweep();
    energy[i] = state.energy;
    m[i] = state.m;
  }
  return { energy, m };
}

/** Random-site ring updates with replacement. Record every stride sweeps,
 * including repeated states. One sweep consists of size proposals. */
export function sampleRing({ size, temp, field = 0, coupling = 1, sampler = "metropolis",
  seed = 1, start = "random", burnIn = 100, samples = 1000, stride = 1 }) {
  checkRing(size, temp, field, coupling);
  checkRun({ seed, start, sampler, samples, burnIn, stride });
  checkLength(size, burnIn, samples, stride);
  if (size > 1e7) throw new RangeError("Too many ring sites to sample");
  if (!Number.isFinite(2 * (2 * Math.abs(coupling) + Math.abs(field))))
    throw new RangeError("Rescale ring energy units before sampling");
  const random = generator(seed);
  const spins = Int8Array.from({ length: size }, () =>
    start === "random" ? (random() < .5 ? 1 : -1) : start === "up" ? 1 : -1);
  let bonds = 0, moment = 0;
  for (let i = 0; i < size; i++) {
    bonds += spins[i] * spins[(i + 1) % size];
    moment += spins[i];
  }
  // Metropolis proposes a uniform new spin, including the current value.
  // Heat bath draws from the conditional Gibbs distribution instead.
  const flip = new Float64Array(6);
  for (const spin of [-1, 1]) {
    for (const q of [-2, 0, 2]) {
      const delta = 2 * spin * (coupling * q + field);
      flip[(spin > 0 ? 4 : 1) + q / 2] = sampler === "bath"
        ? 1 / (1 + Math.exp(delta / temp)) : .5 * acceptance(delta, temp);
    }
  }
  return record(() => {
    for (let j = 0; j < size; j++) {
      const i = Math.floor(random() * size), s = spins[i];
      // The self-bond of a single site is invariant under a flip.
      const q = size === 1 ? 0 : spins[(i + size - 1) % size] + spins[(i + 1) % size];
      if (random() < flip[(s > 0 ? 4 : 1) + q / 2]) {
        bonds -= 2 * s * q;
        moment -= 2 * s;
        spins[i] = -s;
      }
    }
    return { energy: -coupling * (bonds / size) - field * (moment / size), m: moment / size };
  }, burnIn, samples, stride);
}

// Empirical population moments. The sample means enter the variance so
// these are finite-run estimates, particularly sensitive to slow mixing.
function moments({ energy, m }, n, temp) {
  let e = 0, mean = 0, abs = 0, m2 = 0, m4 = 0;
  let varE = 0, varM = 0, varAbs = 0;
  for (let i = 0; i < m.length; i++) {
    const a = Math.abs(m[i]), count = i + 1;
    const de = energy[i] - e, dm = m[i] - mean, da = a - abs;
    e += de / count;
    mean += dm / count;
    abs += da / count;
    varE += de * (energy[i] - e);
    varM += dm * (m[i] - mean);
    varAbs += da * (a - abs);
    m2 += a ** 2;
    m4 += a ** 4;
  }
  const result = {
    energy: e, m: mean, absM: abs,
    binder: m2 ? 1 - m.length * m4 / (3 * m2 ** 2) : null,
    susceptibility: n * varM / m.length / temp,
    susceptibilityAbs: n * varAbs / m.length / temp,
    heatCapacity: n * varE / m.length / temp / temp,
  };
  if (Object.values(result).some(x => x !== null && !Number.isFinite(x)))
    throw new RangeError("Square exceeds numerical range");
  return result;
}

/** Periodic L × L squares with J = kB = 1. Fresh starts at every point.
 * The square lab flips proposed spins under Metropolis, or uses a
 * checkerboard heat bath on even widths from 8 to 128. */
export function finiteSizeScan(settings, summarise = point => point) {
  if (typeof summarise !== "function") throw new TypeError("Expected a point summary function");
  const { sizes, temperatures, field = 0, coupling = 1, sampler = "metropolis",
  seed = 1, start = "random", burnIn = 100, samples = 1000, stride = 1, keepSeries = false } = settings;
  checkRun({ seed, start, sampler, samples, burnIn, stride });
  if (coupling !== 1) throw new RangeError("Square scan requires J = 1");
  if (!Array.isArray(sizes) || !sizes.length || !Array.isArray(temperatures) || !temperatures.length)
    throw new RangeError("Expected sizes and temperatures");
  const random = generator(seed), points = [];
  for (const size of sizes) {
    checkLength(size ** 2, burnIn, samples, stride);
    for (const temp of temperatures) {
      const pointSeed = Math.floor(random() * 2 ** 32);
      const model = squareIsing({ size, temp, field, start, sampler }, generator(pointSeed));
      try {
        const series = record(model.sweep, burnIn, samples, stride);
        points.push(summarise({ size, temp, field, seed: pointSeed, ...moments(series, size ** 2, temp),
          ...(keepSeries ? { series } : {}) }));
      } finally {
        model.close();
      }
    }
  }
  return points;
}
