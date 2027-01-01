// Presentation-only checks: synthetic rectangles and temperatures, no device model.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { clearInspection, goTo, showInspection, tooltipPosition } from "../labs/joule-box/experience.js";
import { chart } from "../labs/joule-box/graph.js";

test("the tooltip stays within its stage and moves to the left when it must", () => {
  for (const [width, height] of [[260, 180], [320, 240], [600, 320], [1024, 600]]) {
    const tooltipWidth = Math.min(240, width - 12), tooltipHeight = 74;
    for (const x of [0, 6, width / 2, width - 6, width]) for (const y of [0, 20, height / 2, height - 10, height]) {
      const { left, top } = tooltipPosition({ width, height, x, y, tooltipWidth, tooltipHeight, canvasTop: 10, canvasBottom: height - 10 });
      assert.ok(left >= 6 && left + tooltipWidth <= width - 6);
      assert.ok(top >= 16 && top + tooltipHeight <= height - 16);
    }
  }
  assert.equal(tooltipPosition({ width: 500, height: 200, x: 440, y: 80, tooltipWidth: 100, tooltipHeight: 32 }).left, 322);
  assert.equal(tooltipPosition({ width: 500, height: 200, x: 10, y: 80, tooltipWidth: 100, tooltipHeight: 32 }).left, 28);
});

test("reading and picture jumps do not mutate the simulation or steal focus back", () => {
  const calls = [], element = { focus: (p) => calls.push(["focus", p]), scrollIntoView: (p) => calls.push(["scroll", p]) };
  goTo(element, "start"); goTo(element);
  assert.deepEqual(calls, [
    ["focus", { preventScroll: true }], ["scroll", { block: "start", inline: "nearest", behavior: "instant" }],
    ["focus", { preventScroll: true }], ["scroll", { block: "nearest", inline: "nearest", behavior: "instant" }],
  ]);
});

test("the learner sees current energy/entropy before the longer sensor lists, with keyboard help and jumps", () => {
  const read = name => readFileSync(new URL(`../labs/joule-box/${name}`, import.meta.url), "utf8");
  const html = read("page.html"), source = read("lab.js");
  assert.match(html, /id="box"[^>]*aria-describedby="box-help"/);
  for (const id of ["box-help", "jump-picture", "jump-readings", "back-picture", "energy-readings"]) {
    assert.equal([...html.matchAll(new RegExp(`id="${id}"`, "g"))].length, 1);
  }
  assert.ok(html.indexOf('id="count"') < html.indexOf('id="graph"'));
  assert.ok(html.indexOf('id="disorder"') < html.indexOf('id="graph"'));
  assert.match(source, /\["jump-picture", "back-picture"\].*goTo\(canvas\)/);
  assert.match(source, /goTo\(\$\("energy-readings"\), "start"\)/);
  const css = read("lab.css");
  assert.match(css, /max-width: min\(240px, calc\(100% - 12px\)\)/);
  assert.doesNotMatch(css, /font-size: 11\.5px/);
});

test("the generated lab copies the presentation helper and tracks it in its catalogue sources", () => {
  const build = readFileSync(new URL("../tools/joule-box.mjs", import.meta.url), "utf8");
  const site = readFileSync(new URL("../tools/site.mjs", import.meta.url), "utf8");
  assert.match(build, /"graph\.js", "experience\.js", "log\.js"/);
  assert.match(site, /"labs\/joule-box\/experience\.js"/);
});

