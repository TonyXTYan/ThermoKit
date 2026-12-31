// Finer squares: every scene cut into squares of ½ and ⅓ cm, and what gets better with them.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JouleBox } from "../js/joule-box.js";
import { ATM, COFFEE, DRYICE, ETHANOL, IRON, NITROGEN, PLATE, SAND, SIEVE, STONE, WALL, WATER } from "../js/joule-data.js";
import { LEAST, scenes, start } from "../js/joule-scenes.js";
import { pressureAt } from "../js/joule-sensors.js";

const sum = (box, of) => { let s = 0; for (let i = 0; i < box.N; i++) if (!box.out[i]) s += of(i); return s; };

test("Every scene can be cut into finer squares, with the same matter, lids and heaters, and runs", { timeout: 240000 }, () => {
  for (const { name } of scenes) {
    const usual = start(name, { ...LEAST, seed: 4 }), steps = 8;
    for (const fine of [3, 2]) {
      const it = start(name, { ...LEAST, seed: 4, fine }), { box } = it;
      assert.deepEqual([box.w, box.h], [usual.box.w * fine, usual.box.h * fine]);
      for (const key of ["U", "m", "Vg"]) { const [a, b] = [usual.box, box].map((x) => sum(x, (i) => x[key][i])); assert.ok(Math.abs(a - b) <= 1e-9 * Math.abs(a) + 1e-12, `${name}, ${key}: ${a} and ${b}`); }
      assert.deepEqual(box.lids.map((lid) => [lid.A, lid.M, box.height(lid)].map((x) => x.toFixed(9))), usual.box.lids.map((lid) => [lid.A, lid.M, usual.box.height(lid)].map((x) => x.toFixed(9))));
      assert.equal(box.heaters.flatMap((x) => x.its).length, usual.box.heaters.flatMap((x) => x.its).length * fine ** 2);
      assert.equal(box.pieces.reduce((s, x) => s + x.its.size, 0), usual.box.pieces.reduce((s, x) => s + x.its.size, 0) * fine ** 2);
      if (fine === 3) continue;
      for (let k = 0; k < steps; k++) it.step();
      assert.ok(Math.abs(box.energyCount().error) < 0.01, `${name}: ${box.energyCount().error} J`);
      const tap = (x) => x.taps.reduce((s, t) => s + t.total - t.left, 0);
      for (let k = 0; k < steps; k++) usual.step();
      assert.ok(Math.abs(tap(it) - tap(usual)) <= 0.5 * tap(usual), `${name}: ${tap(it)} and ${tap(usual)} cm² from the tap`);
    }
  }
});

test("The teeth in the pressure of a shut pot shrink with the squares, as γpV₁/V", { timeout: 240000 }, () => {
  // A pot with a pipe in its middle, as the moka pot has it, and air on both sides that a heater warms.
  const teeth = [1, 2].map((fine) => {
    let box = new JouleBox({ W: 24, H: 40, heatRate: 5 });
    box.fill(2, 18, 22, 40, WALL); box.fill(4, 20, 20, 38, 0); box.fill(4, 28, 20, 38, WATER);
    box.fill(10, 2, 14, 36, WALL); box.fill(11, 2, 13, 28, 0); box.fill(11, 28, 13, 36, WATER);
    for (const [x0, x1] of [[4, 10], [14, 20]]) { const its = []; for (let y = 20; y < 24; y++) for (let x = x0; x < x1; x++) its.push(box.at(x, y)); box.addHeater(its, 0.5); }
    box.platePower = 0.3;
    if (fine > 1) box = box.refined(fine); else box.begin();
    const gauge = box.at(6 * fine, 22 * fine), falls = [];
    for (let k = 0, last; k < 1100; k++) { box.step(); const { p } = pressureAt(box, gauge); if (last - p > 10) falls.push(last - p); last = p; }
    assert.ok(falls.length >= 1 && falls.length < 20, `${falls.length} teeth, and nothing else that makes it fall`);
    return falls.sort((a, b) => a - b)[falls.length >> 1];
  });
  const want = 1.2 * 101325 / 48; // each half has 6 by 8 cm of air. It spreads into the new square with no work, and then evens out: between 1 and γ
  assert.ok(Math.abs(teeth[0] - want) < 0.17 * want, `${teeth[0]} Pa, about ${want}`);
  assert.ok(teeth[0] / teeth[1] > 3.6 && teeth[0] / teeth[1] < 4.4, `${teeth} Pa`);
});

