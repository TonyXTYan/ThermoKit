import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Run } from "../labs/kit/run.js";
import { spatial } from "../labs/spatial.js";
import { projectionCamera } from "../labs/space.js";
import { labs, gas, first, engine } from "../labs/models.js";
import { pressureMax } from "../labs/chart.js";
import { R, corrections } from "../js/thermo.js";
import { position } from "../labs/particles.js";
import { balance, systemMath, systemSummary } from "../labs/system-ui.js";

function checkCycle({ demo, frame, params }, math, info, summary, label) {
  const { path, gas, leg, t } = frame;
  const { P, T, v, s, h, Q, W, quality } = gas;
  assert.ok([P, T, v, s, h, Q, W].every(Number.isFinite), label);
  assert.ok(P > 0 && T > 0 && v > 0, label);
  assert.ok(quality === null || (quality >= 0 && quality <= 1), label);
  const initial = path.states[0];
  // The closed Stirling system includes the regenerator. Steady machines
  // exchange shaft work and heat with a flowing kilogram of fluid.
  const delta = demo.name === "stirling" ? gas.u - initial.u + gas.stored : h - initial.h;
  assert.ok(Math.abs(Q - W - delta) < 1e-8, label);
  if (t === 4) {
    assert.ok(Math.abs(delta) < 1e-8 && Math.abs(Q - path.W) < 1e-8, label);
    assert.ok(Math.abs(path.heat - path.rejected - W) < 1e-8, label);
    for (const field of ["P", "T", "v", "s"]) assert.equal(gas[field], initial[field], label);
  }

  assert.equal(info.heading, demo.steady ? "Mass balance" : "Energy balance");
  if (demo.steady) {
    const { fuelMass, products, lhv } = path.burn;
    const exhaust = Object.values(products).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(1 + fuelMass - exhaust) < 1e-9);
    assert.ok(Math.abs(path.states[2].h - path.states[1].h - fuelMass * lhv) < 1e-8);
    assert.ok(math.equation.includes(path.burn.symbol));
    assert.ok(info.rows.includes((exhaust * 1000).toFixed(1) + " g"));
  } else {
    assert.ok(demo.phases[leg], label);
    assert.ok(Math.abs(Number(math.readings[1][2]) - T) < .05001, label);
    // The two small engines show what their whole charge does, in mJ.
    const shown = x => path.charge < 1 ? (1000 * path.charge * Math.abs(x)).toFixed(1) + " mJ" : Math.abs(x).toFixed(1) + " kJ/kg";
    assert.ok(info.rows.includes(shown(delta)), label);
    const result = demo.name === "refrigeration"
      ? ((params.task === "heating" ? path.rejected : path.heat) / -path.W).toFixed(2)
      : (100 * path.W / path.heat).toFixed(1) + "%";
    assert.ok(math.substitution.includes(result), label);
    assert.ok(summary.includes(shown(path.W)), label);
  }
}

