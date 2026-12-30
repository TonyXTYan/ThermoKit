// The Joule Box's page: the picture, the tools and the readings round js/joule-box.js.
import { gallery } from "../../js/lab-panel/gallery.js";
import { looks } from "../../js/lab-panel/looks.js";
import { labPanel } from "../../js/lab-panel/panel.js";
import { fitBox, groups, scenes, start } from "../../js/joule-scenes.js";
import { matter, gases, WALL, WATER, SAND, STONE, COPPER, IRON, LEAD, GLASS, NITROGEN, DRYICE, ETHANOL, WOOD, COAL, H2, PLATE, ATM } from "../../js/joule-data.js";
import { dressing, halo, paint, swatch } from "./draw.js";
import { SQUARES, fresh, linked, settings, settled } from "./settings.js";

const $ = (id) => document.getElementById(id);
const canvas = $("box"), ctx = canvas.getContext("2d"), graph = $("graph");
const RATES = [1, 3, 10, 15, 20, 30, 60, 120, 240];
const PENS = ["#ff9b5c", "#5cc8f2", "#a6d96a", "#e58fd0"], PENS_LIGHT = ["#b34a00", "#0b6a9c", "#3f7300", "#97307d"];
const K = 273.15;

const INKS = [
  ["sand", "Sand", SAND, 20], ["water", "Water", WATER, 20, true], ["ice", "Ice", WATER, -15], ["stone", "Stone", STONE, 20], ["lava", "Lava", STONE, 1200, true],
  ["copper", "Copper", COPPER, 20], ["iron", "Iron", IRON, 20], ["hotiron", "Red-hot iron", IRON, 1000], ["lead", "Lead", LEAD, 20], ["glass", "Glass", GLASS, 20],
  ["nitrogen", "Nitrogen", NITROGEN, 77 - K, true], ["dryice", "Dry ice", DRYICE, -79], ["ethanol", "Spirit", ETHANOL, 20, true], ["wood", "Wood", WOOD, 20], ["coal", "Charcoal", COAL, 20], ["embers", "Embers", COAL, 850], ["hydrogen", "Hydrogen", 0, 20],
  ["plate", "Hot plate", PLATE, 20], ["wall", "Wall", WALL, 20], ["air", "Air", 0, 20],
];
const TOOLS = [["heat", "Heat", "#ff7a45"], ["cool", "Cool", "#58b7f0"], ["probe", "Measure", "#ff9b5c"]];

const asked = new URLSearchParams(location.search);
let name = scenes.some((it) => it.name === asked.get("scene")) ? asked.get("scene") : scenes[0].name;
/** What was chosen by hand in place of the scene's own. It holds until another scene comes. */
let set = settings(asked);
let look = "", ink = "heat", size = 4, playing = true, run, probes = [], trace = [], every = 4, pointer = null, drawing = false, changed = false, past = [];
let panel, shape = "", place = { z: 1, x: 0, y: 0 }, picture, pixels, glowing, glowPixels, soft, backdrop = null, owed = 0, before = 0;

/** The look of the picture. What glows is shown in a dark room, whatever the page. */
const light = () => document.documentElement.dataset.theme === "light" && !run?.scene.dim;
const theme = () => looks[panel.style][light() ? "light" : "dark"];

// --- numbers --------------------------------------------------------------------------------------------------------

const minus = (s) => s.replace("-", "−");
const celsius = (T) => minus(`${(T - K).toFixed(Math.abs(T - K) < 100 ? 1 : 0)} °C`);
function joules(E) {
  const a = Math.abs(E), [d, u] = a >= 1e6 ? [1e6, "MJ"] : a >= 1e3 ? [1e3, "kJ"] : [1, "J"];
  return minus(`${(E / d).toFixed(a >= 1e3 || a < 1e-3 ? 2 : 1)} ${u}`).replace("−0.00 J", "0 J").replace(/^0\.00 J$/, "0 J");
}
function grams(m) { const g = m * 1000; return g >= 1 ? `${g.toFixed(g < 100 ? 1 : 0)} g` : `${(g * 1000).toFixed(g < 0.1 ? 1 : 0)} mg`; }

