import assert from "node:assert/strict";
import { test } from "node:test";
import { R, carnot, paths, process, state } from "../js/thermo.js";

function close(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected)),
    actual + " differs from " + expected);
}

function checkBalance(start, s) {
  assert.equal(s.dim, start.dim);
  close(s.P * s.V, s.n * R * s.T);
  close(s.dU, s.U - start.U);
  close(s.Q - s.W, s.dU);
}

test("molar gas law, pressure in kPa and work in J", () => {
  close(R, 8.31446261815324);
  const gas = state(1, 300, 24);
  assert.equal(gas.dim, 3);
  close(gas.U, 1.5 * gas.P * gas.V);
  for (const factor of [0.5, 2, 5]) {
    close(state(factor, 300, 24).P, gas.P * factor);
    close(state(1, 300 * factor, 24).P, gas.P * factor);
    close(state(1, 300, 24 * factor).P, gas.P / factor);
  }
});

test("a planar gas has U = PA and doubles T on adiabatic compression to half the area", () => {
  const gas = state(1, 300, 16, 2);
  assert.equal(gas.dim, 2);
  close(gas.P, R * 300 / 16);
  close(gas.U, gas.P * gas.V);
  const compressed = process(gas, "adiabatic", 8);
  close(compressed.T, 600);
  close(compressed.P, 4 * gas.P);
  close(compressed.W, -gas.U);
  assert.equal(compressed.Q, 0);
  checkBalance(gas, compressed);

  const [heat, expand] = paths(gas, 2, 2);
  close(heat.at(1).Q, gas.U); // C_A = nR
  close(expand.at(1).Q, 2 * gas.U); // C_P = 2nR
  for (const path of [heat, expand]) {
    close(path.dU, 3 * gas.U);
    for (const t of [0, 0.5, 1, 1.5, 2]) checkBalance(gas, path.at(t));
  }
});

test("four reversible paths to prescribed endpoints and back", () => {
  const gas = state(0.4, 550, 20);
  for (const factor of [0.4, 1, 2]) {
    const V = factor * gas.V;
    const hot = process(gas, "isochoric", factor * gas.T);
    const flat = process(gas, "isobaric", V);
    const bath = process(gas, "isothermal", V);
    const insulated = process(gas, "adiabatic", V);
    assert.equal(hot.W, 0);
    assert.equal(hot.V, gas.V);
    close(flat.P, gas.P);
    close(flat.W, gas.P * (V - gas.V));
    close(bath.W, gas.P * gas.V * Math.log(factor));
    assert.equal(bath.dU, 0);
    assert.equal(insulated.Q, 0);
    close(insulated.P * V ** (5 / 3), gas.P * gas.V ** (5 / 3));
    for (const [kind, s] of Object.entries({ isochoric: hot, isobaric: flat, isothermal: bath, adiabatic: insulated })) {
      checkBalance(gas, s);
      const back = process(s, kind, kind === "isochoric" ? gas.T : gas.V);
      close(back.P, gas.P);
      close(back.V, gas.V);
      close(back.Q, -s.Q);
      close(back.W, -s.W);
    }
  }
});

test("two routes enclose the signed rectangular work difference", () => {
  const gas = state(0.5, 300, 12);
  for (const [p, v] of [[2, 2], [0.25, 1.5], [1.5, 0.5], [1, 1]]) {
    const [a, b] = paths(gas, p, v);
    const area = gas.P * (p - 1) * gas.V * (v - 1);
    close(a.W - b.W, area);
    close(a.Q - b.Q, area);
    close(a.dU, b.dU);
    close(a.dU, gas.U * (p * v - 1));
    for (const path of [a, b]) {
      close(path.at(2).V, gas.V * v);
      close(path.at(2).P, gas.P * p);
      for (const t of [0, 0.25, 1, 1.8, 2]) checkBalance(gas, path.at(t));
    }
  }
});

// Independent check of the loop area by Simpson quadrature on sampled pressures.
// V is affine in t within each leg. Integrate each leg separately at the corners.
function area(path) {
  const steps = 512;
  let total = 0;
  for (let i = 0; i < path.kinds.length; i++) {
    const a = path.at(i);
    const b = path.at(i + 1);
    let sum = a.P + b.P;
    for (let k = 1; k < steps; k++) sum += (k % 2 ? 4 : 2) * path.at(i + k / steps).P;
    total += (b.V - a.V) * sum / (3 * steps);
  }
  return total;
}

