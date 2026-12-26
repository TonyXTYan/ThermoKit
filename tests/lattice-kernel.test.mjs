import { test } from "node:test";
import assert from "node:assert/strict";
import { latticeKernel } from "../js/lattice-kernel.js";

const unit = 2 ** 31;
const initial = n => Uint8Array.from({ length: n ** 2 }, (_, i) => (i * i + i * 17) % 107 < 54);

function neighbours(cells, n, x, y) {
  const at = (u, v) => cells[(u + n) % n + n * ((v + n) % n)];
  return at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1);
}

test("each checkerboard pass reads a fixed opposite colour across both periodic seams", () => {
  const n = 18, kernel = latticeKernel(n);
  for (let target = 0; target <= 4; target++) {
    const cells = initial(n), thresholds = new Uint32Array(5);
    thresholds[target] = unit;
    let expected = cells.slice();
    for (let colour = 0; colour < 2; colour++) {
      expected = expected.map((old, i) => {
        const x = i % n, y = Math.floor(i / n);
        if ((x + y) % 2 !== colour) return old;
        return Number(neighbours(expected, n, x, y) === target);
      });
    }
    kernel.sweep(cells, thresholds, 0, 0);
    assert.deepEqual(cells, expected);
  }
});

test("the 31-bit comparison is strict, including the zero seed and first site", () => {
  const kernel = latticeKernel(16), cells = new Uint8Array(16 ** 2);
  // Three successive mixes of 0x6a09e667, reduced mod 2^32, then shifted by 1.
  for (const [threshold, bit] of [[1918103641, 0], [1918103642, 1]]) {
    kernel.sweep(cells, new Uint32Array(5).fill(threshold), 0, 0);
    assert.equal(cells[0], bit);
  }
});

test("without a DOM, acceleration requests still replay exactly in arbitrary batches", () => {
  const kernel = latticeKernel(30, true);
  assert.equal(kernel.accelerated, false);
  const single = initial(30), batch = single.slice();
  const table = new Uint32Array([0, 102569493, 1132073219, 1846821505, unit]);
  const seed = 0xffffffff, step = 2 ** 32 - 7;
  kernel.sweep(batch, table, seed, step, 0);
  assert.deepEqual(batch, single);
  for (let i = 0; i < 17; i++) kernel.sweep(single, table, seed, step + i);
  kernel.sweep(batch, table, seed, step, 17);
  assert.deepEqual(batch, single);
  kernel.close();
});

test("both colours sample the supplied conditional probabilities for all five neighbour counts", () => {
  const n = 64, kernel = latticeKernel(n);
  const p = [1 / 8, 1 / 4, 1 / 2, 3 / 4, 7 / 8];
  const thresholds = Uint32Array.from(p, probability => probability * unit);
  const trials = new Uint32Array(10), hits = new Uint32Array(10);
  const before = initial(n);
  for (let step = 0; step < 128; step++) {
    const after = before.slice();
    kernel.sweep(after, thresholds, 951, step);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const colour = (x + y) % 2;
        const k = neighbours(colour ? after : before, n, x, y);
        trials[5 * colour + k]++;
        hits[5 * colour + k] += after[y * n + x];
      }
    }
  }
  trials.forEach((total, i) => {
    const probability = p[i % 5], sigma = Math.sqrt(total * probability * (1 - probability));
    assert.ok(total > 1000);
    assert.ok(Math.abs(hits[i] - total * probability) < 6 * sigma);
  });
});

test("for independent half-filled sites, neighbours, sweeps and seeds decorrelate", () => {
  const kernel = latticeKernel(128), half = new Uint32Array(5).fill(unit / 2);
  function sample(seed, step) {
    const cells = new Uint8Array(128 ** 2);
    kernel.sweep(cells, half, seed, step);
    return cells;
  }
  const a = sample(1, 0), b = sample(1, 1), c = sample(2, 0);
  for (const other of [i => a[i + 1], i => b[i], i => c[i]]) {
    let zeros = 0;
    for (let i = 0; i < a.length; i += 2) zeros += Number(!a[i] && !other(i));
    // Independent pairs are both vacant with probability 1/4.
    const pairs = a.length / 2;
    assert.ok(Math.abs(zeros - pairs / 4) < 6 * Math.sqrt(pairs * 3 / 16));
  }
});

test("invalid dimensions, occupancies, probability tables and sweep counters are rejected", () => {
  for (const n of [6, 9, 17, 32.5, 130]) assert.throws(() => latticeKernel(n), RangeError);
  const kernel = latticeKernel(16), cells = initial(16), table = new Uint32Array(5);
  for (const args of [
    [cells.subarray(1), table, 0, 0], [cells.slice().fill(2), table, 0, 0],
    [cells.slice().fill(2, -1), table, 0, 0, 0],
    [cells, table.slice(1), 0, 0], [cells, table.slice().fill(unit + 1), 0, 0],
    [cells, table, -1, 0], [cells, table, 0, 1.5], [cells, table, 0, 0, -1],
  ]) assert.throws(() => kernel.sweep(...args), RangeError);
});
