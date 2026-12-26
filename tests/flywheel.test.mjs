import assert from "node:assert/strict";
import { test } from "node:test";
import { engineCycle } from "../js/engine.js";
import { flywheelChart } from "../labs/flywheel.js";

const render = (path, t) => flywheelChart({ path, gas: path.at(t) });
const curve = (svg, name) => svg.match(new RegExp(`class="${name}" d="M([^"]+)"`))[1];
const marker = svg => svg.match(/class="wheel-marker" cx="([.\d]+)" cy="([.\d]+)"/).slice(1).map(Number);

test("the comparison curve reproduces the light flywheel on unchanged axes", () => {
  for (const cycle of ["otto", "diesel"]) for (const compression of [6, 10, 20]) {
    for (const heat of [300, 750, 900]) {
      const light = render(engineCycle({ cycle, compression, heat, inertia: 0.04 }), 0);
      assert.doesNotMatch(light, /light-wheel/);
      for (const inertia of [0.08, 0.2]) {
        const svg = render(engineCycle({ cycle, compression, heat, inertia }), 2.6);
        assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
        assert.equal(curve(svg, "light-wheel"), curve(light, "wheel-speed"));
        const heights = name => curve(svg, name).split("L").map(p => Number(p.split(" ")[1]));
        const lightY = heights("light-wheel"), wheelY = heights("wheel-speed");
        assert.ok(Math.min(...lightY) > 48 && Math.max(...lightY) < 254);
        assert.ok(Math.min(...wheelY) > Math.min(...lightY));
        assert.ok(Math.max(...wheelY) < Math.max(...lightY));
      }
    }
  }
});

test("the speed marker follows crank angle and waits through each isochore", () => {
  for (const cycle of ["otto", "diesel"]) {
    const path = engineCycle({ cycle });
    const [x0, y0] = marker(render(path, 0));
    const [x1, y1] = marker(render(path, 4));
    assert.equal(y0, y1);
    assert.ok(x1 > x0);
    for (const t of [0.25, 1, 1.33, 2, 2.2, 2.75, 3, 3.5]) {
      const gas = path.at(t), svg = render(path, t);
      const [x, y] = marker(svg);
      assert.ok(Math.abs(x - x0 - gas.angle / (2 * Math.PI) * (x1 - x0)) < .006);
      assert.ok(y > 48 && y < 254);
      assert.ok(svg.includes(`· ${Math.round(gas.rpm)} rpm`));
    }
    assert.deepEqual(marker(render(path, 3)), marker(render(path, 4)));
    if (cycle === "otto") assert.deepEqual(marker(render(path, 1)), marker(render(path, 2)));
    else assert.ok(marker(render(path, 2))[0] > marker(render(path, 1))[0]);
  }
});
