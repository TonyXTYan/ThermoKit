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
import { state, paths, process, trail, stable, entropyChange } from "../js/thermo.js";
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

test("a load that changes at once wastes work, and grain by grain does not", () => {
  for (const dim of [2, 3]) for (const model of models) {
    const start = state(1, 600, 12, dim, model), goal = paths(start, 2, 2)[0].states[2];
    for (const factor of [.5, 2]) {
      const quick = new ByHand(start, goal), slow = new ByHand(start, goal), what = `${dim}D ${model} ×${factor}`;
      assert.ok(quick.load(factor, true) && slow.load(factor, false), what);
      for (const hand of [quick, slow]) {
        assert.ok(Math.abs(hand.gas.P / (factor * start.P) - 1) < 1e-9, what);
        assert.equal(hand.gas.Q, 0);
        assert.ok(Math.abs(hand.gas.W + hand.gas.dU) < 1e-9 * 600 * 8.3);
      }
      const load = factor * start.P;
      assert.ok(Math.abs(quick.gas.W - load * (quick.gas.V - start.V)) < 1e-8, what);
      assert.ok(quick.gas.W < slow.gas.W - 10 && quick.gas.T > slow.gas.T, what + ": less work out, or more in");
      assert.ok(entropyChange(start, quick.gas) > .1 && Math.abs(entropyChange(start, slow.gas)) < 1e-9, what);
      // Each says what the other would have done.
      assert.ok(Math.abs(quick.otherWay.W - slow.gas.W) < 1e-6 && Math.abs(slow.otherWay.W - quick.gas.W) < 1e-6, what);
      // Between the two ends the gas has no pressure of its own. The plot shows the load.
      quick.seek(.4);
      assert.ok(quick.gas.unsettled && Math.abs(quick.gas.P - load) < 1e-9);
      assert.ok(Math.abs(quick.gas.Q - quick.gas.W - quick.gas.dU) < 1e-8);
      assert.equal(quick.canLoad(2, true), false, "not while the piston jumps");
      // To go on from there finishes the jump first, so a tap of heat is a whole tap.
      const landed = quick.path.states[1].T;
      assert.ok(quick.heat(1, false) && quick.end === 2 && quick.path.kinds[0] === "sudden");
      assert.ok(quick.gas.Q > 0 && Math.abs(quick.gas.T - landed - quick.warm) < 1e-9, what);
      quick.seek(.4);
      assert.ok(quick.move(quick.path.states[1].V + 1) && Math.abs(quick.gas.V - quick.path.states[1].V - 1) < 1e-9 && quick.path.kinds.join() === "sudden,adiabatic");
    }
  }
  // Two halvings go out of the room, and no load presses an ideal gas below 2/5 at once.
  const start = state(1, 300, 12), hand = new ByHand(start, start, { loop: true });
  assert.ok(hand.load(.5, true) && !hand.canLoad(.5, true) && !hand.load(.5, true) && hand.end === 1);
  assert.throws(() => process(start, "sudden", 4.79), RangeError);
  assert.ok(process(start, "sudden", 4.81).P > 1e4);
});

test("leaking walls: quick strokes follow the adiabat, slow ones the isotherm, and rest ends at the room", () => {
  for (const dim of [2, 3]) for (const model of models) for (const V of [7, 26]) {
    const start = state(1, 600, 12, dim, model), leg = { conductance: 4, room: 600 };
    const at = seconds => process(start, "leaky", V, { ...leg, seconds }), adiabat = process(start, "adiabatic", V), isotherm = process(start, "isothermal", V);
    assert.ok(Math.abs(at(1e-7).T - adiabat.T) < 1e-3 && Math.abs(at(1e-7).W - adiabat.W) < 1e-2);
    assert.ok(Math.abs(at(1e6).T - 600) < 1e-2 && Math.abs(at(1e6).W - isotherm.W) < 1e-1);
    let last = Math.abs(at(0).T - 600);
    for (const seconds of [.1, .3, 1, 3, 10, 30]) { const now = Math.abs(at(seconds).T - 600); assert.ok(now < last); last = now; }
    // Against the energy balance, taken in many small steps.
    const end = at(3), rate = entropyChange(start, adiabat.V === V ? state(1, 600, V, dim, model) : start) / 3, c = dim / 2 * 8.31446261815324;
    let T = 600, Q = 0;
    const slope = T => (4 * (600 - T) - rate * T) / c, h = 3 / 4000;
    for (let i = 0; i < 4000; i++) { const mid = T + h / 2 * slope(T); Q += h * 4 * (600 - mid); T += h * slope(mid); }
    assert.ok(Math.abs(end.T - T) < 1e-4 && Math.abs(end.Q - Q) < 1e-2, `${dim}D ${model} to ${V}`);
    // Heat leaks the way that the temperatures say, and the two together gain entropy.
    assert.ok(Math.sign(end.Q) === Math.sign(V - 12) && entropyChange(start, end) - end.Q / 600 > 0);
  }
});

