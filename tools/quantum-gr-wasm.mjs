// Headless binary64 batch adapter. Input is a JSON array of homogeneous
// batches. No model names, expected values or gallery imports are needed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";

const [file, lanes] = process.argv.slice(2);
const module = new WebAssembly.Module(readFileSync(file));
assert.deepEqual(WebAssembly.Module.imports(module), []);
const wasm = new WebAssembly.Instance(module).exports;
const capacity = wasm.thermo_qg_capacity();
const run = wasm.thermo_qg_batch;
assert.equal(wasm.thermo_qg_lanes(), Number(lanes));
assert.ok(capacity >= 2);
const input = new Float64Array(wasm.memory.buffer, wasm.thermo_qg_input(), capacity * 8);
const output = new Float64Array(wasm.memory.buffer, wasm.thermo_qg_output(), capacity * 8);
assert.ok(input.byteOffset + input.byteLength <= output.byteOffset ||
          output.byteOffset + output.byteLength <= input.byteOffset);

for (const id of [NaN, Infinity, -1, 0, 1.5, 32, 2 ** 32 + 1]) assert.equal(run(id, 0), -1);
for (const n of [NaN, Infinity, -1, 0.5, capacity + 1]) assert.equal(run(1, n), -1);
for (const value of [NaN, Infinity, -Infinity]) {
  input[0] = value;
  assert.equal(run(1, 1), -1);
}
input.fill(0);
input[4] = 0.125;
assert.equal(run(1, 1), -1); // Unused input slots must be zero.

function evaluate({code, rows, size}) {
  const values = [];
  let pairs = 0;
  assert.equal(run(code, 0), 0);
  for (let i = 0; i < rows.length; i += capacity) {
    const n = Math.min(capacity, rows.length - i);
    input.fill(0, 0, n * 8);
    output.fill(NaN, 0, n * 8);
    for (let j = 0; j < n; ++j) {
      const row = rows[i + j];
      assert.ok(row.length <= 8 && row.every(Number.isFinite));
      input.set(row, j * 8);
    }
    const packed = run(code, n);
    if (packed === -1) return {error: "domain"};
    assert.equal(packed, Number(lanes) === 2 ? n - (n % 2) : 0);
    pairs += packed;
    for (let j = 0; j < n; ++j) {
      const row = [...output.subarray(j * 8, (j + 1) * 8)];
      assert.ok(row.every(Number.isFinite));
      assert.ok(row.slice(size).every(x => x === 0));
      values.push(row.slice(0, size));
    }
  }
  return {values, packed: pairs};
}

if (process.argv[4] === "--stream") {
  // Some physics checks use earlier results as the next batch's inputs.
  for await (const line of createInterface({ input: process.stdin })) {
    console.log(JSON.stringify(evaluate(JSON.parse(line))));
  }
} else {
  const batches = JSON.parse(readFileSync(0, "utf8"));
  console.log(JSON.stringify(batches.map(evaluate)));
}
