// What a formula foresees for a scene of the Joule Box must come true in a box of any shape.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fitBox, start } from "../js/joule-scenes.js";
import { WATER } from "../js/joule-data.js";

const shapes = { wide: fitBox(1600, 900, 6500), square: fitBox(800, 800, 6500), tall: fitBox(450, 800, 6500) };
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
