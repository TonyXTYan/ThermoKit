import assert from "node:assert/strict";
import { test } from "node:test";
import { engineCycle } from "../js/engine.js";
import { R } from "../js/thermo.js";

function close(actual, expected, tolerance = 1e-11) {
  assert.ok(Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected)),
    actual + " differs from " + expected);
}

// Trapezoids on the sampled P–V loop. The crank makes the spacing nonuniform.
function area(path, steps) {
  let a = path.at(0), work = 0;
  for (let j = 1; j <= 4 * steps; j++) {
    const b = path.at(j / steps);
    work += (a.P + b.P) * (b.V - a.V) / 2;
    a = b;
  }
  return work;
}

for (const cycle of ["otto", "diesel"]) {
  test(cycle + " meets the air-standard efficiency formula and encloses its net work", () => {
    for (const compression of [6, 10, 20]) for (const heat of [300, 750, 900]) {
      const path = engineCycle({ cycle, compression, heat });
      const [a, b, c, d, end] = path.states;
      assert.deepEqual(path.kinds, ["adiabatic", cycle === "otto" ? "isochoric" : "isobaric", "adiabatic", "isochoric"]);
      close(a.P, 100);
      close(a.T, 300);
      close(a.V, 0.5);
      close(b.V, a.V / compression);
      close(c.Q, heat);
      close(d.V, a.V);
      close(d.Q, heat);
      close(end.T, a.T);
      close(end.V, a.V);
      close(end.P, a.P);
      close(end.Q, path.W);
      close(end.W, path.W);
      close(path.dU, 0);
      close(path.Q, path.W);
      close(path.cutoff, c.V / b.V);
      assert.ok(path.cutoff < compression);

      // Eliminate the corner temperatures from 1 − |Qout|/Qin.
      const rho = c.V / b.V;
      const factor = cycle === "otto" ? 1 : (rho ** 1.4 - 1) / (1.4 * (rho - 1));
      const efficiency = 1 - factor / compression ** 0.4;
      close(path.efficiency, efficiency);
      close(path.W, efficiency * heat);
      // Richardson extrapolation of the leading O(step²) area error.
      close((4 * area(path, 1024) - area(path, 512)) / 3, path.W, 1e-8);
    }
  });

  test(cycle + " follows each thermodynamic constraint and the fixed-length connecting rod", () => {
    const path = engineCycle({ cycle });
    const [start, compressed] = path.states;
    for (const [i, kind] of path.kinds.entries()) {
      const a = path.at(i), b = path.at(i + 1);
      for (let j = 0; j <= 50; j++) {
        const s = path.at(i + j / 50);
        close(s.P * s.V, s.n * R * s.T);
        close(s.U, 2.5 * s.P * s.V);
        close(s.dU, s.U - start.U);
        close(s.Q - s.W, s.dU);
        close(s.angle, a.angle + j / 50 * (b.angle - a.angle));
        const travel = 2 * (s.V - compressed.V) / (start.V - compressed.V);
        const vertical = Math.cos(s.angle) + 4.5 - travel;
        close(Math.hypot(Math.sin(s.angle), vertical), 3.5);
        if (kind === "adiabatic") {
          close(s.P * s.V ** 1.4, a.P * a.V ** 1.4);
          close(s.Q, a.Q);
        } else if (kind === "isochoric") {
          close(s.T, a.T + j / 50 * (b.T - a.T));
          close(s.V, a.V);
          close(s.W, a.W);
          close(s.kinetic, a.kinetic);
        } else {
          close(s.P, a.P);
          close(s.W - a.W, a.P * (s.V - a.V));
        }
      }
    }
    close(start.angle, 0);
    close(compressed.angle, Math.PI);
    close(path.at(4).angle, 2 * Math.PI);
  });

  test(cycle + " wheel stores work, carries compression and returns to its initial speed", () => {
    for (const inertia of [0.04, 0.20]) {
      const path = engineCycle({ cycle, compression: 20, heat: 900, inertia });
      const start = path.at(0);
      close(start.rpm, 1800);
      close(path.at(4).rpm, start.rpm);
      close(path.at(4).loadWork, path.W);
      let low = Infinity, high = -Infinity;
      for (let i = 0; i <= 8000; i++) {
        const s = path.at(i / 2000);
        close(s.loadWork, path.torque * s.angle);
        close(s.atmosphereWork, 100 * (s.V - 0.5));
        close(s.kinetic, inertia * (s.rpm * Math.PI / 30) ** 2 / 2);
        close(s.kinetic, start.kinetic + s.W - s.loadWork - s.atmosphereWork);
        low = Math.min(low, s.rpm);
        high = Math.max(high, s.rpm);
      }
      assert.ok(low >= path.minRpm - 1e-9 && low - path.minRpm < 0.05);
      assert.ok(high <= path.maxRpm + 1e-9 && path.maxRpm - high < 0.05);
    }
  });

  test(cycle + " heavier wheel reduces speed variation at unchanged work without stalling", () => {
    for (let compression = 6; compression <= 20; compression++) {
      for (let heat = 300; heat <= 900; heat += 100) {
        const light = engineCycle({ cycle, compression, heat, inertia: 0.04 });
        const heavy = engineCycle({ cycle, compression, heat, inertia: 0.20 });
        close(light.W, heavy.W);
        assert.ok(0 < light.minRpm && light.minRpm < heavy.minRpm && heavy.minRpm < 1800);
        assert.ok(1800 < heavy.maxRpm && heavy.maxRpm < light.maxRpm);
        for (let i = 0; i <= 160; i++) {
          const s = light.at(i / 40);
          assert.ok(s.kinetic > 0 && s.rpm >= light.minRpm - 1e-9 && s.rpm <= light.maxRpm + 1e-9);
        }
      }
    }
  });
}

test("air-standard controls reject out-of-domain values", () => {
  for (const options of [{ cycle: "invalid" }, { compression: 5 }, { compression: 21 },
    { heat: 299 }, { heat: Infinity }, { inertia: 0 }, { inertia: NaN }]) {
    assert.throws(() => engineCycle(options), RangeError);
  }
  for (const t of [-1, 4.01, NaN]) assert.throws(() => engineCycle().at(t), RangeError);
});
