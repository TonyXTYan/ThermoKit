import assert from "node:assert/strict";
import { test } from "node:test";
import { engineCycle } from "../js/engine.js";
import { crank } from "../labs/crank.js";
import { mechanism as m, sliderCrank, cylinder } from "../labs/slider-crank.js";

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
      const centre = +svg.match(/class="shaft" transform="translate\(0 ([\d.]+)\)/)[1];
      const degrees = +svg.match(/class="flywheel" transform="rotate\(([\d.]+)\)/)[1];
      const [, pin, x, y] = svg.match(/class="connecting-rod"[^>]*>\s*<path d="M0 ([\d.]+)L([-\d.]+) ([\d.]+)"/).map(Number);
      const radius = Math.hypot(x, y - centre);
      assert.ok(Math.abs(state.angle - degrees * Math.PI / 180) < 1e-5);
      assert.ok(Math.abs(radius - 35) < .002);
      assert.ok(Math.abs(Math.hypot(x, y - pin) - radius * 3.5) < .008);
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

test("the head can accept valve gear", () => {
  const position = sliderCrank(Math.PI,10);
  assert.doesNotMatch(cylinder(position,.5,null,"black"),/class="heat-arrows"/);
  assert.match(cylinder(position,.5,1,"black"),/class="heat-arrows"/);
});
