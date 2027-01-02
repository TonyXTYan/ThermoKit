import assert from "node:assert/strict";
import { test } from "node:test";
import { gammaStirling, linkage } from "../js/gamma.js";

const close = (a, b, tolerance = 1e-8) => assert.ok(Math.abs(a - b) < tolerance, a + " versus " + b);
const R = .287, cv = 2.5 * R, cp = cv + R, turn = 2 * Math.PI;
const defaults = { hot: 900, cold: 300, lead: 90, regeneration: 80, inertia: .08 };
const cases = [
  defaults, { hot: 500, cold: 450, lead: 60 }, { hot: 1500, cold: 250, lead: 120 },
  { hot: 1500, cold: 250, lead: 60 }, { hot: 850, cold: 380, lead: 107 },
];

test("the power piston sets total volume and the displacer leads it on a second fixed rod", () => {
  for (const { lead } of cases) {
    const { at } = gammaStirling({ lead });
    const phase = lead / 90;
    const low = at(4 - phase), high = at(2 - phase);
    close(low.displacer, 0);
    close(high.displacer, 1);
    close(at(0).power, 0);
    close(at(2).power, 1);
    assert.ok(high.vHot > low.vHot && at(2).v > at(0).v);

    // Measure the signed rod length in crank radii from the departure d
    // from mid-stroke at 90°. Pythagoras gives (L + d)² + 1 = L².
    for (const [slider, shift] of [["power", 0], ["displacer", phase]]) {
      const d = 2 * at((5 - shift) % 4)[slider] - 1;
      const L = -(1 + d * d) / (2 * d);
      assert.ok(Number.isFinite(L) && Math.abs(L) > 1);
      close(Math.abs(L), linkage[slider + "Rod"] / linkage.radius);
      for (let i = 0; i <= 160; i++) {
        const t = i / 40, gas = at(t), angle = (t + shift) * turn / 4;
        close(gas.angle, t * turn / 4);
        assert.ok(gas[slider] >= -1e-12 && gas[slider] <= 1 + 1e-12);
        const axial = L + 2 * gas[slider] - 1 + Math.cos(angle);
        close(Math.hypot(axial, Math.sin(angle)), Math.abs(L));
        if (slider === "power") close(gas.v, at(0).v + (at(2).v - at(0).v) * gas.power);
        else close(gas.vHot, low.vHot + (high.vHot - low.vHot) * gas.displacer);
      }
    }
  }
});

test("both isothermal zones share one pressure and conserve mass, energy and stored heat", () => {
  for (const { hot, cold, lead } of cases) for (const regeneration of [0, 80, 100]) {
    const { at, states } = gammaStirling({ hot, cold, lead, regeneration });
    const start = states[0], recovery = regeneration / 100 * cp * (hot - cold);
    for (let i = 0; i <= 160; i++) {
      const g = at(i / 40), x = g.hotMass, dx = x - start.hotMass;
      assert.ok(g.P > 0 && x > 0 && x < 1 && g.inventory >= -1e-8);
      close(g.vHot + g.vCold, g.v);
      close(g.P * g.vHot, x * R * hot);
      close(g.P * g.vCold, (1 - x) * R * cold);
      close(g.T, x * hot + (1 - x) * cold);
      close(g.u, cv * g.T);
      // Sum each zone's mass times its ideal-gas entropy at its own temperature.
      close(g.s - start.s, cp * dx * Math.log(hot / cold) - R * Math.log(g.P / start.P));
      close(g.stored, -recovery * dx);
      close(g.inventory - start.inventory, g.stored);
      close(g.hotHeat + g.coldHeat, g.Q);
      close(g.Q - g.W, g.u - start.u + g.stored);
    }
    for (const key of ["P", "v", "hotMass", "s", "T", "inventory"]) close(states[4][key], start[key]);

    // Check transfer direction away from the integration grid. Only gas
    // entering the hot end needs top-up heating after regeneration.
    for (const t of [.091, .793, 1.299, 1.697, 2.013, 2.941, 3.77]) {
      const h = 1e-5, a = at(t - h), b = at(t + h), g = at(t);
      const flow = (b.hotMass - a.hotMass) / (b.angle - a.angle);
      const dh = (b.vHot - a.vHot) / (b.angle - a.angle);
      close(g.flow, flow);
      close((b.hotHeat - a.hotHeat) / (b.angle - a.angle),
        g.P * dh - R * hot * flow + (cp * (hot - cold) - recovery) * Math.max(0, flow), 1e-5);
    }
  }
});

// Integrate the two P–v polygons separately. Extrapolate two nested grids
// to cancel the leading error from approximating curved arcs by chords.
function integral(path, key, t) {
  function polygon(n) {
    let area = 0, a = path.at(0);
    for (let i = 1; i <= n; i++) {
      const b = path.at(t * i / n);
      area += (a.P + b.P) * (b[key] - a[key]) / 2;
      a = b;
    }
    return area;
  }
  return (4 * polygon(1024) - polygon(512)) / 3;
}

