// What the sensors of the Joule Box read, against things that are known without it, and which sensors a link stands for.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JouleBox } from "../js/joule-box.js";
import { ATM, GLASS, SAND, STONE, WALL, WATER } from "../js/joule-data.js";
import { start } from "../js/joule-scenes.js";
import { MOST, pressureAt, readSensors, sensorsOf, written } from "../js/joule-sensors.js";
import { runs, ticks } from "../labs/joule-box/graph.js";

const near = (got, want, off, words) => assert.ok(Math.abs(got - want) <= off, `${words}: ${got}, not ${want} ± ${off}`);
const run = (box, steps) => { for (let k = 0; k < steps; k++) box.step(); };

test("In still water the pressure grows by ρg a metre", () => {
  const box = new JouleBox({ W: 80, H: 72, heatRate: 1 });
  box.fill(0, 30, 80, 72, WATER, 293.15); box.begin(); run(box, 60);
  const top = pressureAt(box, box.at(40, 29)), at = (y) => pressureAt(box, box.at(40, y));
  assert.equal(top.of, "gas");
  for (const y of [30, 45, 71]) { assert.equal(at(y).of, "liquid"); near(at(y).p - top.p, 1000 * 9.80665 * (y - 29.5) / 100, 3, `${y - 29.5} cm down`); }
  near(at(71).p - at(31).p, 40 * 98.0665, 1e-6, "between two depths");
});

test("Where the model has no pressure there is no number, and between grains it is that of the air", () => {
  const box = new JouleBox({ W: 80, H: 72, heatRate: 1 });
  box.fill(10, 60, 20, 72, STONE); box.fill(30, 52, 50, 72, SAND); box.fill(60, 20, 62, 22, WATER, 293.15); box.fill(70, 60, 72, 72, GLASS); box.begin(); run(box, 5);
  const at = (x, y) => pressureAt(box, box.at(x, y));
  for (const [x, y] of [[15, 65], [70, 70], [71, 65]]) assert.equal(at(x, y).p, null, `${x}, ${y}`);
  assert.equal(at(40, 70).of, "the air between the grains");
  near(at(40, 70).p, ATM, 60, "20 cm down in sand, which weighs 3 kPa there");
  const drop = Array.from({ length: box.N }, (_, i) => i).find((i) => box.wet[i]);
  assert.equal(pressureAt(box, drop).p, null, "a falling drop");
  assert.equal(pressureAt(box, 0).p, null, "outside");
});

test("Air that is shut in and heated goes up in pressure as its temperature does", () => {
  const { box, probes, gauges } = start("lids", { W: 80, H: 72 }), i = box.at(gauges[0][0], box.h - 1 - gauges[0][1]);
  const pot = []; for (let y = box.h - 30; y < box.h; y++) for (let x = probes[0][0] - 16; x < probes[0][0] + 16; x++) if (!box.mat[box.at(x, y)]) pot.push(box.at(x, y));
  const cold = pressureAt(box, i).p; run(box, 900);
  const U = pot.reduce((s, j) => s + box.gasMass(j) * box.T[j], 0) / pot.reduce((s, j) => s + box.gasMass(j), 0);
  assert.ok(U > 310);
  near(pressureAt(box, i).p / cold, U / 293.15, 0.003, "p/p₀ = T/T₀");
});

test("Under a lid it reads the weight of the lid and the air on it", () => {
  const { box } = start("weight", { W: 80, H: 72, seed: 5 }), [lid] = box.lids;
  run(box, 240); // floating on steam
  let sum = 0; for (let k = 0; k < 120; k++) { box.step(); sum += pressureAt(box, box.at((lid.x0 + lid.x1) >> 1, lid.y + 1)).p / 120; }
  near(sum / (1e5 + box.outside(box.at(lid.x0, lid.y - 3))), 1, 0.01, "1 bar and the air");
});

