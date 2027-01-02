// The hosted site: tools/site.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { labs } from "../labs/models.js";
import { about, known } from "../tools/pages/parts.mjs";
import { held } from "../tools/pages/kept.mjs";
import { changed } from "../tools/pages/take.mjs";
import { COURSES } from "../tools/courses.mjs";
import * as joule from "../tools/joule-box.mjs";
import { reading, write } from "../tools/site.mjs";

const out = mkdtempSync(join(tmpdir(), "thermokit-site-"));
process.on("exit", () => rmSync(out, { recursive: true, force: true }));
write(out);
const read = (name) => readFileSync(join(out, name), "utf8");
const front = read("index.html"), app = read("lab/index.html");

test("the front page has every lab once, with a picture in both styles", () => {
  const names = [...front.matchAll(/<li data-name="([^"]+)"/g)].map((it) => it[1]);
  assert.deepEqual([...names].sort(), [...labs.map((lab) => lab.name), joule.NAME].sort());
  assert.deepEqual([...known("ThermoKit")].sort(), [...names].sort(), "every lab has its area, level, tags and related labs, in kit.json");
  for (const { name, title } of [...labs, { name: joule.NAME, title: joule.TITLE }]) assert.equal(about("ThermoKit", name).title, title, "a lab has the same title in kit.json as in its own code");
  for (const name of names) {
    if (name === joule.NAME) continue; // has a page of its own, below
    assert.ok(front.includes(`href="lab/#${name}"`), name);
    for (const theme of ["dark", "light"]) {
      const svg = read(`pictures/${name}-${theme}.svg`);
      assert.ok(front.includes(`src="pictures/${name}-${theme}.svg"`), name);
      assert.doesNotMatch(svg, /<text|<title|NaN|undefined/, name);
      const open = [];
      for (const [tag, close, what, more, single] of svg.matchAll(/<(\/?)([\w:]+)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g)) {
        if (close) assert.equal(open.pop(), what, name);
        else if (!single) open.push(what);
        const keys = [...more.matchAll(/([\w:-]+)="/g)].map((it) => it[1]);
        assert.equal(new Set(keys).size, keys.length, `${name}: ${tag}`);
      }
      assert.deepEqual(open, [], name);
    }
  }
  assert.equal(readdirSync(join(out, "pictures")).length, 4 * names.length, "two stills and two clips for each");
});

test("every picture on the front page moves, and only while it is seen", () => {
  for (const name of [...labs.map((lab) => lab.name), joule.NAME]) for (const theme of ["dark", "light"]) {
    const [clip] = new RegExp(`<video class="when-${theme}" src="pictures/${name}-${theme}\\.mp4"[^>]*>`).exec(front) ?? [];
    assert.ok(clip, `${name}: no clip, ${theme}`);
    for (const word of ["muted", "loop", "playsinline", 'preload="none"', 'aria-hidden="true"']) assert.ok(clip.includes(word), `${name}: ${word}`);
    assert.equal(readFileSync(join(out, `pictures/${name}-${theme}.mp4`)).toString("latin1", 4, 8), "ftyp", name);
  }
  assert.doesNotMatch(app, /<video/, "the labs' own pages have stills for related labs");

  // tools/cards.js, with a stand-in for the browser.
  const play = (matches) => {
    const less = { dataset: { motion: matches ? "less" : "usual" } };
    const clip = { on: false, classList: { add() {} }, addEventListener() {}, play() { this.on = true; return Promise.resolve(); }, pause() { this.on = false; } };
    const button = { hidden: true, addEventListener: (_, press) => { button.press = press; } };
    let see;
    new Function("document", "addEventListener", "IntersectionObserver", readFileSync(new URL("../tools/cards.js", import.meta.url), "utf8"))(
      { documentElement: less, querySelector: () => button, querySelectorAll: () => [clip] }, (what, heard) => { assert.equal(what, "physics-kits-motion"); less.heard = heard; }, class { constructor(f) { see = (isIntersecting) => f([{ target: clip, isIntersecting }]); } observe() {} });
    return { clip, button, see, less };
  };
  const usual = play(false);
  assert.equal(usual.clip.on, false, "nothing is fetched before it is on the screen");
  usual.see(true); assert.equal(usual.clip.on, true);
  usual.see(false); assert.equal(usual.clip.on, false);
  usual.see(true); usual.button.press(); assert.equal(usual.clip.on, false);
  assert.deepEqual([usual.button.hidden, usual.button.textContent], [false, "Play the pictures"]);
  const later = play(false);
  later.see(true); later.less.dataset.motion = "less"; later.less.heard();
  assert.deepEqual([later.clip.on, later.button.textContent], [false, "Play the pictures"], "asked for less motion while the page is open");
  const less = play(true);
  less.see(true); assert.equal(less.clip.on, false, "someone who asked for less motion gets the stills");
  less.button.press(); assert.equal(less.clip.on, true, "and can still play them");
});

test("a course's link finds its labs, and nothing on the page speaks of it", () => {
  assert.deepEqual(Object.keys(COURSES), ["course_thermo"]);
  for (const [label, names] of Object.entries(COURSES)) {
    const found = [...front.matchAll(/<li data-name="([^"]+)"[^>]* data-labels="([^"]*)"/g)].filter(([, , its]) => its.split(" ").includes(label.toLowerCase())).map(([, name]) => name);
    assert.deepEqual(found.sort(), [...names].sort(), `${label}: every lab in it is on the page, once`);
  }
  const shown = front.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, "").replace(/ data-labels="[^"]*"/g, "");
  assert.doesNotMatch(shown, /course_/i);
});

test("an old address of a lab goes on to it with its settings", () => {
  const [, script, names] = /<script>\((function forward[\s\S]*?)\)\((\[.*?\])\);<\/script>/.exec(front);
  const lands = (hash, search = "") => {
    let to = null;
    new Function("location", `(${script})(${names})`)({ hash, search, replace: (url) => { to = url; } });
    return to;
  };
  assert.equal(lands(""), null);
  assert.equal(lands("#labs"), null);
  assert.equal(lands("", "?filter=game"), null);
  for (const { name } of labs) assert.equal(lands(`#${name}`), `lab/#${name}`);
  assert.equal(lands("#carnot?hot=600&cold=300&plot=ts&embed=1"), "lab/#carnot?hot=600&cold=300&plot=ts&embed=1");
});

test("each lab also has the address that labs have in the other kits, lab/<name>/, with its settings", () => {
  for (const { name } of labs) {
    const html = read(`lab/${name}/index.html`), [, script] = /<script>([\s\S]*?)<\/script>/.exec(html);
    const lands = (search) => {
      let to = null;
      new Function("location", script)({ search, hash: "", replace: (url) => { to = url; } });
      return to;
    };
    assert.equal(lands(""), `../#${name}`);
    assert.equal(lands("?hot=600&plot=ts"), `../#${name}?hot=600&plot=ts`);
    assert.ok(html.includes(`<a href="../#${name}">`), "a link for a browser without scripts");
  }
});

test("the labs are the offline file with one way back, and related labs for each", () => {
  const offline = readFileSync(new URL("../dist/index.html", import.meta.url), "utf8");
  assert.equal(app.split('id="gallery-open" href="../"').length, 2);
  assert.doesNotMatch(app, /<button[^>]*id="gallery-open"/);
  // The bar is the one of every kit, with ThermoKit's list of labs and its menus before the tools.
  const [, bar] = /<header id="lab-bar"[^>]*>([\s\S]*?)<\/header>/.exec(app);
  const places = ['class="all"', 'class="own"', 'id="lab-picker"', 'id="guide"', 'id="view-options"', 'id="export-options"', 'class="tool link"', 'class="tool side"', 'class="tool full"', 'class="look"'].map((it) => bar.indexOf(it));
  assert.ok(!places.includes(-1));
  assert.deepEqual(places, [...places].sort((a, b) => a - b));
  // The whole of its script is there as it was tested.
  const code = offline.slice(offline.lastIndexOf("<script>"));
  assert.ok(app.endsWith(code));
  for (const { name } of labs) {
    const its = new RegExp(`<template data-of="${name}">([\\s\\S]*?)</template>`).exec(app);
    assert.ok(its, name);
    for (const [, to] of its[1].matchAll(/href="#([^"]+)"/g)) assert.ok(labs.some((lab) => lab.name === to), `${name} → ${to}`);
    for (const [, to] of its[1].matchAll(/class="card" href="([^"#]+)"/g)) assert.ok(existsSync(join(out, "lab", to, "index.html")), `${name} → ${to}`);
    for (const [, src] of its[1].matchAll(/src="\.\.\/([^"]+)"/g)) assert.ok(existsSync(join(out, src)), src);
  }
});

test("every lab leads to a part of the documentation that is there, and to a theorem", () => {
  const slugs = (file) => [...readFileSync(new URL(`../${file}`, import.meta.url), "utf8").matchAll(/^#+ (.*)$/gm)].map(([, text]) => text.toLowerCase().replace(/[^\p{L}\p{N}_\- ]/gu, "").replaceAll(" ", "-"));
  for (const { name } of [...labs, { name: joule.NAME }]) {
    const { docs, lean } = reading(name);
    const [, file, heading] = /\/blob\/main\/(.+?)#(.+)$/.exec(docs.to);
    assert.ok(slugs(file).includes(heading), `${file} has no heading for #${heading}`);
    assert.ok(lean.length && lean.every(({ to }) => /\.lean#L\d+$/.test(to)), name);
    if (name === joule.NAME) { assert.ok(read(`lab/${name}/index.html`).includes(docs.to)); continue; }
    const [, its] = new RegExp(`<template data-of="${name}">([\\s\\S]*?)</template>`).exec(app);
    assert.equal(its.split('class="read').length, 3, `${name}: the documentation in the bar, and what there is to read in words`);
    assert.ok(its.includes(`href="${lean[0].to}"`), `${name}: what Lean has proved is under the lab`);
  }
});

test("the Joule Box has a page of its own, with all that it needs, and its old kind of address leads there", () => {
  assert.ok(front.includes(`href="lab/${joule.NAME}/"`));
  for (const theme of ["dark", "light"]) assert.ok(front.includes(`src="pictures/${joule.NAME}-${theme}.webp"`));
  const home = join(out, "lab", joule.NAME), page = read(`lab/${joule.NAME}/index.html`);
  for (const [, to] of page.matchAll(/(?:src|href)="(\.\.?\/[^"#]*)/g)) assert.ok(existsSync(join(home, to.replace(/\/$/, "/index.html"))), to);
  const [, start, mark] = /<script type="module" src="(lab\.js)(\?v=[0-9a-f]{10})">/.exec(page);
  const seen = new Set(), follow = (file) => { // every module that the page loads, and what those load
    if (seen.has(file)) return;
    seen.add(file);
    assert.ok(existsSync(file), file);
    for (const [, to] of readFileSync(file, "utf8").matchAll(/(?:^(?:import|export) .*? from |new URL\()["'](\.[^"']+)["']/gm)) {
      assert.ok(to.endsWith(`.js${mark}`), `${file} asks for ${to} without the mark, so a browser could put an old copy of it beside the new files`);
      follow(join(file, "..", to.slice(0, -mark.length)));
    }
  };
  follow(join(home, start));
  assert.ok(seen.has(join(home, "worker.js")));
  assert.ok(seen.size >= 9);
  const [, code] = /<script>\((function onward[\s\S]*?)\)\("joule-box"\);/.exec(app);
  const lands = (hash, search = "") => {
    let to = null;
    new Function("location", "addEventListener", `(${code})("joule-box")`)({ hash, search, replace: (url) => { to = url; } }, () => {});
    return to;
  };
  assert.equal(lands("#joule-box"), "joule-box/");
  assert.equal(lands("#joule-box?scene=kettle"), "joule-box/?scene=kettle");
  assert.equal(lands("#carnot"), null);
});

test("the film beside the name is there, with its still and the page that it leads to", () => {
  const [film] = /<figure id="intro">[\s\S]*?<\/figure>/.exec(front);
  for (const [, to] of film.matchAll(/(?:src|poster|href)="([^"]+)"/g)) assert.ok(existsSync(join(out, to.replace(/\/$/, "/index.html"))), to);
  assert.match(film, /preload="none"/);
});

test("the shared pages are as they were taken", () => assert.deepEqual(changed(), []));

test("a visitor fetches each picture and clip once: the worker gives it again without the network, a clip in ranges too", async () => {
  const site = mkdtempSync(join(tmpdir(), "thermokit-held-"));
  try {
    execFileSync(process.execPath, [fileURLToPath(new URL("../tools/site.mjs", import.meta.url)), site], { stdio: "ignore" }); // as the workflow builds it
    const { all, wrong } = await held(site);
    assert.ok(all.filter((it) => it.startsWith("pictures/")).length >= 2 * labs.length && all.some((it) => it.includes(".mp4?c=")), `${all.length} files`);
    assert.deepEqual(wrong, []);
  } finally { rmSync(site, { recursive: true, force: true }); }
});
