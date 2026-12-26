import assert from "node:assert/strict";
import { test } from "node:test";
import { engineCycle } from "../js/engine.js";
import { crank } from "../labs/crank.js";
import { mechanism as m, sliderCrank, sectionPlane, cylinder } from "../labs/slider-crank.js";
import { iso, isoPlane } from "../labs/iso.js";

function picture(path, t, depth = false) {
  const leg = Math.min(3, Math.floor(t));
  return crank({ depth, path, gas: path.at(t), leg, kind: path.kinds[leg], t });
}

test("the cutaway keeps the rod length, crank radius and cylinder volume in step", () => {
  for (const cycle of ["otto", "diesel"]) for (const compression of [6, 10, 20]) {
    const path = engineCycle({ cycle, compression });
    for (const depth of [false,true]) for (let i = 0; i <= 128; i++) {
      const t = i / 32, state = path.at(t), svg = picture(path, t, depth);
      assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
      const centre = +svg.match(/class="shaft" transform="translate\(0 ([\d.]+)\)/)[1];
      const degrees = +svg.match(/class="flywheel" transform="rotate\(([\d.]+)\)/)[1];
      const [, pin, u, v] = svg.match(/class="connecting-rod"[^>]*>\s*<path d="M0 ([\d.]+)L([-\d.]+) ([\d.]+)"/).map(Number);
      // Recover the rod in its vertical working plane.
      const x = depth ? 2*u / Math.sqrt(3) : u, y = depth ? v-x/2 : v;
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

test("the projected crankpin, journals and wheel stay aligned with the two throws", () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < .002, a + " versus " + b);
  for (const cycle of ["otto", "diesel"]) {
    const path = engineCycle({ cycle });
    for (let i = 0; i <= 128; i++) {
      const t = i / 32, gas = path.at(t), svg = picture(path, t, true);
      const { x, h } = sliderCrank(gas.angle, path.compression);
      const [u,v] = svg.match(/class="shaft"[^>]*>\s*<g transform="translate\(([-\d.]+) ([-\d.]+)/).slice(1).map(Number);
      const centre = iso(0, m.wheelY, 0);
      near(u, centre[0]);
      near(v, centre[1]);
      const ends = svg.match(/class="crankpin">\s*<path d="M([-\d.]+) ([-\d.]+)L([-\d.]+) ([-\d.]+)/).slice(1).map(Number);
      for (const side of [-1, 1]) {
        const pin = iso(x, side * m.webInner, -h);
        near(ends[side + 1], pin[0]);
        near(ends[side + 2], pin[1]);
        const support = isoPlane("xz", 0, side * m.bearing, -m.axis);
        assert.ok(svg.includes('class="bearing" transform="' + support));
        const plane = isoPlane("xz", 0, side * m.webInner, -m.axis);
        const rotation = Number((gas.angle * 180 / Math.PI).toFixed(3));
        assert.ok(svg.includes(plane + " scale(1 -1) rotate(" + rotation + ")"));
      }
      assert.match(svg, /class="barrel-support"/);
      assert.equal(svg.match(/class="crank-web"/g).length, 2);
    }
  }
});

test("the 30° cut, cap, piston and near strut all meet in the crank plane", () => {
  const near = (a,b) => assert.ok(Math.abs(a-b) < .002, a+" versus "+b);
  const point = ([u,v], [x,y]) => { near(u,x); near(v,y); };
  const r = m.bore+m.wall;
  for (const compression of [6,10,20]) {
    const path = engineCycle({compression});
    for (const t of [0,.5,1.5,2.5,3.5]) {
      const {roof,wrist} = sliderCrank(path.at(t).angle,compression);
      const svg = picture(path,t,true);
      const section = svg.match(/class="section" transform="matrix\(([^)]+)\)"/)[1];
      const [a,b,c,d,e,f] = section.split(" ").map(Number);
      near(Math.atan2(b,a),Math.PI/6);
      const project = (x,h) => [a*x+c*h+e,b*x+d*h+f];
      const cap = svg.match(/class="cap" d="([^"]+)"/)[1];
      const rim = [...cap.matchAll(/(?:M|A[\d.]+ [\d.]+ 0 0 1 )([-\d.]+) ([-\d.]+)/g)]
        .map(result => result.slice(1).map(Number));
      point(rim[0],project(-r,roof-7));
      point(rim[1],iso(r/Math.SQRT2,-r/Math.SQRT2,7-roof));
      point(rim[2],project(r,roof-7));
      assert.ok(roof-7-r/Math.SQRT2 > 0); // top of cap inside the frame
      const pin = +svg.match(/class="piston" transform="translate\(0 ([\d.]+)/)[1];
      point(project(0,pin),iso(0,0,-wrist));
      const foot = svg.match(/class="barrel-support"[^>]*d="M([-\d.]+) ([-\d.]+)/).slice(1).map(Number);
      point(foot,project(-m.bore-m.wall/2,m.barrelEnd));
    }
  }
});

test("the head can accept valve gear in either view", () => {
  const position = sliderCrank(Math.PI,10);
  for (const depth of [true,false]) {
    const bare = cylinder(position,.5,null,"black",depth);
    assert.ok(bare.includes('class="section" transform="'+sectionPlane(depth)+'"'));
    assert.equal(bare.includes('class="half-barrel"'),depth);
    assert.doesNotMatch(bare,/class="heat-arrows"/);
    assert.match(cylinder(position,.5,1,"black",depth),/class="heat-arrows"/);
  }
});
