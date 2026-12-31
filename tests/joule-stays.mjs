// Runs a scene and watches that every square stays within what heat and work can do.
import assert from "node:assert/strict";
import { start } from "../js/joule-scenes.js";

export function stays(name, steps, size = { W: 100, H: 76 }) {
  const run = start(name, size), { box } = run;
  let hot = box.T0, cold = box.T0;
  for (let i = 0; i < box.N; i++) if (!box.out[i] && box.cap[i] > 0) { hot = Math.max(hot, box.T[i]); cold = Math.min(cold, box.T[i]); }
  for (const tap of run.taps) { hot = Math.max(hot, tap.T); cold = Math.min(cold, tap.T); }
  for (let k = 0; k < steps; k++) {
    run.step();
    for (let i = 0; i < box.N; i++) {
      if (box.out[i] || !(box.cap[i] > 0)) continue;
      // Without heat T ∝ p^0.29, and gas that fills an empty square ends at 1.4 times its temperature, since what follows pushes it in.
      const T = box.T[i], p = box.P[i];
      assert.ok(T < 1.45 * hot * Math.max(p / box.p0, 1) ** 0.29 && T > 0.6 * cold, `step ${box.steps}, square ${i}: ${T} K at ${p} Pa`);
      assert.ok(p < 30e5, `step ${box.steps}, square ${i}: ${p} Pa`);
    }
  }
  assert.ok(Math.abs(box.energyCount().error) < 0.01, `${box.energyCount().error} J`);
}
