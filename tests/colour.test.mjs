import assert from "node:assert/strict";
import { test } from "node:test";
import { thermalRGB, particleRGB, temperatureScale } from "../labs/colour.js";
import { gas, first, engine } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";

test("the thermal palette interpolates logarithmically for both themes", () => {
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

test("the colour slider previews the reachable gas temperatures without moving the experiment", () => {
  for (const dim of ["2", "3"]) {
    for (const model of ["ideal", "vdw", "virial"]) {
      for (const [demo, settings, t, key] of [
        [gas, { kind: "isochoric" }, 1, "finalT"],
        [gas, { kind: "isothermal" }, 1, "startT"],
        [gas, { kind: "adiabatic", volume: 8 }, 1, "startT"],
        [gas, { kind: "isobaric", volume: 36 }, 1, "startT"],
        [first, { colour: "blackbody" }, 1.5, "startT"],
        [engine, {}, 0.5, "hot"], [engine, {}, 1.2, "hot"],
        [engine, {}, 1.8, "cold"], [engine, {}, 2.5, "cold"],
        [engine, { mode: "pump" }, 0.7, "cold"],
        [engine, { mode: "fridge" }, 3.5, "hot"],
        [engine, {}, 4, "hot"],
      ]) {
        const run = new Run(demo, { dim, model, ...settings });
        run.seek(t);
        const before = run.frame;
        const bar = temperatureScale(run, false);
        assert.equal(run.frame, before);
        assert.equal(bar.key, key);
        assert.equal(bar.step, demo.params[key].step);
        assert.ok(bar.low < bar.high);
        for (const [value, expected] of [[bar.min, bar.low], [bar.max, bar.high]]) {
          run.set({ [key]: value });
          run.seek(t);
          assert.equal(run.frame.gas.T, expected);
          assert.ok(bar.gradient.includes(`rgb(${particleRGB(expected, run.params.colour, false)})`));
        }
        assert.deepEqual(temperatureScale(run, false), bar);
      }
    }
  }
});
