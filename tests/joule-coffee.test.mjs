// Water in the pores of ground coffee: against Darcy's law, the closed form of how a wet front moves, and that of how a soluble part comes out.
import assert from "node:assert/strict";
import { test } from "node:test";
import { capacity, dissolve, fullness, viscosity } from "../js/joule-bed.js";
import { G, JouleBox } from "../js/joule-box.js";
import { ATM, COFFEE, WALL, WATER, matter } from "../js/joule-data.js";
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
