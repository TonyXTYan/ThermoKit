import { test } from "node:test";
import assert from "node:assert/strict";
import { Run } from "../labs/kit/run.js";
import { machine } from "../labs/models.js";
import { machineMath } from "../labs/machine.js";

for (const cycle of ["otto", "diesel"]) {
  test(cycle + " playback follows shaft speed and stretches only fixed-volume transfers", () => {
    for (const inertia of [0.04, 0.20]) {
      const { path, crankTime } = new Run(machine, { cycle, inertia, compression: 20, heat: 900 }).frame;
      let start = 0;
      for (let leg = 0; leg < 4; leg++) {
        const at = path.at;
        // Independent midpoint integration, using the kinematic identity ω dt = dθ.
        const angle = at(leg + 1).angle - at(leg).angle;
        let duration = angle ? 0 : 1;
        if (angle) {
          for (let i = 0; i < 2048; i++) {
            const rpm = at(leg + (i + .5) / 2048).rpm;
            duration += 216 * angle / (2048 * rpm * Math.PI / 30);
          }
        }
        assert.ok(Math.abs(crankTime(leg, duration) - (leg + 1)) < .001);
        const mid = crankTime(leg, duration / 2);
        assert.ok(mid > leg && mid < leg + 1);
        if (!angle) assert.ok(Math.abs(mid - leg - .5) < 1e-10);
        start += duration;
      }
      let t = 0;
      for (let i = 0; i < 200; i++) t = crankTime(t, start / 200);
      assert.ok(4 - t < .001);
      assert.equal(crankTime(3.9, .5), 4);
    }
  });

  test(cycle + " air diagrams use the same readings and entropy is constant on both adiabats", () => {
    const run = new Run(machine, { cycle });
    const x = [];
    for (const t of [0, 1, 2, 3, 4]) {
      run.seek(t);
      const frame = run.frame;
      const { P, V, T, kinetic, loadWork } = frame.gas;
      const pv = machine.pictures.chart(frame);
      const ts = machine.pictures.chart(frame, true);
      assert.match(pv, /Volume \(mL\)/);
      assert.match(ts, /Entropy change \(J\/K\)/);
      assert.doesNotMatch(pv + ts, /NaN|undefined|Infinity/);
      x.push(Number(ts.match(/cx="([\d.]+)" cy="[\d.]+" r="5.5"/)[1]));
      const rows = machineMath(frame, true).readings;
      for (const [i, expected] of [P, 1000 * V, T, kinetic, loadWork].entries()) {
        assert.ok(Math.abs(Number(rows[i][2]) - expected) <= Math.max(.051, expected * .00005));
      }
    }
    assert.ok(Math.abs(x[1] - x[0]) < 1e-8 && Math.abs(x[2] - x[3]) < 1e-8);
    assert.ok(x[2] - x[1] > 200 && x[0] === x[4]);
  });
}
