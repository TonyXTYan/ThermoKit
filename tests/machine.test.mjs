import { test } from "node:test";
import assert from "node:assert/strict";
import { Run } from "../labs/kit/run.js";
import { machine } from "../labs/models.js";
import { machineMath, crankTimeline } from "../labs/machine.js";
import { gammaStirling } from "../js/gamma.js";
import { pancakeStirling } from "../js/pancake.js";
import { syringeStirling } from "../js/syringes.js";
import { stirlingDrive } from "../js/stirling.js";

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

test("fast playback runs on into the next turn without losing time", () => {
  for (const path of [gammaStirling(), pancakeStirling(), syringeStirling(), stirlingDrive()]) {
    const advance = crankTimeline(path), turn = 216*[...Array(4000)].reduce((sum,_,i) =>
      sum+(path.at((i+1)/1000).angle-path.at(i/1000).angle)*30/Math.PI/path.at((i+.5)/1000).rpm,0);
    // Two and a half turns in one step, or in many.
    const once = advance(.3,2.5*turn,true);
    let t = .3;
    for (let i=0;i<50;++i) t = advance(t,turn/20,true);
    assert.ok(Math.abs(once-t)<.01 && once>=0 && once<4, `${path.drive} ${once} ${t}`);
    assert.ok(Math.abs(advance(.3,turn*.999,true)-.3)<.02);
    assert.ok(Math.abs(advance(4,turn/4,true)-advance(0,turn/4,true))<1e-9);
    // Without Repeat it stops at the end, as before.
    assert.equal(advance(.3,2.5*turn),4);
    assert.equal(advance(4,1),4);
  }
});