test("2D Carnot adiabats preserve TA while cycle work and efficiency are dimension independent", () => {
  for (const reverse of [false, true]) {
    const planar = carnot(1, 600, 300, 3, 10, reverse, 2);
    const spatial = carnot(1, 600, 300, 3, 10, reverse);
    close(planar.at(2).V, 60); // area ratio r times the temperature ratio
    close(planar.W, spatial.W);
    close(planar.efficiency, spatial.efficiency);
    close(area(planar), planar.W, 1e-8);
    for (let t = 0; t <= 4; t += 0.125) checkBalance(planar.at(0), planar.at(t));
    for (const [i, kind] of planar.kinds.entries()) {
      if (kind !== "adiabatic") continue;
      const start = planar.at(i);
      for (const t of [i + 0.5, i + 1]) {
        const s = planar.at(t);
        close(s.Q, start.Q);
        close(s.T * s.V, start.T * start.V);
      }
    }
  }
});

test("reversing a Carnot engine retraces the loop, reversing signed heat and work", () => {
  for (const [n, hot, cold, ratio, V0] of [[1, 600, 300, 2], [0.25, 750, 250, 3, 9]]) {
    const engine = carnot(n, hot, cold, ratio, V0);
    const pump = carnot(n, hot, cold, ratio, V0, true);
    assert.ok(engine.W > 0 && engine.Qhot > 0 && engine.Qcold < 0);
    close(pump.Qcold, -engine.Qcold);
    close(pump.Qhot, -engine.Qhot);
    close(pump.W, -engine.W);
    close(engine.efficiency, engine.W / engine.Qhot);
    close(pump.copCooling, pump.Qcold / -pump.W);
    close(pump.copHeating, pump.copCooling + 1);
    for (let t = 0; t <= 4; t += 0.125) {
      const a = engine.at(t);
      const b = pump.at(4 - t);
      close(a.P, b.P);
      close(a.V, b.V);
      checkBalance(engine.at(0), a);
      checkBalance(pump.at(0), b);
    }
    for (const path of [engine, pump]) {
      close(area(path), path.W, 1e-8);
      close(path.Qhot + path.Qcold, path.W);
      close(path.Qhot / hot + path.Qcold / cold, 0);
      assert.equal(path.at(4).U, path.at(0).U);
      for (const [i, kind] of path.kinds.entries()) {
        const a = path.at(i);
        const b = path.at(i + 1);
        if (kind === "adiabatic") {
          close(a.Q, b.Q);
          close(a.T * a.V ** (2 / 3), b.T * b.V ** (2 / 3));
        } else {
          assert.equal(a.T, b.T);
          close(b.Q - a.Q, a.T === hot ? path.Qhot : path.Qcold);
        }
      }
    }
  }
});

test("invalid states, processes and cycles are rejected before plotting", () => {
  const gas = state(1, 300, 20);
  for (const dim of [1, 2.5, 4, "2", NaN]) {
    assert.throws(() => state(1, 300, 20, dim), RangeError);
    assert.throws(() => carnot(1, 600, 300, 2, 10, false, dim), RangeError);
  }
  for (const bad of [0, -1, NaN, Infinity, "4"]) {
    assert.throws(() => state(bad, 300, 20), RangeError);
    assert.throws(() => state(1, bad, 20), RangeError);
    assert.throws(() => state(1, 300, bad), RangeError);
    assert.throws(() => process(gas, "adiabatic", bad), RangeError);
    assert.throws(() => paths(gas, bad, 1), RangeError);
  }
  assert.throws(() => process(gas, "unknown", 20), RangeError);
  assert.throws(() => carnot(1, 300, 300, 2), RangeError);
  assert.throws(() => carnot(1, 300, 400, 2), RangeError);
  assert.throws(() => carnot(1, 300, 200, 1), RangeError);
  for (const bad of [-1, 5, NaN]) assert.throws(() => carnot(1, 600, 300, 2).at(bad), RangeError);
});
