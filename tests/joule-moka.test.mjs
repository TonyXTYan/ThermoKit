// The moka pot, from cold water to coffee.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ATM, WATER } from "../js/joule-data.js";
import { start } from "../js/joule-scenes.js";
import { pressureAt } from "../js/joule-sensors.js";

test("A moka pot lifts the water up the funnel, presses it through the grounds, and makes coffee", { timeout: 300000 }, () => {
  const it = start("moka", { W: 80, H: 72, seed: 5 }), { box } = it, c = box.w >> 1, { h } = box, [x, up] = it.gauges[0], gauge = box.at(x, h - 1 - up);
  const top = (x) => { let y = 0; while (!box.wet[box.at(x, y)] || box.Vg[box.at(x, y)] > 0) y++; return y; };
  let grounds = 0;
  for (let i = 0; i < box.N; i++) grounds += box.left[i];
  while (box.heatTime < 60) it.step();
  // Until the water is up, the pressure over the air outside is the weight of the column in the funnel. It moves by whole squares, and each half of the pot holds few of them, so it needs some more.
  let off = 0, n = 0;
  for (; top(c) > h - 22; n++) { it.step(); off += pressureAt(box, gauge).p - box.outside(gauge) - (top(c - 9) - top(c)) * 98.0665; }
  assert.ok(n > 50 && off / n > 0 && off / n < 4000, `${off / n} Pa more than the column weighs`);
  let low = 1e9, high = 0, squeezed = 0;
  while (box.heatTime < 600) {
    it.step();
    if (box.steps % 50 === 0) for (let i = 0; i < box.N; i++) if (box.wet[i] && box.mat[i] === WATER) squeezed = Math.max(squeezed, box.m[i] / (1000 * box.V));
    const { p } = pressureAt(box, gauge); if (box.heatTime > 240 && p) { low = Math.min(low, p); high = Math.max(high, p); }
  }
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
