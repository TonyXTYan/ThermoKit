// The shapes of the brush and the eraser: what they reach, that nothing is lost, and that all they do is counted.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ATM, GLASS, H2, METHANE, STONE, WALL, WATER } from "../js/joule-data.js";
import { JouleBox } from "../js/joule-box.js";
import { start } from "../js/joule-scenes.js";
import { airAlong, heatAlong } from "../labs/joule-box/brush.js";
import { INKS, act } from "../labs/joule-box/hands.js";
import { SHAPES, region, under } from "../labs/joule-box/shapes.js";

const inside = (box) => Array.from({ length: box.N }, (_, i) => i).filter((i) => !box.out[i]);
const shut = () => { const box = new JouleBox({ W: 30, H: 30, open: false }); box.fill(0, 20, 30, 30, WATER, 293.15); return box; };

test("A rectangle covers as many squares as its sides say, wherever its middle is, and a circle none beyond its width", () => {
  const box = shut();
  for (const [width, height] of [[1, 1], [4, 2], [3, 8], [12, 1]]) for (const c of [10, 10.3, 10.5, 10.99]) {
    const its = under(box, { shape: "rectangle", width, height }, c, c + 2);
    assert.equal(new Set(its).size, width * height);
    const x = its.map((i) => i % box.W - 1), y = its.map((i) => Math.floor(i / box.W) - 1);
    assert.deepEqual([Math.max(...x) - Math.min(...x) + 1, Math.max(...y) - Math.min(...y) + 1], [width, height]);
    assert.ok(Math.abs((Math.max(...x) + Math.min(...x) + 1) / 2 - c) <= 0.5 && Math.abs((Math.max(...y) + Math.min(...y) + 1) / 2 - c - 2) <= 0.5);
  }
  for (const i of under(box, { shape: "circle", width: 6 }, 15, 15)) assert.ok(Math.hypot(i % box.W - 0.5 - 15, Math.floor(i / box.W) - 0.5 - 15) <= 3.1);
  assert.equal(under(box, { shape: "rectangle", width: 4, height: 4 }, 0, 0).length, 4); // what is outside is left out
});

test("Fill takes one kind that hangs together, and a slanting wall one square thick holds it back", () => {
  const box = new JouleBox({ W: 12, H: 12, open: true });
  for (let n = 0; n < 12; n++) box.fill(n, n, n + 1, n + 1, WALL, 293.15);
  box.begin();
  assert.equal(region(box, { x: 8.5, y: 2.5 }).length, 66); // above the wall
  assert.equal(region(box, { x: 2.5, y: 8.5 }).length, 66);
  assert.equal(region(box, { x: 3.5, y: 3.5 }).length, 1); // squares of the wall touch at their corners alone
  assert.deepEqual([region(box, { x: -1, y: 3 }), region(box, { x: 3, y: 12 }), region(box, { x: NaN, y: 3 })], [[], [], []]);
  const pool = shut();
  pool.fill(10, 20, 14, 22, WATER, 258.15); pool.begin(); // ice in the water
  assert.equal(region(pool, { x: 2.5, y: 25.5 }, true).length, 292);
  assert.equal(region(pool, { x: 11.5, y: 20.5 }, true).length, 8);
  assert.equal(region(pool, { x: 11.5, y: 20.5 }).length, 300); // for heat they are one body
});

