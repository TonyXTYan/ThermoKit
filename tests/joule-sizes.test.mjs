// The scenes of the Joule Box in boxes of other shapes: what a formula foresees for them must still come true.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fitBox, LEAST, MOST, scenes, start } from "../js/joule-scenes.js";

const shapes = { wide: fitBox(1600, 900), square: fitBox(800, 800), tall: fitBox(450, 800) };

test("A canvas of any shape gets a box of that shape, within the limits", () => {
  for (const [w, h] of [[1600, 900], [800, 600], [700, 700], [450, 800], [390, 430], [2400, 500], [200, 4000]]) for (const many of [6500, 10240, 20000]) {
    const { W, H } = fitBox(w, h, many);
    assert.ok(W >= LEAST.W && W <= MOST.W && H >= LEAST.H && H <= MOST.H, `${w} × ${h}: ${W} × ${H}`);
    const [least, most] = [LEAST.W / MOST.H, MOST.W / LEAST.H];
    if (w / h > least * 1.1 && w / h < most / 1.1) assert.ok(Math.abs(W / H / (w / h) - 1) < 0.03, `${w} × ${h}: ${W} × ${H}`);
  }
});

for (const [words, { W, H }] of Object.entries({ ...shapes, least: LEAST, most: MOST })) test(`Every scene fits a box that is ${words}, and nothing gets lost in it`, () => {
  for (const { name } of scenes) {
    const run = start(name, { W, H, seed: 5 }), { box } = run;
    for (const [x, up] of run.probes) assert.ok(x >= 0 && x < W && up >= 0 && up < H, `${name}: a thermometer at ${x}, ${up}`);
    for (const tap of run.taps) assert.ok(tap.x >= 0 && tap.x + tap.w <= W && tap.y >= 0 && tap.y < H, `${name}: a tap at ${tap.x}, ${tap.y}`);
    for (let k = 0; k < 5; k++) run.step();
    assert.ok(Math.abs(box.energyCount().error) < 0.01, `${name}: ${box.energyCount().error} J`);
  }
});
