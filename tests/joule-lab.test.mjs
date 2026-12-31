// The page of the Joule Box, without a browser: its panel is the shared one, and undo gives back exactly what was there.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { changed } from "../js/lab-panel/take.mjs";
import { looks } from "../js/lab-panel/looks.js";
import { start } from "../js/joule-scenes.js";
import { ATM, gases, matter, WALL, WATER, LID, SHARDS } from "../js/joule-data.js";
import { colours, dressing, paint } from "../labs/joule-box/draw.js";
import { label } from "../labs/joule-box/graph.js";
import { Pace } from "../labs/joule-box/pace.js";
import { Steady } from "../labs/joule-box/steady.js";
import { LARGEST, POWERS, RUSHES, airAlong, heatAlong } from "../labs/joule-box/brush.js";
import { JouleBox } from "../js/joule-box.js";
import { wear, worn } from "../labs/joule-box/worn.js";
import { dressed } from "../tools/pages/parts.mjs";
import { fresh, linked, settings, settled } from "../labs/joule-box/settings.js";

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
  assert.equal(link(fresh(settled(set, { labels: "on" }))), "squares=many&labels=on");
  assert.deepEqual(["on", "off", ""].map((it) => link(settings(new URLSearchParams({ labels: it })))), ["labels=on", "", ""]);
  set = pile.pop();
  assert.deepEqual([set.squares, link(set)], [undefined, "load=2&edge=bath"]);
  assert.equal(link(settings(new URLSearchParams("heat=1e9&plate=x&load=-3&edge=up&squares=all"))), "heat=240&load=0");
  assert.throws(() => { "use strict"; set.squares = "few"; });
});

test("No function of the page is hidden by a number of the same name", () => { // nothing here runs the page, and one such name stopped it as soon as the pointer came over the box
  const code = readFileSync(new URL("../labs/joule-box/lab.js", import.meta.url), "utf8"), names = [...code.matchAll(/^(?:const (\w+) = \([^)]*\) =>|(?:async )?function (\w+))/gm)].map((it) => it[1] ?? it[2]);
  assert.ok(names.includes("draw") && names.includes("brushWidth"));
  const inside = code.split("\n").filter((line) => /^\s/.test(line)).flatMap((line) => [...line.matchAll(/\b(?:const|let) ([^;]*)/g)].flatMap(([, all]) => [...all.matchAll(/(?:^|, )(\w+)(?= =|,|$)/g)].map((it) => it[1])));
  assert.deepEqual(names.filter((it) => inside.includes(it)), []);
});