test("a stroke between leaking walls plays back in its own time", () => {
  for (const dim of [2, 3]) for (const model of models) for (const V of [7, 24]) {
    const start = state(1, 300, 12, dim, model), leg = { seconds: 10, conductance: 4, room: 300 }, path = trail(start, [["leaky", V, leg]]);
    for (const f of [.01, .25, .5, .9, .999]) {
      const now = path.at(f), cut = process(start, "leaky", now.V, { ...leg, seconds: 10 * f }), rest = process(cut, "leaky", V, { ...leg, seconds: 10 * (1 - f) });
      // In two parts, each with its share of the time, the stroke is the same.
      assert.ok(Math.abs(cut.T - now.T) < 1e-9 && Math.abs(rest.T - path.states[1].T) < 1e-8 && Math.abs(cut.Q + rest.Q - path.Q) < 1e-7, `${dim}D ${model} ${V} ${f}`);
      if (model === "ideal") assert.ok(Math.abs(now.V - 12 * (V / 12) ** f) < 1e-9);
    }
  }
  const start = state(1, 300, 12), hand = new ByHand(start, start, { loop: true });
  hand.open("w24@10");
  hand.seek(0);
  for (let i = 0; i < 100; i++) hand.advance(hand.pace * .05);
  assert.ok(Math.abs(hand.seconds - 5) < 1e-9 && Math.abs(hand.gas.V - 12 * Math.SQRT2) < 1e-9, "five seconds in");
  // A picture can run over the end of a step. What is left of it belongs to the next one.
  for (const picture of [.001, .032, .08, .3]) {
    const mixed = new ByHand(start, start, { loop: true });
    mixed.open("w18@0.2,w20@0,w20@0.05,w24@10,v20,d24");
    mixed.seek(0);
    let passed = 0;
    while (passed + picture < 10.2) { mixed.play(picture); passed += picture; assert.ok(Math.abs(mixed.seconds - passed) < 1e-9, `${picture} ${passed}`); }
    for (; mixed.t < mixed.end; passed += picture) mixed.play(picture);
    assert.ok(passed >= 14.25 - 1e-6 && passed < 14.25 + 2 * picture, "then three seconds for the piston and one for the load");
  }
});

test("the plot names the two extremes of a stroke: the adiabat from its start and the isotherm of the room", () => {
  const start = state(1, 300, 12), hand = new ByHand(start, start, { loop: true, leaky: true }), leg = { conductance: 4, room: 300 };
  hand.open("t600,w18@10");
  const svg = chart({ path: hand.path, both: [], hand, t: 2, gas: hand.gas });
  assert.match(svg, /Isotherm, 300 K/);
  // However hot the gas was, a slow stroke ends at the temperature of the room.
  const hot = process(start, "isochoric", 600);
  assert.ok(Math.abs(process(hot, "leaky", 18, { ...leg, seconds: 1e5 }).T - 300) < .02);
  const [, slow] = [...svg.match(/<g class="between">[\s\S]*?<\/g>/)[0].matchAll(/d="M([^"]+)"/g)].map(m => m[1].split("L").map(p => p.split(",").map(Number)));
  const plain = new ByHand(start, start, { loop: true, leaky: true });
  plain.open("t600,w18@100000");
  const end = chart({ path: plain.path, both: [], hand: plain, t: 2, gas: plain.gas }).match(/<circle cx="([\d.]+)" cy="([\d.]+)" r="5.5"/).slice(1).map(Number);
  const near = slow.reduce((a, b) => Math.abs(b[0] - end[0]) < Math.abs(a[0] - end[0]) ? b : a);
  assert.ok(Math.abs(near[1] - end[1]) < 3, `${near} ${end}`);
});

