import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { labs, first } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";
import { energyScale, energyText, energyColours } from "../labs/energy-bands.js";
import { energyChart } from "../labs/energy-chart.js";
import { firstLaw, firstNumbers, firstReadings } from "../labs/equation.js";
import { explainFirst } from "../labs/first-help.js";
import { ByHand } from "../labs/by-hand.js";
import { chart } from "../labs/chart.js";
import { spatial } from "../labs/spatial.js";
import { projectionCamera, cameraState } from "../labs/space.js";
import { labelModes, labelsAtFirst, labelSet } from "../labs/annotate.js";
import { state, paths, process, trail, stable } from "../js/thermo.js";
import { components } from "../labs/texcast.js";

const models = ["ideal", "vdw", "virial"], box = { width: 170, height: 105 };
const views = frame => ({
  flat: first.pictures.stage({ ...frame, depth: false, front: true }, false),
  isometric: first.pictures.stage({ ...frame, depth: true }, false),
  isoScene: spatial(first, { ...frame, depth: true, camera: projectionCamera(true) }).svg,
  perspective: spatial(first, { ...frame, depth: true, camera: cameraState(30, 10, true) }).svg,
});
// Width or height of a shape, from the numbers that are drawn.
const across = d => { const [a, b] = [d.match(/^M(-?[\d.]+)/), d.match(/H(-?[\d.]+)V-?[\d.]+Z$/)].map(m => Number(m[1])); return b - a; };
const upright = d => { const [tail, tip] = [d.match(/^M\S+ (-?[\d.]+)V/), d.match(/L\S+ (-?[\d.]+)L/)].map(m => Number(m[1])); return tail > tip; };
const shape = (svg, name) => svg.match(new RegExp(`class="${name}" d="([^"]+)"`))?.[1];

test("the bands and the level have one scale in every view, gas and dimension", () => {
  for (const dim of ["2", "3"]) for (const model of models) for (const settings of [{}, { pressure: .25, expansion: 2.5 }, { pressure: 4, expansion: .5 }, { pressure: .5, expansion: .5, route: "expand" }]) {
    const run = new Run(first, { dim, model, startT: 900, ...settings });
    for (const t of [0, .3, 1, 1.6, 2]) {
      run.seek(t);
      const { gas } = run.frame, { perJoule } = energyScale(run.frame);
      for (const [view, svg] of Object.entries(views(run.frame))) {
        const what = `${dim}D ${model} ${view} at ${t}`;
        assert.doesNotMatch(svg, /NaN|Infinity|undefined|null/, what);
        for (const [name, x] of [["band-heat", gas.Q], ["band-work", gas.W]]) {
          const d = shape(svg, name);
          if (Math.abs(x) * perJoule <= .3) { assert.equal(d, undefined, what); continue; }
          assert.ok(Math.abs(across(d) - Math.abs(x) * perJoule) < .03, what + name);
          assert.equal(upright(d), x > 0, what + name);
        }
        const level = Number(svg.match(/class="band-stored"[^>]* height="([\d.]+)"/)?.[1] ?? 0);
        assert.ok(Math.abs(level - Math.abs(gas.dU) * perJoule) <= .31, what);
        // What goes in is what stays and what leaves, as lengths on the page.
        const size = name => { const d = shape(svg, name); return d ? across(d) * (upright(d) ? 1 : -1) : 0; };
        assert.ok(Math.abs(size("band-heat") - size("band-work") - Math.sign(gas.dU) * level) < 1, what);
        // Everything stays on the picture.
        for (const name of ["band-heat", "band-work"]) for (const y of (shape(svg, name) ?? "").matchAll(/V(-?[\d.]+)/g)) assert.ok(y[1] >= 0 && y[1] <= 350, what);
        // The numbers and the words for those who cannot see it.
        for (const x of [gas.Q, gas.W, gas.dU]) assert.ok(svg.includes(">" + energyText(x) + "<"), what);
        const said = svg.match(/<desc id="heat-description">([^<]*)/)[1];
        for (const x of [gas.Q, gas.W, gas.dU]) if (Math.abs(x) >= .05) assert.ok(said.includes(Math.abs(x).toFixed(1) + " joules"), said);
      }
    }
  }
});

test("the scale holds from the start to the end of a path, and for the other path", () => {
  const run = new Run(first);
  const at = [0, .5, 1, 1.5, 2].map(t => { run.seek(t); return energyScale(run.frame).perJoule; });
  assert.equal(new Set(at).size, 1);
  run.set({ route: "expand" });
  assert.equal(energyScale(run.frame).perJoule, at[0]);
});

