import assert from "node:assert/strict";
import { test } from "node:test";
import { scalePosition, thermalRGB } from "../labs/colour.js";

test("the thermal key and particle colours use the same logarithmic scale", () => {
  assert.equal(scalePosition(25), 0);
  assert.equal(scalePosition(500), 0.5);
  assert.equal(scalePosition(10000), 1);
  for (const light of [true, false]) {
    const cold = thermalRGB(100, light), warm = thermalRGB(1500, light);
    assert.ok(cold[2] > cold[0] && warm[0] > warm[2]);
    const middle = thermalRGB(Math.sqrt(300 * 500), light);
    const a = thermalRGB(300, light), b = thermalRGB(500, light);
    middle.forEach((v, i) => assert.ok(Math.abs(v - (a[i] + b[i]) / 2) <= 0.5));
    for (let T = 25; T <= 10000; T += 5) {
      assert.ok(thermalRGB(T, light).every(v => Number.isInteger(v) && v >= 0 && v <= 255));
    }
  }
});
