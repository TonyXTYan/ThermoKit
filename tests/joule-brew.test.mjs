// The measurements above the moka pot. The long brewing runs live in joule-moka.test.mjs.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Brew, samplePot } from "../labs/joule-box/brew.js";
import { stepped } from "../labs/joule-box/steps.js";
import { start } from "../js/joule-scenes.js";
import { sensorsOf } from "../js/joule-sensors.js";
import { WATER } from "../js/joule-data.js";

test("Both pots read the original thermometer and gauge even with the movable instruments gone", () => {
  for (const [W, H, fine] of [[52, 66, 2], [150, 100, 1]]) {
    const run = start("moka", { W, H, fine, seed: 5 });
    const sensors = sensorsOf(undefined, run).map((s, id) => ({ ...s, id }));
    const { pot, now } = stepped(run, sensors);
    assert.ok(pot.temperature > 273 && pot.pressure > 0);
    assert.deepEqual(pot, { temperature: now[0].value, pressure: now[3].value, water: 0, coffee: 0 });
    assert.deepEqual(stepped(run, []).pot, samplePot(run));
  }
  assert.ok(!("pot" in stepped(start("kettle"), [])));
});

test("Water in the column is still on its way. The cup weighs dissolved coffee separately", () => {
  const run = start("moka", { W: 52, H: 66, seed: 5 }), { box } = run;
  const add = x => { const i = box.at(x, box.h - 45); box.put(i, WATER, 300); box.brew[i] = 0.0004; return box.m[i]; };
  add(26);
  assert.deepEqual(run.cup(), { water: 0, coffee: 0 });
  const mass = add(32);
  assert.ok(mass > 0);
  assert.deepEqual(run.cup(), { water: mass, coffee: 0.0004 });
});

test("The first coffee keeps its heat time through averaging, Undo and comparison. Opening a file never invents it", () => {
  const run = start("moka", { W: 52, H: 66, fine: 2, seed: 5 }), brew = new Brew(run, 5);
  const take = (b, t, coffee) => b.take(t, t / 30, { pressure: 100000 + t, water: 1, coffee });
  take(brew, 1, 0);
  assert.equal(brew.first, null);
  const saved = brew.copy();
  take(brew, 2, 0.001);
  for (let t = 3; t <= 2500; t++) take(brew, t, 0.002);
  assert.equal(brew.first, 2);
  assert.equal(saved.first, null);
  assert.equal(saved.points().at(-1).t, 1);
  const second = new Brew(run, 5, brew.comparison());
  assert.equal(second.first, null);
  assert.equal(second.previous.first, 2);
  assert.equal(second.previous.power, run.box.platePower);
  assert.ok(second.previous.points.length <= 240);
  assert.equal(second.previous.points.at(-1).t, 2500);
  assert.deepEqual(brew.start, { W: 52, H: 66, seed: 5 });
  const opened = new Brew(run);
  take(opened, 4, 0.005);
  assert.equal(opened.first, null);
  assert.equal(opened.start, null);
});

test("The comparison starts with the same material, motion and random choices when the settings agree", () => {
  const first = start("moka", { W: 52, H: 66, seed: 123 }), brew = new Brew(first, 123);
  const other = start("moka", { ...brew.start, fine: first.fine });
  for (let n = 0; n < 12; n++) assert.deepEqual(stepped(other, []), stepped(first, []));
  assert.deepEqual(other.box.T, first.box.T);
  assert.deepEqual(other.box.mat, first.box.mat);
});
