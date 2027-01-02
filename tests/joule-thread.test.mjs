// The Joule Box in a thread of its own: the same box as without one, whatever a hand does meanwhile. Here both sides run in one thread, with messages copied as between two.
import assert from "node:assert/strict";
import { test } from "node:test";
import { pack, unpack } from "../js/joule-file.js";
import { LEAST, scenes, start } from "../js/joule-scenes.js";
import { sensorsOf } from "../js/joule-sensors.js";
import { blow } from "../labs/joule-box/brush.js";
import { Far } from "../labs/joule-box/far.js";
import { act } from "../labs/joule-box/hands.js";
import { stepped } from "../labs/joule-box/steps.js";
import { Works } from "../labs/joule-box/works.js";
import { Worker } from "./joule-worker.mjs";

/** All that a run is, but for what each step works out afresh. */
const everything = (run) => { const { rest, squares } = pack(run); return { rest, squares: Buffer.from(squares).toString("latin1") }; };
/** Without a page of numbers where it isn't so. */
const same = (a, b, words) => { assert.deepEqual(a.rest, b.rest, words); assert.ok(a.squares === b.squares, `other squares: ${words}`); };
const small = (scene) => scene.least ?? LEAST;
/** A stand-in for a Worker. `turn()` lets all messages through that wait on either side. */
function pair() {
  const inbox = [], outbox = [], later = [], hear = {}, copy = (it, buffers) => structuredClone(it, { transfer: buffers });
  const works = new Works((it, buffers) => outbox.push(copy(it, buffers)), (what) => later.push(what), () => 0); // no time goes by, so a busy computer takes the same steps
  const thread = { postMessage: (it, buffers) => inbox.push(copy(it, buffers)), addEventListener: (type, does) => { hear[type] = does; }, terminate() { thread.gone = true; } };
  const far = new Far(thread);
  hear.message({ data: { say: "ready" } });
  const turn = ({ quiet = false } = {}) => {
    while (inbox.length) works.hear(inbox.shift());
    while (later.length) later.shift()();
    if (!quiet) while (outbox.length) hear.message({ data: outbox.shift() });
  };
  return { far, works, thread, turn, hear };
}

test("Every scene goes on in another thread exactly as it would have here", () => {
  for (const scene of scenes) {
    const size = { ...small(scene), fine: scene.name === "moka" ? 2 : 1, seed: 3 }, run = start(scene.name, size), other = start(scene.name, { ...size, seed: 9 });
    for (let k = 0; k < 24; k++) run.step();
    unpack(other, structuredClone(pack(run)));
    same(everything(other), everything(run), scene.name);
    assert.deepEqual([other.box.energyCount(), other.box.shares(), other.box.disorder()], [run.box.energyCount(), run.box.shares(), run.box.disorder()], scene.name);
    for (let k = 0; k < 12; k++) { run.step(); other.step(); }
    same(everything(other), everything(run), `${scene.name}, further on`);
  }
});

test("The page has the box as the thread left it, and every reading in between", () => {
  const { far, turn } = pair(), run = start("kettle", { W: 80, H: 72, seed: 4 }), alone = start("kettle", { W: 80, H: 72, seed: 4 }), sensors = sensorsOf(undefined, run).map((it, n) => ({ ...it, id: n + 1 }));
  far.take(run, sensors);
  let steps = 0;
  for (let k = 0; k < 40 && steps < 60; k++) {
    far.due(2 * run.box.dt, 1, sensors, null);
    turn();
    for (const it of far.news() ?? []) { assert.deepEqual(it, stepped(alone, sensors)); steps++; }
    same(everything(run), everything(alone), `after ${steps} steps`);
  }
  assert.ok(steps >= 60, String(steps));
});

test("What a hand does shows at once, and is done once and only once", () => {
  const { far, turn } = pair(), size = { W: 80, H: 72, seed: 4 }, run = start("empty", size), alone = start("empty", size);
  const stroke = { do: "stroke", ink: "sand", a: { x: 20, y: 20 }, b: { x: 40, y: 20 }, width: 4 }, wall = { do: "walls", to: "closed" };
  far.take(run, []);
  far.due(3 * run.box.dt, 1, [], null);
  turn({ quiet: true });            // the thread sends a state
  act(run, stroke); far.hand(stroke); // and only then somebody draws
  const drawn = run.box.mat.slice(), mass = run.box.m.reduce((a, b) => a + b, 0);
  assert.ok(drawn.some((kind) => kind), "the page shows it at once");
  turn();                             // the state from before comes, and the thread hears of the stroke
  assert.equal(far.news().length, 3);
  assert.deepEqual(run.box.mat, drawn, "it stays there although the state didn’t have it yet");
  assert.ok(Math.abs(run.box.m.reduce((a, b) => a + b, 0) - mass) < 1e-9 * mass);
  assert.equal(far.pending.length, 1);
  act(run, wall); far.hand(wall);
  for (let k = 0; k < 3; k++) { far.due(2 * run.box.dt, 1, [], null); turn(); far.news(); }
  assert.equal(far.pending.length, 0);
  for (let k = 0; k < 3; k++) alone.step();
  act(alone, stroke); act(alone, wall);
  while (alone.box.steps < run.box.steps) alone.step();
  same(everything(run), everything(alone));
  assert.ok(Math.abs(run.box.energyCount().error) < 1e-6);
});