// Find the extrema directly from the periodic trace, including those between
// sample positions. No derivatives of the volume or pressure are needed.
function extreme(path, key, better) {
  const value = t => path.at((t + 4) % 4)[key];
  let peak = 0;
  for (let i = 1; i < 64; i++) if (better(value(i / 16), value(peak))) peak = i / 16;
  // Refine with the vertex of the parabola through three nearby samples.
  for (const h of [1/32, 1/512, 1/8192]) {
    const a = value(peak - h), b = value(peak), c = value(peak + h);
    if (a !== c) peak += h * (a - c) / (2 * (a + c - 2 * b));
  }
  return value(peak);
}
const maximum = (path, key) => extreme(path, key, (a, b) => a > b);
const minimum = (path, key) => extreme(path, key, (a, b) => a < b);

test("the two P–v integrals give the reservoir heat and perfect regeneration reaches Carnot", () => {
  for (const { hot, cold, lead } of cases) {
    const full = gammaStirling({ hot, cold, lead, regeneration: 100 });
    const wh = integral(full, "vHot", 4), wc = integral(full, "vCold", 4);
    close(wh / hot + wc / cold, 0);
    close(full.efficiency, 1 - cold / hot);
    for (const t of [.738, 1.987, 3.277]) {
      const g = full.at(t), dx = g.hotMass - full.states[0].hotMass;
      // Zone balances include the enthalpy of the transferred mass.
      close(g.hotHeat, integral(full, "vHot", t) - R * hot * dx, 1e-6);
      close(g.coldHeat, integral(full, "vCold", t) + R * cold * dx, 1e-6);
    }
    const swing = maximum(full, "hotMass") - minimum(full, "hotMass");
    const transfer = cp * (hot - cold) * swing;
    for (const regeneration of [0, 80, 100]) {
      const path = gammaStirling({ hot, cold, lead, regeneration });
      const loss = (1 - regeneration / 100) * transfer;
      const end = path.states[4];
      close(minimum(path, "inventory"), 0, 1e-6);
      close(maximum(path, "inventory"), transfer - loss, 1e-6);
      close(path.W, wh + wc, 1e-6);
      close(path.heat, wh + loss, 1e-6);
      close(path.rejected, -wc + loss, 1e-6);
      close(end.hotHeat, path.heat);
      close(end.coldHeat, -path.rejected);
      close(end.W, path.W);
      close(end.Q, path.W);
      close(path.efficiency, path.W / path.heat);
      close(path.carnot, 1 - cold / hot);
      assert.ok(path.W > 0 && (regeneration === 100 || path.efficiency < path.carnot));
      close(path.rejected / cold - path.heat / hot, loss * (1 / cold - 1 / hot));
    }
  }
});

test("one gram drives the load through a full turn and extra inertia reduces the speed swing", () => {
  for (const settings of cases) {
    let swing = Infinity;
    for (const inertia of [.04, .08, .20]) {
      const path = gammaStirling({ ...settings, inertia });
      const initial = .5 * inertia * (turn * 900 / 60) ** 2;
      close(path.torque * turn, path.W);
      close(path.states[0].rpm, 900);
      close(path.states[4].rpm, 900);
      close(path.minRpm, minimum(path, "rpm"), 1e-5);
      close(path.maxRpm, maximum(path, "rpm"), 1e-5);
      assert.ok(path.maxRpm - path.minRpm < swing);
      swing = path.maxRpm - path.minRpm;
      for (let i = 0; i <= 160; i++) {
        const g = path.at(i / 40);
        assert.ok(g.rpm > 0 && g.rpm >= path.minRpm - 1e-8 && g.rpm <= path.maxRpm + 1e-8);
        close(g.loadWork, path.torque * g.angle);
        close(g.kinetic, .5 * inertia * (g.rpm * turn / 60) ** 2);
        // Specific work in kJ/kg has the same numerical value as joules for 1 g.
        close(g.kinetic - initial + g.loadWork, g.W);
      }
    }
  }
});

test("gamma defaults and limits apply to all five controls and the whole timeline", () => {
  const path = gammaStirling();
  assert.deepEqual(path.states, gammaStirling(defaults).states);
  assert.deepEqual(path.states, [0, 1, 2, 3, 4].map(t => path.at(t)));
  for (const [key, low, high] of [["hot",250,1500], ["cold",250,1500], ["lead",60,120],
    ["regeneration",0,100], ["inertia",.04,.2]]) {
    for (const value of [low - .001, high + .001, NaN, Infinity]) {
      assert.throws(() => gammaStirling({ [key]: value }), RangeError);
    }
  }
  for (const t of [-.001, 4.001, NaN, Infinity]) assert.throws(() => path.at(t), RangeError);
});
