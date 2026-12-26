import assert from "node:assert/strict";
import { test } from "node:test";
import { R } from "../js/thermo.js";
import { Run } from "../labs/kit/run.js";
import { gas, first, engine } from "../labs/models.js";
import { positionAt, temperatureAt, temperatureChange, temperatureRange, travel } from "../labs/temperature.js";

const dense = { model: "vdw", a: 1200, b: 0 };

test("every 5 K setting survives the shifted logarithmic slider round trip", () => {
  for (const [demo, key, min, max] of [
    [gas, "startT", 95, 40000], [gas, "finalT", 40, 40000], [first, "startT", 25, 40000],
    [engine, "hot", 35, 40000], [engine, "cold", 10, 39995],
  ]) {
    const run = new Run(demo, demo === gas ? { ...dense, amount: 2 } : dense);
    const range = temperatureRange(run, key);
    assert.deepEqual(range, { min, max, step: 5 });
    assert.equal(positionAt(min, range), 0);
    assert.equal(positionAt(max, range), travel);
    for (let T = min; T <= max; T += 5) assert.equal(temperatureAt(positionAt(T, range), range), T);
  }
});

test("switching process, gas model or amount enforces the new stability floor", () => {
  const run = new Run(gas, { kind: "isochoric", amount: 2, startT: 10, finalT: 10 });
  assert.equal(run.params.startT, 10);
  run.set(dense);
  assert.deepEqual([run.params.startT, run.params.finalT], [40, 40]);
  run.set({ kind: "isobaric" });
  assert.equal(run.params.startT, 95);
  run.set({ amount: 1, startT: 10 });
  assert.equal(run.params.startT, 50);
  run.set({ a: 0, startT: 10 });
  assert.equal(run.params.startT, 10);
});

test("a reservoir drag preserves the requested bath and moves its partner only as needed", () => {
  const run = new Run(engine, dense);
  for (const [key, value, hot, cold] of [
    ["cold", 320, 500, 320], ["hot", 40000, 40000, 6670], ["cold", 10, 60, 10],
    ["hot", 35, 35, 10], ["cold", 39995, 40000, 39995], ["hot", 500, 500, 495],
  ]) {
    const change = temperatureChange(run.params, key, value);
    assert.deepEqual(change, { hot, cold });
    run.set(change);
    assert.equal(run.params[key], value);
  }
});

test("extreme paths keep positive temperature, pressure and isothermal stiffness", () => {
  for (const dim of ["2", "3"]) for (const model of ["ideal", "vdw", "virial"]) {
    for (const a of [0, 1200]) for (const b of [0, 1.2]) for (const T of [10, 40000]) {
      const simulate = (demo, settings) => {
        const run = new Run(demo, { dim, model, a, b, ...settings });
        for (let i = 0; i <= 8 * run.end; i++) {
          run.seek(i / 8);
          const s = run.frame.gas;
          const v = s.V / s.n, z = s.b / v;
          // Differentiate the pressure at fixed T to obtain −v (∂P/∂v)ₜ.
          const factor = model === "vdw" ? 1 / (1 - z) ** 2 : 1 + 2 * z + 3 * z ** 2;
          const stiffness = R * s.T / v * factor - 2 * s.a / v ** 2;
          assert.ok(Number.isFinite(s.T + s.P + stiffness) && s.T > 0 && stiffness > 0);
          assert.ok(s.P >= 0.1 && s.P <= 1e6, "outside the fixed logarithmic dial");
        }
      };
      for (const kind of ["isochoric", "isothermal", "isobaric", "adiabatic"]) {
        for (const volume of [8, 36]) simulate(gas, { kind, volume, amount: 2, startT: T, finalT: T === 10 ? 40000 : 10 });
      }
      for (const route of ["heat", "expand"]) simulate(first, { startT: T, route, pressure: 2.5, expansion: 2.5 });
      for (const cold of [10, 39995]) simulate(engine, { hot: T, cold, ratio: 3 });
    }
  }
});