function checkSystemFrame(run) {
  const { demo, frame, params } = run;
  const { path, gas, leg, t } = frame;
  const label = demo.name + " at " + t;
  const math = systemMath(demo, frame, params);
  const info = balance(demo, frame);
  const summary = systemSummary(demo, frame);
  assert.equal(math.readings.length, 5);
  if (demo.propulsion) {
    assert.equal(path.cycle, demo.name);
    assert.ok(demo.phases[leg], label);
  }
  if (demo.name === "temperature") {
    assert.ok(Math.abs(gas.ua + gas.ub - path.states[0].ua - path.states[0].ub) < 1e-8);
    assert.ok(gas.ds >= 0);
    assert.equal(info.heading, "Entropy change");
    assert.ok(summary.includes(gas.eq.toFixed(1)+" K"));
  } else if (demo.name === "race") {
    for (const it of path.entrants) {
      assert.ok(Math.abs(it.work + it.waste - path.heat) < 1e-9 && it.lost > -1e-6, label);
      assert.ok(summary.includes(it.runs ? (100*it.efficiency).toFixed(1)+"%" : "Stalled"));
    }
    assert.equal(info.law, "Q = W + Q꜀");
    assert.ok(gas.heights.every((h,i) => h <= path.entrants[i].work + 1e-9));
  } else if (demo.name === "four-stroke") {
    assert.ok(Math.abs(gas.Q + gas.H - gas.W - gas.dU) < 1e-9, label);
    assert.equal(info.heading, "Cylinder energy");
    assert.ok(summary.includes(path.W.toFixed(1)+" J"));
    assert.ok(math.substitution.includes(Math.abs(gas.W).toFixed(1)+" J"));
    assert.ok(demo.phases[leg]);
  } else if (demo.name === "vortex") {
    assert.ok(Math.abs(path.input - path.coldEnergy - path.hotEnergy) < 1e-9, label);
    assert.ok(math.substitution.includes(path.inlet.toFixed(1) + " K"));
    assert.ok(info.rows.includes(path.hotEnergy.toFixed(1) + " kJ/kg"));
    assert.ok(summary.includes(path.cooling.toFixed(1) + " kJ/kg"));
  } else if (demo.name === "staged-combustion") {
    assert.ok(Math.abs(gas.remaining + gas.released - path.total) < 1e-8, label);
    assert.equal(info.heading, "Mass balance");
    assert.ok(info.rows.includes(path.through.toFixed(2) + " kg/s"));
    assert.ok(math.substitution.includes(path.feed.toFixed(2) + " kg/s"));
    assert.ok(summary.includes(path.total.toFixed(2) + " MW"));
  } else if (run.frame.going) {
    // A machine that runs by itself has its own account. See ramjet-flight.test.mjs and turbine-run.test.mjs.
    assert.equal(info.heading, demo.name === "ramjet" ? "Fuel into motion" : "Fuel into power");
  } else if (demo.name === "ramjet") {
    const inlet = path.states[0];
    assert.ok(Math.abs(gas.h - inlet.h + gas.ke - inlet.ke - gas.Q) < 1e-8, label);
    assert.equal(info.heading, "Energy balance");
    assert.ok(info.rows.includes(gas.Q.toFixed(1) + " kJ/kg"));
    assert.ok(math.substitution.includes(Math.abs(path.thrust).toFixed(1) + " m/s"));
  } else {
    checkCycle(run, math, info, summary, label);
  }
  const stage = demo.pictures.stage(frame, false);
  assert.match(stage, /id="heat-description"/);
  const plots = demo.plots.map(plot => demo.pictures.chart(frame, plot));
  for (const output of [stage, ...plots, math.equation, math.substitution, ...math.readings.flat(), ...Object.values(info), summary]) {
    assert.doesNotMatch(String(output), /NaN|Infinity|undefined|null|\[object/, label);
  }
}

for (const demo of labs.filter(d => !d.stats)) {
  test(`${demo.name} settings, playback and SVG stay in range`, () => {
    const run = new Run(demo, {}, { seed: 1 });
    for (const [name, spec] of Object.entries(demo.params)) {
      const values = spec.options?.map(([v]) => v) ?? spec.limits?.(run.params) ?? [spec.min, spec.max];
      for (const value of values) {
        run.set({ [name]: value });
        assert.equal(run.params[name], value);
        run.seek(0);
        run.advance(0.5);
        const mid = run.frame.gas;
        run.seek(-1);
        assert.equal(run.t, 0);
        run.seek(0.5);
        assert.deepEqual(run.frame.gas, mid);
        const times = demo.system ? [0, .37, 1, 1.5, 2, 2.5, 3, 3.8, 5] : [0, 0.37, 1, Math.max(0, run.end - 0.2), run.end + 1];
        for (const t of times) {
          run.seek(t);
          const f = run.frame;
          assert.equal(run.t, Math.min(t, run.end));
          if (demo.system) {
            checkSystemFrame(run);
            continue;
          }
          const { V, T, P, n, Q, W, dU } = f.gas;
          assert.ok(V <= f.capacity && P <= pressureMax(f));
          const { excluded, attraction, third } = corrections(f.gas);
          assert.ok(Math.abs((P - excluded - attraction - third) * V - n * R * T) < 1e-9);
          assert.ok(Math.abs(Q - W - dU) < 1e-9);
          const svg = demo.pictures.stage(f, false) + demo.pictures.chart(f)
            + (demo === engine ? demo.pictures.chart(f, true) : "");
          assert.doesNotMatch(svg, /NaN|Infinity|undefined|null|\[object/);
        }
      }
      if (demo === first) run.set({ [name]: spec.value }); // a path by hand has no legs for the next settings
    }
    assert.throws(() => run.set({ invalid: 1 }), RangeError);
    run.close();
  });
}

test("all lab views use symbolic geometry with the same physical state", () => {
  for (const demo of labs.filter(d => !d.stats)) {
    const run = new Run(demo);
    for (const t of [.4,1.5,2.7,3.8]) {
      run.seek(t);
      const flat = demo.pictures.stage({ ...run.frame, depth:false, front:true }, false);
      const depth = spatial(demo, { ...run.frame, depth:true, camera:projectionCamera(true) }).svg;
      assert.notEqual(depth, flat, demo.name);
      assert.doesNotMatch(flat + depth, /Gradient|<filter|<image|drop-shadow|NaN|undefined|Infinity/);
      for (const svg of [flat,depth]) assert.equal(svg.match(/<desc[^>]*>[^<]{9,}<\/desc>/g)?.length, 1, demo.name);
    }
  }
});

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

function checkHeat(run, t, expected) {
  run.seek(t);
  const { demo, frame } = run;
  const locked = frame.kind === "isochoric";
  const svg = demo.pictures.stage(frame, demo === gas && !locked);
  const label = `${demo.name} ${frame.gas.dim}D ${frame.gas.model} ${frame.kind} at ${t}`;
  assert.equal(svg.match(/data-heat="([^"]+)"/)?.[1], expected, label);
  const exchange = expected !== "insulated" && expected !== "complete";
  assert.equal(/class="flow-in"/.test(svg), exchange, label);
  assert.equal(/class="flow-out"/.test(svg), exchange, label);
  assert.equal(/class="handle locked"/.test(svg), locked, label);
  if (demo === first) return; // its amounts have a test of their own
  const q = expected === "complete" ? frame.gas.Q : frame.gas.Q - frame.path.states[frame.leg].Q;
  const displayed = svg.match(/>([+−]?[\d.]+) J<\/text>/)?.[1].replace("−", "-");
  assert.ok(Math.abs(Number(displayed) - q) <= 0.05, label);
}

for (const dim of ["2", "3"]) {
  test(`${dim}D gas shows heat direction, zero exchange and a locked isochoric piston`, () => {
    for (const model of ["ideal", "vdw", "virial"]) {
      for (const kind of ["isothermal", "isobaric", "isochoric", "adiabatic"]) {
        const run = new Run(gas, { dim, model, kind });
        for (const [volume, finalT, heat] of [[8, 200, "out"], [16, 300, "none"], [24, 400, "in"]]) {
          run.set({ volume, finalT });
          checkHeat(run, 1, kind === "adiabatic" ? "insulated" : heat);
        }
      }
    }
  });

  test(`${dim}D paths show heat for the current leg and stop at completion`, () => {
    for (const model of ["ideal", "vdw", "virial"]) {
      for (const route of ["heat", "expand"]) {
        const run = new Run(first, { dim, model, route });
        checkHeat(run, 0.5, "in");
        checkHeat(run, 1.5, "in");
        checkHeat(run, 2, "complete");
      }
      for (const mode of ["engine", "fridge", "pump"]) {
        const run = new Run(engine, { dim, model, mode });
        const legs = mode === "engine" ? ["in", "insulated", "out", "insulated"]
          : ["insulated", "in", "insulated", "out"];
        for (const [i, heat] of legs.entries()) {
          checkHeat(run, i + 0.5, heat);
          // At these settings heat leaves the gas while cumulative Q is still positive.
          if (heat === "out") assert.ok(run.frame.gas.Q > 0);
        }
        checkHeat(run, 4, "complete");
      }
    }
  });
}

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
