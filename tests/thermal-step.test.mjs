import {test} from "node:test";
import assert from "node:assert/strict";
import {thermalStep} from "../js/thermal-step.js";

const methods = ["euler", "heun", "midpoint", "exact"];
test("the same thermal mode can settle too hot or too cold", () => {
  assert.deepEqual(methods.map(m => thermalStep(m, .5).variance), [4/3, 12/13, 1, 1]);
  for (const m of methods) {
    const {a, noiseVariance, stable, variance} = thermalStep(m, .5);
    assert.equal(stable, true);
    let v = 9;
    for (let n = 0; n < 100; ++n) v = a*a*v + noiseVariance;
    assert.ok(Math.abs(v-variance) < 1e-14);
  }
});

test("Heun uses one common noise increment", () => {
  for (const s of [.25, .5, 1, 1.5, 2, 3]) {
    const {a, noiseVariance} = thermalStep("heun", s);
    const noise = Math.sqrt(2*s);
    for (const x of [-2, 0, 4]) {
      const predict = x - s*x + noise;
      const correct = x - s*(x + predict)/2 + noise;
      assert.ok(Math.abs(correct - a*x - (1-s/2)*noise) < 1e-14);
      assert.ok(Math.abs(noiseVariance - ((1-s/2)*noise)**2) < 1e-14);
    }
  }
});

test("strict contraction uses the analytic boundary, even when a rounds to one", () => {
  for (const m of methods) {
    const r = thermalStep(m, 1e-100);
    assert.deepEqual(r, {a:1, noiseVariance:2e-100, stable:true, variance:1});
    assert.equal(thermalStep(m, 2-Number.EPSILON).stable, true);
    for (const s of [2, 2+2*Number.EPSILON, 10]) {
      const stable = m === "midpoint" || m === "exact";
      const v = thermalStep(m, s);
      assert.equal(v.stable, stable);
      assert.equal(v.variance, stable ? 1 : null);
    }
  }
  assert.equal(thermalStep("midpoint", 2 + 2**-26).a, -1/268435457);
  assert.ok(thermalStep("midpoint", Number.MAX_VALUE).noiseVariance > 0);
  assert.equal(thermalStep("exact", Number.MAX_VALUE).noiseVariance, 1);
  for (const s of [0, -1, NaN, Infinity, "1", Number.MAX_VALUE])
    assert.throws(() => thermalStep("heun", s), RangeError);
  assert.throws(() => thermalStep("other", .5), RangeError);
});