test("The brush that heats goes on in the thread from where it was, whatever its shape", () => {
  const shape = (stroke) => ({ 2: { shape: "rectangle", width: 6, height: 3 }, 3: { shape: "fill", width: 4 } })[stroke] ?? { width: 4 };
  const { far, turn } = pair(), run = start("quench", { W: 80, H: 72, seed: 4 }), alone = start("quench", { W: 80, H: 72, seed: 4 }), at = [{ x: 30, y: 60 }, { x: 34, y: 60 }, { x: 40, y: 58 }];
  far.take(run, []);
  let heated = null;
  for (const [place, stroke] of [...at.map((it) => [it, 1]), [{ x: 60, y: 62 }, 2], [{ x: 62, y: 62 }, 2], [{ x: 40, y: 20 }, 3], [{ x: 44, y: 20 }, 3], [null], [null]]) { // the second stroke comes so soon that nobody saw the brush up
    if ((stroke === 2 && place.x === 60) || (stroke === 3 && place.x === 40)) heated = null;
    far.due(run.box.dt * 1.01, 1, [], place && { at: place, ...shape(stroke), ...(stroke === 3 ? { power: 3e5, air: true } : { power: 3000 }), stroke });
    turn(); far.news();
    brushStep(alone, place, stroke);
  }
  function brushStep(it, place, stroke) {
    heated = place && (heated ?? place);
    stepped(it, [], () => { if (place) { blow(it.box, heated, { at: place, ...shape(stroke), power: stroke === 3 ? 3e5 : 3000, air: stroke === 3 }, it.box.dt); heated = place; } });
  }
  same(everything(run), everything(alone));
  assert.ok(run.box.count.hand > 0 || run.box.count.heat > 0);
});

test("A thread that is behind owes only a little, and one state at a time is on its way", () => {
  const { far, works, turn } = pair(), run = start("empty", { W: 80, H: 72 });
  far.take(run, []);
  for (let k = 0; k < 50; k++) far.due(1 / 60, 0.05, [], null);
  turn({ quiet: true });
  assert.ok(works.run.box.steps <= 7, `${works.run.box.steps} steps`);
  const was = works.rooms;
  far.due(1 / 60, 0.05, [], null); turn({ quiet: true });
  assert.deepEqual([was, works.rooms], [0, 0]);
  turn(); // the first one comes
  assert.ok(far.news().length > 0);
  turn(); // its buffer goes back, and brings all the steps since
  assert.ok(far.news().length > 0);
  assert.equal(run.box.steps, works.run.box.steps);
});

test("Another box, a pause and a broken thread leave the page with a box that goes on", () => {
  const { far, works, thread, turn, hear } = pair(), size = { W: 80, H: 72, seed: 4 }, first = start("kettle", size), second = start("lava", size);
  far.take(first, []);
  far.due(0.05, 0.05, [], null);
  turn({ quiet: true });
  far.take(second, []); // while a state of the first is on its way
  turn();
  assert.equal(far.news(), null, "nothing of the first box gets into the second");
  far.due(0.05, 0.05, [], null); turn();
  assert.ok(far.news().length && second.box.steps > 0);
  for (let k = 0; k < 3; k++) { turn(); far.news(); }
  assert.equal(works.rooms, 1, "no buffer gets lost");
  far.due(0.05, 0.05, [], null); turn();
  const steps = second.box.steps;
  far.leave(); // paused before the last state was put in: the page goes on from what it shows
  assert.equal(second.box.steps, steps);
  assert.ok(!far.has(second));
  second.step();
  far.take(second, []); far.due(0.05, 0.05, [], null); turn(); turn();
  assert.ok(far.news()[0].clock > second.box.dt * steps);
  hear.message({ data: { say: "broken" } });
  assert.deepEqual([far.ready, thread.gone, far.has(second)], [false, true, false]);
  second.step();
  assert.ok(Math.abs(second.box.energyCount().error) < 1e-3);
  const none = new Far(null);
  none.leave(); none.hand({ do: "plate", to: 1 });
  assert.equal(none.ready, false);
});

test("worker.js does the same in a real thread, while the page goes on", async () => {
  const made = new Worker(new URL("../labs/joule-box/worker.js", import.meta.url)), far = new Far(made), size = { W: 128, H: 80, seed: 4 }, run = start("kettle", size), alone = start("kettle", size);
  const rest = (ms) => new Promise((done) => setTimeout(done, ms));
  try {
    for (let k = 0; k < 400 && !far.ready; k++) await rest(25);
    assert.ok(far.ready);
    far.take(run, []);
    for (let k = 0; k < 2000 && run.box.steps < 120; k++) { far.due(1 / 60, 0.05, [], null); await rest(4); far.news(); }
    assert.ok(run.box.steps >= 120, `${run.box.steps} steps`);
    while (alone.box.steps < run.box.steps) alone.step();
    same(everything(run), everything(alone));
  } finally { await made.terminate(); }
});
