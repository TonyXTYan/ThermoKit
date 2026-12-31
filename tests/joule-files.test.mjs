// What leaves the lab and comes back: a box as a file, and the log of its sensors.
import assert from "node:assert/strict";
import { test } from "node:test";
import { STONE, gases } from "../js/joule-data.js";
import { read, write } from "../js/joule-file.js";
import { LEAST, fitBox, scenes, start } from "../js/joule-scenes.js";
import { Log, table } from "../labs/joule-box/log.js";
import { runs } from "../labs/joule-box/graph.js";
import { SQUARES, linked, settings, settled, sizes } from "../labs/joule-box/settings.js";

const sum = (box) => ["U", "m", "T", "P", "fog", "X"].reduce((s, key) => box[key].reduce((a, v, i) => a + v * (1 + i % 97), s), box.heatTime);
const least = (scene) => scene.least ?? LEAST;

test("Every scene goes on from its file exactly as it would have", async () => {
  const its = scenes.map((scene) => [scene, { ...LEAST, fine: scene.name === "moka" ? 2 : 1 }]), moka = scenes.find((it) => it.name === "moka");
  for (const [scene, size] of [...its, [moka, { W: 150, H: 100, fine: 1 }]]) {
    const run = start(scene.name, { ...size, seed: 3 });
    for (let k = 0; k < 30; k++) run.step();
    const { run: other, page } = await read(await write(run, { look: "heat" }));
    assert.equal(page.look, "heat");
    assert.equal(sum(other.box), sum(run.box), scene.name);
    for (let k = 0; k < 15; k++) { run.step(); other.step(); }
    assert.equal(sum(other.box), sum(run.box), `${scene.name}, further on`);
    assert.equal(other.box.energyCount().error, run.box.energyCount().error, `the energy count of ${scene.name}`);
  }
});

test("A lid that moves, a bath and a tap that ran dry are in the file too", async () => {
  const run = start("weight", { W: 80, H: 72 }), { box } = run;
  box.walls("bath"); box.loadLid(box.lids[0], 5e4);
  for (let k = 0; k < 40; k++) run.step();
  const { run: other } = await read(await write(run));
  assert.deepEqual([other.box.bath, other.box.open, other.box.lids], [box.bath, false, box.lids]);
  const sand = start("hourglass", { W: 80, H: 72 });
  for (const tap of sand.taps) tap.left = 0;
  assert.deepEqual((await read(await write(sand))).run.taps.map((it) => it.left), sand.taps.map(() => 0));
});

test("A burst that is on its way when its gas is gone waits for the nearest gas, through a file too", async () => {
  const run = start("empty", { W: 80, H: 72, seed: 3 }), { box } = run, steam = 2, at = box.at(20, 30);
  box.walls("closed");
  box.fill(0, 0, 80, 72, STONE, 293.15, { loose: false });
  box.begin();
  const kg = 1e-6, E = kg * (gases[steam].e + gases[steam].a * 400), mass = (it) => { let m = 0; for (let i = 0; i < it.N; i++) m += it.g[steam][i] + it.fog[i]; return m; };
  box.pools = new Map([[3, { g: Float64Array.from({ length: gases.length + 1 }, (_, k) => (k === steam ? kg : 0)), E, mh: kg * ((at / box.W) | 0), at }]]);
  const had = box.energyCount().error;
  run.step(); run.step();
  assert.deepEqual([...box.pools.keys()], [-2 - at], "it waits under a number that no region has");
  const { run: other } = await read(await write(run));
  for (const it of [box, other.box]) {
    it.put(it.at(22, 30), 0); it.put(it.at(60, 60), 0);
    const was = it.g[steam][it.at(60, 60)];
    it.step();
    assert.ok(!it.pools?.size, "it has gone into the gas");
    assert.ok(mass(it) > kg && Math.abs(it.g[steam][it.at(60, 60)] + it.fog[it.at(60, 60)] - was) < 1e-9, "into the nearest");
    assert.ok(Math.abs(it.energyCount().error - had) < 1e-6, `${it.energyCount().error - had} J`);
  }
  assert.equal(sum(other.box), sum(box));
});