/** Vapour pressure of water in Pa, from CoolProp 7.2.0 at 100, 110, ... 150 °C, with ln p straight in 1/T between them. */
const STEAM_TABLE = [[373.15, 101418], [393.15, 198674], [403.15, 270280], [413.15, 361539], [423.15, 476165]];
function saturated(T) {
  const n = Math.max(0, Math.min(STEAM_TABLE.length - 2, STEAM_TABLE.findIndex(([t]) => t > T) - 1)), [[a, p], [b, q]] = STEAM_TABLE.slice(n);
  return p * (q / p) ** ((1 / a - 1 / T) / (1 / a - 1 / b));
}
test("Over hot water in a closed box it reads the pressure of saturated steam and of the air", { timeout: 60000 }, () => {
  const box = new JouleBox({ W: 80, H: 72, open: false, heatRate: 60 }), hot = 393.15;
  box.fill(0, 0, 80, 72, WALL); box.fill(30, 40, 50, 60, 0); box.fill(30, 48, 50, 60, WATER, hot); box.begin();
  const inside = (f) => { const its = []; for (let y = 40; y < 60; y++) for (let x = 30; x < 50; x++) if (f(box.at(x, y))) its.push(box.at(x, y)); return its; }, mean = (its) => its.reduce((s, i) => s + box.T[i], 0) / its.length;
  const air = inside((i) => !box.mat[i]).length * ATM / 293.15; // p V/T of the air that is shut in, in squares: its moles never change
  run(box, 1500);
  const gas = inside((i) => !box.mat[i]), T = mean(inside((i) => box.wet[i])), want = saturated(T) + air * mean(gas) / gas.length;
  assert.ok(T > 380 && T < hot, `${T} K`);
  // the constants of water give vapour pressures within 4 % of the tables
  near(pressureAt(box, box.at(40, 42)).p / want, 1, 0.05, `at ${(T - 273.15).toFixed(1)} °C`);
});

test("In the moka pot the pressure holds up the water in the pipe, and lifts it over the top", { timeout: 90000 }, () => {
  const it = start("moka", { W: 80, H: 72, seed: 5 }), { box } = it, c = box.w >> 1, { h } = box, gauge = box.at(c - 7, h - 26);
  const top = (x) => { let y = 0; while (!box.wet[box.at(x, y)] || box.Vg[box.at(x, y)] > 0) y++; return y; }, cup = () => { let m = 0; for (let y = h - 47; y < h - 31; y++) for (const x of [c - 6, c + 6]) if (box.wet[box.at(x, y)]) m++; return m; };
  while (box.heatTime < 140) it.step();
  let off = 0, n = 0, low = 1e9, high = 0;
  for (; box.heatTime < 270; n++) { it.step(); off += pressureAt(box, gauge).p - box.outside(gauge) - (top(c - 9) - top(c)) * 98.0665; }
  assert.ok(top(c - 9) - top(c) >= 7, "it has climbed");
  assert.ok(off / n > 0 && off / n < 1000, `${off / n} Pa more than the column weighs`); // it moves by whole squares, so it needs a little more
  assert.equal(cup(), 0);
  let sum = 0; n = 0;
  while (box.heatTime < 440) { it.step(); if (cup() > 2) { const p = pressureAt(box, gauge).p - ATM; sum += p; n++; low = Math.min(low, p); high = Math.max(high, p); } }
  assert.ok(cup() > 10, "it is in the cup");
  assert.ok(sum / n > 98 * 30 && high < 25000, `${low} to ${high} Pa over the air, ${sum / n} on average, while it pours`); // from the water left below to the end of the pipe it is 30 cm or more
});

test("A link has the sensors where they were, also in a box of another size", () => {
  assert.equal(readSensors("t0.7_x3"), null); assert.equal(readSensors(null), null); assert.deepEqual(readSensors("none"), []);
  assert.equal(readSensors(Array(9).fill("t1.1").join("_")).length, MOST);
  const small = start("cooker", { W: 80, H: 72 }), large = start("cooker", { W: 150, H: 100 }), text = "t0.7_p-12.20_p300.999", its = sensorsOf(text, large);
  assert.equal(written(its, large.box), "t0.7_p-12.20_p74.99");
  assert.equal(written(sensorsOf(written(its.slice(0, 2), large.box), small), small.box), "t0.7_p-12.20");
  assert.equal(written(sensorsOf(undefined, small), small.box), "t0.7_p0.20");
  assert.deepEqual(sensorsOf("none", small), []);
});

test("A graph has nothing from before a sensor was there, or where it read nothing", () => {
  const trace = [[0, []], [1, [[7, 5]]], [2, [[7, 6]]], [3, [[7, null]]], [4, [[7, 8]]]].map(([t, its]) => ({ t, at: new Map(its) }));
  assert.deepEqual(runs(trace, 7), [[[1, 5], [2, 6]], [[4, 8]]]);
  assert.deepEqual(runs(trace, 8), []);
  for (const [low, high, least] of [[1, 1, 0.02], [0.98, 5.2, 0.02], [20, 1200, 10], [-196, 20, 10]]) {
    const [a, b, by] = ticks(low, high, least), n = (b - a) / by;
    assert.ok(a <= low && b >= high && b - a >= least * 0.999 && n >= 2 && n <= 7.01 && Math.abs(n - Math.round(n)) < 1e-6, `${a} to ${b} by ${by}`);
  }
});
