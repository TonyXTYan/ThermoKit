import assert from "node:assert/strict";
import { test } from "node:test";
import { brayton } from "../js/brayton.js";
import { rankine, refrigeration } from "../js/fluids.js";
import { plant } from "../labs/plant.js";

const draw = (path, t, depth) => plant({ path, t, depth, leg: Math.min(Math.floor(t), 3), gas: path.at(t) });
const annotations = svg => svg.match(/<desc .*?<\/desc>|<text [^>]*>.*?<\/text>|<title>.*?<\/title>|<g class="plant-unit[^>]+>/g);

for (const path of [brayton({ fuel: "hydrogen" }), rankine(), refrigeration()]) {
  test(path.cycle + " cutaway preserves the cycle, labels and click targets", () => {
    for (const t of [0, .4, 1.5, 2.2, 3.5, 4]) {
      const flat = draw(path, t, false), raised = draw(path, t, true);
      assert.equal(flat, draw(path, t));
      assert.doesNotMatch(flat, /plant-vessel|axial-blades/);
      assert.deepEqual(annotations(raised), annotations(flat));
      assert.equal((raised.match(/data-leg=/g) ?? []).length, 4);
      assert.doesNotMatch(raised, /NaN|undefined|Infinity|null/);
      assert.match(raised, /class="plant-vessel"/);
      assert.match(raised, /class="axial-blades"/);
      assert.match(raised, /<ellipse /);
      assert.doesNotMatch(raised, /Gradient|filter=|url\(#/);
    }
  });
}

test("rotating rows move in the cutaway with a continuous shaft and preserved flow cues", () => {
  const path = brayton();
  const a = draw(path, 0, true), b = draw(path, .05, true);
  const blades = svg => svg.match(/<g class="axial-blades">[\s\S]*?<\/g>/g);
  assert.equal(blades(a).length, 2);
  assert.notDeepEqual(blades(a), blades(b));
  assert.match(a, /class="plant-shaft"/);
  assert.match(a, /class="plant-flame"/);
  assert.match(draw(rankine(), 1.5, true), /class="boiler-drum"/);
  assert.match(draw(refrigeration(), 2.5, true), /class="throttle"/);
});
