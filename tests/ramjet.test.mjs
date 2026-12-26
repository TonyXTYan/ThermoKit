import assert from "node:assert/strict";
import { test } from "node:test";
import { ramjet } from "../js/ramjet.js";
import { ramjetStage, ramjetChart } from "../labs/ramjet.js";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + " vs " + b);

test("every ramjet setting conserves stagnation enthalpy plus heat, with pressure matched at the exit", () => {
  for (let m = 10; m <= 40; ++m) for (let heat = 0; heat <= 1200; heat += 25) {
    for (let recovery = 80; recovery <= 100; ++recovery) {
      const path = ramjet({ mach: m / 10, heat, recovery });
      const [a, b, c, d, e] = path.states;
      near(a.speed, m / 10 * Math.sqrt(1.4 * 287 * 300));
      assert.equal(a, b);
      near(c.Pt / a.Pt, recovery / 100);
      near(c.P, d.P);
      near(c.Pt, e.Pt);
      near(c.mach, .2);
      near(c.mach, d.mach);
      near(e.P, 100);
      near(e.s, d.s);
      near(path.ratio, c.Pt / a.P);
      // Independently derive the nozzle speed from the static enthalpy
      // drop for isentropic expansion to ambient pressure.
      const drop = d.h * (1 - (a.P / d.P) ** (2 / 7));
      near(path.thrust, Math.sqrt(d.speed ** 2 + 2000 * drop) - a.speed);
      for (const s of [path.at(1.5), c, path.at(2.5), d, path.at(3.5), e]) {
        near(s.h + s.ke, a.h + a.ke + s.Q);
        near(s.ke, s.speed ** 2 / 2000);
        near(s.h + s.ke, 1.0045 * s.Tt);
        near(s.P * s.v, .287 * s.T);
        assert.ok(s.s >= -1e-10 && s.Pt >= s.P && s.Tt >= s.T);
      }
      near(path.at(2.5).Q, heat / 2);
      near(e.Q, heat);
      if (!heat) assert.ok(recovery === 100 ? path.thrust === 0 : path.thrust < 0);
      if (recovery === 100) {
        near(e.mach, a.mach);
        near(e.speed / a.speed, Math.sqrt(1 + heat / (a.h + a.ke)));
      }
    }
  }
});

test("ramjet states vary continuously and the diffuser slows the air as static pressure rises", () => {
  for (const mach of [1, 2, 4]) for (const recovery of [80, 95, 100]) {
    const path = ramjet({ mach, recovery });
    for (let i = 1; i <= 400; i++) {
      const a = path.at((i - 1) / 100), b = path.at(i / 100);
      assert.ok(b.s >= a.s - 1e-10 && b.Pt <= a.Pt + 1e-10);
      if (i <= 100) assert.equal(a, b);
      else if (i <= 200) assert.ok(b.P > a.P && b.speed < a.speed && b.T > a.T);
      else if (i <= 300) assert.ok(b.P === a.P && b.Q > a.Q);
      else assert.ok(b.P < a.P && b.speed > a.speed && b.T < a.T);
    }
  }
  for (const input of [{ mach: .99 }, { mach: 4.1 }, { heat: -1 }, { heat: 1201 },
    { recovery: 79 }, { recovery: 101 }, { heat: NaN }, { mach: "2" }]) {
    assert.throws(() => ramjet(input), RangeError);
  }
  for (const t of [-.1, 4.1, NaN]) assert.throws(() => ramjet().at(t), RangeError);
});

test("ramjet view follows each component and a cold burner produces no flame", () => {
  for (const path of [ramjet(), ramjet({ mach: 1, recovery: 80, heat: 0 }), ramjet({ mach: 4, heat: 1200, recovery: 100 })]) {
    for (const t of [0, .5, 1.3, 2.5, 3.2, 4]) {
      const f = { path, t, leg: Math.min(3, Math.floor(t)), gas: path.at(t) };
      const svg = ramjetStage(f);
      assert.equal(svg.includes("plant-flame"), path.heat > 0);
      assert.match(svg, /id="heat-description"/);
      assert.ok(svg.includes(f.gas.speed.toFixed(1) + " m/s"));
      assert.deepEqual([...svg.matchAll(/data-leg="(\d)"/g)].map(m => +m[1]), [0, 1, 2, 3]);
      const active = svg.match(/class="plant-unit active" data-leg="(\d)"/);
      assert.equal(active?.[1], t < 4 ? String(f.leg) : undefined);
      const energy = ramjetChart(f, "energy"), pressure = ramjetChart(f, "pressure");
      assert.ok(energy.includes("Kinetic " + Math.round(f.gas.ke) + " kJ/kg"));
      assert.ok(pressure.includes("Total " + Math.round(f.gas.Pt) + " kPa"));
      assert.doesNotMatch(svg + energy + pressure, /NaN|undefined|Infinity|null/);
    }
  }
});
