// The moka pot, from cold water to coffee.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ATM, COFFEE, COPPER, SIEVE, WATER } from "../js/joule-data.js";
import { Brew, samplePot } from "../labs/joule-box/brew.js";
import { SQUARES } from "../labs/joule-box/settings.js";
import { fitBox, start } from "../js/joule-scenes.js";
import { pressureAt } from "../js/joule-sensors.js";

test("A moka pot lifts the water up the funnel, presses it through the grounds, and makes coffee", { timeout: 300000 }, () => {
  const it = start("moka", { W: 80, H: 72, seed: 5 }), { box } = it, c = box.w >> 1, { h } = box, [x, up] = it.gauges[0], gauge = box.at(x, h - 1 - up);
  const record = new Brew(it, 5);
  const step = () => { it.step(); record.take(box.heatTime, box.t, samplePot(it)); };
  const top = (x) => { let y = 0; while (!box.wet[box.at(x, y)] || box.Vg[box.at(x, y)] > 0) y++; return y; };
  let grounds = 0;
  for (let i = 0; i < box.N; i++) grounds += box.left[i];
  while (box.heatTime < 60) step();
  // Until the water is up, the pressure over the air outside is the weight of the column in the funnel. It moves by whole squares, and each half of the pot holds few of them, so it needs some more.
  let off = 0, n = 0;
  for (; top(c) > h - 22; n++) { step(); off += pressureAt(box, gauge).p - box.outside(gauge) - (top(c - 9) - top(c)) * 98.0665; }
  assert.ok(n > 50 && off / n > 0 && off / n < 4000, `${off / n} Pa more than the column weighs`);
  let low = 1e9, high = 0, squeezed = 0;
  while (box.heatTime < 600) {
    step();
    if (box.steps % 50 === 0) for (let i = 0; i < box.N; i++) if (box.wet[i] && box.mat[i] === WATER) squeezed = Math.max(squeezed, box.m[i] / (1000 * box.V));
    const { p } = pressureAt(box, gauge); if (box.heatTime > 240 && p) { low = Math.min(low, p); high = Math.max(high, p); }
  }
  assert.ok(record.first > 0 && record.first < box.heatTime, "the first coffee crossed into the cup");
  assert.ok(it.cup().water > 0.25 && it.cup().coffee > 0);
  assert.ok(it.box.spent, "it is off the heat");
  assert.ok(squeezed < 1.02, `water that comes out of the grounds is squeezed into ${squeezed} of its volume`); // where its square was full it had stayed on top of the rest, and weighed on the bed
  let cup = 0, brew = 0, all = box.lost;
  for (let i = 0; i < box.N; i++) { all += box.brew[i] + box.left[i]; if (((i / box.W) | 0) - 1 < h - 35 && box.wet[i]) { cup += box.m[i]; brew += box.brew[i]; } }
  // Measured in moka pots: 1.2 to 2 bar at the end of the heating (Navarini and others 2009), and 2 to 5 % of solids in the cup.
  assert.ok(low > ATM && high > 1.2 * ATM && high < 2.4 * ATM, `${low / ATM} to ${high / ATM} atm`);
  assert.ok(cup > 2.3, `${cup} of 4.8 kg came up`);
  assert.ok(brew / cup > 0.02 && brew / cup < 0.05, `${100 * brew / cup} % of it is coffee`);
  assert.ok(brew / (grounds / 0.3) > 0.18 && brew / grounds < 1, `${brew / grounds * 30} % of the grounds`);
  assert.ok(Math.abs(all / grounds - 1) < 1e-12, "no coffee goes missing");
  assert.ok(Math.abs(box.energyCount().error) < 0.005, `${box.energyCount().error} J`);
});

