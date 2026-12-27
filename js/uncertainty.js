// Uniformly spaced scalar measurements, after any burn-in. A diagnostic
// cannot establish stationarity or detect every unvisited phase.
function check(values, minLength) {
  if (!(Array.isArray(values) || ArrayBuffer.isView(values)) ||
      !Number.isSafeInteger(values.length) || values.length < minLength)
    throw new RangeError(`Expected at least ${minLength} observations`);
  for (const x of values) if (!Number.isFinite(x)) throw new RangeError("Non-finite observation");
}

// Centre relative to a nearby origin to preserve small fluctuations.
function moments(x) {
  const n = x.length, origin = x[0];
  let offset = 0;
  for (const v of x) offset += (v - origin) / n;
  const residual = Float64Array.from(x, v => (v - origin) - offset);
  let sum = 0;
  for (const d of residual) sum += d*d;
  if (!Number.isFinite(sum) || (sum/(n-1) === 0 && x.some(v => v !== origin)))
    throw new RangeError("Rescale observations before calculating variance");
  return {mean: origin + offset, variance: sum / (n-1), residual};
}

// Unnormalised radix-2 transform. Inverse normalisation cancels in ρ(k).
function transform(re, im, sign) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n / 2;
    while (j >= bit) { j -= bit; bit /= 2; }
    j += bit;
    if (j > i) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let width = 2; width <= n; width *= 2) {
    for (let k = 0; k < width/2; k++) {
      const angle = sign * 2*Math.PI*k / width, c = Math.cos(angle), s = Math.sin(angle);
      for (let a = k; a < n; a += width) {
        const b = a + width/2;
        const u = re[b]*c - im[b]*s, v = re[b]*s + im[b]*c;
        re[b] = re[a] - u; im[b] = im[a] - v;
        re[a] += u; im[a] += v;
      }
    }
  }
}

// Linear autocorrelation via the power spectrum of a zero-padded signal.
// Both covariance sums use the same divisor n, including near the tail.
function correlations(residual, variance) {
  const n = residual.length, padded = 2 ** Math.ceil(Math.log2(2*n-1));
  const re = new Float64Array(padded), im = new Float64Array(padded);
  const scale = Math.sqrt(variance);
  for (let i = 0; i < n; ++i) re[i] = residual[i] / scale;
  transform(re, im, -1);
  for (let i = 0; i < padded; i++) re[i] = re[i]**2 + im[i]**2;
  im.fill(0);
  transform(re, im, 1);
  const zero = re[0];
  return Float64Array.from(re.subarray(0,n), v => v / zero);
}

export function analyseSeries(values, {method = "geyer", includeAcf = true} = {}) {
  if (!["geyer","batch"].includes(method)) throw new RangeError("Unknown variance estimator");
  check(values, 2);
  const n = values.length;
  const { mean, variance, residual } = moments(values);
  const result = {method, n, mean, variance, acf:null, inefficiency:null, ess:null, mcse:null, lastLag:null};
  if (!variance) return {...result, warning:"constant"};
  const acf = includeAcf || method === "geyer" ? correlations(residual, variance) : null;
  if (includeAcf) result.acf = acf;
  if (n < 4) return {...result, warning:"too-short"};

  // Non-overlapping batch means also apply to a non-reversible sweep.
  // Discard incomplete trailing batches only in the long-run variance.
  if (method === "batch") {
    const width = Math.floor(Math.sqrt(n)), count = Math.floor(n/width);
    const means = new Float64Array(count);
    for (let j = 0; j < count; j++)
      for (let i = 0; i < width; i++) means[j] += residual[j*width+i]/width;
    const inefficiency = Math.max(1, width * (moments(means).variance / variance));
    const ess = n / inefficiency;
    return {...result, width, count, inefficiency, ess, mcse: Math.sqrt(variance) / Math.sqrt(ess),
      warning: count < 20 ? "few-batches" : ess < 50 ? "low-ess" : null};
  }

  // Geyer's initial monotone sequence for reversible chains. Keep a
  // conservative floor of one on variance inflation for anticorrelations.
  let previous = Infinity, total = 0;
  for (let k = 0; k+1 < n; k += 2) {
    const pair = acf[k] + acf[k+1];
    if (pair <= 0) break;
    previous = Math.min(previous, pair);
    total += previous;
    result.lastLag = k+1;
  }
  const inefficiency = Math.max(1, 2*total-1);
  const ess = n / inefficiency;
  return {...result, inefficiency, ess, mcse: Math.sqrt(variance) / Math.sqrt(ess),
    warning: ess < 50 ? "low-ess" : null};
}

// Classical split R-hat. Drop the central observation of each odd-length
// chain. A zero within-chain variance makes the ratio undefined.
export function splitRhat(chains) {
  if (!Array.isArray(chains) || chains.length < 2)
    throw new RangeError("Supply at least two independently started chains");
  const halves = [];
  for (const x of chains) {
    check(x, 4);
    if (x.length !== chains[0].length) throw new RangeError("Unequal chain lengths");
    const n = Math.floor(x.length / 2);
    halves.push(moments(x.slice(0,n)), moments(x.slice(-n)));
  }
  const within = halves.reduce((s,h) => s + h.variance / halves.length, 0);
  if (within === 0) return null;
  const n = Math.floor(chains[0].length / 2);
  const between = moments(halves.map(h => h.mean)).variance;
  return Math.hypot(Math.sqrt((n-1)/n), Math.sqrt(between)/Math.sqrt(within));
}
