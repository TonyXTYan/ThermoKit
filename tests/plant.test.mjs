import assert from "node:assert/strict";
import { test } from "node:test";
import { brayton } from "../js/brayton.js";
import { rankine, refrigeration } from "../js/fluids.js";
import { labs } from "../labs/models.js";

const draw = (path, t) => labs.find(d => d.name === path.cycle).pictures.stage({ path, t, leg: Math.min(Math.floor(t), 3), gas: path.at(t), params: {} });

for (const path of [brayton(), rankine(), refrigeration()]) {
  test(path.cycle + " view follows the working fluid and selects the correct component", () => {
    for (const t of [0, 0.75, 1, 1.25, 2, 2.2, 3, 3.95, 4]) {
      const svg = draw(path, t), gas = path.at(t);
      assert.doesNotMatch(svg, /NaN|undefined|Infinity|null/);
      const description = svg.match(/<desc id="heat-description">(.+?)<\/desc>/)[1];
      assert.ok(description.includes(path.cycle === "brayton" ? Math.round(gas.T) + " K" : gas.T.toFixed(1) + " K"));
      assert.ok(description.includes((path.cycle === "brayton" ? Math.round(gas.P) : Number(gas.P.toPrecision(4))) + " kPa"));
      assert.deepEqual([...new Set([...svg.matchAll(/data-leg="(\d)"/g)].map(m => Number(m[1])))].sort(), [0, 1, 2, 3]);
      const active = [...svg.matchAll(/class="plant-unit active" data-leg="(\d)"/g)].map(m => +m[1]);
      assert.deepEqual(active, t === 4 ? [] : [Math.floor(t)]);
    }
  });
}

test("combustor identifies its fuel, with separate intake and exhaust", () => {
  for (const [fuel, symbol] of [["methane", "CH₄"], ["hydrogen", "H₂"]]) {
    const svg = draw(brayton({ fuel }), 1.4);
    assert.match(svg, /class="plant-flame"/);
    assert.ok(svg.includes(">Combustor · " + symbol));
    for (const word of ["Compressor", "Exhaust", "Work"]) assert.ok(svg.includes(">" + word + "<"), word);
  }
});

test("heat enters at the top of a power plant and at the cold end of a heat pump", () => {
  for (const [path, inside, outside] of [[rankine(), "Boiler", "Condenser"], [refrigeration(), "Evaporator", "Condenser"]]) {
    const svg = draw(path, 3.5), x = path.at(3.5).quality;
    for (const word of [inside, outside, "Heat in", "Heat out"]) assert.ok(svg.includes(">" + word + "<"), word);
    assert.ok(x > 0 && x < 1 && svg.includes(Number((100 * x).toFixed(1)) + "% vapour"));
  }
});
