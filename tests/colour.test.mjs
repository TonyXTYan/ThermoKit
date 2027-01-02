import assert from "node:assert/strict";
import { test } from "node:test";
import { thermalRGB, particleRGB, referenceSetting, temperatureScale, temperatureEnds } from "../labs/colour.js";
import { temperatureChange } from "../labs/temperature.js";
import { gas, first, engine } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";

test("the thermal palette interpolates logarithmically for both themes", () => {
  for (const light of [true, false]) {
    const cold = thermalRGB(100, light), warm = thermalRGB(1500, light);
    assert.ok(cold[2] > cold[0] && warm[0] > warm[2]);
    const middle = thermalRGB(Math.sqrt(300 * 500), light);
    const a = thermalRGB(300, light), b = thermalRGB(500, light);
    middle.forEach((v, i) => assert.ok(Math.abs(v - (a[i] + b[i]) / 2) <= 0.5));
    for (let T = 3; T <= 300000; T *= 1.01) {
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
        const before = run.frame, initial = run.params;
        const bar = temperatureScale(run, false);
        assert.equal(run.frame, before);
        assert.equal(bar.key, key);
        assert.deepEqual(temperatureEnds(run)(t), [bar.low, bar.high]);
        assert.equal(bar.step, demo.params[key].step);
        assert.ok(bar.low < bar.high);
        for (const [value, expected] of [[bar.min, bar.low], [bar.max, bar.high]]) {
          // The preview adjusts the other reservoir from the original pair.
          run.set(temperatureChange(initial, key, value));
          run.seek(t);
          assert.equal(run.frame.gas.T, expected);
          assert.ok(bar.gradient.includes(`rgb(${particleRGB(expected, run.params.colour, false)})`));
        }
        run.set(initial);
        run.seek(t);
        assert.deepEqual(temperatureScale(run, false), bar);
      }
    }
  }
});

test("presets target the current gas, including between corners of non-ideal paths", () => {
  for (const [demo, settings, t] of [
    [gas, { kind: "isochoric" }, 1],
    [gas, { kind: "adiabatic", volume: 8 }, 1],
    [first, { pressure: 2.5, expansion: 2.5 }, 2],
    [engine, {}, 1.3],
    [engine, { mode: "pump" }, 0.7],
  ]) {
    const run = new Run(demo, { model: "virial", ...settings });
    run.seek(t);
    const { key, step, high, max } = temperatureScale(run, false);
    for (const target of [300, 2700, 5800, 20000]) {
      const settings = referenceSetting(run, target);
      const error = value => {
        const trial = new Run(demo, { ...run.params, ...temperatureChange(run.params, key, value) });
        trial.seek(t);
        return Math.abs(target - trial.frame.gas.T);
      };
      const value = settings[key];
      const delta = error(value);
      assert.ok(delta <= error(value - step) && delta <= error(value + step));
      if (target > high) {
        assert.equal(value, max);
        assert.equal(delta, target - high);
      } else assert.ok(delta < 20);
    }
  }
});
