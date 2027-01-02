// What the Joule Box says about its tools, materials and settings: that each has words, and that they are true of the model.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { JouleBox } from "../js/joule-box.js";
import { ATM, COAL, COFFEE, DRYICE, GLASS, O2, SAND, SIEVE, WALL, WATER, WOOD, WOODGAS } from "../js/joule-data.js";
import { RUSHES, airAlong } from "../labs/joule-box/brush.js";
import { INKS } from "../labs/joule-box/hands.js";
import { beside } from "../labs/joule-box/tips.js";
import { INK_WORDS, SETTING_WORDS, TOOL_WORDS, explain, inkLine } from "../labs/joule-box/words.js";

const read = (name) => readFileSync(new URL(`../labs/joule-box/${name}`, import.meta.url), "utf8"), C = (t) => t + 273.15;
const TOOLS = [...read("lab.js").matchAll(/\["(\w+)", "([^"]+)", "#\w+"\]/g)].map(([, id, words]) => [id, words]);

test("Every tool and material explains itself in a sentence or two", () => {
  assert.equal(TOOLS.length, 7);
  assert.deepEqual(Object.keys(TOOL_WORDS).sort(), TOOLS.map(([id]) => id).sort());
  assert.deepEqual(Object.keys(INK_WORDS).sort(), INKS.map(([id]) => id).sort());
  for (const [kind, all] of [["tool", TOOLS], ["ink", INKS]]) for (const [id, words] of all) {
    const it = explain(`${kind}:${id}`, TOOLS), text = [it.text, it.more].filter(Boolean).join(" ");
    assert.equal(it.title, words);
    assert.ok(text.length > 20 && text.length < 190, `${id}: ${text.length} letters`);
    assert.doesNotMatch(text, /undefined|NaN|null|-\d/, id);
    assert.match(text, /\.$/);
    assert.equal(inkLine(id), text);
  }
  assert.equal(explain("ink:toString"), undefined);
});
test("Every setting on the page has words, and no words are for a setting that isn't there", () => {
  const page = read("page.html") + read("graphics.js") + read("lab.js"), panel = readFileSync(new URL("../js/lab-panel/panel.js", import.meta.url), "utf8");
  const labels = [...page.matchAll(/<label for="\w+">([^<]+)<\/label>/g), ...page.matchAll(/label: "([^"]+)"/g), ...panel.matchAll(/= menu\('\w+', '(\w+)'/g)].map(([, it]) => it);
  assert.ok(labels.length >= 20, labels.join());
  assert.deepEqual([...new Set(labels)].sort(), Object.keys(SETTING_WORDS).sort());
});

const floor = (kind, set = {}) => { const box = new JouleBox({ W: 24, H: 24, ...set }); box.fill(0, 22, 24, 24, WALL); return box; };
const count = (box, kind) => { let m = 0; for (let i = 0; i < box.N; i++) if (!box.out[i] && box.mat[i] === kind) m += box.m[i]; return m; };
const run = (box, n) => { for (let k = 0; k < n; k++) box.step(); return box; };

test("A sieve lets water through and holds sand and coffee back", () => {
  for (const [kind, through] of [[WATER, true], [SAND, false], [COFFEE, false]]) {
    const box = floor();
    box.fill(4, 4, 5, 22, WALL); box.fill(19, 4, 20, 22, WALL); box.fill(5, 12, 19, 13, SIEVE); box.fill(5, 6, 19, 11, kind, C(20));
    box.begin(); run(box, 400);
    let below = 0;
    for (let y = 13; y < 22; y++) for (let x = 5; x < 19; x++) if (box.mat[box.at(x, y)] === kind) below++;
    assert.ok(through ? below > 30 : below === 0, `${kind}: ${below} squares below`);
  }
});
test("Coffee falls like sand, and doesn't burn", () => {
  const box = floor();
  box.fill(10, 4, 14, 8, COFFEE, C(700)); box.begin();
  const before = count(box, COFFEE);
  run(box, 240);
  assert.ok(box.mat[box.at(11, 21)] === COFFEE || box.mat[box.at(12, 21)] === COFFEE);
  assert.ok(Math.abs(count(box, COFFEE) - before) < 1e-9 * before);
});
test("Wood goes away as gas, and leaves no charcoal", () => {
  const box = floor(null, { open: false, heatRate: 120 });
  box.fill(8, 16, 16, 22, WOOD, C(700)); box.begin();
  const before = count(box, WOOD);
  run(box, 600);
  assert.ok(count(box, WOOD) < 0.7 * before, `${count(box, WOOD)} of ${before} kg left`);
  assert.equal(count(box, COAL), 0);
  assert.ok(box.masses().gas[WOODGAS] > 0 || box.masses().gas[O2] < 1e-3);
});
test("Dry ice goes to gas without a liquid", () => {
  const box = floor();
  box.fill(8, 16, 16, 22, DRYICE, C(-79)); box.begin();
  const before = count(box, DRYICE);
  run(box, 600);
  assert.ok(count(box, DRYICE) < before);
  for (let i = 0; i < box.N; i++) if (box.mat[i] === DRYICE) assert.equal(box.wet[i], 0);
});
test("The brush for air stops at the pressures that its words name", () => {
  const box = new JouleBox({ W: 20, H: 20, open: false });
  box.begin();
  for (const [by, limit] of [[1, 20], [-1, 1 / 20]]) {
    for (let k = 0; k < 1500; k++) { airAlong(box, { x: 10, y: 10 }, { x: 10, y: 10 }, 40, by * RUSHES.at(-1) * box.dt); box.step(); }
    let sum = 0, n = 0;
    for (let i = 0; i < box.N; i++) if (!box.out[i]) { sum += box.P[i]; n++; }
    assert.ok(Math.abs(sum / n / ATM / limit - 1) < 0.1, `${sum / n / ATM} atm`);
  }
});
test("Glass of 2 cm bursts at the pressure that its words name, and not before", () => {
  for (const [bar, bursts] of [[6, false], [8, true]]) {
    const box = new JouleBox({ W: 24, H: 24 });
    box.fill(6, 6, 18, 18, GLASS, C(20)); box.fill(8, 8, 16, 16, 0);
    for (let y = 8; y < 16; y++) for (let x = 8; x < 16; x++) box.pump(box.at(x, y), bar * 1e5);
    box.begin(); run(box, 12);
    assert.equal(count(box, GLASS) === 0, bursts, `${bar} bar`);
  }
});

test("A card stays inside the window, and beside its column where there is room", () => {
  const size = { width: 260, height: 120 };
  for (const [width, height] of [[1440, 900], [1000, 700], [390, 800], [320, 568], [844, 390]]) for (const column of [{ left: 0, top: 50, width: 310, height: height - 50 }, { left: width - 216, top: 50, width: 216, height: height - 50 }]) for (const top of [0, 60, height / 2, height - 50, height - 10]) {
    const it = { left: column.left + 20, top, width: 56, height: 50 }, at = beside(it, column, size, { width, height });
    assert.ok(at.left >= 8 && at.left + size.width <= width - 8 && at.top >= 8 && at.top + size.height <= height - 8, `${width} × ${height}: ${JSON.stringify(at)}`);
    if (width >= 1000) assert.ok(at.left >= column.left + column.width || at.left + size.width <= column.left, "clear of the column");
  }
});
