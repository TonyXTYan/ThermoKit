// Water in the pores of ground coffee: against Darcy's law, the closed form of how a wet front moves, and that of how a soluble part comes out.
import assert from "node:assert/strict";
import { test } from "node:test";
import { capacity, dissolve, fullness, soak, viscosity } from "../js/joule-bed.js";
import { G, JouleBox } from "../js/joule-box.js";
import { ATM, COFFEE, SIEVE, WALL, WATER, matter } from "../js/joule-data.js";
import { pressureAt } from "../js/joule-sensors.js";

const near = (got, want, part, words) => assert.ok(Math.abs(got - want) <= part * Math.abs(want), `${words}: ${got}, not within ${100 * part} % of ${want}`);
const { K, hold, suction } = matter[COFFEE].porous, { part, most, tau } = matter[COFFEE].soluble;
const pores = 0.97 * (1 - matter[COFFEE].pack), WIDE = 8, DEEP = 6;

/** A shut chamber with gas at `atm` over 10 cm of water, on a bed of coffee, with the open air under it. */
function column(atm, fine = 1) {
  const box = new JouleBox({ W: 12, H: 60, heatRate: 10 });
  box.fill(0, 0, 12, 60, WALL); box.fill(2, 2, 10, 30, 0);
  for (let y = 2; y < 20; y++) for (let x = 2; x < 10; x++) box.gas(box.at(x, y), box.air, box.T0, atm * ATM);
  box.fill(2, 20, 10, 30, WATER); box.fill(2, 30, 10, 30 + DEEP, COFFEE, box.T0, { loose: false });
  box.fill(2, 30 + DEEP, 10, 59, 0); box.fill(10, 50, 12, 54, 0);
  if (fine > 1) return box.refined(fine);
  box.begin();
  return box;
}
const sum = (box, of) => { let s = 0; for (let i = 0; i < box.N; i++) if (!box.out[i]) s += of(i); return s; };
const coffee = (box) => sum(box, (i) => box.brew[i] + box.left[i]) + box.lost, water = (box) => box.masses().gas[2] + box.moles.vent[2];
const front = (box) => box.bed.reduce((s, i) => s + box.fog[i], 0) / (1000 * WIDE / 100 * 0.1 * pores); // m

for (const fine of [1, 2]) test(`Water gets into dry coffee as Green and Ampt say, with squares of ${1 / fine} cm`, () => {
  const box = column(1.5, fine), mu = viscosity(box.T0), had = [coffee(box), water(box)];
  // n dx/dt = K/μ (Δp/x + ρg), with the pressure that the chamber has at each moment, the water on top and the suction: n is the pores that fill.
  let x = 0;
  while (box.heatTime < 50) {
    const from = box.heatTime;
    box.step();
    const push = box.P[box.at(5 * fine, 8 * fine)] - ATM + 1000 * G * 0.08 + suction;
    x = Math.sqrt(x * x + 2 * K / mu * (push + 1000 * G * x) * (box.heatTime - from) / pores);
  }
  near(front(box), x, 0.02, "how far it is in"); assert.ok(x > 0.04);
  near(coffee(box), had[0], 1e-12, "coffee"); near(water(box), had[1], 1e-12, "water");
  assert.ok(Math.abs(box.energyCount().error) < 1e-6, `${box.energyCount().error} J`);
});

test("Through a full bed it goes as fast as Darcy says, and its pressure falls evenly", () => {
  const box = column(1.6);
  box.refresh();
  for (const i of box.bed) { box.fog[i] = capacity(box, i); box.U[i] += box.fog[i] * (matter[WATER].liquid.e + matter[WATER].liquid.a * box.T[i]); box.fit(i); box.settle(i); }
  box.begin();
  for (let k = 0; k < 30; k++) box.step();
  const over = () => sum(box, (i) => (((i / box.W) | 0) - 1 < 30 ? box.m[i] : 0)), was = over(), at = box.heatTime;
  let want = 0;
  for (let k = 0; k < 120; k++) {
    const from = box.heatTime;
    box.step();
    const head = box.P[box.at(5, 8)] - ATM + 1000 * G * 0.1; // the water on top, whose level hardly falls meanwhile
    want += 1000 * 0.1 * WIDE / 100 * K / viscosity(box.T[box.at(5, 33)]) * (head / (DEEP / 100) + 1000 * G) * (box.heatTime - from);
  }
  assert.ok(box.heatTime - at > 5);
  near(was - over(), want, 0.01, "kg that went through");
  const p = [30, 31, 32, 33, 34, 35].map((y) => pressureAt(box, box.at(5, y)).p), steps = p.slice(1).map((it, n) => p[n] - it);
  for (const it of steps) near(it, steps.reduce((a, b) => a + b) / 5, 0.02, "fall of the pressure from one square to the next");
  assert.equal(pressureAt(box, box.at(5, 33)).of, "the water in the pores");
});

