// The scenes of the Joule Box in boxes of other shapes: what a formula foresees for them must still come true.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fitBox, LEAST, MOST, scenes, start } from "../js/joule-scenes.js";
import { WATER } from "../js/joule-data.js";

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
    for (let k = 0; k < 12; k++) run.step();
    assert.ok(Math.abs(box.energyCount().error) < 0.01, `${name}: ${box.energyCount().error} J`);
  }
});

const water = (box) => { let E = 0, m = 0; for (let i = 0; i < box.N; i++) if (!box.out[i] && box.mat[i] === WATER) { E += box.m[i] * box.T[i]; m += box.m[i]; } return E / m; };
for (const [words, size] of Object.entries(shapes)) {
  test(`${words}: the pot bursts between the two temperatures that were worked out`, () => {
    const run = start("cooker", { ...size, heatRate: 100, seed: 2 }), { box } = run;
    let at = 0;
    for (let k = 0; k < 4000 && !at; k++) { run.step(); if (box.events.some((it) => it.kind === "burst")) at = water(box); }
    assert.ok(at > run.foreseen.T - 1 && at < run.foreseen.to + 1, `${at - 273.15} °C`);
  });
  test(`${words}: air under a fixed lid warms γ times as much as under a free one`, () => {
    const run = start("lids", size), { box } = run, [a, b] = run.probes.map(([x]) => x);
    const mean = (x) => { let E = 0, m = 0; for (let c = x - 16; c < x + 16; c++) for (let y = box.h - 1; y >= 0 && !box.mat[box.at(c, y)]; y--) { const i = box.at(c, y); E += box.gasMass(i) * box.T[i]; m += box.gasMass(i); } return E / m; };
    const from = [mean(a), mean(b)];
    for (let k = 0; k < 400; k++) run.step();
    const ratio = (mean(a) - from[0]) / (mean(b) - from[1]);
    assert.ok(Math.abs(ratio - 1.395) < 0.01, `${ratio}`);
  });
}