test("the large equation agrees with the panel at every moment of both paths", () => {
  assert.equal(firstLaw().replace(/<[^>]+>/g, ""), "ΔU = Q − W");
  const plain = s => s.replace(/<[^>]+>/g, "");
  const run = new Run(first);
  run.seek(2);
  assert.equal(plain(firstNumbers(run.frame.gas)), "11224.5 J = 16213.2 J − 4988.7 J");
  for (const model of models) for (const route of ["heat", "expand"]) {
    run.set({ model, route, pressure: .6, expansion: 1.7, startT: 500 });
    for (let t = 0; t <= 2; t += .05) {
      run.seek(t);
      const { gas } = run.frame, text = plain(firstNumbers(gas));
      const [u, q, w] = [...text.matchAll(/(−?)([\d.]+) J/g)].map(m => (m[1] ? -1 : 1) * Number(m[2]));
      for (const [shown, x] of [[u, gas.dU], [q, gas.Q], [w, gas.W]]) assert.ok(Math.abs(shown - x) <= .0501, text);
      assert.equal(text.includes("="), Math.round(10 * u) === Math.round(10 * q) - Math.round(10 * w), text);
      const rows = firstReadings(run.frame);
      assert.deepEqual(rows.slice(0, 3).map(r => Number(r[2].replace("−", "-"))).map(Math.abs), [u, q, w].map(Math.abs));
    }
  }
  // Only the reading that says it is for one leg starts again.
  run.set({ route: "heat", pressure: 2, expansion: 2, model: "ideal", startT: 300 });
  run.seek(1);
  const rows = firstReadings(run.frame);
  assert.equal(rows[1][2], "3741.5");
  assert.match(rows[3][1], /leg 2/);
  assert.equal(rows[3][2], "0.0");
  run.set({ pressure: .5, expansion: .5 });
  run.seek(2);
  assert.match(plain(firstNumbers(run.frame.gas)), /− \(−[\d.]+ J\)$/);
});

test("any path that the settings allow keeps the gas stable", () => {
  for (const dim of ["2", "3"]) for (const model of ["vdw", "virial"]) for (const a of [900, 1200]) for (const b of [0, 1.2]) for (const pressure of [.25, 1, 4]) for (const expansion of [.5, 1, 2.5]) {
    const run = new Run(first, { dim, model, a, b, pressure, expansion, startT: 10 });
    const low = run.params.startT, all = T => paths(state(1, T, 12, Number(dim), model, { a, b }), pressure, expansion).every(p => Array.from({ length: 41 }, (_, i) => p.at(i / 20)).every(stable));
    assert.ok(all(low), `${dim} ${model} ${a} ${b} ${pressure} ${expansion} from ${low} K`);
  }
});

test("steps by hand keep the books, and lead to the same ΔU", () => {
  for (const dim of [2, 3]) for (const model of models) {
    const start = state(1, 600, 12, dim, model), goal = paths(start, 2, 2)[0].states[2], ready = paths(start, 2, 2)[0];
    const hand = new ByHand(start, goal);
    assert.equal(hand.end, 0);
    assert.ok(hand.move(20));
    assert.equal(hand.gas.Q, 0);
    assert.ok(hand.gas.W > 0 && hand.gas.T < 600);
    assert.ok(hand.move(23.9), "close to the goal it stops there");
    assert.equal(hand.gas.V, goal.V);
    assert.equal(hand.end, 1, "one drag is one step");
    assert.equal(hand.move(goal.V + .1), false, "and stays there until it is clearly moved on");
    assert.ok(hand.move(goal.V + .5) && hand.gas.V === goal.V + .5 && hand.move(goal.V));
    const { W } = hand.gas;
    for (let i = 0; i < 500 && !hand.there; i++) assert.ok(hand.heat(1, false));
    assert.ok(hand.there && hand.end === 2);
    assert.equal(hand.gas.W, W, "a locked piston does no work");
    assert.ok(Math.abs(hand.gas.dU - ready.dU) < 1e-8 * ready.dU);
    assert.ok(Math.abs(hand.gas.Q - hand.gas.W - hand.gas.dU) < 1e-8 * ready.dU);
    assert.ok(hand.gas.Q < paths(start, 2, 2)[1].Q, "less heat than on either ready-made path");
    // The same path from its text, and each step on its own.
    const again = new ByHand(start, goal);
    again.open(hand.text);
    assert.equal(again.text, hand.text);
    assert.ok(again.there && Math.abs(again.gas.Q - hand.gas.Q) < 1e-3);
    const one = process(start, "adiabatic", goal.V), two = process(one, "isochoric", goal.T);
    assert.ok(Math.abs(one.Q + two.Q - hand.gas.Q) < 1e-7 && Math.abs(one.W + two.W - hand.gas.W) < 1e-7);
  }
});