test("The air in dry grounds has a pressure that falls evenly from one side to the other", () => {
  const box = new JouleBox({ W: 12, H: 12 });
  box.fill(2, 4, 10, 8, WALL); box.fill(2, 5, 10, 6, 0);
  for (let x = 4; x < 8; x++) box.put(box.at(x, 5), COFFEE, 293.15, { loose: false });
  box.begin();
  box.refresh();
  for (let x = 2; x < 4; x++) box.P[box.at(x, 5)] = box.phat[box.at(x, 5)] = 2 * ATM;
  soak(box, 1e-3);
  const p = [4, 5, 6, 7].map((x) => box.pore[box.at(x, 5)] / ATM);
  p.forEach((it, n) => near(it, 2 - (n + 0.5) / 4, 1e-3, `square ${n + 1}`));
});

test("The soluble part comes out by the closed form, more slowly in colder water", () => {
  for (const T of [363.15, 293.15]) {
    const box = new JouleBox({ W: 12, H: 12 });
    box.put(box.at(5, 5), COFFEE, T, { loose: false });
    box.refresh();
    const i = box.at(5, 5), a = box.left[i], w = capacity(box, i), M = most * w / 1000, slow = 363.15 / T * viscosity(T) / viscosity(363.15);
    assert.equal(a, part * box.m[i]);
    box.fog[i] = w; box.T[i] = T;
    for (let t = 0.25; t <= 200; t += 0.25) {
      dissolve(box, 0.25); box.T[i] = T;
      // ds/dt = −s/τ (1 − (a − s)/M), a logistic law in s.
      const r = (1 - a / M) / (tau * slow), s = a * (1 - a / M) / (Math.exp(r * t) - a / M);
      if (t % 40 === 0) near(box.left[i], s, 0.02, `what is left after ${t} s at ${T} K`);
    }
    near(box.left[i] + box.brew[i], a, 1e-12, "coffee");
  }
  assert.ok(viscosity(293.15) / viscosity(363.15) > 3);
  near(viscosity(293.15), 1.0016e-3, 0.01, "water at 20 °C"); near(viscosity(363.15), 3.144e-4, 0.01, "at 90 °C"); // IAPWS 2008
});

test("Water that goes through a sieve many times faster than it could hold leaves what the pores keep", () => {
  const box = new JouleBox({ W: 12, H: 40, heatRate: 30 });
  box.fill(0, 0, 12, 40, WALL); box.fill(2, 0, 10, 20, 0); box.fill(2, 6, 10, 20, WATER, 340); box.fill(2, 20, 10, 23, SIEVE, 290, { loose: false }); box.fill(2, 23, 10, 40, 0);
  box.begin();
  box.refresh();
  const kept = (i) => matter[SIEVE].porous.hold * capacity(box, i);
  let through = 0;
  for (let k = 0; k < 5; k++) {
    const was = box.fog.slice(), top = sum(box, (i) => (((i / box.W) | 0) - 1 < 20 ? box.m[i] : 0));
    soak(box, 15);
    through += top - sum(box, (i) => (((i / box.W) | 0) - 1 < 20 ? box.m[i] : 0));
    for (const i of box.bed) {
      assert.ok(box.fog[i] >= Math.min(was[i], kept(i)) * (1 - 1e-9), `${box.fog[i]} kg is left of ${was[i]}, and ${kept(i)} should be`);
      assert.ok(box.fog[i] <= Math.max(was[i], capacity(box, i)) * 1.001, `${box.fog[i]} kg where ${capacity(box, i)} fits`);
      assert.ok(box.T[i] > 289.9 && box.T[i] < 340.1, `${box.T[i]} K between water at 340 and a sieve at 290`);
    }
  }
  assert.ok(through > 80 * capacity(box, box.at(5, 21)), `${through} kg went through`);
});