test("A file that makes no sense is turned down in plain words, whatever is wrong with it", async () => {
  const run = start("quench", { W: 80, H: 72 });
  run.step();
  const good = JSON.parse(await write(run)), bad = (what) => JSON.stringify({ ...good, ...what }), { counts, squares } = good;
  for (const text of ["", "{", "[]", "null", "7", JSON.stringify({ format: "png" })]) await assert.rejects(read(text), /isn’t a file from the Joule Box/);
  await assert.rejects(read(bad({ version: 2 })), /another version/);
  await assert.rejects(read(bad({ scene: "__proto__" })), /isn’t here/);
  for (const what of [{ fine: 0 }, { fine: 9 }, { fine: 1.5 }, { W: 81 }, { W: 1e9 }, { W: "80" }, { H: 20 }, { kinds: [0, 1] }, { kinds: [0, 1, 2, 2] }, { kinds: [0, 1, 2, 99] }, { squares: "" }, { squares: "%%%" }, { squares: squares.slice(0, 4000) }, { squares: 5 },
    { counts: { ...counts, t: null } }, { counts: { ...counts, seed: 0 } }, { counts: { ...counts, heatRate: 1e9 } }, { counts: undefined }, { pieces: [{ its: [-1], v: 0, way: 0 }] }, { pieces: [{ its: [0], v: 0, way: 0 }] }, { pieces: {} }, { lids: [{}] },
    { taps: [1, 2, 3, 4, 5, 6, 7, 8, 9] }, { pools: [[0, [1], 0, 0]] }, { pools: [[0, Array(good.vented.length + 1).fill(0), 0, 0, -1]] }, { energy: {} }, { vented: [] }]) await assert.rejects(read(bad(what)), /damaged/, JSON.stringify(what).slice(0, 80));
});

test("Of what a file says about the page, only words and numbers come back", async () => {
  const run = start("quench", { W: 80, H: 72 }), good = JSON.parse(await write(run, { look: "heat", settings: { heat: 60, sensors: "t0.5" } }));
  assert.deepEqual((await read(JSON.stringify(good))).page, { look: "heat", settings: { heat: 60, sensors: "t0.5" } });
  for (const [page, settings] of [[{ look: {}, settings: { heat: { toString: 1 }, edge: ["bath"], load: null, plate: 5 } }, { plate: 5 }], [{ settings: "abc" }, { 0: "a", 1: "b", 2: "c" }], [null, {}], [7, {}], [{ settings: 7 }, {}]]) {
    const { page: got } = await read(JSON.stringify({ ...good, page }));
    assert.deepEqual(got, { look: undefined, settings });
    new URLSearchParams(got.settings);
  }
});

test("A file with impossible numbers in its squares is turned down", async () => {
  for (const [key, v] of [["T", NaN], ["T", 1e9], ["m", -1], ["m", 1e6], ["U", Infinity], ["mat", 200], ["out", 1], ["wet", 7], ["X", 2]]) {
    const run = start("empty", { W: 80, H: 72 });
    run.box[key][run.box.at(40, 40)] = v;
    await assert.rejects(read(await write(run)), /damaged/, `${key} = ${v}`);
  }
});

test("A point of the log is the mean since the last one, with the lowest and the highest, also when points are joined", () => {
  const log = new Log(2, 8), all = [];
  for (let n = 0; n < 100; n++) { const v = 300 + 10 * Math.sin(n * n); all.push(v); log.take({ t: n, clock: n / 120 }, [{ id: 1, value: v, x: 1.5, up: 2.5 }]); }
  log.close();
  const its = log.points.map((it) => it.at.get(1));
  assert.ok(its.length <= 8 && log.every > 2);
  assert.equal(its.reduce((s, it) => s + it.n, 0), 100);
  assert.ok(Math.abs(its.reduce((s, it) => s + it.n * it.mean, 0) / 100 - all.reduce((s, v) => s + v) / 100) < 1e-9);
  assert.equal(Math.min(...its.map((it) => it.low)), Math.min(...all));
  assert.equal(Math.max(...its.map((it) => it.high)), Math.max(...all));
  assert.equal(log.points.at(-1).t, 99);
  const copy = log.copy();
  copy.take({ t: 100, clock: 1 }, [{ id: 1, value: 0, x: 0, up: 0 }]); copy.close();
  assert.equal(log.points.at(-1).t, 99);
});

