import assert from "node:assert/strict";
import { test } from "node:test";
import { engineCycle } from "../js/engine.js";
import { mechanism as m, sliderCrank, timeOfAngle } from "../labs/slider-crank.js";
import { labs } from "../labs/models.js";
import { spatial } from "../labs/spatial.js";
import { sideOn, cameraState } from "../labs/space.js";

function picture(path, t) {
  const leg = Math.min(3, Math.floor(t));
  return labs.find(d => d.name === "engines").pictures.stage({ path, gas: path.at(t), leg, kind: path.kinds[leg], t });
}

test("the cutaway keeps the rod length, crank radius and cylinder volume in step", () => {
  for (const cycle of ["otto", "diesel"]) for (const compression of [6, 10, 20]) {
    const path = engineCycle({ cycle, compression });
    for (let i = 0; i <= 128; i++) {
      const t = i / 32, state = path.at(t), svg = picture(path, t);
      assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
      const { x, h, wrist, crown, roof } = sliderCrank(state.angle, compression);
      assert.ok(Math.abs(Math.hypot(x, h - m.axis) - m.radius) < 1e-9);
      assert.ok(Math.abs(Math.hypot(x, h - wrist) - m.rod) < 1e-9);
      // The gas between the piston and the head has its true share of the full cylinder.
      const fullHeight = 2 * m.radius / (1 - 1 / compression);
      assert.ok(Math.abs((crown - roof) / fullHeight - state.V / 0.5) < 1e-9);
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

test("the big end turns between the webs and the rod clears the skirt, barrel and bed", () => {
  // The rotating envelope is between two stationary bearing blocks. The
  // rotating flywheel sits outboard of the rear block and the cylinder.
  assert.ok(m.halfWidth < m.webInner && m.webInner < m.webOuter);
  assert.ok(m.webOuter < m.bearing - m.bush);
  assert.ok(-m.wheelY > Math.max(m.bearing + m.bush, m.bore + m.wall));
  assert.ok(m.axis + m.wheelRadius < m.bed);
  const foot = Math.hypot(27,m.bearing);
  assert.ok(foot > m.bore && foot < m.bore+m.wall);
  assert.ok(m.pinRadius < Math.min(m.webRadius, m.bigEye));
  const swept = m.radius + Math.max(m.bigEye, m.webRadius);
  assert.ok(m.axis - swept > m.barrelEnd && m.axis + swept < m.bed);
  assert.ok(m.pistonRadius < m.bore);
  // Test the whole angle, even where the lab timeline holds a dead centre.
  for (let i = 0; i <= 1440; i++) {
    const angle = Math.PI * i / 720;
    const { x, h, wrist, roof, crown } = sliderCrank(angle, 20);
    assert.ok(crown > roof && wrist + m.skirt < m.barrelEnd);
    assert.ok(Math.abs(Math.hypot(x, h - wrist) - m.rod) < 1e-10);
    // Maximum lateral reach inside either opening is at its lower lip.
    // A sloping rod cuts the horizontal plane at an increased width.
    const slope = Math.abs(x) / (h - wrist);
    const reach = distance => distance * slope + m.halfWidth * Math.hypot(1, slope);
    assert.ok(Math.hypot(reach(m.barrelEnd - wrist), m.halfWidth) < m.bore);
    assert.ok(Math.max(m.smallEye, reach(m.skirt)) < m.skirtOpening);
    assert.ok(m.smallEye < m.crownDepth - m.crownThickness);
  }
  const bdc = sliderCrank(0, 6);
  assert.ok(bdc.wrist < m.axis && bdc.h > m.axis && bdc.x === 0);
});

test("a hand on the wheel turns the crank by the same angle, past the waits for heat", () => {
  for (const cycle of ["otto", "diesel"]) {
    const path = engineCycle({ cycle }), first = path.at(0).angle;
    for (let turned = first; turned < first + 2 * Math.PI; turned += .1) {
      const t = timeOfAngle(path, turned);
      assert.ok(Math.abs(path.at(t).angle - turned) < 1e-6 && t >= 0 && t <= 4);
      assert.ok(Math.abs(timeOfAngle(path, turned - 2 * Math.PI) - t) < 1e-6);
    }
  }
  // The wheel stands where the picture says, in every view.
  for (const camera of [sideOn, cameraState(0, 0, false), cameraState(40, 10, true)]) {
    const path = engineCycle(), frame = { path, gas: path.at(.5), leg: 0, kind: path.kinds[0], t: .5, camera };
    const { c, svg } = spatial({ name: "engines", title: "" }, frame), [, y, z] = c.wheel;
    const rim = svg.match(/d="M([^"]+)"[^>]*class="wheel-handle"/)[1].split("L").map(pair => c.hit(...pair.split(" ").map(Number), 1, y));
    for (const p of rim) assert.ok(Math.abs(Math.hypot(p[0], p[2] - z) - m.wheelRadius) < 7, String(p));
  }
});
