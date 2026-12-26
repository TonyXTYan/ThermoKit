import { test } from "node:test";
import assert from "node:assert/strict";
import { combustion, brayton } from "../js/brayton.js";

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + " vs " + b);

test("burner conserves inlet mass and recovers the complete combustion reactions", () => {
  for (const fuel of ["methane", "hydrogen"]) {
    for (const lambda of [1, 2.5, 3.2, 4.5]) {
      const { fuelMass, products, stoich, heat, lhv } = combustion(fuel, lambda);
      close(Object.values(products).reduce((a, b) => a + b), 1 + fuelMass);
      close(products.O2, (1 - 1 / lambda) * (1 - products.N2));
      const methane = fuel === "methane";
      const moles = fuelMass / (methane ? 16.043 : 2.016);
      close(products.CO2, methane ? 44.009 * moles : 0);
      close(products.H2O, 18.015 * moles * (methane ? 2 : 1));
      assert.ok(Math.abs(stoich - (methane ? 17.12 : 34.06)) < 0.1);
      assert.ok(Math.abs(lhv - (methane ? 50000 : 120000)) < 100);
      close(heat * lambda, combustion(fuel, 1).heat);
    }
  }
  for (const f of ["coal", "constructor", "__proto__"]) assert.throws(() => combustion(f, 3), RangeError);
  assert.throws(() => combustion("methane", .9), RangeError);
});

test("gas turbine closes the heat and work balances and recovers the ideal Brayton efficiency", () => {
  for (const fuel of ["methane", "hydrogen"]) for (const ratio of [2, 10, 25]) {
    for (const excess of [2.5, 4.5]) for (const compressor of [76, 100]) for (const turbine of [80, 100]) {
      const path = brayton({ ratio, compressor, turbine, fuel, excess });
      const [a,b,c,d,end] = path.states;
      close(b.P / a.P, ratio);
      close(b.P, c.P);
      close(d.P, a.P);
      close((300 * ratio ** (2/7) - 300) / (b.T - 300), compressor / 100);
      close((c.T - d.T) / (c.T - c.T / ratio ** (2/7)), turbine / 100);
      close(d.W, path.W);
      close(path.gross - path.drive, path.W);
      close(path.W, path.heat - path.rejected);
      close(end.s, 0);
      assert.ok(0 < path.efficiency && path.efficiency <= 1 - ratio ** (-2/7) + 1e-10);
      if (compressor === 100 && turbine === 100) close(path.efficiency, 1 - ratio ** (-2/7));
      for (let i = 0; i <= 160; i++) {
        const s = path.at(i / 40);
        close(s.Q - s.W, s.h - a.h);
        close(s.P * s.v, .287 * s.T);
        if (i <= 40) assert.ok(s.s >= a.s - 1e-10);
        if (80 <= i && i <= 120) assert.ok(s.s >= c.s - 1e-10);
      }
    }
  }
});