test("Where a sensor reads nothing, the line has a gap and the table an empty cell", () => {
  const log = new Log(1, 100), put = (n, value) => log.take({ t: n, clock: n }, [{ id: 4, value, x: 3.25, up: 7.75 }, { id: 9, value: 273.15 + n, x: n < 2 ? 1 : 2, up: 5 }]);
  put(0, 101325); put(1, null); put(2, 101330.25); put(3, 101340);
  assert.deepEqual(runs(log.points, 4).map((run) => run.length), [1, 2]);
  const rows = table(log.points, [{ id: 4, kind: "p", name: "Pressure sensor 1" }, { id: 9, kind: "t", name: "Thermometer 1" }]).trimEnd().split("\r\n");
  assert.equal(rows[0], 'Heat clock (s),Clock of motion (s),"Pressure sensor 1, 3.25 cm from the left, 7.75 cm up, mean (Pa)","Pressure sensor 1, lowest (Pa)","Pressure sensor 1, highest (Pa)","Thermometer 1, mean (°C)","Thermometer 1, lowest (°C)","Thermometer 1, highest (°C)","Thermometer 1, from the left (cm)","Thermometer 1, up (cm)"');
  assert.equal(rows[2], "1,1,,,,1,1,1,1,5");
  assert.equal(rows[3], "2,2,101330.25,101330.25,101330.25,2,2,2,2,5");
});

test("A sensor that is moved while the box stands still has the new reading at that moment, or none", () => {
  const log = new Log(4, 100), at = (value, x) => { log.take({ t: 5, clock: 1 }, [{ id: 1, value, x, up: 2 }, { id: 2, value: 300, x: 9, up: 9 }]); log.close(); return log.points.map((it) => it.at.get(1)?.mean); };
  for (const [k, value] of [290, 294].entries()) log.take({ t: 4 + k, clock: k }, [{ id: 1, value, x: 1, up: 2 }, { id: 2, value: 298 + 4 * k, x: 9, up: 9 }]);
  log.close();
  assert.deepEqual(at(294, 1), [292]); // nothing moved: the mean of the last steps stands
  assert.deepEqual(at(350, 4), [350]);
  assert.deepEqual(at(null, 5), [undefined]);
  assert.deepEqual(at(310, 6), [310]);
  assert.equal(log.points[0].at.get(2).mean, 300);
});

test("A scene opens at the size that suits it, unless another one was chosen by hand", () => {
  const moka = scenes.find((it) => it.name === "moka"), lava = scenes.find((it) => it.name === "lava"), none = settings();
  assert.deepEqual(sizes(none, moka), { squares: "few", fine: 2 });
  assert.deepEqual(sizes(none, lava), { squares: "usual", fine: 1 });
  assert.deepEqual(sizes(settled(none, { fine: 1 }), moka), { squares: "few", fine: 1 });
  assert.deepEqual(linked(none, moka), {});
  assert.deepEqual(linked(settled(none, { sensors: "t0.5" }), moka), { fine: 2, sensors: "t0.5" }); // a place in squares means nothing without their size
  const from = (link, scene) => settings(new URLSearchParams(link), scene);
  assert.equal(from("fine=2&sensors=t0.5", moka).fine, undefined); // but it isn't a choice that goes along to the next scene
  assert.deepEqual([from("fine=1", moka).fine, from("fine=2", lava).fine, sizes(from("fine=1&sensors=t0.5", moka), moka).fine], [1, 2, 1]);
  for (const [w, h] of [[1600, 900], [900, 900], [400, 700]]) {
    const { W, H } = fitBox(w, h, SQUARES.few, least(moka));
    assert.ok(W >= 52 && H >= 66 && (W <= 53 || H <= 67) && Math.abs(W / H - w / h) < 0.25, `${w} × ${h}: ${W} × ${H}`);
    start("moka", { W, H }).step();
  }
});

test("A box can be put back to before its first step", () => {
  const run = start("quench", { W: 80, H: 72 }), saved = run.box.save(), was = sum(run.box);
  for (let k = 0; k < 5; k++) run.step();
  run.box.load(saved);
  assert.equal(sum(run.box), was);
  run.step();
});