// Its front page had cards with the same name as the column of tools, and their rules squeezed the tools into half of it. After the same test in CMKit.
test("The site's own style sheets style no class of the panel or of the lab", () => {
  const bare = css => css.replace(/\/\*[\s\S]*?\*\//g, ''), named = text => [...text.matchAll(/\.([a-z][\w-]*)/g)].map(it => it[1]);
  const selectors = css => [...bare(css).matchAll(/([^{};]+)\{/g)].map(it => it[1].trim()).filter(it => it && !it.startsWith('@'));
  /** Each selector of a list by itself, and `:is(a, b) c` as `a c` and `b c`. */
  const each = text => {
    const open = /:(?:is|where)\(([^()]*)\)/.exec(text);
    if (open) return open[1].split(',').flatMap(one => each(text.slice(0, open.index) + one.trim() + text.slice(open.index + open[0].length)));
    return text.replace(/:not\([^()]*\)/g, '').split(',').map(it => it.trim());
  };
  const folder = fileURLToPath(new URL('../js/lab-panel', import.meta.url)), labs = [join(folder, '../../labs/joule-box')];
  const sources = [...readdirSync(folder).map(it => join(folder, it)), ...labs.flatMap(at => readdirSync(at).map(it => join(at, it)))].filter(it => /\.(js|css|html)$/.test(it)).map(it => readFileSync(it, 'utf8'));
  const own = new Set(sources.flatMap(text => [
    ...[...text.matchAll(/(?:className(?: =|:)|class=|classList\.\w+\()\s*["'`]([\w -]+)/g)].flatMap(it => it[1].split(' ')),
    ...(/^\s*(\/\*|<)/.test(text) ? selectors(/<style>([\s\S]*?)<\/style>/.exec(text)?.[1] ?? (text.startsWith('<') ? '' : text)).flatMap(named) : []),
  ]));
  for (const name of ['lab-bench', 'lab-tools', 'panel', 'stage', 'bar', 'play', 'which']) assert.ok(own.has(name), name);
  const pages = join(folder, '../../tools/pages'), found = [];
  for (const file of readdirSync(pages).filter(it => it.endsWith('.css'))) {
    for (const one of selectors(readFileSync(join(pages, file), 'utf8')).flatMap(each)) {
      const names = named(one).filter(it => it !== 'lab'); // the page's own name for the place where a lab stands
      if (names.length && !/#/.test(one) && names.every(it => own.has(it))) found.push(`${file}: ${one}`);
    }
  }
  assert.deepEqual(found, []);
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

test("The heat brush checks the initial temperature and accounts for a final stroke across the threshold", () => {
  const box = new JouleBox({ W: 20, H: 20, open: false }), i = box.at(10, 10), at = { x: 10.5, y: 10.5 };
  box.gas(i, box.air, 2590, box.outside(i));
  box.begin();
  const allowed = 50 * box.cap[i];
  heatAlong(box, at, at, 0.5, 1e9);
  const warmed = box.T[i];
  assert.ok(warmed > 2600 && warmed < 2650);
  assert.ok(Math.abs(box.energyCount().heat - allowed) < 1e-8);
  heatAlong(box, at, at, 0.5, 1e9);
  assert.equal(box.T[i], warmed, "the next stroke leaves the hot square alone");
  assert.ok(Math.abs(box.energyCount().error) < 1e-8);
});

test("The widest and strongest brush for heat and cold loses no energy and leaves nothing at 0 K, whatever the squares", () => {
  const most = Math.max(...POWERS);
  for (const fine of [1, 2, 3, 4]) for (const power of [most, -most]) {
    const { box, step } = start("melt", { W: 80, H: 72, fine, seed: 3 }), near = (k) => ({ x: (40 + 20 * Math.sin(k / 5)) * fine, y: (50 + 8 * Math.cos(k / 7)) * fine });
    for (let k = 0; k < 40; k++) { heatAlong(box, near(k), near(k + 1), LARGEST.heat * fine, power * box.pace * box.dt); step(); }
    const e = box.energyCount(), words = `${power} W on squares of 1/${fine} cm`, T = box.T.filter((_, i) => !box.out[i] && box.cap[i] > 0);
    assert.ok(Math.sign(e.heat) === Math.sign(power) && Math.abs(e.heat) > 1e5, `${words}: ${e.heat} J`);
    assert.ok(Math.abs(e.error) < 1e-9 * Math.abs(e.heat), `${words}: ${e.error} J of ${e.heat}`);
    assert.ok(T.every((it) => it > 40 && it < 2700), `${words}: ${T.reduce((a, b) => Math.min(a, b))} to ${T.reduce((a, b) => Math.max(a, b))} K`);
  }
});

test("Air that is let into a shut box warms it as filling a bottle does, and what is let out cools the rest without heat", () => {
  const shut = () => { const box = new JouleBox({ W: 20, H: 20, open: false }); box.begin(); return box; }, all = (box) => { let m = 0, pV = 0; for (let i = 0; i < box.N; i++) if (!box.out[i]) { m += box.gasMass(i); pV += box.P[i] * box.Vg[i]; } return { m, p: pV / (400 * box.V) }; };
  // Filling: dU = h₀ dm, so with one heat capacity p₂ − p₁ = γ R T₀ dm/V, and T₂ = T₀ p₂/(p₁ + (p₂ − p₁)/γ).
  let box = shut();
  const was = all(box), i = box.at(10, 10);
  let came = 0;
  for (let k = 0; k < 40; k++) for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) came += box.pump(box.at(x, y), ATM / 20);
  const full = all(box), T = box.T0 * full.p / (was.p + (full.p - was.p) / 1.4);
  assert.ok(Math.abs(full.p / (3 * ATM) - 1) < 0.005, `${full.p / ATM} atm`);
  assert.ok(Math.abs(box.T[i] / T - 1) < 0.01, `${box.T[i]} K against ${T}`);
  assert.ok(Math.abs(full.m - was.m - came) < 1e-12 && Math.abs(box.energyCount().error) < 1e-9);
  // Letting out: what stays has given its work to what went. With heat capacities that change with T, that is ∫ cᵥ dT/T = R ln(ρ/ρ₀), by Simpson here.
  const [r, c0, c1] = [0, 1, 2].map((n) => box.air.reduce((sum, a, k) => sum + a * [gases[k].r, gases[k].a, gases[k].b][n], 0));
  for (const part of [400, 40, 4]) { // a slow valve, a fast one, and the fastest brush
    box = shut();
    const kg = box.gasMass(i);
    let k = 0;
    for (; k < 40000 && box.P[i] > 0.0601 * ATM; k++) box.pump(i, box.P[i] * Math.expm1(-1 / part));
    assert.ok(Math.abs(k - part * Math.log(1 / 0.0601)) < 1 + 0.002 * k, `${k} steps, each to e^(−1/${part}) of the pressure`);
    const f = (T) => (c0 + c1 * T) / T, T = box.T[i], n = 400, h = (box.T0 - T) / n;
    let sum = f(T) + f(box.T0);
    for (let q = 1; q < n; q++) sum += (q % 2 ? 4 : 2) * f(T + q * h);
    const want = box.T0 * Math.exp(Math.log(box.gasMass(i) / kg) * r / (sum * h / 3 / Math.log(box.T0 / T)));
    assert.ok(Math.abs(T / want - 1) < 0.002, `${T} K against ${want}, in ${k} steps`);
    assert.ok(Math.abs(box.energyCount().error) < 1e-9);
  }
});

test("The widest and fastest brush for air loses nothing and leaves no vacuum, whatever the squares", () => {
  for (const [scene, fine] of [["quench", 1], ["moka", 1], ["melt", 2], ["empty", 3]]) for (const rush of [Math.max(...RUSHES), -Math.max(...RUSHES)]) {
    const { box, step } = start(scene, { W: 80, H: 80, fine, seed: 3 }), near = (k) => ({ x: (40 + 20 * Math.sin(k / 9)) * fine, y: (40 + 18 * Math.cos(k / 13)) * fine });
    box.walls("closed"); box.begin();
    const mass = () => { const { gas, solid } = box.masses(); return gas.reduce((sum, m, k) => sum + m + box.moles.vent[k], 0) + solid.reduce((a, b) => a + b, 0); }, had = mass();
    for (let k = 0; k < 60; k++) { airAlong(box, near(k), near(k + 1), LARGEST.air * fine, rush * box.dt); step(); }
    const e = box.energyCount(), words = `${scene}, ${rush / ATM} atm/s on squares of 1/${fine} cm`, air = Array.from({ length: box.N }, (_, i) => i).filter((i) => !box.out[i] && !box.mat[i]);
    assert.ok(Math.sign(e.hand) === Math.sign(rush), `${words}: ${e.hand} J`);
    assert.ok(Math.abs(e.error) < 1e-3, `${words}: ${e.error} J`);
    assert.ok(Math.abs(mass() - had) < 1e-10, `${words}: ${mass() - had} kg`);
    assert.ok(air.every((i) => box.P[i] > 0.005 * ATM && box.P[i] < 60 * ATM && box.T[i] > 50 && box.T[i] < 2700), `${words}: a square out of range`);
  }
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

test("The page's own rules for sections don't move the lab", () => {
  const css = readFileSync(new URL("../labs/joule-box/lab.css", import.meta.url), "utf8");
  assert.match(css, /^#lab \{[^}]*\bpadding: 0;/m); // base.css gives every section with an id 40 pixels of room, and the picture would stick out below the window
  const low = css.split("@media (pointer: fine) {"); // Academic has low rows, and never under a finger
  assert.equal(low.length, 2);
  assert.ok(!low[0].includes("academic") && low[1].includes("academic") && low[1].trimEnd().endsWith("}\n}"));
});

test("The six tools make complete rows in a narrow panel and allow enlarged labels to wrap", () => {
  const css = readFileSync(new URL("../labs/joule-box/lab.css", import.meta.url), "utf8");
  const columns = [...css.matchAll(/#lab \.panel #tools\s*\{[^}]*repeat\((\d+),/g)].map(m => Number(m[1]));
  assert.deepEqual(columns, [3, 6]);
  assert.match(css, /#lab \.tools button\s*\{[^}]*overflow-wrap: anywhere/);
});

test("The page says when the box is slower than the clock, and stops when it isn’t", () => {
  const pace = new Pace(), go = (seconds, rate, asked = 1) => { for (let t = 0; t < seconds; t += 1 / 50) pace.took(1 / 50, rate / 50, asked / 50); return pace.words; };
  assert.equal(go(0.5, 0.1), "", "the first steps are always slow");
  assert.equal(go(5, 0.31), "Runs at 0.3× real time");
  assert.equal(go(9, 0.001), "Running below 0.01× real time");
  assert.equal(go(8, 0.04), "Runs at 0.04× real time");
  assert.equal(go(9, 0.93), "Runs at 0.9× real time", "it doesn’t come and go at the edge");
  assert.equal(go(9, 1), "");
  assert.equal(go(9, 0.95), "");
  assert.equal(go(9, 0.25, 0.25), "", "slow motion was asked for");
  assert.equal(go(9, 1.3, 2), "Runs at 1.3×, not 2×");
  pace.anew();
  assert.equal(pace.words, "");
});

test("Labels at the sensors stay on the picture and off each other", () => {
  const c = { canvas: { width: 400, height: 200 }, measureText: (words) => ({ width: 8 * words.length }), fillRect() {}, fillText() {} }, places = [[20, 100], [30, 100], [40, 104], [395, 100], [390, 3], [200, 199], [205, 190]], taken = [];
  for (const [x, y] of places) taken.push(label(c, "1.234 atm", 0, x, y, 1, true, taken));
  for (const a of taken) {
    assert.ok(a.left >= 0 && a.top >= 0 && a.left + a.w <= 400 && a.top + a.h <= 200);
    for (const b of taken) assert.ok(a === b || a.left >= b.left + b.w || b.left >= a.left + a.w || a.top >= b.top + b.h || b.top >= a.top + a.h);
  }
});

test("A sensor shows the mean of the last steps, and nothing from before a hand changed the box", () => {
  const steady = new Steady(), at = { id: 1, x: 3, y: 4 }, sees = (touched, x = 3) => steady.of({ ...at, x }, touched, () => "now");
  const step = (value, before, after = before, x = 3) => { steady.begin(before); steady.take([{ ...at, x, value }], after); };
  assert.equal(sees(0), "now", "nothing read yet");
  step(1, 0); step(2, 0); step(null, 0);
  assert.equal(sees(0), "now");
  steady.show();
  assert.equal(sees(0), 1.5);
  steady.show(); steady.show();
  assert.equal(sees(0), 1.5, "the box stands still");
  step(5, 0); // a step, then the box is paused and heated by hand before the next look
  steady.show();
  assert.equal(sees(1), "now");
  steady.show();
  assert.equal(sees(1), "now");
  step(6, 1);
  assert.equal(sees(1), "now", "a step on, the mean from before the hand is not back");
  steady.show();
  assert.equal(sees(1), 6);
  step(100, 1); step(8, 2); step(10, 2); steady.show(); // a hand in the middle of the window
  assert.equal(sees(2), 9);
  step(1, 2, 7); step(3, 7, 12); steady.show(); // the plate changes the box in every step, and is no hand
  assert.equal(sees(12), 2);
  assert.equal(sees(12, 9), "now", "it was moved");
  step(1, 12); step(8, 12, 12, 9); steady.show();
  assert.equal(sees(12, 9), 8, "from its new place alone");
  steady.anew();
  assert.equal(sees(12, 9), "now");
});

test("A link carries the page's style and colours, and leaves the visitor's own choice alone", () => {
  // The scripts at the head of the page, in the page's order, with as much of a browser as they ask for.
  const script = [/<script>([\s\S]*?)<\/script>/.exec(dressed("qmkit-theme"))[1], `(${wear})();`].join("\n");
  const visit = (search, kept = {}, light = false) => {
    const root = { dataset: {} }, on = { document: {}, window: {}, device: {} }, told = [], page = { location: { search, href: `https://kit.test/lab/joule-box/${search}` } };
    const hear = (where) => (type, does) => (on[where][type] ??= []).push(does), device = { matches: light, addEventListener: hear("device") };
    const all = {
      document: { documentElement: root, querySelector: () => root, addEventListener: hear("document") }, location: page.location, matchMedia: () => device, addEventListener: hear("window"),
      dispatchEvent: (it) => told.push(it.detail), history: { state: null, replaceState: (_, __, url) => { page.location.href = String(url); page.location.search = new URL(url).search; } },
      localStorage: { getItem: (key) => kept[key] ?? null, setItem: (key, value) => { kept[key] = value; } },
    };
    all.globalThis = all;
    new Function(...Object.keys(all), script)(...Object.values(all));
    return { root, kept, page, told, fire: (where, type, event = {}) => on[where][type].forEach((does) => does(event)), pick: (name, value) => on.document.change.forEach((does) => does({ target: { name, value } })) };
  };
  const wears = ({ root: { dataset: it } }) => [it.look, it.colours, it.theme], link = ({ root: { dataset: it } }) => new URLSearchParams({ ...(it.look === "academic" ? { look: "academic" } : {}), ...worn(it) }).toString(); // the panel writes the style

  const sender = visit("");
  assert.deepEqual([wears(sender), link(sender)], [["modern", "system", "dark"], ""], "nothing to say for a page as anybody finds it");
  sender.pick("look", "academic");
  assert.equal(link(sender), "look=academic");
  sender.pick("colours", "light");
  assert.equal(link(sender), "look=academic&colours=light");

  const kept = { "physics-kits-look": "modern", "qmkit-theme": "dark" }, before = { ...kept }, guest = visit(`?scene=moka&${link(sender)}`, kept);
  assert.deepEqual(wears(guest), ["academic", "light", "light"]);
  assert.equal(link(guest), link(sender), "and it can be passed on");
  // The device turns dark, another tab changes something, the page comes back: the link still counts here.
  for (const [where, type] of [["device", "change"], ["window", "storage"], ["window", "pageshow"]]) {
    guest.fire(where, type, { persisted: true });
    assert.deepEqual(wears(guest), ["academic", "light", "light"], type);
  }
  assert.deepEqual(kept, before, "what the visitor chose is as it was");
  assert.deepEqual(wears(visit("", kept)), ["modern", "dark", "dark"], "and counts on the next page");

  guest.pick("colours", "dark");
  assert.deepEqual([wears(guest), guest.page.location.search], [["academic", "dark", "dark"], "?scene=moka&look=academic"], "a choice in the menu counts from then on");
  guest.fire("window", "storage");
  assert.deepEqual(wears(guest), ["academic", "dark", "dark"]);
  const copied = visit("?scene=moka");
  copied.pick("colours", "light"); copied.pick("look", "academic");
  copied.page.location.href += `&${link(copied)}`; // where the clipboard says no, the bar puts the link in the address
  copied.pick("colours", "dark"); copied.pick("look", "modern");
  assert.equal(copied.page.location.search, "?scene=moka", "a reload doesn't bring the old choice back");
  assert.deepEqual(wears(visit("?colours=mauve&look=none", { "qmkit-theme": "light" })), ["modern", "light", "light"], "nonsense is passed over");
});
