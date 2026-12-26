import { test } from "node:test";
import assert from "node:assert/strict";
import { R } from "../js/thermo.js";
import { particleCount, position, refresh, resetParticles, speeds, thermalScale } from "../labs/particles.js";

for (const dim of [2, 3]) {
  const gas = { dim, T: 300, n: 1 };
  test(`${dim}D speeds follow the displayed tracks and scale with the square root of T`, () => {
    resetParticles();
    const initial = speeds(gas);
    assert.deepEqual(speeds({ ...gas, T: 1200 }), initial.map(v => 2 * v));
    const step = 1e-5, height = 80;
    for (const [i, v] of initial.entries()) {
      const a = position(i, dim, 0, 0);
      const b = position(i, dim, step, step / height);
      const rate = Math.hypot(b.x - a.x, height * (b.y - a.y), b.z - a.z) / step;
      assert.ok(Math.abs(v / thermalScale(gas.T) - rate) < 1e-7);
    }
  });

  test(`${dim}D redraws preserve positions, bounds and a reproducible speed sample`, () => {
    function run() {
      resetParticles();
      assert.equal(refresh(gas, 0, 0, 0), false);
      let d = 0;
      for (const n of [0.5, 2, 1]) {
        const state = { ...gas, n };
        const before = speeds(state);
        assert.equal(before.length, particleCount(n));
        d += 135;
        const sample = () => before.map((_, i) => position(i, dim, d, d / 80));
        const points = sample();
        assert.equal(refresh(state, d, d / 80, 0.5), true);
        assert.notDeepEqual(speeds(state), before);
        sample().forEach(({ x, y, z }, i) => {
          const p = points[i];
          assert.ok(Math.hypot(x - p.x, y - p.y, z - p.z) < 1e-10);
          assert.ok(y >= 0 && y <= 1 && Math.hypot(x, z) <= 97);
        });
      }
      return speeds(gas);
    }
    assert.deepEqual(run(), run());
  });

  test(`${dim}D sample obeys equipartition over many independent redraws`, () => {
    resetParticles();
    let sum = 0;
    for (let i = 0; i < 500; i++) {
      refresh(gas, 0, 0, 40);
      for (const v of speeds(gas)) sum += v * v;
    }
    const meanSquare = sum / (500 * particleCount(gas.n));
    assert.ok(Math.abs(meanSquare / (dim * R * gas.T / 0.040) - 1) < 0.03);
  });
}