test("Boxes filled at random with coffee, water, lava, dry ice and liquid nitrogen lose nothing", { timeout: 240000 }, () => {
  let s = 977;
  const random = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }, some = (n) => Math.floor(random() * n);
  const kinds = [[COFFEE, 293], [COFFEE, 360], [SIEVE, 293], [WATER, 293], [WATER, 365], [STONE, 1500], [SAND, 293], [PLATE, 293], [DRYICE, 194], [ETHANOL, 293], [WALL, 293], [IRON, 1100], [0, 293], [NITROGEN, 77]];
  for (let run = 0; run < 8; run++) {
    const fine = 1 + (run % 2), W = 36 * fine, H = 30 * fine, box = new JouleBox({ W, H, dx: 0.01 / fine, seed: 1 + some(1e6), heatRate: [1, 30, 120][run % 3], open: run % 4 < 2 });
    const coffee = () => box.lost + sum(box, (i) => box.brew[i] + box.left[i]);
    box.platePower = 1500 * (run % 2);
    let had = 0;
    for (let k = 0; k < 200; k++) {
      if (k % 20 === 0 && k < 140) {
        const [kind, T] = kinds[some(kinds.length)], x = some(W), y = some(H);
        box.fill(x, y, x + 2 + some(W / 2), y + 1 + some(H / 3), kind, T, kind === COFFEE && random() < 0.4 ? { loose: false } : undefined);
        box.refresh(); box.begin(); had = coffee();
      }
      box.step();
      assert.ok(Math.abs(box.energyCount().error) < 0.02, `run ${run}, step ${k}: ${box.energyCount().error} J`); // also when it isn't a number
      assert.ok(Math.abs(coffee() - had) < 1e-12, `run ${run}, step ${k}: coffee`);
      for (let i = 0; i < box.N; i++) assert.ok(box.out[i] || (box.T[i] > 0 && box.P[i] >= 0 && box.fog[i] >= 0 && box.brew[i] > -1e-15 && (box.mat[i] || box.m[i] === 0)), `run ${run}, step ${k}, square ${i}`);
    }
  }
});

test("Water with slivers of gas in it still carries the push of the gas, past bubbles too small to give way", () => {
  // Gas at 1.5 atm over water on the left, and a pipe that leads up from under it to the open air on the right.
  const pipe = (what) => {
    const box = new JouleBox({ W: 30, H: 50, dx: 0.005 });
    box.fill(0, 0, 30, 50, WALL); box.fill(2, 10, 18, 48, 0); box.fill(20, 0, 24, 48, 0); box.fill(18, 44, 20, 48, 0);
    for (let y = 10; y < 20; y++) for (let x = 2; x < 18; x++) box.gas(box.at(x, y), box.air, box.T0, 1.5 * ATM);
    box.fill(2, 20, 18, 48, WATER); box.fill(18, 44, 20, 48, WATER); box.fill(20, 20, 24, 48, WATER);
    what(box);
    box.begin();
    const high = () => { let n = 0; for (let y = 0; y < 20; y++) for (let x = 20; x < 24; x++) if (box.mat[box.at(x, y)] === WATER) n++; return n; }, was = high();
    box.plumb(box.dt);
    return high() - was;
  };
  const full = pipe(() => {});
  assert.ok(full > 3, `${full} squares go up`);
  // A row across its foot with a sliver of gas in each square, as water has them where it boils.
  const short = pipe((box) => { for (let y = 44; y < 48; y++) { const i = box.at(19, y); box.Vg[i] = 0.03 * box.V; box.air.forEach((part, k) => { box.g[k][i] = part * 1.8 * box.Vg[i]; }); box.settle(i); } });
  assert.equal(short, full, "past slivers of gas");
  const bubble = pipe((box) => { box.gas(box.at(21, 30), box.air, box.T0, 0.9 * ATM); box.gas(box.at(22, 30), box.air, box.T0, 0.9 * ATM); });
  assert.ok(bubble > 3, `${bubble} squares go up past a bubble`);
});
