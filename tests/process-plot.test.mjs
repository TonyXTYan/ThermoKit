import { test } from "node:test";
import assert from "node:assert/strict";
import { processPlot } from "../labs/process-plot.js";
import { stirling } from "../js/stirling.js";
import { brayton } from "../js/brayton.js";
import { rankine, refrigeration } from "../js/fluids.js";

const frame = (path, t) => ({ path, gas: path.at(t), leg: Math.min(3, Math.floor(t)), t });
const marker = svg => svg.match(/class="process-marker" cx="([^"]+)" cy="([^"]+)"/).slice(1).map(Number);

test("cycle diagrams keep every leg and live marker inside their axes", () => {
  for (const path of [stirling(), stirling({ cold: 450, hot: 500, ratio: 1.2 }), brayton(),
    brayton({ ratio: 25, compressor: 100, turbine: 100 }), rankine(), rankine({ boiler: 300, superheat: 200 }),
    refrigeration(), refrigeration({ evaporator: -30, condenser: 55, compressor: 60 })]) {
    for (const plot of ["ts", path.dome ? "ph" : "pv"]) {
      const first = processPlot(frame(path, 0), plot);
      assert.equal(first.includes('class="saturation"'), !!path.dome);
      assert.equal(first.match(/class="process-leg"/g).length, 4);
      assert.match(first, /color="var\(--blue\)"/);
      assert.match(first, /color="var\(--accent\)"/);
      assert.match(first, plot === "ts" ? /kJ\/\(kg·K\)/ : plot === "ph" ? /log scale/ : /m³\/kg/);
      const legs = Array.from(first.matchAll(/class="process-leg"[^>]*>\s*<path d="M([^"]+)"/g),
        m => m[1].split("L").map(point => point.split(",").map(Number)));
      for (let i = 0; i < 4; i++) {
        assert.deepEqual(legs[i].at(-1), legs[(i + 1) % 4][0]);
        assert.deepEqual(legs[i][0], marker(processPlot(frame(path, i), plot)));
      }
      for (const [x, y] of legs.flat()) assert.ok(x >= 84 && x <= 484 && y >= 41 && y <= 258);
      for (let i = 0; i <= 40; i++) {
        const svg = processPlot(frame(path, i / 10), plot);
        assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
        const [x, y] = marker(svg);
        assert.ok(x >= 84 && x <= 484 && y >= 41 && y <= 258);
      }
    }
  }
});

test("the P–h chart has equal vertical intervals for equal pressure ratios", () => {
  const path = rankine();
  const [a, b] = path.states;
  const ordinate = P => marker(processPlot({ ...frame(path, 0), gas: { ...a, P } }, "ph"))[1];
  const mid = ordinate(Math.sqrt(a.P * b.P));
  assert.ok(Math.abs(mid - (ordinate(a.P) + ordinate(b.P)) / 2) < .011);
});

test("a perfect regenerator removes external heat exchange on both isochores", () => {
  const svg = processPlot(frame(stirling({ regeneration: 100 }), 1.5), "ts");
  const colours = Array.from(svg.matchAll(/class="process-leg" color="var\(--(\w+)\)"/g), m => m[1]);
  assert.deepEqual(colours, ["accent", "soft", "blue", "soft"]);
});