test("the clock runs between leaking walls until the gas is as warm as the room", () => {
  const start = state(1, 300, 12), hand = new ByHand(start, start, { loop: true, leaky: true });
  assert.equal(hand.wait(1), false, "nothing to wait for at the start");
  for (let i = 1; i <= 20; i++) { hand.move(12 + i / 2); hand.wait(1 / 50); }
  assert.equal(hand.end, 1, "one stroke, however many moves");
  assert.ok(hand.seconds > .35 && hand.seconds < .45 && hand.gas.T < 220);
  for (let i = 0; i < 50; i++) hand.wait(1 / 50);
  assert.equal(hand.end, 2, "a rest ends the stroke");
  let n = 0;
  while (hand.wait(.1)) n++;
  assert.ok(n > 200 && n < 500 && hand.end === 2 && Math.abs(hand.gas.T - 300) < 3e-4);
  // Insulated from here on, and what was done stays as it is.
  const { Q } = hand.gas;
  hand.leaky = false;
  assert.ok(hand.move(12.1) && hand.gas.V === 12 && hand.gas.Q === Q && hand.path.kinds.at(-1) === "adiabatic");
  hand.leaky = true;
  while (hand.wait(.1));
  assert.ok(hand.there && Math.abs(hand.gas.dU) < .05 && hand.gas.W < 0, "out with a jerk and back: work turned into heat");
  const again = new ByHand(start, start, { loop: true, leaky: true });
  again.open(hand.text);
  assert.equal(again.text, hand.text);
  assert.ok(again.there && Math.abs(again.gas.Q - hand.gas.Q) < 1e-3);
  const link = new ByHand(start, start, { loop: true, leaky: true });
  link.open("w20@1");
  assert.equal(link.wait(1), false, "a link stays as it was made until somebody does something");
  assert.ok(link.move(21) && link.wait(1));
  // Rewound to the middle of a stroke it goes on from there, at the time that had passed.
  again.seek(.5);
  const { gas: { T, V }, seconds } = again;
  assert.ok(again.heat(1, false) && Math.abs(again.path.states[1].T - T) < 1e-9 && again.path.states[1].V === V && Math.abs(again.seconds - seconds) < 1e-9);
});

test("a loop ends with ΔU = 0, encloses its work and keeps below Carnot’s limit", () => {
  for (const dim of ["2", "3"]) for (const model of models) for (const text of ["t1200,v24,t500,v12,t600", "v24,t1200,v12,t600", "t900,d20,f24,t600,v12,t600", "t800,w24@1,w24@5,w12@9,w12@400,t600"]) {
    const run = new Run(first, { route: "hand", goal: "loop", dim, model, startT: 600, walls: "leaky" }), { hand } = run.frame, what = `${dim}D ${model} ${text}`;
    hand.open(text);
    assert.ok(hand.end >= text.split(",").length - 1, what);
    run.seek(run.end);
    assert.ok(hand.there, what);
    const { hot, cold, W, share, limit } = hand.balance, { gas } = hand;
    assert.ok(Math.abs(gas.dU) < .05 && Math.abs(gas.Q - gas.W) < .05 && Math.abs(hot - cold - W) < .05, what);
    // The area under the curves that the plot draws.
    let area = 0, last = null;
    for (let i = 0; i < hand.end; i++) for (let k = 0; k <= 400; k++) {
      const s = hand.path.at(i + k / 400);
      if (last) area += (hand.path.kinds[i] === "sudden" ? s.P : (s.P + last.P) / 2) * (s.V - last.V);
      last = s;
    }
    assert.ok(Math.abs(area - W) < 1e-3 * hot + .5, `${what} ${area} ${W}`);
    if (share !== null && limit !== null) assert.ok(share < limit, what);
    for (const svg of [...Object.values(views({ ...run.frame, load: { size: .5, grains: text[0] === "v" } })), chart(run.frame), energyChart(run.frame)]) assert.doesNotMatch(svg, /NaN|Infinity|undefined|null/, what);
  }
  const run = new Run(first, { route: "hand", goal: "loop" });
  assert.equal(run.frame.hand.there, false, "the start is not a loop");
  for (const svg of [...Object.values(views(run.frame)), chart(run.frame), energyChart(run.frame)]) assert.doesNotMatch(svg, /NaN|Infinity|undefined|null/);
});

test("links that are not what they seem do no harm", () => {
  const start = state(1, 300, 12);
  for (const text of ["w18", "w18@-1", "w18@x", "w18@1e9", "d1", "d4.7", "w99@1", "q5", "w18@2@3"]) { const hand = new ByHand(start, start, { loop: true }); hand.open(text); assert.equal(hand.end, 0, text); }
  const hand = new ByHand(start, start, { loop: true });
  hand.open("v14,".repeat(500) + "v15");
  assert.ok(hand.end <= 60);
});
