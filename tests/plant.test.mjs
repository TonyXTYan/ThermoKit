import assert from "node:assert/strict";
import { test } from "node:test";
import { brayton } from "../js/brayton.js";
import { rankine, refrigeration } from "../js/fluids.js";
import { plant } from "../labs/plant.js";

const draw = (path, t) => plant({ path, t, leg: Math.min(Math.floor(t), 3), gas: path.at(t) });

for (const path of [brayton(), rankine(), refrigeration()]) {
  test(path.cycle + " view follows the working fluid and selects the correct component", () => {
    for (const t of [0, 0.75, 1, 1.25, 2, 2.2, 3, 3.95, 4]) {
      const svg = draw(path, t);
      assert.doesNotMatch(svg, /NaN|undefined|Infinity|null/);
      assert.ok(svg.includes('data-cycle="' + path.cycle + '"'));
      assert.match(svg, /class="plant-rotor"/);
      const gas = path.at(t);
      const description = svg.match(/<desc id="heat-description">(.+?)<\/desc>/)[1];
      assert.ok(description.includes(gas.T.toFixed(1) + " K"));
      assert.ok(description.includes(Number(gas.P.toPrecision(4)) + " kPa"));
      assert.deepEqual([...svg.matchAll(/data-leg="(\d)"/g)].map(m => Number(m[1])), [0, 1, 2, 3]);
      const active = svg.match(/class="plant-unit active" data-leg="(\d)"/);
      if (t === 4) {
        assert.equal(active, null);
        assert.match(description, /Cycle complete/);
      } else {
        const leg = Math.floor(t), a = path.states[leg], b = path.states[leg + 1];
        assert.equal(Number(active[1]), leg);
        const heat = b.Q - a.Q, work = b.W - a.W;
        const transfer = heat > 0 ? "Heat in" : heat < 0 ? "Heat out"
          : work > 0 ? "Work out" : work < 0 ? "Work in" : "No shaft work or heat transfer";
        assert.ok(description.includes(transfer));
      }
    }
  });
}

test("combustor identifies its fuel, with separate intake and exhaust", () => {
  for (const [fuel, symbol] of [["methane", "CH₄"], ["hydrogen", "H₂"]]) {
    const svg = draw(brayton({ fuel }), 1.4);
    assert.match(svg, /class="plant-flame"/);
    assert.ok(svg.includes(symbol));
    assert.match(svg, />Air</);
    assert.match(svg, />Exhaust</);
  }
});

test("external heat arrows reverse for the cold loop and vapour content follows quality", () => {
  for (const [path, degrees, hook] of [[rankine(), 90, "boiler-drum"], [refrigeration(), -90, "throttle"]]) {
    const svg = draw(path, 3.5);
    assert.ok(svg.includes('class="' + hook + '"'));
    const x = path.at(3.5).quality;
    assert.ok(x > 0 && x < 1);
    assert.ok(svg.includes(Number((100 * x).toFixed(1)) + "% vapour"));
    const arrows = [...svg.matchAll(/translate\(0 (-?[\d.]+)\) rotate\((-?90)\)/g)];
    assert.equal(arrows.length, 4);
    for (const [i,[,offset,angle]] of arrows.entries()) {
      const leg = i < 2 ? 1 : 3;
      const heat = Math.abs(path.states[leg+1].Q - path.states[leg].Q);
      const reference = path.cycle === "rankine" ? 3400 : 230;
      assert.equal(+angle, degrees);
      assert.equal(Math.sign(+offset), Math.sign(degrees));
      assert.ok(Math.abs(2*Math.abs(+offset) - 30*heat/reference) < .011);
    }
  }
});