test("a path by hand can be rewound, goes on from there, and refuses what is out of reach", () => {
  const start = state(1, 300, 12), goal = paths(start, 2, 2)[0].states[2], hand = new ByHand(start, goal);
  hand.move(18); hand.heat(1, false); hand.heat(1, true); hand.move(15);
  assert.equal(hand.end, 4);
  hand.seek(.5);
  const { V } = hand.gas;
  hand.heat(-1, false);
  assert.equal(hand.end, 2);
  assert.ok(Math.abs(hand.path.states[1].V - V) < 1e-12);
  assert.ok(hand.path.states[2].T < hand.path.states[1].T);
  hand.move(100);
  assert.equal(hand.gas.V, 30);
  hand.move(1);
  assert.equal(hand.gas.V, 6);
  for (let i = 0; i < 100; i++) hand.heat(-1, false);
  assert.ok(hand.gas.T >= 10);
  const text = hand.text;
  for (const bad of ["x12", "v", "v1e9", "t-5", "v12;alert(1)", "<b>", "v500", "t0.01"]) { const other = new ByHand(start, goal); other.open(bad); assert.equal(other.end, 0, bad); }
  hand.open("nonsense");
  assert.equal(hand.text, text);
  // Attraction would pull a cold, squeezed gas into drops, which this model does not have.
  const cold = new ByHand(state(1, 300, 12, 3, "vdw"), paths(state(1, 300, 12, 3, "vdw"), 1, 1)[0].states[2]);
  for (let i = 0; i < 60; i++) { cold.heat(-1, false); assert.ok(stable(cold.gas)); }
  // No steps at all is a path too.
  assert.deepEqual(trail(start, []).at(0), { ...start, Q: 0, W: 0, dU: 0 });
});

test("a path that goes nowhere still has an energy plot, with its zero line", () => {
  for (const dim of ["2", "3"]) for (const startT of [300, 450, 600]) for (const route of ["heat", "expand", "hand"]) {
    const run = new Run(first, { dim, startT, route, pressure: 1, expansion: 1 });
    for (const pointer of [undefined, 200]) {
      const svg = energyChart({ ...run.frame, pointer });
      assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
      assert.match(svg, /stroke="var\(--edge\)" stroke-width="1.4"/);
    }
  }
});

test("the goal can be reached by hand at the far ends of the settings", () => {
  for (const model of models) for (const [pressure, expansion, startT] of [[4, 2.5, 40000], [4, 0.5, 40000], [0.25, 0.5, 40000], [0.25, 2.5, 40000], [4, 2.5, 300]]) {
    const { hand } = new Run(first, { route: "hand", model, a: 900, b: 1.2, startT, pressure, expansion }).frame, hotter = () => Math.sign(hand.goal.T - hand.gas.T);
    hand.move(hand.goal.V);
    for (let i = 0; i < 500 && !hand.there && hand.heat(hotter(), false); i++);
    assert.ok(hand.there, [model, pressure, expansion, startT, hand.gas.T, hand.goal.T].join());
  }
});

test("the lab shows a path by hand from its first moment", () => {
  for (const dim of ["2", "3"]) for (const model of models) {
    const run = new Run(first, { dim, model, route: "hand", startT: 500 });
    for (const act of [null, h => h.move(20), h => h.heat(1, false), h => h.heat(1, true), h => h.move(9)]) {
      act?.(run.frame.hand);
      for (const t of [0, run.end / 2, run.end]) {
        run.seek(t);
        for (const svg of [...Object.values(views(run.frame)), chart(run.frame), energyChart(run.frame), energyChart({ ...run.frame, pointer: 250 })]) assert.doesNotMatch(svg, /NaN|Infinity|undefined|null/);
        assert.match(chart(run.frame), /class="goal"/, `the goal stays after ${run.end} steps`);
        firstReadings(run.frame);
      }
      run.seek(run.end);
      assert.match(first.pictures.stage({ ...run.frame, depth: true }, true), /pointer-events="all"/, "the piston can be taken");
    }
  }
});

test("the card has the cylinder and the plot, and neither numbers nor gauges", () => {
  for (const theme of ["light", "dark"]) {
    const svg = components({ light: palette, dark: palette })["thermokit-first-law"].svg({ picture: "card", time: 1.6, theme }, box);
    assert.doesNotMatch(svg, /<text|NaN|undefined/);
    assert.match(svg, /band-heat/);
    for (const part of ["band-work", "band-stored", "card-plot"]) assert.ok(svg.includes(part), part);
    assert.ok(svg.includes(energyColours[theme].stored));
    assert.ok(svg.includes(energyColours[theme].work));
  }
});
const palette = Object.fromEntries("paper ink text soft mid edge well line panel grid trough accent blue strong".split(" ").map(k => [k, "#123456"]));

test("the page and the slides have the same colours for W and ΔU", async () => {
  const css = await readFile(new URL("../labs/style.css", import.meta.url), "utf8");
  for (const [theme, { work, stored }] of Object.entries(energyColours)) assert.ok(css.includes(`[data-theme="${theme}"] { --work:${work}; --stored:${stored} }`), theme);
});

test("every setting, label and reading of the lab explains itself", () => {
  for (const key of [...Object.keys(first.params).filter(k => k !== "dim"), "labels", ...["U", "Q", "W", "dU", "state"].map(k => "reading:" + k)])
    for (const model of models) for (const dim of ["2", "3"]) assert.ok(explainFirst(key, { ...new Run(first).params, model, dim }).length > 40, key);
  assert.equal(labelsAtFirst("first-law"), labelModes("first-law").map(([key]) => key).join());
  assert.deepEqual(labelSet("first-law", "off"), []);
  assert.ok(labs.includes(first));
});