test("The eraser leaves air in place of every material, and every shape draws every material, with all energy counted", () => {
  for (const [ink] of INKS) for (const [shape] of SHAPES) {
    const run = { box: shut() }, { box } = run, a = { x: 8.5, y: 8.5 }, b = { x: 18.5, y: 10.5 }, brush = { shape, width: 6, height: 3 };
    box.fill(0, 14, 30, 15, WALL); // what is filled above it stays there
    box.begin();
    act(run, { do: "stroke", ink, a, b, ...brush });
    const there = inside(box).filter((i) => i < box.at(0, 14) && (box.mat[i] || box.g[H2][i] > 0 || box.g[METHANE][i] > 0));
    assert.ok(there.length >= (shape === "fill" ? 420 : 40), `${ink}, ${shape}: ${there.length} squares`);
    act(run, { do: "stroke", ink: "erase", a, b, ...brush });
    if (shape !== "fill") act(run, { do: "stroke", ink: "erase", a: { x: 5, y: 5 }, b: { x: 25, y: 5 }, shape: "rectangle", width: 40, height: 30 });
    assert.ok(inside(box).every((i) => i >= box.at(0, 14) || (!box.mat[i] && !(box.g[H2][i] > 0) && !(box.g[METHANE][i] > 0))), `${ink}, ${shape}: something is left`);
    const { error } = box.energyCount();
    assert.ok(Math.abs(error) < 1e-3, `${ink}, ${shape}: ${error} J`);
  }
});

test("Fill pours a liquid into a solid that was meant, where a round brush pours into gas alone", () => {
  const made = () => { const run = { box: shut() }; run.box.fill(5, 5, 10, 10, STONE, 293.15); run.box.begin(); return run; }, at = { x: 7.5, y: 7.5 };
  const round = made(), full = made();
  act(round, { do: "stroke", ink: "water", a: at, b: at, width: 3 });
  act(full, { do: "stroke", ink: "water", a: at, b: at, shape: "fill" });
  assert.equal(round.box.mat[round.box.at(7, 7)], STONE);
  assert.equal(inside(full.box).filter((i) => full.box.mat[i] === STONE).length, 0);
});

test("Heat and air go to the whole of a body, and to nothing else", () => {
  const box = shut();
  box.fill(5, 5, 10, 10, GLASS, 293.15); box.fill(15, 5, 20, 10, GLASS, 293.15); box.begin();
  const was = box.T.slice(), at = { x: 7.5, y: 7.5 }, body = new Set(region(box, at));
  heatAlong(box, at, at, { shape: "fill" }, 5000);
  assert.ok(Math.abs(box.energyCount().heat - 5000) < 1e-6);
  for (const i of inside(box)) assert.equal(box.T[i] > was[i], body.has(i));
  const p = box.P.slice(), gas = { x: 25.5, y: 5.5 }, air = new Set(region(box, gas));
  airAlong(box, gas, gas, { shape: "fill" }, 0.1 * ATM);
  for (const i of inside(box)) assert.ok(air.has(i) ? Math.abs(box.P[i] / p[i] - 1.1) < 0.01 : box.P[i] === p[i]);
  assert.ok(Math.abs(box.energyCount().error) < 1e-6);
});

test("A scene runs on after any fill, and a large box is filled in the time of a few pictures", () => {
  for (const ink of ["water", "lava", "nitrogen", "hydrogen", "wall", "erase"]) for (const at of [{ x: 10.5, y: 10.5 }, { x: 50.5, y: 70.5 }]) {
    const run = start("pond", { W: 100, H: 76, seed: 2 });
    for (let n = 0; n < 20; n++) run.step();
    act(run, { do: "stroke", ink, a: at, b: at, shape: "fill" });
    for (let n = 0; n < 60; n++) run.step();
    const { error } = run.box.energyCount(), T = inside(run.box).filter((i) => run.box.cap[i] > 0).map((i) => run.box.T[i]);
    assert.ok(Math.abs(error) < 1, `${ink} at ${at.y}: ${error} J`);
    assert.ok(T.every((it) => it > 0 && Number.isFinite(it)), ink);
  }
  const run = start("empty", { W: 178, H: 112, fine: 2 }), at = { x: 20.5, y: 20.5 }, begin = performance.now();
  act(run, { do: "stroke", ink: "water", a: at, b: at, shape: "fill" });
  assert.ok(performance.now() - begin < 1000, `${performance.now() - begin} ms`);
});
