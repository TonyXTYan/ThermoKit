import assert from "node:assert/strict";
import { test } from "node:test";
import { gammaStirling } from "../js/gamma.js";
import { strokeChart } from "../labs/gamma-plot.js";

const render = (path, t) => strokeChart({ path, gas: path.at(t) });
const close = (a, b) => assert.ok(Math.abs(a - b) < .006, a + " versus " + b);
const curve = (svg, key) => svg.match(new RegExp(`class="${key}-travel" d="M([^"]+)"`))[1]
  .split("L").map(point => point.split(" ").map(Number));

test("the displacer reaches the end of its stroke ahead of the power piston by the selected lead", () => {
  for (const lead of [60, 90, 120]) {
    const svg = render(gammaStirling({ lead }), 0);
    assert.match(svg, /Shaft angle \(°\)/);
    assert.match(svg, /Travel \(% of stroke\)/);
    assert.match(svg, /class="power-travel"[^>]+stroke-dasharray/);
    assert.ok(svg.includes(`Displacer lead ${lead}°`));
    for (const key of ["displacer", "power"]) {
      const points = curve(svg, key);
      assert.deepEqual(points[0], [82, points.at(-1)[1]]);
      assert.equal(points.at(-1)[0], 484);
      const travel = points.map(([, y]) => y);
      assert.equal(Math.min(...travel), 48);
      assert.equal(Math.max(...travel), 254);
      const peak = points[travel.indexOf(48)][0];
      const degrees = key === "power" ? 180 : 180 - lead;
      close(peak, 82 + 402 * degrees / 360);
    }
  }
});

test("the two stroke markers track the mechanism throughout a revolution", () => {
  const path = gammaStirling({ lead: 85 });
  for (const t of [0, .37, 1, 1.5, 2, 2.26, 3, 3.73, 4]) {
    const svg = render(path, t), gas = path.at(t);
    assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
    assert.ok(svg.includes(`Shaft ${Math.round(t * 90)}°`));
    const [, px, py] = svg.match(/class="power-marker" transform="translate\(([.\d]+) ([.\d]+)\)"/);
    const [, dx, dy] = svg.match(/class="displacer-marker" cx="([.\d]+)" cy="([.\d]+)"/);
    assert.equal(px, dx);
    close(+px, 82 + 402 * t / 4);
    close(+py, 254 - 206 * gas.power);
    close(+dy, 254 - 206 * gas.displacer);
  }
});
