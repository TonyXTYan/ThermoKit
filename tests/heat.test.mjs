import assert from "node:assert/strict";
import { test } from "node:test";
import { R } from "../js/thermo.js";
import { nextHeat } from "../labs/heat.js";
import { Run } from "../labs/kit/run.js";
import { gas, first, engine } from "../labs/models.js";

// Test both preview purity and the change that actually results on applying it.
function transfer(run, sign, expected) {
  const { frame, t, params } = run;
  const change = nextHeat(run, sign);
  assert.deepEqual(change, expected);
  assert.equal(run.frame, frame);
  assert.equal(run.t, t);
  assert.equal(run.params, params);
  if (!change) return;
  if (change.settings) run.set(change.settings);
  run.seek(change.t ?? t);
  const after = run.frame.gas;
  const heat = after.Q - frame.gas.Q;
  assert.ok(sign * heat > 0);
  assert.ok(Math.abs(heat - (after.U - frame.gas.U + after.W - frame.gas.W)) < 1e-8);
  return heat;
}

for (const dim of ["2", "3"]) {
  for (const model of ["ideal", "vdw", "virial"]) {
    const sample = { dim, model, a: 1200, b: 1.2 };
    test(`${dim}D ${model} heat controls respect the selected gas law and slider limits`, () => {
      for (const kind of ["isochoric", "isothermal", "isobaric", "adiabatic"]) {
        const run = new Run(gas, { ...sample, kind, amount: 2, finalT: 300, volume: 16 });
        run.seek(1);
        if (kind === "adiabatic") {
          for (const sign of [1, -1]) transfer(run, sign, null);
          continue;
        }
        const fixed = kind === "isochoric";
        const key = fixed ? "finalT" : "volume";
        const action = value => ({ settings: { [key]: value } });
        const cold = transfer(run, -1, action(fixed ? 275 : 15.5));
        const state = run.frame.gas;
        if (fixed) {
          assert.equal(state.V, 16);
          assert.equal(state.W, 0);
          assert.ok(Math.abs(cold + state.n * dim / 2 * R * 25) < 1e-9);
        } else if (kind === "isothermal") {
          assert.equal(state.T, 300);
        } else {
          assert.ok(Math.abs(state.P - run.frame.path.states[0].P) < 1e-9);
        }
        const warm = transfer(run, 1, action(fixed ? 300 : 16));
        assert.ok(Math.abs(warm + cold) < 1e-9);
        for (const sign of [-1, 1]) {
          const { limits, max, step } = gas.params[key];
          const min = limits?.(run.params)[0] ?? gas.params[key].min;
          const bound = sign > 0 ? max : min;
          run.set({ [key]: bound - sign * step });
          run.seek(1);
          transfer(run, sign, action(bound));
          transfer(run, sign, null);
        }
      }
    });

    test(`${dim}D ${model} first-law heat steps stop at corners and can retrace both routes`, () => {
      for (const route of ["heat", "expand"]) {
        const run = new Run(first, { ...sample, route });
        transfer(run, -1, null);
        transfer(run, 1, { t: 0.05 });
        run.seek(0.992);
        transfer(run, 1, { t: 1 });
        transfer(run, 1, { t: 1.05 });
        transfer(run, -1, { t: 1 });
        transfer(run, -1, { t: 0.95 });
        run.seek(2);
        transfer(run, 1, null);
        transfer(run, -1, { t: 1.95 });
      }
    });

    test(`${dim}D ${model} Carnot steps follow heat exchange in both cycle directions`, () => {
      for (const mode of ["engine", "fridge", "pump"]) {
        const run = new Run(engine, { ...sample, mode, hot: 900, cold: 150, ratio: 3 });
        const heats = mode === "engine" ? [1, 0, -1, 0] : [0, 1, 0, -1];
        for (const [leg, sign] of heats.entries()) {
          run.seek(leg);
          if (!sign) {
            for (const t of [leg, leg + 0.99]) {
              run.seek(t);
              for (const direction of [-1, 1]) transfer(run, direction, null);
            }
            continue;
          }
          transfer(run, -sign, null);
          transfer(run, sign, { t: leg + 0.05 });
          transfer(run, -sign, { t: leg });
          run.seek(leg + 0.978);
          transfer(run, sign, { t: leg + 1 });
        }
        run.seek(4);
        for (const sign of [-1, 1]) transfer(run, sign, null);
      }
    });
  }
}