function describe(i) {
  const { box } = run, kind = box.mat[i], T = box.T[i];
  if (box.out[i]) return "";
  if (kind === WALL) return "<b>Wall</b><span>lets no heat through</span>";
  const gas = [];
  const p = box.P[i];
  if (box.Vg[i] > 0) {
    const n = box.kinds.map((k) => [k, box.g[k][i] / gases[k].M]), all = n.reduce((s, [, m]) => s + m, 0) || 1;
    for (const [k, m] of n.sort((a, b) => b[1] - a[1])) if (m / all > 0.005) gas.push(`${gases[k].words.toLowerCase()} ${(100 * m / all).toFixed(0)}%`);
  }
  if (!kind) return `<b>${celsius(T)}</b>${gas.join(", ")}<br><span>${(p / ATM).toFixed(2)} atm, ${grams(box.gasMass(i) + box.fog[i])}${box.fog[i] > 1e-9 ? `, mist ${grams(box.fog[i])}` : ""}</span>`;
  const it = matter[kind], X = box.X[i], solid = it.ice ?? it.words, melt = it.melt ?? (kind === WATER ? "Water" : it.solid ? `Molten ${it.words.toLowerCase()}` : it.words);
  const words = !it.liquid || X === 0 ? solid : X >= 1 ? (box.vit[i] && !box.wet[i] ? "Glass, from sand" : melt) : `${solid}, ${(100 * X).toFixed(0)}% melted`;
  return `<b>${celsius(T)}</b>${words}<br><span>${grams(box.m[i])}${gas.length && !box.wet[i] ? `, with air at ${(p / ATM).toFixed(2)} atm` : ""}</span>`;
}

// --- a scene ---------------------------------------------------------------------------------------------------------

/** Another box: the scene `next` with the settings `to`. The one that was here goes on the pile first, with the settings that it had. */
function open(next = name, to = set, anew = false) {
  if (run && (changed || run.box.steps > 0)) remember(false);
  if (anew) look = "";
  name = next; set = to;
  const scene = scenes.find((it) => it.name === name);
  run = start(name, { ...wanted(), seed: 1 + Math.floor(Math.random() * 1e9), ...(set.heat ? { heatRate: set.heat } : {}) });
  const { box } = run;
  if (set.plate !== undefined) box.platePower = set.plate;
  if (set.load !== undefined) weigh();
  if (set.edge) box.walls(set.edge);
  box.begin();
  probes = (run.probes.length ? run.probes : [[run.box.w >> 1, 10]]).map(([x, y]) => [x, run.box.h - 1 - y]); // counted from the floor
  trace = []; every = 4;
  look = look || scene.look || "matter";
  changed = false;
  shown();
}
function weigh() {
  const { box, scene } = run;
  for (const lid of box.lids) box.loadLid(lid, Math.max(set.load * ATM, 100));
  if (scene.name === "weight") run.foreseen = scene.foresee(box);
}
/** What the page has to do when another box comes in. */
function shown() {
  const { box, scene } = run;
  name = scene.name;
  picture = new Sheet(box.w, box.h); pixels = picture.ctx.createImageData(box.w, box.h);
  glowing = new Sheet(box.w, box.h); glowPixels = glowing.ctx.createImageData(box.w, box.h);
  soft = [2, 4, 8, 16].map((n) => new Sheet(box.w / n, box.h / n));
  backdrop = null;
  since = null;
  panel.called(scene.title);
  $("try").textContent = scene.try;
  $("view").value = look;
  $("rate").value = RATES.indexOf(RATES.reduce((a, b) => (Math.abs(b - box.heatRate) < Math.abs(a - box.heatRate) ? b : a)));
  const small = Math.abs(box.platePower) > 0 && Math.abs(box.platePower) < 500; // heaters in gas need watts, a plate needs kilowatts
  Object.assign($("plate"), small ? { min: -100, max: 200, step: 10 } : { min: -4000, max: 20000, step: 500 });
  $("plate").value = box.platePower;
  $("walls").value = box.bath ? "bath" : box.open ? "open" : "closed";
  $("squares").value = set.squares;
  $("load").value = (box.lids[0]?.load ?? 0) / ATM;
  panel.buttons.undo.disabled = !past.length;
  tell(); sample(); fits(); draw(); read();
}
/** The box as it is goes on the pile that Undo takes from: only a hold on it when another takes its place, and a copy before a stroke. */
function remember(copy) {
  past.push({ run, probes, trace: copy ? [...trace] : trace, every, changed, look, set, foreseen: run.foreseen, saved: copy ? run.box.save() : null, taps: run.taps.map((it) => it.left) });
  if (past.length > 12) past.shift();
  panel.buttons.undo.disabled = false;
}
function undo() {
  const it = past.pop();
  if (!it) return;
  ({ run, probes, trace, every, changed, look, set } = it);
  run.foreseen = it.foreseen;
  if (it.saved) run.box.load(it.saved);
  run.taps.forEach((tap, n) => { tap.left = it.taps[n]; });
  shown();
}

