// The page of the Joule Box, without a browser: its panel is the shared one, and undo gives back exactly what was there.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { changed } from "../js/lab-panel/take.mjs";
import { looks } from "../js/lab-panel/looks.js";
import { start } from "../js/joule-scenes.js";
import { matter, WALL, WATER, LID, SHARDS } from "../js/joule-data.js";
import { colours, dressing, paint } from "../labs/joule-box/draw.js";
import { heatAlong } from "../labs/joule-box/brush.js";
import { JouleBox } from "../js/joule-box.js";
import { fresh, linked, settings, settled } from "../labs/joule-box/settings.js";
import { sideOf, split } from "../labs/joule-box/split.js";

test("The shared panel is as CMKit has it", () => assert.deepEqual(changed(), []));

test("A box that is put back goes on exactly as it did", () => {
  for (const name of ["quench", "weight", "jar"]) {
    const run = start(name), { box } = run, sum = () => box.U.reduce((s, u, i) => s + u * (1 + i % 97), 0);
    for (let k = 0; k < 40; k++) run.step();
    const saved = box.save();
    for (let k = 0; k < 30; k++) box.step();
    const then = sum();
    box.load(saved);
    for (let k = 0; k < 30; k++) box.step();
    assert.equal(sum(), then, name);
  }
});

test("Undo and links keep the settings that belong to the box", () => {
  const link = (set) => new URLSearchParams(linked(set)).toString(), pile = [];
  let set = settings(new URLSearchParams("scene=weight&load=2&edge=bath"));
  assert.equal(link(set), "load=2&edge=bath");
  pile.push(set); // as the lab does before a new box
  set = settled(set, { squares: "many", plate: 5000 });
  assert.equal(link(set), "plate=5000&load=2&edge=bath&squares=many");
  assert.equal(link(settings(new URLSearchParams(link(set)))), link(set));
  assert.equal(link(fresh(set)), "squares=many");
  set = pile.pop();
  assert.deepEqual([set.squares, link(set)], ["usual", "load=2&edge=bath"]);
  assert.equal(link(settings(new URLSearchParams("heat=1e9&plate=x&load=-3&edge=up&squares=all"))), "heat=240&load=0");
  assert.throws(() => { "use strict"; set.squares = "few"; });
});

test("The heat gun warms all of its way, gives what it says, and never more than 50 K at once", () => {
  const box = new JouleBox({ W: 80, H: 72, open: false });
  box.fill(0, 30, 80, 72, WATER, 293.15); box.begin();
  const was = box.T.slice(), a = { x: 10.5, y: 50.5 }, b = { x: 30.5, y: 50.5 }, up = () => box.T.map((T, i) => T - was[i]);
  heatAlong(box, a, b, 1, 2000);
  assert.ok(Math.abs(box.energyCount().heat - 2000) < 1e-6, `${box.energyCount().heat} J`);
  for (let x = 10; x <= 30; x++) assert.ok(up()[box.at(x, 50)] > 0, `nothing at ${x}`);
  was.set(box.T); heatAlong(box, { x: 50.5, y: 50.5 }, { x: 70.5, y: 50.5 }, 8, 2000);
  for (const [x, y] of [[46, 50], [50, 46], [50, 54], [74, 50]]) assert.ok(up()[box.at(x, y)] > 0, `nothing at ${x}, ${y}, under the brush at one of its ends`);
  const whole = box.save(), at = (x) => ({ x, y: 40.5 });
  heatAlong(box, at(20.5), at(40.5), 1, 2000);
  const once = box.U.slice();
  box.load(whole); for (let x = 20.5; x < 40; x += 5) heatAlong(box, at(x), at(x + 5), 1, 500);
  box.U.forEach((u, i) => assert.ok(Math.abs(u - once[i]) < 1e-6, "a stroke in parts gives the same as in one"));
  was.set(box.T); heatAlong(box, a, { x: 12.5, y: 50.5 }, 6, 1e7);
  assert.ok(Math.max(...up()) > 45 && Math.max(...up()) < 55, `${Math.max(...up())} K`);
  was.set(box.T); heatAlong(box, a, a, 6, -1e7); // some of it freezes water
  assert.ok(Math.min(...up()) < -20 && Math.min(...up()) > -55, `${Math.min(...up())} K`);
});

test("A box can be put back into one of another size", () => {
  const a = start("quench"), b = start("kettle", { W: 90, H: 72 });
  for (let k = 0; k < 20; k++) { a.box.step(); b.box.step(); }
  b.box.load(a.box.save());
  for (let k = 0; k < 20; k++) { a.box.step(); b.box.step(); }
  assert.deepEqual([b.box.w, b.box.h], [a.box.w, a.box.h]);
  assert.deepEqual(b.box.U, a.box.U);
});

test("The heaters of the two lids stop after half a minute, also when the box was put back to before that", () => {
  const run = start("lids"), { box } = run;
  box.heatTime = 29.95;
  const saved = box.save();
  const cools = () => { for (let k = 0; k < 20; k++) run.step(); return box.platePower === 0; };
  assert.ok(cools());
  box.load(saved);
  assert.equal(box.platePower, 80);
  assert.ok(cools());
});