test("a thermal-time plot scales its font and uses a short axis label when needed", () => {
  const oldStyle = globalThis.getComputedStyle, oldRatio = globalThis.devicePixelRatio;
  try {
    globalThis.devicePixelRatio = 1;
    const values = [{ t: 0, at: new Map([[1, { mean: 20, low: 19, high: 21 }]]) }, { t: 10, at: new Map([[1, { mean: 22, low: 21, high: 23 }]]) }];
    for (const [w, font, short] of [[150, 17, true], [300, 13, false], [440, 17, false]]) {
      globalThis.getComputedStyle = () => ({ fontSize: font + "px" });
      const texts = [], g = {
        font: "", measureText: s => ({ width: s.length * font * .58 }),
        fillText(s, x, y) { texts.push({ s, x, y, align: this.textAlign }); },
        setTransform() {}, clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, save() {}, restore() {}, rect() {}, clip() {}, arc() {}, fill() {}, closePath() {}, fillRect() {}, setLineDash() {},
      };
      const sheet = { clientWidth: w, clientHeight: 180, width: 0, height: 0, getContext: () => g };
      chart(sheet, values, [{ id: 1 }], { of: v => v, unit: "°C", least: 10 }, { ink: "#222", line: "#ddd", pens: ["#b34a00"] });
      assert.match(g.font, new RegExp(`^${font}px`));
      const axis = texts.at(-1);
      assert.equal(axis.s, short ? "20 s" : "20 s · thermal time");
      assert.ok(axis.x <= w && axis.x - g.measureText(axis.s).width >= 0);
    }
  } finally {
    if (oldStyle === undefined) delete globalThis.getComputedStyle; else globalThis.getComputedStyle = oldStyle;
    if (oldRatio === undefined) delete globalThis.devicePixelRatio; else globalThis.devicePixelRatio = oldRatio;
  }
});

test("a large inspection tooltip is not placed across the canvas edge or time bar", () => {
  const geometry = { width: 260, height: 150, x: 15, y: 80, canvasTop: 0, canvasBottom: 90 };
  assert.equal(tooltipPosition({ ...geometry, tooltipWidth: 250, tooltipHeight: 40 }), null);
  assert.equal(tooltipPosition({ ...geometry, tooltipWidth: 240, tooltipHeight: 100 }), null);
  const fit = tooltipPosition({ ...geometry, tooltipWidth: 240, tooltipHeight: 78 });
  assert.deepEqual(fit, { left: 6, top: 6 });
  // Measured sizes already include browser text scaling. A taller reading
  // at 130% could no longer fit a short landscape canvas.
  const measured = { ...geometry, tooltipWidth: 210, tooltipHeight: 64 };
  assert.ok(tooltipPosition(measured));
  assert.equal(tooltipPosition({ ...measured, tooltipWidth: 240, tooltipHeight: 84 }), null);
  assert.equal(tooltipPosition({ ...measured, height: 15, canvasBottom: 8 }), null);
});

test("an overheight inspection retains the complete words in the panel, not on the picture", () => {
  let width = 240, height = 100;
  const tip = { hidden: true, innerHTML: "", style: {},
    getBoundingClientRect: () => ({width, height}) };
  const fallback = {hidden: true}, reading = {innerHTML: ""};
  const geometry = { width: 260, height: 150, x: 15, y: 80, canvasTop: 0, canvasBottom: 90 };
  const words = "<b>Selected sample</b><span>Reading and units remain intact</span>";
  showInspection(tip, fallback, reading, words, geometry);
  assert.equal(tip.hidden, true);
  assert.equal(fallback.hidden, false);
  assert.equal(reading.innerHTML, words);
  // Leaving the picture to read or scroll to the fallback keeps it available.
  showInspection(tip, fallback, reading, "", geometry);
  assert.equal(tip.hidden, true);
  assert.equal(fallback.hidden, false);
  assert.equal(reading.innerHTML, words);
  height = 50;
  showInspection(tip, fallback, reading, words, geometry);
  assert.equal(tip.hidden, false);
  assert.equal(fallback.hidden, true);
  assert.equal(reading.innerHTML, "");
  height = 100;
  showInspection(tip, fallback, reading, words, geometry);
  clearInspection(tip, fallback, reading);
  assert.equal(tip.hidden, true);
  assert.equal(fallback.hidden, true);
  assert.equal(reading.innerHTML, "");
  const html = readFileSync(new URL("../labs/joule-box/page.html", import.meta.url), "utf8");
  const source = readFileSync(new URL("../labs/joule-box/lab.js", import.meta.url), "utf8");
  assert.match(html, /id="inspection-fallback" hidden/);
  assert.match(html, /id="inspection-reading"[^>]*aria-live="off"/);
  assert.match(source, /function shown\(\) \{\s*far.leave\(\);\s*clearInspection/);
});