// --- the shape of the box ---------------------------------------------------------------------------------------------

/** How many squares suit the canvas. Each is 1 cm, whatever it looks like, so another shape is another box and not a stretched one. */
const wanted = () => fitBox(...panel.size, SQUARES[set.squares]);
const suits = () => { const { W, H } = wanted(), { box } = run; return Math.abs(W - box.w) <= 3 && Math.abs(H - box.h) <= 3; };
/** The canvas has another size. A box that nobody has touched starts over in the new shape. Otherwise it stays, and there is a button. */
function resized() {
  if (!panel) return;
  if (!run) { shape = panel.link().canvas; open(); return; }
  const now = panel.link().canvas, chosen = now !== shape;
  shape = now;
  if (!suits() && (chosen || (!changed && run.box.steps < 240))) { open(); if (past.length) say("Started over in the new shape. Undo brings the old one back."); }
  else { fits(); draw(); plot(); }
}
function fits() {
  const { box } = run;
  $("shape").textContent = `${box.w} × ${box.h} squares of 1 cm`;
  $("refit").hidden = suits();
}
class Sheet { constructor(w, h) { this.canvas = Object.assign(document.createElement("canvas"), { width: w, height: h }); this.ctx = this.canvas.getContext("2d"); } }

function clock() { const { pace, heatRate } = run.box; $("rate-now").textContent = `${heatRate}×${pace < 0.9 * heatRate ? `, now ${Math.round(pace)}×` : ""}`; }
function tell() {
  const { box } = run;
  clock();
  $("size-now").textContent = `${size} cm`;
  $("plate-now").textContent = Math.abs(box.platePower) < 500 && $("plate").max < 500 ? `${minus(String(box.platePower))} W` : `${minus(String(box.platePower / 1000))} kW`;
  $("load-now").textContent = `${((box.lids[0]?.load ?? 0) / ATM).toFixed(2)} atm`;
  $("foreseen").textContent = run.foreseen ? `${run.foreseen.words} ${run.foreseen.to ? `${(run.foreseen.T - K).toFixed(0)} to ${celsius(run.foreseen.to).replace(/\.\d/, "")}` : celsius(run.foreseen.T)}, worked out beforehand.` : "";
  $("for-lid").hidden = !box.lids.length;
  $("clocks").textContent = box.heatRate > 1 ? `Heat runs up to ${box.heatRate} times faster than falling, or you would wait an hour for a kettle this deep. Where a lot boils at once it slows down, so that the steam doesn’t rush out faster than it would.` : "Heat and falling run on the same clock.";
  let has = ink === "plate" || box.heaters.length > 0;
  if (!has) for (let i = 0; i < box.N; i++) if (box.mat[i] === PLATE) { has = true; break; }
  $("for-plate").hidden = !has;
}

// --- drawing by hand ------------------------------------------------------------------------------------------------

