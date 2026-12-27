import { test } from "node:test";
import assert from "node:assert/strict";
import { exactRing, sampleRing, finiteSizeScan } from "../js/ising-benchmark.js";

function near(actual, expected, tolerance = 2e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} vs ${expected} ± ${tolerance}`);
}

// An independent finite Gibbs sum. List every configuration and count each
// forward bond directly. No transfer products or local energy changes.
function enumerate({ size, temp, coupling = 1, field = 0 }, square = false) {
  const n = square ? size ** 2 : size;
  let z = 0, e = 0, e2 = 0, m = 0, abs = 0, m2 = 0, m4 = 0;
  for (let bits = 0; bits < 2 ** n; bits++) {
    const s = Array.from({ length: n }, (_, i) => bits & (1 << i) ? 1 : -1);
    let energy = 0, moment = 0;
    for (let i = 0; i < n; i++) {
      const right = (i + 1) % size === 0 ? i + 1 - size : i + 1;
      energy -= coupling * s[i] * s[right] + field * s[i];
      if (square) energy -= coupling * s[i] * s[(i + size) % n];
      moment += s[i];
    }
    const w = Math.exp(-energy / temp);
    z += w;
    e += w * energy;
    e2 += w * energy ** 2;
    m += w * moment;
    abs += w * Math.abs(moment);
    m2 += w * moment ** 2;
    m4 += w * moment ** 4;
  }
  return {
    logZ: Math.log(z), energy: e / z / n, m: m / z / n, absM: abs / z / n,
    heatCapacity: (e2 / z - (e / z) ** 2) / n / temp ** 2,
    susceptibility: (m2 / z - (m / z) ** 2) / n / temp,
    susceptibilityAbs: (m2 / z - (abs / z) ** 2) / n / temp,
    binder: 1 - m4 * z / (3 * m2 ** 2),
  };
}

test("finite transfer matrix agrees with enumeration including loops and parallel bonds", () => {
  for (const size of [1, 2, 3, 4, 7, 9]) {
    for (const coupling of [-1.1, 0, 1]) {
      for (const field of [-.34, 0, .63, 2.2]) {
        const settings = { size, coupling, field, temp: 1.17 };
        const exact = exactRing(settings), direct = enumerate(settings);
        for (const [key, value] of Object.entries(exact)) near(value, direct[key]);
      }
    }
  }
});

test("field and temperature derivatives give the two response functions", () => {
  const p = { size: 27, temp: 1.1, field: .13 }, d = 1e-6;
  const slope = (key, output) => (exactRing({ ...p, [key]: p[key] + d })[output]
    - exactRing({ ...p, [key]: p[key] - d })[output]) / (2 * d);
  near(slope("field", "m"), exactRing(p).susceptibility, 2e-8);
  near(slope("temp", "energy"), exactRing(p).heatCapacity, 2e-8);
});

test("large rings and very cold odd antiferromagnets retain the relevant energy differences", () => {
  // At zero field Z = (2 cosh βJ)^N [1 + tanh(βJ)^N]. The second term
  // is below floating-point resolution here, including for its derivatives.
  const size = 10 ** 9, temp = 2, x = 1 / temp;
  const result = exactRing({ size, temp });
  near(result.logZ / size, Math.log(2 * Math.cosh(x)));
  near(result.energy, -Math.tanh(x));
  near(result.heatCapacity, (x / Math.cosh(x)) ** 2);
  near(result.susceptibility, Math.exp(2 * x) / temp);
  // For an odd antiferromagnet each of the two M = ±1 sectors has N
  // single-defect states. Extra defect pairs cost 4J in magnitude.
  const cold = 1e-17;
  const odd = exactRing({ size: 5, coupling: -1, temp: cold, field: cold });
  near(odd.m, Math.tanh(1) / 5);
  near(odd.heatCapacity, 1 / (5 * Math.cosh(1) ** 2));
  near(odd.susceptibility * cold, odd.heatCapacity);
});

test("reduced observables survive changes of energy unit and near-degenerate states", () => {
  const ref = enumerate({ size: 5, temp: 1, field: 1 / 3 });
  for (const temp of [1e-200, 1e200]) {
    const x = exactRing({ size: 5, temp, coupling: temp, field: temp / 3 });
    near(x.energy / temp, ref.energy);
    near(x.heatCapacity, ref.heatCapacity);
    near(x.susceptibility * temp, ref.susceptibility);
  }
  // N = 2, J = -1. Two antiparallel states compete with the all-up
  // state near h = 2. The all-down weight is negligible at this T.
  const temp = 3e-16, field = 2 + 2 * Number.EPSILON;
  near(exactRing({ size: 2, temp, coupling: -1, field }).m, 1 / (1 + 2 * Math.exp(-2 * (field - 2) / temp)));
});

const average = a => a.reduce((total, x) => total + x, 0) / a.length;
const variance = a => average(a.map(x => x ** 2)) - average(a) ** 2;

for (const sampler of ["metropolis", "bath"]) {
  test(`${sampler} ring sampler reproduces canonical means and fluctuations`, () => {
    const p = { size: 6, field: .28, temp: 2.1, sampler, seed: 17, burnIn: 300, samples: 60000 };
    const { energy, m } = sampleRing(p), exact = enumerate(p);
    near(average(energy), exact.energy, .02);
    near(average(m), exact.m, .025);
    near(variance(energy) * p.size / p.temp ** 2, exact.heatCapacity, .025);
    near(variance(m) * p.size / p.temp, exact.susceptibility, .04);
    const free = sampleRing({ ...p, size: 1, coupling: 20, field: 0, samples: 4096 });
    assert.ok(free.energy.every(e => e === -20));
    near(average(free.m), 0, .05);
    assert.ok(free.m.some((m, i) => i && m === free.m[i - 1]));
  });

  test(`${sampler} samples after complete sweeps, retaining repeated states`, () => {
    const p = { size: 2, coupling: -1, field: -.2, temp: 2, seed: 71, burnIn: 0, sampler };
    const all = sampleRing({ ...p, samples: 100 });
    const everyThird = sampleRing({ ...p, samples: 30, burnIn: 10, stride: 3 });
    for (let i = 0; i < everyThird.m.length; i++) {
      const j = 10 + 3 * (i + 1) - 1;
      assert.equal(everyThird.m[i], all.m[j]);
      assert.equal(everyThird.energy[i], all.energy[j]);
      near(all.energy[j], 2 * all.m[j] ** 2 - 1 - p.field * all.m[j]);
    }
  });
}

test("square-lattice moments agree with the independent 3 by 3 Gibbs sum", () => {
  const [point] = finiteSizeScan({ sizes: [3], temperatures: [3.2], field: .22, samples: 120000, seed: 917 });
  const reference = enumerate(point, true);
  for (const key of ["energy", "m", "absM", "binder", "heatCapacity", "susceptibility", "susceptibilityAbs"])
    near(point[key], reference[key], .02);
});

test("size scan covers a full temperature grid with reproducible series and distinct seeds", () => {
  const settings = { sizes: [8, 12], temperatures: [2, 2.5], sampler: "bath", samples: 300, keepSeries: true };
  const points = finiteSizeScan(settings);
  assert.deepEqual(points, finiteSizeScan(settings));
  assert.deepEqual(points.map(p => [p.size, p.temp]), [[8, 2], [8, 2.5], [12, 2], [12, 2.5]]);
  assert.equal(new Set(points.map(p => p.seed)).size, 4);
  for (const { size, temp, series, susceptibility, susceptibilityAbs, binder } of points) {
    near(susceptibility, variance(series.m) * size ** 2 / temp);
    near(susceptibilityAbs, variance(series.m.map(Math.abs)) * size ** 2 / temp);
    near(binder, 1 - average(series.m.map(m => m ** 4)) / (3 * average(series.m.map(m => m ** 2)) ** 2));
  }
  const [zero] = finiteSizeScan({ sizes: [4], temperatures: [4], burnIn: 0, samples: 1, seed: 10 });
  assert.equal(zero.m, 0);
  assert.equal(zero.binder, null);
});

test("rejects invalid ensembles, sampling intervals and unsupported checkerboards", () => {
  for (const values of [{ size: 0 }, { size: 1.1 }, { temp: 0 }, { field: Infinity }, { coupling: NaN }]) {
    for (const f of [exactRing, sampleRing]) assert.throws(() => f({ size: 8, temp: 1, ...values }), RangeError);
  }
  for (const values of [{ samples: 0 }, { stride: 0 }, { burnIn: -1 }, { sampler: "unknown" },
    { start: "" }, { seed: -1 }, { size: 1e8 }]) {
    assert.throws(() => sampleRing({ size: 8, temp: 1, ...values }), RangeError);
  }
  assert.throws(() => finiteSizeScan({ sizes: [9], temperatures: [2], sampler: "bath" }), RangeError);
  assert.throws(() => finiteSizeScan({ sizes: [8], temperatures: [2], coupling: -1 }), RangeError);
  assert.throws(() => finiteSizeScan({ sizes: [], temperatures: [2] }), RangeError);
});
