import { test } from "node:test";
import assert from "node:assert/strict";
import { Run } from "../labs/kit/run.js";
import { engine } from "../labs/models.js";
import { chamber, travelHeight } from "../labs/chamber.js";
import { spatial } from "../labs/spatial.js";
import { cameraState } from "../labs/space.js";

function checkRuler(frame, perspective) {
  const { capacity, gas } = frame;
  const flat = perspective === null;
  const svg = flat ? chamber({ ...frame, front: true }, false)
    : spatial(engine, { ...frame, depth: true, camera: cameraState(0, 0, perspective) }).svg;
  const unit = gas.dim === 2 ? "m²" : "L";
  assert.ok(svg.includes(`Scale 0–${capacity} ${unit}`));
  assert.ok(svg.includes(`>${gas.V.toFixed(1)} ${unit}</text>`));
  const mark = Number(svg.match(/d="M[\d.]+ ([\d.]+)H386"/)[1]);
  const base = flat ? 265 : 244;
  assert.ok(Math.abs(base - mark - 185 * gas.V / capacity) < 1e-9);
  const ticks = Array.from(svg.matchAll(/d="M363 ([\d.]+)h10"/g), m => Number(m[1]));
  assert.ok(ticks.length >= 4 && ticks.length <= 7);
  assert.ok(ticks.every((y, i) => Math.abs(y - mark) >= 18 && (!i || ticks[i - 1] - y >= 30)));
  // Track the face in front view and the rim connected to the ruler in space.
  return Number(flat ? svg.match(/id="piston" transform="translate\(0 ([\d.]+)\)"/)[1]
    : svg.match(/d="M[\d.]+ ([\d.]+)L358 [\d.]+"/)[1]);
}

for (const dim of ["2", "3"]) {
  test(`${dim}D Carnot piston and ruler show the change in stroke on the same scale`, () => {
    const run = new Run(engine, { dim });
    const capacity = run.frame.capacity;
    for (const perspective of [null, false, true]) {
      let previous;
      for (const ratio of [1.2, 2, 3]) {
        run.set({ ratio });
        run.seek(0);
        assert.equal(run.frame.capacity, capacity);
        const start = checkRuler(run.frame, perspective);
        run.seek(2);
        const end = checkRuler(run.frame, perspective);
        if (previous) {
          assert.equal(start, previous.start);
          assert.ok(end < previous.end);
        }
        previous = { start, end };
      }
    }
  });

  test(`${dim}D Carnot ruler fits every gas and cycle direction at the reservoir limits`, () => {
    for (const [hot, cold] of [[40000, 39995], [500, 300], [1800, 300]]) {
      const run = new Run(engine, { dim, hot, cold, ratio: 3, a: 1200, b: 1.2 });
      const { capacity } = run.frame;
      for (const model of ["ideal", "vdw", "virial"]) {
        for (const mode of ["engine", "fridge", "pump"]) {
          run.set({ model, mode });
          assert.equal(run.frame.capacity, capacity);
          assert.ok(travelHeight(run.frame) > 0);
          run.seek(2);
          assert.ok(run.frame.gas.V <= 0.9 * capacity);
          checkRuler(run.frame, null);
          checkRuler(run.frame, true);
        }
      }
    }
  });
}

test("Carnot scale increases in steps as the reservoirs move apart", () => {
  const run = new Run(engine, { hot: 605, cold: 600, ratio: 3 });
  let previous = 0;
  for (let hot = 605; hot <= 3600; hot += 5) {
    run.set({ hot });
    run.seek(2);
    const { capacity, gas } = run.frame;
    assert.ok(capacity >= previous && capacity % 5 === 0);
    assert.ok(gas.V <= 0.9 * capacity && gas.V > 0.65 * capacity);
    if (capacity !== previous) checkRuler(run.frame, false);
    previous = capacity;
  }
});