function square(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / panel.zoom - place.x) / place.z, y: ((e.clientY - r.top) / panel.zoom - place.y) / place.z };
}
function stroke(a, b) {
  const { box } = run, n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, size / 3)));
  for (let s = 1; s <= n; s++) dab(a.x + (b.x - a.x) * s / n, a.y + (b.y - a.y) * s / n);
  box.refresh();
  changed = true;
}
function dab(cx, cy) {
  const { box } = run, r = size / 2, it = INKS.find(([id]) => id === ink);
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    if (x < 0 || y < 0 || x >= box.w || y >= box.h || (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > r * r + 0.1) continue;
    const i = box.at(x, y);
    if (!it) continue;
    const [, , kind, t, melted] = it;
    if (ink === "hydrogen") { if (!box.mat[i]) box.gas(i, { [H2]: 1 }); continue; }
    if (kind && box.mat[i] === kind && (box.wet[i] > 0) === !!melted) continue;
    if (kind && melted !== undefined && box.mat[i] && !melted) continue;
    if (!kind && !box.mat[i] && !box.g[H2][i]) continue;
    if (kind && kind !== WALL && melted && box.mat[i]) continue; // a liquid is poured into gas alone
    box.put(i, kind, t + K);
  }
}
/**
 * The heat gun: 3 kW, on the clock of heat, over the squares under the brush, shared out along the way that it has come since the last time.
 * On a very fast clock it gives less: no square changes by more than about 50 K at once.
 * While the box stands still, each move of the hand gives a sixtieth of a second of it.
 */
let heated = null;
function blast(dt) {
  if (!drawing || !pointer || (ink !== "heat" && ink !== "cool")) return;
  const a = heated ?? pointer, n = Math.max(1, Math.ceil(Math.hypot(pointer.x - a.x, pointer.y - a.y) / Math.max(1, size / 3)));
  for (let s = 1; s <= n; s++) warm(a.x + (pointer.x - a.x) * s / n, a.y + (pointer.y - a.y) * s / n, dt / n);
  heated = pointer;
}
function warm(cx, cy, dt) {
  const { box } = run, r = Math.max(size / 2, 1), under = [];
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++)
    if (x >= 0 && y >= 0 && x < box.w && y < box.h && (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r + 0.1 && box.mat[box.at(x, y)] !== WALL) under.push(box.at(x, y));
  const solid = under.filter((i) => box.mat[i]), to = solid.length ? solid : under;
  for (const i of to) if (ink === "heat" ? box.T[i] < 2600 : box.T[i] > 60) box.warm(i, (ink === "heat" ? 1 : -1) * Math.min(3000 * box.pace * dt / (solid.length ? to.length : to.length * 40), 50 * box.cap[i]));
}

/** The brush goes down at a place, moves with or without drawing, and comes up. A finger, a mouse and the keys all do it through these, and only what put it down lifts it: `drawing` is "hand" or "keys". */
function down(at, by) {
  if (drawing) return;
  drawing = by;
  pointer = at; heated = null;
  if (ink === "probe") move(true);
  else { remember(true); stroke(pointer, pointer); if (!playing) blast(1 / 60); }
  draw();
  if (!playing) read();
}
function along(to) {
  if (drawing) { if (ink === "probe") { pointer = to; move(false); } else if (ink !== "heat" && ink !== "cool") stroke(pointer, to); }
  pointer = to;
  if (!playing) { blast(1 / 60); draw(); read(); }
}
function up(by) { if (drawing !== by) return; drawing = false; tell(); }
canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  canvas.focus({ preventScroll: true });
  canvas.setPointerCapture(e.pointerId);
  down(square(e), "hand");
});
canvas.addEventListener("pointermove", (e) => along(square(e)));
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, (e) => { up("hand"); if (e.pointerType !== "mouse") setTimeout(() => { if (!drawing) { pointer = null; read(); } }, 2500); });
canvas.addEventListener("pointerleave", (e) => { if (!drawing && e.pointerType === "mouse") { pointer = null; read(); draw(); } });
// With the keys: the arrows move the brush, four squares at a time with Shift, and Enter holds it down.
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
canvas.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || (e.key !== "Enter" && !ARROWS[e.key])) return;
  e.preventDefault();
  const { w, h } = run.box, at = pointer ?? { x: (w >> 1) + 0.5, y: (h >> 1) + 0.5 };
  if (e.key === "Enter") { down(at, "keys"); return; }
  const [x, y] = ARROWS[e.key].map((n) => n * (e.shiftKey ? 4 : 1)), inside = (n, most) => Math.max(0.5, Math.min(most - 0.5, n));
  along({ x: inside(at.x + x, w), y: inside(at.y + y, h) });
});
canvas.addEventListener("keyup", (e) => { if (e.key === "Enter") up("keys"); });
canvas.addEventListener("blur", () => up("keys"));
let held = 0;
function move(pick) { // the nearest thermometer follows the finger
  if (pick) held = probes.map(([x, y], n) => [Math.hypot(x + 0.5 - pointer.x, y + 0.5 - pointer.y), n]).sort((a, b) => a[0] - b[0])[0][1];
  probes[held] = [Math.max(0, Math.min(run.box.w - 1, Math.floor(pointer.x))), Math.max(0, Math.min(run.box.h - 1, Math.floor(pointer.y)))];
}