const shapes = [[16, 10], [9, 16], [16, 9], [4, 3], [1, 1], [3, 4], [9, 20], [21, 9], [3, 1]].map(([w, h]) => fitBox(100 * w, 100 * h, SQUARES.many, { W: 52, H: 66 }));
test("In a large box the pot is larger too, and shut but for its funnel, whatever the shape and the size of the squares", () => {
  for (const { W, H } of shapes) for (const fine of [1, 2]) {
    const { box, probes, gauges } = start("moka", { W, H, fine }), words = `${W} × ${H} cm in ${fine}`, at = ([x, up]) => box.at(x * fine, box.h - 1 - up * fine);
    // From the sensor over the water, through gas and water: that gets to the sieve, and never out.
    const seen = new Set([at(gauges[0])]);
    let sieve = 0, water = 0, pipe = 0;
    for (const a of seen) {
      assert.ok(!box.out[a], `${words}: the boiler leaks`);
      if (box.mat[a] === WATER) { water++; assert.ok(box.loose[a], "water runs"); }
      for (const b of [a - box.W, a + 1, a - 1, a + box.W]) { if (box.mat[b] === SIEVE) sieve++; else if (!box.mat[b] || box.mat[b] === WATER) seen.add(b); }
    }
    assert.ok(sieve > 12 * fine && water * box.dx ** 2 > 0.04, `${words}: ${sieve} squares of sieve, ${water} of water`);
    for (let i = box.at(W * fine >> 1, box.h - Math.round(16 * Math.min((H - 3) / 100, (W - 4) / 80) * fine)); box.mat[i] === WATER; i++) pipe++;
    assert.ok(pipe >= fine, `${words}: the pipe is ${2 * pipe} squares wide`);
    assert.deepEqual([...probes, ...gauges].map((it) => box.mat[at(it)]), [WATER, COFFEE, 0, 0, 0], words);
    assert.ok(box.mat.includes(COPPER), `${words}: it is the usual pot`); // only the large one has a copper base
    assert.ok(box.platePower > 0 && box.platePower <= 20000);
  }
  for (const [w, h] of [[16, 10], [1, 1], [9, 16], [9, 20], [21, 9]]) assert.ok(!start("moka", fitBox(100 * w, 100 * h, SQUARES.usual, { W: 52, H: 66 })).box.mat.includes(COPPER), "with room round it, it is the usual pot");
  const usual = start("moka", { W: 87, H: 66, fine: 2 }).box, large = start("moka", { W: 178, H: 112, fine: 2 }).box, tall = (box) => { let y = 0; while (![...Array(box.w).keys()].some((x) => box.mat[box.at(x, y)])) y++; return box.h - y; };
  assert.ok(tall(large) > 1.6 * tall(usual) && tall(large) > 200, `${tall(large)} squares high, and ${tall(usual)}`);
});

test("Mist drifts out of the pot, and never fills the air far from it in one step", { timeout: 600000 }, () => {
  // How much of what is behind the squares is hidden by mist, as the page draws it.
  const veil = (box, its) => its.reduce((sum, i) => sum - Math.expm1(-15 * box.fog[i] / box.V * box.depth / 0.1), 0) / its.length;
  for (const [W, H, fine, seed, steps] of [[80, 72, 1, 3, 1950], [52, 66, 2, 1, 1800]]) { // both flashed, at steps 1879 and 1745
    const { box, step } = start("moka", { W, H, fine, seed }), far = Array.from({ length: 12 * box.w * fine }, (_, n) => box.at(n % box.w, 2 * fine + ((n / box.w) | 0)));
    let was = veil(box, far), most = 0;
    while (box.steps < steps) { step(); const now = veil(box, far); most = Math.max(most, now - was); was = now; }
    assert.ok(most < 0.02, `${100 * most} % more of it is hidden after one step`);
    assert.ok(Math.abs(box.energyCount().error) < 0.02, `${box.energyCount().error} J`);
  }
});

test("The large moka pot makes coffee as well", { timeout: 600000 }, () => {
  const it = start("moka", { W: 150, H: 100, seed: 5 }), { box } = it, [x, up] = it.gauges[0], gauge = box.at(x, box.h - 1 - up), floor = box.h - 53 * 0.97;
  let grounds = 0, high = 0, kg = 0, first = 0;
  for (let i = 0; i < box.N; i++) { grounds += box.left[i]; if (box.mat[i] === WATER) kg += box.m[i]; }
  while (box.heatTime < 500) { it.step(); high = Math.max(high, pressureAt(box, gauge).p || 0); if (!first && box.spent) first = box.heatTime; }
  let cup = 0, brew = 0, all = box.lost, out = 0;
  for (let i = 0; i < box.N; i++) {
    all += box.brew[i] + box.left[i];
    if (box.mat[i] !== WATER) continue;
    const y = ((i / box.W) | 0) - 1, r = Math.abs(i % box.W - 1 - 75);
    if (r > 30) out += box.m[i]; else if (y < floor) { cup += box.m[i]; brew += box.brew[i]; }
  }
  assert.ok(first > 0, "it is off the heat");
  assert.ok(high > 1.2 * ATM && high < 4 * ATM, `${high / ATM} atm`);
  assert.ok(cup > 0.4 * kg, `${cup} of ${kg} kg came up`);
  assert.ok(out < 0.01 * kg, `${out} kg went over`);
  // It isn't done by then, and the first coffee is the strongest.
  assert.ok(brew / cup > 0.02 && brew / cup < 0.07, `${100 * brew / cup} % of it is coffee`);
  assert.ok(brew / (grounds / 0.3) > 0.18 && brew < grounds, `${brew / grounds * 30} % of the grounds`);
  assert.ok(Math.abs(all / grounds - 1) < 1e-12, "no coffee goes missing");
  assert.ok(Math.abs(box.energyCount().error) < 0.02, `${box.energyCount().error} J`);
});
