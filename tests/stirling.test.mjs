import assert from "node:assert/strict";
import { test } from "node:test";
import { stirling } from "../js/stirling.js";
import { stirlingStage } from "../labs/stirling.js";

const close = (a, b, tolerance = 1e-9) => assert.ok(Math.abs(a - b) < tolerance, a + " versus " + b);
const R = .287, cv = 2.5 * R;

test("Stirling heat recovery lowers external heat input without changing the piston work", () => {
  for (const hot of [500, 900, 1500]) for (const cold of [250, 300, 450]) {
    for (const ratio of [1.2, 2, 4]) {
      const paths = [0, 80, 100].map(regeneration => stirling({ hot, cold, ratio, regeneration }));
      const [none, partial, full] = paths;
      assert.ok(none.efficiency < partial.efficiency && partial.efficiency < full.efficiency);
      close(full.efficiency, 1 - cold / hot);
      close(full.carnot, full.efficiency);
      close(full.heat, R * hot * Math.log(ratio));
      close(full.rejected, R * cold * Math.log(ratio));
      close(none.heat - full.heat, cv * (hot - cold));
      close(none.heat - partial.heat, .8 * (none.heat - full.heat));
      for (const path of paths) {
        close(path.W, path.heat - path.rejected);
        close(path.W, full.W);
        close(path.Q, path.W);
        close(path.states[3].P, 100);
        close(path.states[1].v / path.states[0].v, ratio);
        assert.deepEqual(path.kinds, ["isothermal", "isochoric", "isothermal", "isochoric"]);
        const [a, b, c, d, end] = path.states;
        close(a.T, b.T);
        close(b.v, c.v);
        close(c.T, d.T);
        close(d.v, end.v);
        close(end.T, a.T);
        close(end.s, 0);
        close(end.stored, 0);
        close(b.Q + end.Q - d.Q, path.heat);
        close(b.Q - d.Q, path.rejected);
        close(end.Q, path.Q);
        close(end.W, path.W);
        for (let i = 0; i <= 128; i++) {
          const s = path.at(i / 32);
          close(s.P * s.v, R * s.T);
          close(s.u + s.P * s.v, s.h);
          close(s.Q - s.W, s.u - a.u + s.stored);
          close(s.s, (cv + R) * Math.log(s.T / hot) - R * Math.log(s.P / a.P));
          assert.ok(s.stored >= 0 && s.stored <= path.recovered);
          if (i >= 32 && i <= 64) close(s.W, b.W);
          if (i >= 96) close(s.W, path.W);
        }
      }
    }
  }
});

test("the P–v loop area and heat exchange at each reservoir agree with the cycle balance", () => {
  for (const ratio of [1.2, 2, 4]) {
    const path = stirling({ ratio });
    let work = 0, input = 0, output = 0;
    let a = path.at(0);
    for (let i = 1; i <= 4 * 8192; i++) {
      const b = path.at(i / 8192);
      work += .5 * (b.P + a.P) * (b.v - a.v);
      input += Math.max(0, b.Q - a.Q);
      output += Math.max(0, a.Q - b.Q);
      a = b;
    }
    close(work, path.W, 1e-5);
    close(input, path.heat);
    close(output, path.rejected);
  }
});

test("the Stirling schematic tracks total volume, gas transfers and external contacts", () => {
  for (const ratio of [1.2, 4]) for (const regeneration of [0, 50, 100]) {
    const path = stirling({ ratio, regeneration });
    for (let i = 0; i <= 128; i++) {
      const t = i / 32, leg = Math.min(Math.floor(t), 3), gas = path.at(t);
      const svg = stirlingStage({ path, gas, t, leg });
      assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
      assert.ok(svg.includes(gas.stored.toFixed(1) + " kJ/kg"));
      const heights = [...svg.matchAll(/class="air"[^>]*height="([\d.]+)"/g)].map(m => Number(m[1]));
      const [left, right] = heights;
      close((left + right) / 118, gas.v / path.vMax, 1e-5);
      if (leg === 0) close(right, 0);
      if (leg === 2) close(left, 0);
      const transfer = t < 4 && leg % 2 === 1;
      assert.equal(svg.includes('class="flow"'), transfer);
      assert.equal(svg.includes('class="contact"'), t < 4 && (!transfer || regeneration !== 100));
      assert.ok(svg.includes('id="heat-description"'));
    }
  }
});

test("invalid Stirling settings and timeline positions are rejected", () => {
  for (const params of [{ hot: 200 }, { cold: 1600 }, { ratio: 1 }, { ratio: NaN },
    { regeneration: -1 }, { regeneration: 101 }, { cold: Infinity }]) {
    assert.throws(() => stirling(params), RangeError);
  }
  const path = stirling();
  for (const t of [NaN, Infinity, -1, 4.1]) assert.throws(() => path.at(t), RangeError);
});
