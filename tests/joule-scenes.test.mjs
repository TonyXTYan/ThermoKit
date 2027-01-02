// Every scene of the Joule Box, and boxes that somebody has filled with whatever there is.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JouleBox } from "../js/joule-box.js";
import { OPENS, sceneOf, scenes, start } from "../js/joule-scenes.js";
import { matter, WALL, LID, WATER, SAND, STONE, COPPER, IRON, LEAD, GLASS, NITROGEN, DRYICE, PLATE, SHARDS } from "../js/joule-data.js";

const C = (t) => t + 273.15;
const count = (box) => { const { gas, solid } = box.masses(); solid[GLASS] += solid[SHARDS]; solid[SHARDS] = 0; return [...Array.from(gas, (m, k) => m + box.moles.vent[k]), ...solid]; };
/** No square may hold less than nothing, be colder than nothing, or push with less than nothing. */
function sound(box, words) {
  for (let i = 0; i < box.N; i++) {
    if (box.out[i] || matter[box.mat[i]]?.inert) continue;
    const ok = box.T[i] > 0 && box.T[i] < 6000 && box.P[i] >= 0 && box.m[i] >= 0 && box.fog[i] >= 0 && Number.isFinite(box.U[i]) && box.g.every((g) => g[i] >= 0);
    assert.ok(ok, `${words}, step ${box.steps}, square ${i}: T ${box.T[i]}, p ${box.P[i]}, m ${box.m[i]}, U ${box.U[i]}`);
  }
}

for (const { name } of scenes.filter((it) => !it.fire)) test(`Scene ${name}: energy and stuff stay, and nothing gets hotter or colder than it can`, () => {
  const run = start(name, { seed: 7 }), { box } = run;
  let hot = box.T0, cold = box.T0;
  for (let i = 0; i < box.N; i++) if (!box.out[i] && box.cap[i] > 0) { hot = Math.max(hot, box.T[i]); cold = Math.min(cold, box.T[i]); }
  for (const tap of run.taps) { hot = Math.max(hot, tap.T); cold = Math.min(cold, tap.T); }
  const heated = box.platePower !== 0;
  let was = count(box);
  for (let k = 0; k < 220; k++) {
    const pours = run.taps.some((tap) => tap.left > 0);
    run.step();
    if (pours) was = count(box);
    if (k % 10) continue;
    sound(box, name);
    if (!heated) for (let i = 0; i < box.N; i++) if (!box.out[i] && box.cap[i] > 0) {
      // Only work can take a gas past the hottest and the coldest thing in the box: T ∝ p^0.29 without heat, and gas that rushes into
      // an empty square ends at 1.4 times its temperature, since what follows pushes it in.
      const r = Math.max(box.P[i] / box.p0, 1) ** 0.29, T = box.T[i];
      assert.ok(T < hot * r * 1.45, `${name}, step ${box.steps}: ${T} K at ${box.P[i]} Pa, with ${hot} K put in`);
      assert.ok(T > cold * 0.7, `${name}, step ${box.steps}: ${T} K at ${box.P[i]} Pa, with ${cold} K put in`);
    }
  }
  if (!run.scene.volts) count(box).forEach((m, k) => assert.ok(Math.abs(m - was[k]) < 1e-8, // a current makes other stuff of it: joule-chemistry.test.mjs counts its atoms
    `stuff ${k}: ${m - was[k]} kg`));
  assert.ok(Math.abs(box.energyCount().error) < 0.05, `${box.energyCount().error} J`);
});

const things = [[STONE, C(1200)], [NITROGEN, 77], [IRON, C(1000)], [WATER, C(20)], [WATER, C(-15)], [DRYICE, 194], [SAND, C(20)], [WALL, 293], [0, 293], [GLASS, 293], [LEAD, 293], [COPPER, 1500]];
for (const [open, heatRate] of [[true, 30], [false, 30], [true, 240]]) test(`Big brushes of the hottest and the coldest, one over another, in ${open ? "an open" : "a closed"} box at ${heatRate}×`, () => {
  const box = new JouleBox({ W: 48, H: 32, open, heatRate, seed: 3 });
  for (let k = 0; k < 500; k++) {
    if (k % 7 === 0 && k < 350) {
      const [kind, T] = things[(box.random() * things.length) | 0], cx = box.random() * 48, cy = box.random() * 32, r = 1 + box.random() * 5;
      for (let y = 0; y < 32; y++) for (let x = 0; x < 48; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) box.put(box.at(x, y), kind, T);
      box.refresh();
    }
    box.step();
    if (k % 10 === 0) sound(box, "brushes");
  }
  assert.ok(Math.abs(box.energyCount().error) < 0.5, `${box.energyCount().error} J`);
});

for (const [words, kind, T, power] of [["water", WATER, C(20), 20000], ["ice", WATER, C(-20), 20000], ["sand", SAND, C(20), 20000], ["water that is cooled", WATER, C(20), -4000]]) test(`A box full to the brim of ${words}`, () => {
  const box = new JouleBox({ W: 32, H: 24 });
  box.fill(0, 0, 32, 24, kind, T); box.fill(8, 21, 24, 24, PLATE, C(20));
  box.refresh(); box.begin();
  box.platePower = power;
  for (let k = 0; k < 600; k++) { box.step(); if (k % 20 === 0) sound(box, words); }
  assert.ok(Math.abs(box.energyCount().error) < 0.05);
});

test("A lid has hard ends: it neither leaves its cylinder nor lets gas past, with any weight and any heat", () => {
  for (const [load, power] of [[100, 150], [3e5, -60], [3e5, 150], [100, -60]]) {
    const box = new JouleBox({ W: 16, H: 40, heatRate: 5 });
    box.fill(0, 0, 2, 40, WALL); box.fill(14, 0, 16, 40, WALL);
    const lid = box.addLid(2, 14, 26, load), its = [];
    for (let x = 2; x < 14; x++) its.push(box.at(x, 38));
    box.addHeater(its); box.platePower = power;
    box.begin();
    const under = () => { let m = 0; for (let y = lid.y; y < 40; y++) for (let x = 2; x < 14; x++) m += box.gasMass(box.at(x, y)) + box.fog[box.at(x, y)] + box.m[box.at(x, y)]; return m; }, was = under();
    for (let k = 0; k < 500; k++) {
      if (k === 250) box.loadLid(lid, load > 1e4 ? 100 : 3e5);
      box.step();
      assert.ok(lid.y - lid.thick >= 0 && lid.y < 40 && Math.abs(lid.s) <= 0.5 + 1e-9, `row ${lid.y}, ${lid.s}`);
      let lids = 0;
      for (let i = 0; i < box.N; i++) if (box.mat[i] === LID) lids++;
      assert.equal(lids, 12 * lid.thick);
      if (k % 10 === 0) sound(box, "lid");
    }
    assert.ok(Math.abs(under() - was) < 1e-12, `${under() - was} kg went past`);
    assert.ok(Math.abs(box.energyCount().error) < 1e-5, `${box.energyCount().error} J`);
  }
});

test("The lab opens on the moka pot, and so does an unknown scene", () => {
  assert.equal(OPENS, "moka");
  for (const name of [null, undefined, "", "no such scene", "constructor"]) assert.equal(sceneOf(name).name, "moka");
  assert.equal(start("no such scene").scene.name, "moka");
  for (const { name } of scenes) assert.equal(sceneOf(name).name, name);
  assert.equal(scenes[0].name, "lava"); // the order is that of the gallery, and stays
});
