import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Run } from "../labs/kit/run.js";
import { labs, gas, first, engine } from "../labs/models.js";
import { pressureMax } from "../labs/chart.js";
import { R, corrections } from "../js/thermo.js";
import { position } from "../labs/particles.js";

for (const demo of labs) {
  test(`${demo.name} settings, playback and SVG stay in range`, () => {
    const run = new Run(demo, {}, { seed: 1 });
    for (const [name, spec] of Object.entries(demo.params)) {
      for (const value of spec.options?.map(([v]) => v) ?? [spec.min, spec.max]) {
        run.set({ [name]: value });
        assert.equal(run.params[name], value);
        run.seek(0);
        run.advance(0.5);
        const mid = run.frame.gas;
        run.seek(-1);
        assert.equal(run.t, 0);
        run.seek(0.5);
        assert.deepEqual(run.frame.gas, mid);
        for (const t of [0, 0.37, 1, run.end - 0.2, run.end + 1]) {
          run.seek(t);
          const f = run.frame;
          assert.equal(run.t, Math.min(t, run.end));
          const { V, T, P, n, Q, W, dU } = f.gas;
          assert.ok(V <= f.capacity && P <= pressureMax(f));
          const { excluded, attraction, third } = corrections(f.gas);
          assert.ok(Math.abs((P - excluded - attraction - third) * V - n * R * T) < 1e-9);
          assert.ok(Math.abs(Q - W - dU) < 1e-9);
          const svg = demo.pictures.stage(f, false, pressureMax(f)) + demo.pictures.chart(f)
            + (demo === engine ? demo.pictures.chart(f, true) : "");
          assert.doesNotMatch(svg, /NaN|Infinity|undefined|null|\[object/);
        }
      }
    }
    assert.throws(() => run.set({ invalid: 1 }), RangeError);
    run.close();
  });
}

test("the experiments match their prompts", () => {
  const piston = new Run(gas, { volume: 8 });
  piston.seek(1);
  assert.equal(piston.frame.gas.P, 2 * piston.frame.path.states[0].P);
  const path = new Run(first);
  path.step(2);
  assert.equal(path.frame.gas.W, 2 * path.frame.other.W);
  const machine = new Run(engine, { hot: 600, cold: 300, mode: "pump" });
  machine.seek(4);
  assert.equal(machine.frame.path.copHeating, 2);
  assert.ok(machine.frame.gas.W < 0);
  assert.equal(machine.frame.gas.dU, 0);
});

test("particle tracks stay inside the circular or flat chamber, including after reflections", () => {
  for (const dim of [2, 3]) {
    for (let i = 0; i < 136; i++) {
      let previous = position(i, dim, 0, 0);
      for (let d = 1; d <= 500; d++) {
        const p = position(i, dim, d, d / 80);
        assert.ok(p.y >= 0 && p.y <= 1 && Math.hypot(p.x, p.z) <= 97);
        if (dim === 2) assert.equal(p.z, 0);
        // A wall reflection must not teleport the particle to another chord.
        assert.ok(Math.hypot(p.x - previous.x, p.z - previous.z) < 6);
        previous = p;
      }
    }
  }
});

test("the T–S diagram has vertical adiabats in both dimensions and cycle directions", () => {
  for (const dim of ["2", "3"]) {
    for (const mode of ["engine", "fridge"]) {
      const run = new Run(engine, { dim, mode });
      const leg = mode === "engine" ? 1 : 0;
      const xs = [leg, leg + 0.5, leg + 1].map(t => {
        run.seek(t);
        const svg = engine.pictures.chart(run.frame, true);
        return Number(svg.match(/<circle cx="([^"]+)" cy="[^"]+" r="5.5"/)[1]);
      });
      assert.ok(Math.max(...xs) - Math.min(...xs) < 1e-8);
    }
  }
});

test("the release carries its own scripts, styles and attribution", () => {
  const html = readFileSync(new URL("../dist/index.html", import.meta.url), "utf8");
  assert.doesNotMatch(html, /<script[^>]+src=|rel="stylesheet"|@import |<img |<iframe /);
  assert.match(html, /QMKit by Tony Yan/);
  assert.match(html, /Permission is hereby granted/);
});
