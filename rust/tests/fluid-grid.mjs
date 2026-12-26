// Run after compiling the release wasm32-unknown-unknown library.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { rankine, refrigeration } from "../../js/fluids.js";

const target = process.env.CARGO_TARGET_DIR || fileURLToPath(new URL("../target", import.meta.url));
const file = resolve(target, "wasm32-unknown-unknown/release/thermokit.wasm");
const { instance } = await WebAssembly.instantiate(readFileSync(file));
const { thermo_liquid } = instance.exports;
let count = 0, peak = 0;

function check(id, model, ...args) {
  const expected = [model.heat, model.W, model.efficiency ?? model.cop];
  for (const [i, value] of expected.entries()) {
    const actual = thermo_liquid(id, i, ...args);
    const error = Math.abs(value - actual) / Math.max(1, Math.abs(value));
    assert.ok(error <= 2e-11, `id ${id}, ${args}, output ${i}: got ${actual}, expected ${value}`);
    peak = Math.max(peak, error);
  }
  count++;
}

for (const boiler of [160,161,187.1,249,250,299.9,300]) {
  for (const condenser of [30,34.9,35,40,59,60]) {
    for (const superheat of [0,.001,1,5,19,45,60,90,100,132,199,200]) {
      for (const turbine of [70,85,100]) {
        check(11, rankine({ boiler, condenser, superheat, turbine }), boiler, condenser, superheat, turbine);
      }
    }
  }
}
for (const evaporator of [-30,-29.9,-28,-11,-10,-3,0,2.5,9.99,10]) {
  for (const condenser of [25,25.5,29,33,40,41,49,55]) {
    for (const compressor of [60,72,80,85,91,100]) {
      check(12, refrigeration({ evaporator, condenser, compressor }), evaporator, condenser, 0, compressor);
    }
  }
}
assert.ok(Number.isNaN(thermo_liquid(11, 3, 250, 40, 100, 85)));
assert.ok(Number.isNaN(thermo_liquid(12, 0, -10, 40, 1, 80)));
assert.ok(Number.isNaN(thermo_liquid(13, 0, 250, 40, 100, 85)));
console.log(`${count} fluid settings, peak scaled error ${peak}`);