// --- pictures --------------------------------------------------------------------------------------------------------

/** What lies behind the box: the paper of the look, a shade darker round it. */
function behind(W, H, d) {
  const key = [panel.style, light(), W, H, run.box.w, run.box.h, look === "matter"].join();
  if (backdrop?.key === key) return backdrop.canvas;
  const [w, h] = panel.size, it = theme(), sheet = new Sheet(W, H), c = sheet.ctx, { z, x, y } = place, bw = run.box.w * z, bh = run.box.h * z;
  c.scale(d, d);
  c.fillStyle = it.paper; c.fillRect(0, 0, w, h);
  // Metres on this paper start at the lower left of the box, so the lines are 10 cm apart.
  it.skin?.paper(c, it, { width: w, height: h, left: -x / (100 * z), low: -(h - y - bh) / (100 * z), cell: 0.1, scale: 100 * z, grid: look === "matter" });
  c.beginPath(); c.rect(0, 0, w, h); c.rect(x, y, bw, bh);
  c.globalAlpha = 0.28; c.fillStyle = it.shade; c.fill("evenodd"); c.globalAlpha = 1;
  backdrop = { key, canvas: sheet.canvas };
  return backdrop.canvas;
}
function draw() {
  const { box } = run, d = Math.min(devicePixelRatio || 1, 2), [w0, h0] = panel.size, W = Math.round(w0 * d), H = Math.round(h0 * d), it = theme();
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const z = Math.min(w0 / box.w, h0 / box.h), X = (w0 - z * box.w) / 2, Y = (h0 - z * box.h) / 2;
  place = { z, x: X, y: Y };
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(behind(W, H, d), 0, 0);
  const hot = paint(box, pixels.data, look, dressing(it), light());
  picture.ctx.putImageData(pixels, 0, 0);
  const left = Math.round(X * d), top = Math.round(Y * d), wide = Math.round(z * box.w * d), high = Math.round(z * box.h * d);
  ctx.save();
  ctx.beginPath(); ctx.rect(left, top, wide, high); ctx.clip();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(picture.canvas, left, top, wide, high);
  if (hot && look === "matter") {
    halo(box, glowPixels.data);
    glowing.ctx.putImageData(glowPixels, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = "lighter";
    let from = glowing.canvas, w = box.w, h = box.h;
    for (const [n, strength] of [[0, 0.5], [1, 0.55], [2, 0.6], [3, 0.5]]) { // half the size each time, and stretched: a soft halo without a blur filter
      const to = soft[n];
      w /= 2; h /= 2;
      to.ctx.clearRect(0, 0, w, h);
      to.ctx.drawImage(from, 0, 0, w, h);
      ctx.globalAlpha = strength * (light() ? 0.4 : 1);
      ctx.drawImage(to.canvas, left, top, wide, high);
      from = to.canvas;
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
  if (look === "matter" && it.skin?.over) { ctx.setTransform(d, 0, 0, d, 0, 0); it.skin.over(ctx, it, { width: w0, height: h0 }); }
  ctx.restore();
  ctx.lineWidth = 1.5 * d; ctx.strokeStyle = it.edge; ctx.setLineDash(box.open ? [7 * d, 6 * d] : []); // a dashed edge lets air through
  ctx.beginPath();
  if (box.open) { ctx.moveTo(left, top + high); ctx.lineTo(left, top); ctx.lineTo(left + wide, top); ctx.lineTo(left + wide, top + high); } else ctx.rect(left, top, wide, high);
  ctx.stroke();
  ctx.setLineDash([]);
  if (box.open) { ctx.beginPath(); ctx.moveTo(left, top + high); ctx.lineTo(left + wide, top + high); ctx.stroke(); } // the floor holds
  const q = z * d, pens = light() ? PENS_LIGHT : PENS;
  probes.forEach(([x, y], n) => {
    ctx.beginPath(); ctx.arc(left + (x + 0.5) * q, top + (y + 0.5) * q, 5 * d, 0, 7);
    ctx.fillStyle = pens[n]; ctx.fill(); ctx.lineWidth = 2 * d; ctx.strokeStyle = light() ? "#fff" : "#000"; ctx.stroke();
  });
  if (pointer && ink !== "probe") {
    ctx.beginPath(); ctx.arc(left + pointer.x * q, top + pointer.y * q, Math.max(size / 2, 0.5) * q, 0, 7);
    ctx.lineWidth = d; ctx.strokeStyle = it.ink; ctx.stroke();
  }
}
/** A picture of a scene for the window with all of them. */
function still(sheet, { id }) {
  const { box, scene } = start(id, { W: 128, H: 80 }), c = sheet.getContext("2d"), it = looks[panel.style][document.documentElement.dataset.theme === "light" && !scene.dim ? "light" : "dark"];
  const small = new Sheet(box.w, box.h), data = small.ctx.createImageData(box.w, box.h);
  c.fillStyle = it.paper; c.fillRect(0, 0, sheet.width, sheet.height);
  it.skin?.paper(c, it, { width: sheet.width, height: sheet.height, left: 0, low: 0, cell: 0.1, scale: 100 * sheet.width / box.w, grid: true });
  paint(box, data.data, "matter", dressing(it));
  small.ctx.putImageData(data, 0, 0);
  c.imageSmoothingEnabled = false;
  c.drawImage(small.canvas, 0, 0, sheet.width, sheet.height);
}

function sample() {
  const { box } = run;
  trace.push([box.heatTime, ...probes.map(([x, y]) => box.T[box.at(x, y)])]);
  if (trace.length > 480) { trace = trace.filter((_, n) => n % 2 === 0); every *= 2; }
}
function plot() {
  const g = graph.getContext("2d"), d = Math.min(devicePixelRatio || 1, 2), w = graph.clientWidth, h = graph.clientHeight, css = getComputedStyle($("lab"));
  if (!w) return;
  if (graph.width !== Math.round(w * d) || graph.height !== Math.round(h * d)) { graph.width = Math.round(w * d); graph.height = Math.round(h * d); }
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, w, h);
  const ink = css.getPropertyValue("--soft"), line = css.getPropertyValue("--line"), all = trace.flatMap((it) => it.slice(1)), guess = run.foreseen?.T;
  if (guess) all.push(guess);
  if (run.foreseen?.to) all.push(run.foreseen.to);
  let low = Math.min(...all) - K, high = Math.max(...all) - K;
  if (high - low < 10) { low -= 5; high += 5; }
  const steps = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000], by = steps.find((s) => (high - low) / s <= 5) ?? 2000;
  low = Math.floor(low / by) * by; high = Math.ceil(high / by) * by;
  const left = 46, bottom = h - 24, top = 12, right = w - 10, end = Math.max(trace.at(-1)[0], 20), y = (t) => bottom - (t - low) / (high - low) * (bottom - top), x = (t) => left + t / end * (right - left);
  g.font = "13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif"; g.fillStyle = ink; g.strokeStyle = line; g.lineWidth = 1;
  g.textAlign = "right"; g.textBaseline = "middle";
  for (let t = low; t <= high + 1e-9; t += by) { g.beginPath(); g.moveTo(left, Math.round(y(t)) + 0.5); g.lineTo(right, Math.round(y(t)) + 0.5); g.stroke(); g.fillText(minus(String(t)) + (t === high ? " °C" : ""), t === high ? left - 2 : left - 6, y(t)); }
  g.textBaseline = "alphabetic";
  const minutes = end >= 180;
  g.textAlign = "left"; g.fillText("0", left, h - 6);
  g.textAlign = "right"; g.fillText(minutes ? `${(end / 60).toFixed(0)} min of heating` : `${end.toFixed(0)} s of heating`, right, h - 6);
  if (run.foreseen?.to) { g.globalAlpha = 0.25; g.fillRect(left, y(run.foreseen.to - K), right - left, y(guess - K) - y(run.foreseen.to - K)); g.globalAlpha = 1; }
  if (guess) { g.setLineDash([5, 4]); g.strokeStyle = ink; g.beginPath(); g.moveTo(left, y(guess - K)); g.lineTo(right, y(guess - K)); g.stroke(); g.setLineDash([]); }
  const pens = document.documentElement.dataset.theme === "light" ? PENS_LIGHT : PENS;
  g.lineWidth = 2; g.lineJoin = "round";
  probes.forEach((_, n) => { g.strokeStyle = pens[n]; g.beginPath(); trace.forEach((it, c) => { const a = x(it[0]), b = y(it[n + 1] - K); if (c) g.lineTo(a, b); else g.moveTo(a, b); }); g.stroke(); });
}
let last = 0;
function read(force = true) {
  const { box } = run, now = performance.now();
  const here = $("here");
  if (pointer && !(drawing && ink !== "heat" && ink !== "cool" && ink !== "probe")) {
    const x = Math.max(0, Math.min(box.w - 1, Math.floor(pointer.x))), y = Math.max(0, Math.min(box.h - 1, Math.floor(pointer.y))), words = describe(box.at(x, y));
    here.hidden = !words;
    here.innerHTML = words;
    const r = canvas.getBoundingClientRect(), room = canvas.parentElement.getBoundingClientRect(), a = r.left - room.left + (place.x + pointer.x * place.z) * panel.zoom, b = r.top - room.top + (place.y + pointer.y * place.z) * panel.zoom;
    here.style.left = a > room.width - 230 ? "" : `${a + 18}px`; here.style.right = a > room.width - 230 ? `${room.width - a + 18}px` : "";
    here.style.top = `${Math.max(4, Math.min(r.bottom - room.top - 76, b - 30))}px`;
  } else here.hidden = true;
  if (!force && now - last < 200) return;
  last = now;
  clock();
  const e = box.energyCount(), s = box.shares(), rows = [["Heat you or the plate gave", e.heat], ["Put in by hand or tap", e.hand], [box.open ? "Shone in from outside" : null, e.glow], [box.open ? "Came in with air and splashes" : null, e.vent], ["Change in the box", e.change, "sum"]];
  $("count").innerHTML = rows.filter(([w]) => w).map(([w, v, c = ""]) => `<dt class="${c}">${w}</dt><dd class="${c}">${joules(v)}</dd>`).join("")
    + `<dt>It holds, above 25 °C</dt><dd></dd>` + [["as warmth", s.warmth], ["as melting and boiling", s.latent], ...(s.fuel > 1 ? [["as fuel", s.fuel]] : []), ["as motion and height", s.moving]].map(([w, v]) => `<dt>&emsp;${w}</dt><dd>${joules(v)}</dd>`).join("");
  $("check").textContent = `Unaccounted for: ${Math.abs(e.error) < 1e-3 ? "less than 0.001 J" : joules(Math.abs(e.error))}.`;
  law(e);
  plot();
}
/** Entropy since the last time that somebody did something. */
let since = null;
function law(e) {
  const { box } = run, S = box.disorder(), rows = [["In the box", `${(S / 1000).toFixed(4)} kJ/K`]];
  if (box.open || !since || since.touched !== box.touched) since = { touched: box.touched, S, given: box.count.given };
  const own = S - since.S, away = since.given - box.count.given, per = (v) => minus(`${v < 0 ? "" : "+"}${Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(3)} k` : `${v.toFixed(Math.abs(v) < 10 ? 3 : 1)} `}J/K`);
  if (!box.open) {
    rows.push(["Gained since you last touched it", per(own)]);
    if (box.bath) rows.push(["Gained by what is around it", per(away)], ["Both together", per(own + away), "sum"]);
  }
  $("disorder").innerHTML = rows.map(([w, v, c = ""]) => `<dt class="${c}">${w}</dt><dd class="${c}">${v}</dd>`).join("");
  $("law").textContent = box.open ? "Air comes and goes here and takes entropy along. Close the box to see it only grow." : box.bath ? "The box alone can lose entropy to its walls. The two together can’t." : box.platePower ? "The heater brings entropy in all the time. Turn it off to see it only grow." : "Nothing gets in or out, so this can only grow.";
}
let quiet = 0;
function say(words) { const it = $("news"); it.textContent = words; it.classList.add("on"); clearTimeout(quiet); quiet = setTimeout(() => it.classList.remove("on"), 3500); }

// --- the loop --------------------------------------------------------------------------------------------------------

function tick() {
  blast(run.box.dt);
  run.step();
  if (run.box.platePower !== Number($("plate").value)) { $("plate").value = run.box.platePower; tell(); }
  for (const it of run.box.events) if (it.kind === "burst") say(`The glass burst at ${(it.strain / ATM).toFixed(1)} atm over the air outside`);
  if (run.box.steps % every === 0) sample();
}
function frame(now) {
  requestAnimationFrame(frame);
  const passed = Math.min(0.05, Math.max(0, now - before) / 1000);
  before = now;
  if (!playing || document.hidden) return;
  owed += passed * (panel.slow ? 0.2 : 1);
  const begin = performance.now();
  while (owed >= run.box.dt) {
    tick();
    owed -= run.box.dt;
    if (performance.now() - begin > 14) { owed = 0; break; } // too much for this computer: the box runs slower, and no less exactly
  }
  draw(); read(false);
}
const play = () => { playing = !playing; panel.playing(playing); };

// --- controls --------------------------------------------------------------------------------------------------------

/** Something was chosen by hand for the box that is here. */
const choose = (what) => { set = settled(set, what); changed = true; };
const visit = (next) => open(next, fresh(set), true);
const turn = (by) => visit(scenes[(scenes.findIndex((it) => it.name === name) + by + scenes.length) % scenes.length].name);
const swatches = (rows) => rows.map(([id, words, colour]) => `<button type="button" data-ink="${id}"><i style="background:${colour}"></i>${words}</button>`).join("");
$("tools").innerHTML = swatches(TOOLS);
$("palette").innerHTML = swatches(INKS.map(([id, words, kind, , melted]) => [id, words, { lava: "#ff7b2e", hotiron: "#e8502a", embers: "#e8502a", hydrogen: "#5c8fe0", wall: "var(--edge)" }[id] ?? (kind ? swatch(kind, !!melted && kind === WATER) : "transparent")]));
for (const it of [$("tools"), $("palette")]) it.addEventListener("click", (e) => { const to = e.target.closest("[data-ink]"); if (to) { ink = to.dataset.ink; mark(); tell(); } });
function mark() { for (const it of document.querySelectorAll("[data-ink]")) it.setAttribute("aria-pressed", String(it.dataset.ink === ink)); }
$("view").addEventListener("change", (e) => { look = e.target.value; draw(); });
$("squares").addEventListener("change", (e) => { open(name, settled(set, { squares: e.target.value })); say("Started over. Undo brings the old one back."); });
$("refit").addEventListener("click", () => open());
$("size").addEventListener("input", (e) => { size = Number(e.target.value); tell(); });
$("rate").addEventListener("input", (e) => { run.box.heatRate = RATES[Number(e.target.value)]; choose({ heat: run.box.heatRate }); tell(); });
$("plate").addEventListener("input", (e) => { run.box.platePower = Number(e.target.value); choose({ plate: run.box.platePower }); tell(); read(); });
$("load").addEventListener("input", (e) => { choose({ load: Number(e.target.value) }); weigh(); tell(); read(); });
$("walls").addEventListener("change", (e) => { choose({ edge: e.target.value }); run.box.walls(set.edge); tell(); read(); draw(); });
new MutationObserver(() => { if (run) { draw(); plot(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-look"] });

const cards = scenes.map(({ name: id, title, group }) => ({ id, name: title, group }));
const all = gallery($("gallery"), { scenes: cards, groups, still, load: (it) => visit(it.id), now: () => cards.find((it) => it.id === name) });
panel = labPanel($("lab"), {
  name: "thermokit-joule-box", looks, also: [$("gallery")],
  scenes: { open: all.open, previous: () => turn(-1), next: () => turn(1) },
  time: { play, again: () => open(), step: () => { if (playing) play(); tick(); draw(); read(); }, slow: () => {}, undo },
  change: (what) => { if (what === "size") resized(); else if (run) { draw(); plot(); } },
});
panel.playing(playing);
mark();
resized();
$("lab").dataset.ready = "yes";
dispatchEvent(new CustomEvent("lab-ready", { detail: { link: () => new URLSearchParams({ scene: name, ...linked(set), ...panel.link() }).toString() } }));
requestAnimationFrame(frame);
