import assert from "node:assert/strict";
import { test } from "node:test";
import { R, carnot, corrections, entropyChange, paths, process, state } from "../js/thermo.js";

const a = 900, b = 0.8;
function close(actual, expected, tol = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= tol * Math.max(1, Math.abs(expected)),
    `${actual} differs from ${expected}`);
}

// Integrate P dV and (∂P/∂T)ᵥ dV independently of the analytical primitives.
// Each leg is affine in V, which denotes area for a planar gas.
function checkLeg(kind, at) {
  const start = at(0), end = at(1);
  const { n, dim, model } = start;
  const steps = 1024;
  let work = 0, entropy = 0;
  for (let i = 0; i <= steps; i++) {
    const s = at(i / steps);
    const v = s.V / n;
    const slope = model === "vdw" ? R / (v - b) : R / v * (1 + b / v + (b / v) ** 2);
    const pressure = slope * s.T - a / v ** 2;
    const weight = i === 0 || i === steps ? 1 : i % 2 ? 4 : 2;
    work += weight * pressure;
    entropy += weight * slope;
    if (i % 128 === 0) {
      assert.equal(s.model, model);
      close(s.P, pressure);
      close(s.U, n * (dim * R * s.T / 2 - a / v));
      close(s.dU, s.U - start.U + start.dU);
      close(s.Q - s.W, s.dU);
      if (kind === "isothermal") close(s.T, start.T);
      if (kind === "isobaric") close(s.P, start.P);
      if (kind === "isochoric") close(s.V, start.V);
      if (kind === "adiabatic") close(s.Q, start.Q);
    }
  }
  const scale = (end.V - start.V) / (3 * steps);
  const dS = entropy * scale + n * dim * R / 2 * Math.log(end.T / start.T);
  close(end.W - start.W, work * scale, 1e-8);
  close(entropyChange(start, end), dS, 1e-8);
  if (kind === "adiabatic") close(dS, 0, 1e-8);
  if (kind === "isothermal") close(end.Q - start.Q, end.T * dS, 1e-8);
}

for (const model of ["vdw", "virial"]) {
  test(`${model} pressure contributions, dilute limit and single legs`, () => {
    for (const dim of [2, 3]) {
      const gas = state(2, 100, 16, dim, model);
      assert.throws(() => state(2, 100, 2 * b, dim, model), RangeError);
      const v = gas.V / gas.n;
      const c = corrections(gas);
      close(c.ideal, R * gas.T / v);
      close(c.excluded, c.ideal * b / (model === "vdw" ? v - b : v));
      close(c.attraction, -a / v ** 2);
      close(c.third, model === "virial" ? c.ideal * (b / v) ** 2 : 0);
      close(c.ideal + c.excluded + c.attraction + c.third, gas.P);
      const dilute = state(1, 300, 1e10, dim, model);
      close(dilute.P * dilute.V / (R * dilute.T), 1);
      for (const kind of ["isothermal", "adiabatic", "isobaric", "isochoric"]) {
        const fixed = kind === "isochoric";
        const from = fixed ? gas.T : gas.V;
        for (const to of fixed ? [1500] : [8, 36]) {
          checkLeg(kind, t => process(gas, kind, from + (to - from) * t));
        }
      }
    }
  });

  test(`${model} rectangular paths and reversed Carnot cycles`, () => {
    for (const dim of [2, 3]) {
      const gas = state(1, 1200, 12, dim, model);
      const [heat, expand] = paths(gas, 2.5, 2);
      close(heat.at(2).P, gas.P * 2.5);
      close(expand.at(2).V, gas.V * 2);
      close(heat.dU, expand.dU);
      close(heat.W - expand.W, 1.5 * gas.P * gas.V);
      const engine = carnot(1, 900, 150, 3, 10, false, dim, model);
      const pump = carnot(1, 900, 150, 3, 10, true, dim, model);
      close(engine.W, -pump.W);
      close(engine.W / engine.Qhot, 1 - 150 / 900);
      close(engine.Qhot / 900 + engine.Qcold / 150, 0);
      close(pump.Qcold / -pump.W, 150 / (900 - 150));
      for (const path of [heat, expand, engine, pump]) {
        path.kinds.forEach((kind, i) => checkLeg(kind, t => path.at(i + t)));
      }
    }
  });
}
