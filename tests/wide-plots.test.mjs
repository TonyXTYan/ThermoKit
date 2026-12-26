import { test } from "node:test";
import assert from "node:assert/strict";
import { Run } from "../labs/kit/run.js";
import { gas, engine } from "../labs/models.js";
import { chart, pressureMax } from "../labs/chart.js";
import { chamber } from "../labs/chamber.js";
import { speedChart } from "../labs/distributions.js";

test("isochoric diagrams and gauges fit the actual stroke at both temperature extremes", () => {
  for (const [startT, finalT] of [[10, 25], [40000, 10], [10, 40000]]) {
    const run = new Run(gas, { kind: "isochoric", startT, finalT });
    run.seek(1);
    const frame = run.frame;
    const max = pressureMax(frame);
    const peak = Math.max(...frame.path.states.map(s => s.P));
    assert.ok(max > peak && max < 1.5 * peak);
    const svg = chamber(frame, false);
    const angle = Number(svg.match(/rotate\(([-.\d]+)\)" d="M0 0V-31"/)[1]);
    assert.ok(angle >= -105 && angle <= 105);
    assert.ok(Math.abs(10 ** ((angle + 75) / 30) / frame.gas.P - 1) < 1e-10);
  }
});

test("the needle moves clockwise as pressure rises across plot scale changes", () => {
  let previous = -Infinity;
  for (const finalT of [10, 300, 450, 475, 1500, 20000, 40000]) {
    const run = new Run(gas, { kind: "isochoric", finalT });
    run.seek(1);
    const angle = Number(chamber(run.frame, false).match(/rotate\(([-.\d]+)\)" d="M0 0V-31"/)[1]);
    assert.ok(angle > previous);
    previous = angle;
  }
});

test("close reservoir temperatures still give a visible T–S loop", () => {
  const run = new Run(engine, { hot: 40000, cold: 39995 });
  const y = t => {
    run.seek(t);
    return Number(chart(run.frame, true).match(/cy="([.\d]+)" r="5.5"/)[1]);
  };
  assert.ok(y(2) - y(0) > 100);
});

test("speed density peaks stay visible and inside the axes from cold expansions to hot paths", () => {
  for (const dim of [2, 3]) {
    for (const T of [4, 10, 300, 1200, 40000, 270000]) {
      const svg = speedChart({ T, dim, n: 1 });
      const curve = svg.match(/class="density" d="M([^"]+)"/)[1];
      const ys = curve.split("L").map(point => Number(point.split(",")[1]));
      assert.ok(Math.min(...ys) >= 48 && Math.max(...ys) <= 255);
      assert.ok(255 - Math.min(...ys) > 40);
    }
  }
});
