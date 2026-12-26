import assert from "node:assert/strict";
import { test } from "node:test";
import { engineCycle } from "../js/engine.js";
import { crank } from "../labs/crank.js";

function picture(path, t) {
  const leg = Math.min(3, Math.floor(t));
  return crank({ path, gas: path.at(t), leg, kind: path.kinds[leg], t });
}

test("the cutaway keeps the rod length, crank radius and cylinder volume in step", () => {
  for (const cycle of ["otto", "diesel"]) for (const compression of [6, 10, 20]) {
    const path = engineCycle({ cycle, compression });
    for (let i = 0; i <= 128; i++) {
      const t = i / 32, state = path.at(t), svg = picture(path, t);
      assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
      const [, centre, degrees] = svg.match(/class="flywheel" transform="translate\(0 ([\d.]+)\) rotate\(([\d.]+)\)/).map(Number);
      const [, pin, x, y] = svg.match(/class="connecting-rod"[^>]*>\s*<path d="M0 ([\d.]+)L([-\d.]+) ([\d.]+)"/).map(Number);
      const radius = Math.hypot(x, y - centre);
      assert.ok(Math.abs(state.angle - degrees * Math.PI / 180) < 1e-5);
      assert.ok(Math.abs(radius - 35) < .001);
      assert.ok(Math.abs(Math.hypot(x, y - pin) - radius * 3.5) < .004);
      const height = Number(svg.match(/class="charge"[^>]*>\s*<rect [^>]*height="([\d.]+)"/)[1]);
      const fullHeight = 2 * radius / (1 - 1 / compression);
      assert.ok(Math.abs(height / fullHeight - state.V / 0.5) < .00005);
    }
  }
});

test("heat and work annotations distinguish the two kinds of heating", () => {
  for (const cycle of ["otto", "diesel"]) {
    const path = engineCycle({ cycle });
    assert.match(picture(path, .5), /Shaft → gas/);
    assert.match(picture(path, 1.5), /Heat in/);
    assert.equal(picture(path, 1.5).includes("Gas → shaft"), cycle === "diesel");
    assert.match(picture(path, 2.5), /Gas → shaft/);
    assert.match(picture(path, 3.5), /Heat out/);
    const end = picture(path, 4);
    assert.match(end, /Net work/);
    assert.match(end, /Net heat/);
    assert.match(end, /1800 rpm/);
  }
});