const hex = (s) => [1, 3, 5].map((n) => parseInt(s.slice(n, n + 2), 16));
/** How different two colours look: the distance in CIELAB. */
function apart(a, b) {
  const lab = (c) => {
    const [r, g, u] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)), f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const x = f((0.4124 * r + 0.3576 * g + 0.1805 * u) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * u), z = f((0.0193 * r + 0.1192 * g + 0.9505 * u) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }, p = lab(a), q = lab(b);
  return Math.hypot(...p.map((v, i) => v - q[i]));
}
test("Every material can be seen on the paper of every look", () => {
  for (const [name, look] of Object.entries(looks)) for (const theme of ["dark", "light"]) {
    const it = look[theme], paper = hex(it.paper), { wall, lid } = dressing(it);
    for (const c of [wall, lid]) assert.ok(apart(c, paper) > 18, `${name} ${theme}: a wall`);
    matter.forEach((m, kind) => { if (m && ![WALL, LID, SHARDS].includes(kind)) assert.ok(apart(colours(theme === "light")[kind][0], paper) > 18, `${name} ${theme}: ${m.words} ${apart(colours(theme === "light")[kind][0], paper)}`); });
  }
});

test("Clear air is left out of the picture, and temperature is shown alike in every look", () => {
  const { box } = start("kettle"), a = new Uint8ClampedArray(4 * box.w * box.h), b = a.slice();
  paint(box, a, "matter", dressing(looks.toys.dark));
  assert.equal(a[3], 0);
  paint(box, a, "heat", dressing(looks.toys.dark)); paint(box, b, "heat", dressing(looks.brass.dark));
  for (let y = 0, at = 0; y < box.h; y++) for (let x = 0; x < box.w; x++, at += 4) if (box.mat[box.at(x, y)] !== WALL) assert.deepEqual([...a.slice(at, at + 4)], [...b.slice(at, at + 4)]);
});

test("The page has every part that its script asks for", () => {
  const read = (name) => readFileSync(new URL(`../labs/joule-box/${name}`, import.meta.url), "utf8"), page = read("page.html");
  for (const [, id] of read("lab.js").matchAll(/\$\("([\w-]+)"\)/g)) assert.ok(page.includes(`id="${id}"`), id);
});

test("The controls stand beside the picture, on the side that was asked for", () => {
  // panel.css leaves it to the page to make a grid of the lab. Without that the panel lies under the picture at any width, and can't be hidden.
  const css = readFileSync(new URL("../labs/joule-box/lab.css", import.meta.url), "utf8");
  assert.match(css, /^#lab \{ display: grid;/m);
  assert.match(css, /^#lab\.bare \.panel \{ display: none; \}/m);
  const layouts = [...css.matchAll(/^ {2}#lab([^ ]*) \{ grid-template-areas: ([^;]+); grid-template-columns: ([^;]+);/gm)].map(([, when, areas, columns]) => ({ when, areas: areas.match(/"[^"]+"/g).map((it) => it.slice(1, -1).split(" ")), columns: columns.replace(/minmax\(0, 1fr\)/, "rest").split(" ") }));
  assert.equal(layouts.length, 7);
  for (const { when, areas, columns } of layouts) {
    assert.ok(areas.every((row) => row.length === columns.length), when);
    assert.equal(columns[areas[0].indexOf("stage")], "rest", "the picture gets the room that is left");
    assert.equal(areas[1][areas[0].indexOf("stage")], "time", "the buttons for time are right under the picture");
    assert.equal(areas[0].includes("panel"), !when.includes("bare"));
    if (areas[0].includes("panel")) assert.equal(areas[0].indexOf("panel") < areas[0].indexOf("stage"), !when.includes("right"));
    if (areas[0].includes("tools") && !when.includes("bare")) assert.ok(Math.abs(areas[0].indexOf("tools") - areas[0].indexOf("panel")) === 2, "the tools are on the other side");
  }
  assert.equal(sideOf(null, "up", "right", "left"), "right");
  assert.equal(sideOf(null, "constructor"), "left");
});

test("The tools stand across from the panel on a wide window, and in it on a narrower one", (t) => {
  const rows = { root: ["stage", "panel"], panel: ["scene", "tools", "time"] }, tall = { time: 44 }, set = {};
  const node = (name) => ({ name, offsetHeight: tall[name], after(...its) {
    for (const it of its) for (const row of Object.values(rows)) if (row.includes(it.name)) row.splice(row.indexOf(it.name), 1);
    const row = Object.values(rows).find((it) => it.includes(name));
    row.splice(row.indexOf(name) + 1, 0, ...its.map((it) => it.name));
  } });
  let turned;
  const wide = { matches: true, addEventListener: (_, f) => { turned = f; } }, was = [globalThis.matchMedia, globalThis.ResizeObserver];
  t.after(() => { [globalThis.matchMedia, globalThis.ResizeObserver] = was; });
  globalThis.matchMedia = () => wide;
  globalThis.ResizeObserver = class { observe() {} };
  split({ querySelector: () => node("stage"), style: { setProperty: (key, value) => { set[key] = value; } } }, { scene: node("scene"), tools: node("tools"), time: node("time") });
  assert.deepEqual(rows, { root: ["stage", "time", "tools", "panel"], panel: ["scene"] });
  assert.equal(set["--bar"], "52px");
  wide.matches = false; turned();
  assert.deepEqual(rows, { root: ["stage", "time", "panel"], panel: ["scene", "tools"] });
});
