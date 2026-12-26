import { test } from "node:test";
import assert from "node:assert/strict";
import { rankine, refrigeration } from "../js/fluids.js";

function close(a, b, tolerance = 1e-8) {
  assert.ok(Math.abs(a - b) < tolerance, a + " differs from " + b);
}

// Reference corners from direct CoolProp 7.2.0 HEOS flashes, independent
// of the sampled tables and interpolation. Flash at (P,s) for the ideal
// pump, turbine and compressor. Use the machine efficiency to find h,
// then flash at (P,h) for each real outlet and the throttling valve.
test("steam engine agrees with water property flashes across wet and dry exhaust", () => {
  for (const [boiler, condenser, superheat, turbine, enthalpies, eta] of [
    [250, 40, 100, 85, [167.533036, 171.529717, 3093.877875, 2207.627968], .30189874],
    [160, 60, 200, 70, [251.180352, 251.788811, 3186.648526, 2702.648472], .164706883],
    [300, 30, 0, 100, [125.733973, 134.339339, 2749.638761, 1723.071556], .389233382],
  ]) {
    const path = rankine({ boiler, condenser, superheat, turbine });
    enthalpies.forEach((h, i) => close(path.states[i].h, h, .001));
    close(path.efficiency, eta, 1e-6);
  }
});

test("R134a cooling cycle agrees with direct property flashes", () => {
  for (const [evaporator, condenser, compressor, enthalpies, cop] of [
    [-10, 40, 80, [392.664914, 434.933387, 256.409245, 256.409245], 3.22357673],
    [-30, 55, 60, [380.318568, 480.926180, 279.469032, 279.469032], 1.00240463],
    [10, 25, 100, [404.318118, 414.093768, 234.545777, 234.545777], 17.36686075],
  ]) {
    const path = refrigeration({ evaporator, condenser, compressor });
    enthalpies.forEach((h, i) => close(path.states[i].h, h, .001));
    close(path.cop, cop, .00001);
  }
});

function verify(path) {
  const a = path.states[0];
  close(path.W, path.Q);
  close(path.W, path.heat - path.rejected);
  for (let i = 0; i <= 4; i++) {
    const s = path.at(i);
    assert.deepEqual(s, path.states[i]);
    if (i === 4) close(s.h, a.h);
    for (const t of [i - 1e-9, i + 1e-9]) {
      if (t < 0 || t > 4) continue;
      const near = path.at(t);
      for (const key of ["T", "h", "s", "v", "P"]) close(s[key], near[key], .0001);
    }
  }
  const twoPhase = [];
  for (let i = 0; i <= 4 * 30; i++) {
    const s = path.at(i / 30);
    assert.ok(s.P > 0 && s.T > 0 && s.v > 0 && Number.isFinite(s.h + s.s + s.v + s.P + s.T));
    assert.ok(s.quality === null || s.quality >= 0 && s.quality <= 1);
    close(s.Q - s.W, s.h - a.h);
    const leg = Math.min(Math.floor(i / 30), 3);
    if (["boiler", "condenser", "evaporator"].includes(path.kinds[leg])) {
      close(s.P, path.states[leg].P);
      if (s.quality !== null) {
        if (twoPhase[leg]) {
          const prev = twoPhase[leg];
          close(s.T, prev.T);
          close(s.h - prev.h, s.T * (s.s - prev.s));
        }
        twoPhase[leg] = s;
      }
    }
  }
  for (const t of [-1, 5, NaN]) assert.throws(() => path.at(t), RangeError);
}

test("Rankine pump, boiler, turbine and condenser balance heat and work at all settings", () => {
  for (const boiler of [160, 255, 295, 300]) for (const condenser of [30, 45, 60]) {
    for (const superheat of [0, 70, 200]) {
      const ideal = rankine({ boiler, condenser, superheat, turbine: 100 });
      const actual = rankine({ boiler, condenser, superheat, turbine: 70 });
      verify(ideal);
      verify(actual);
      const [a, b, c, d] = ideal.states;
      close(a.s, b.s);
      close(c.s, d.s);
      close((c.h - actual.states[3].h) / (c.h - d.h), .7);
      assert.ok(actual.states[3].s > c.s && actual.efficiency < ideal.efficiency);
      assert.ok(actual.W > 0 && ideal.efficiency < 1 - a.T / c.T);
    }
  }
});

test("vapour compression preserves throttle enthalpy and stays below Carnot COP", () => {
  for (const evaporator of [-30, -17, 10]) for (const condenser of [25, 38, 55]) {
    const ideal = refrigeration({ evaporator, condenser, compressor: 100 });
    const actual = refrigeration({ evaporator, condenser, compressor: 60 });
    verify(ideal);
    verify(actual);
    const [a, b, c, d] = ideal.states;
    close(a.s, b.s);
    close(c.h, d.h);
    close((b.h - a.h) / (actual.states[1].h - a.h), .6);
    assert.ok(actual.states[1].s > a.s && actual.cop < ideal.cop);
    assert.ok(d.s > c.s && d.quality > 0 && d.quality < 1);
    assert.ok(actual.W < 0 && ideal.cop < a.T / (c.T - a.T));
    close(actual.rejected / -actual.W, actual.cop + 1);
  }
});

test("saturation domes turn at the critical point and controls reject extrapolation", () => {
  for (const path of [rankine(), refrigeration()]) {
    const { dome } = path, last = dome.length - 1;
    for (let i = 0; i < last / 2; i++) {
      const a = dome[i], b = dome[last - i];
      close(a.P, b.P);
      close(a.T, b.T);
      assert.ok(a.P < dome[i + 1].P && a.T < dome[i + 1].T && a.h < b.h && a.s < b.s);
    }
  }
  for (const args of [{ boiler: 159 }, { condenser: 65 }, { turbine: 1.1 }, { superheat: NaN }]) {
    assert.throws(() => rankine(args), RangeError);
  }
  for (const args of [{ evaporator: -31 }, { condenser: 15 }, { compressor: 0 }]) {
    assert.throws(() => refrigeration(args), RangeError);
  }
});