test("What doesn't fit at a wet front holds back the water all the way up to the surface", () => {
  const box = new JouleBox({ W: 24, H: 110 });
  box.fill(0, 0, 24, 110, WALL); box.fill(2, 0, 22, 20, 0); box.fill(2, 4, 22, 20, WATER, 340); box.fill(2, 20, 4, 100, SIEVE, 290, { loose: false }); box.fill(2, 100, 4, 109, 0);
  box.begin();
  box.refresh();
  let deep = 0;
  for (let k = 0; k < 12; k++) {
    soak(box, 120);
    for (const i of box.bed) assert.ok(box.fog[i] <= capacity(box, i) * (1 + 1e-6), `${box.fog[i]} kg where ${capacity(box, i)} fits`);
    deep = box.bed.filter((i) => box.fog[i] > 0.99 * capacity(box, i)).length / 2;
  }
  assert.ok(deep > 55, `${deep} squares deep`);
});

test("Coffee keeps some water when it has drained, and lets none of its own back out of the grains", () => {
  const box = column(1.6), i = box.at(5, 33);
  while (box.heatTime < 400) box.step();
  const kept = box.fog[i] / box.m[i];
  assert.ok(kept >= hold * capacity(box, i) / box.m[i] * 0.99 && kept < 1.75, `${kept} g for each gram`);
  assert.ok(fullness(box, i) <= 1);
});

test("Cut into finer squares a box holds the same", () => {
  const box = column(1.2);
  for (const n of [2, 3]) {
    const fine = box.refined(n);
    assert.deepEqual([fine.w, fine.h], [12 * n, 60 * n]);
    near(fine.dx * n, box.dx, 1e-12, "size");
    for (const key of ["U", "m", "left"]) near(sum(fine, (i) => fine[key][i]), sum(box, (i) => box[key][i]), 1e-12, key);
    for (const k of box.kinds) near(sum(fine, (i) => fine.g[k][i]), sum(box, (i) => box.g[k][i]), 1e-12, "gas");
    near(fine.P[fine.at(5 * n, 8 * n)], box.P[box.at(5, 8)], 1e-12, "pressure");
  }
});

test("Water that comes out into a bubble under the bed goes round it to the surface, and isn't squeezed", () => {
  // A full bed on a deep pool, in which a pipe on the right leads up to the open air. All air there was under the bed is one bubble.
  for (const seed of [1, 2, 3, 6, 9]) {
    const box = new JouleBox({ W: 50, H: 60, seed });
    box.fill(0, 0, 40, 60, WALL); box.fill(2, 2, 38, 58, 0);
    for (let y = 2; y < 16; y++) for (let x = 2; x < 38; x++) box.gas(box.at(x, y), box.air, box.T0, 2 * ATM);
    box.fill(2, 16, 38, 20, WATER); box.fill(2, 20, 38, 22, SIEVE, box.T0, { loose: false }); box.fill(2, 22, 38, 58, WATER); box.fill(38, 54, 48, 58, WATER); box.fill(40, 10, 42, 54, WALL); box.fill(48, 10, 50, 60, WALL); box.fill(40, 58, 50, 60, WALL); box.fill(42, 40, 48, 58, WATER);
    box.gas(box.at(20, 22), box.air, box.T0, 1.5 * ATM);
    box.refresh();
    for (const i of box.bed) { box.fog[i] = capacity(box, i); box.U[i] += box.fog[i] * (matter[WATER].liquid.e + matter[WATER].liquid.a * box.T[i]); box.fit(i); box.settle(i); }
    box.begin();
    const had = water(box);
    let most = 0;
    for (let k = 0; k < 20; k++) { box.step(); for (let i = 0; i < box.N; i++) if (box.mat[i] === WATER) most = Math.max(most, box.m[i] / (1000 * box.V)); }
    assert.ok(most < 1.1, `${most} of what a square holds`);
    near(water(box), had, 1e-9, "water");
  }
});
