// The Joule Box's page: the picture, the tools and the readings round js/joule-box.js.
import { scenes, start } from "../../js/joule-scenes.js";
import { matter, gases, boilingPoint, WALL, WATER, SAND, STONE, COPPER, IRON, LEAD, GLASS, NITROGEN, DRYICE, PLATE, SHARDS, ATM } from "../../js/joule-data.js";
import { paint, halo, swatch, heatColour } from "./draw.js";

const $ = (id) => document.getElementById(id);
const canvas = $("box"), ctx = canvas.getContext("2d"), graph = $("graph");
const RATES = [1, 3, 10, 15, 20, 30, 60, 120, 240];
const PENS = ["#ff9b5c", "#5cc8f2", "#a6d96a", "#e58fd0"], PENS_LIGHT = ["#b34a00", "#0b6a9c", "#3f7300", "#97307d"];
const K = 273.15;

const INKS = [
  ["sand", "Sand", SAND, 20], ["water", "Water", WATER, 20, true], ["ice", "Ice", WATER, -15], ["stone", "Stone", STONE, 20], ["lava", "Lava", STONE, 1200, true],
  ["copper", "Copper", COPPER, 20], ["iron", "Iron", IRON, 20], ["hotiron", "Red-hot iron", IRON, 1000], ["lead", "Lead", LEAD, 20], ["glass", "Glass", GLASS, 20],
  ["nitrogen", "Liquid nitrogen", NITROGEN, 77 - K, true], ["dryice", "Dry ice", DRYICE, -79], ["plate", "Hot plate", PLATE, 20], ["wall", "Wall", WALL, 20], ["air", "Air", 0, 20],
];
const TOOLS = [["heat", "Heat", "#ff7a45"], ["cool", "Cool", "#58b7f0"], ["probe", "Thermometer", "#ff9b5c"]];
const LOOKS = [["matter", "Matter"], ["heat", "Heat"], ["pressure", "Pressure"]];

const asked = new URLSearchParams(location.search);
let name = scenes.some((it) => it.name === asked.get("scene")) ? asked.get("scene") : scenes[0].name;
let rate = asked.has("heat") ? Number(asked.get("heat")) || 30 : 0;
let look = "", ink = "heat", size = 4, playing = true, run, probes = [], trace = [], every = 4, pointer = null, drawing = false, changed = false;
let picture, pixels, glowing, glowPixels, soft;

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

function open(next = name) {
  name = next;
  const scene = scenes.find((it) => it.name === name);
  run = start(name, { seed: 1 + Math.floor(Math.random() * 1e9), ...(rate ? { heatRate: rate } : {}) });
  const { box } = run;
  probes = (run.probes.length ? run.probes : [[box.w >> 1, 10]]).map(([x, y]) => [x, box.h - 1 - y]); // counted from the floor
  trace = []; every = 4;
  look = look || scene.look || "matter";
  picture = new Sheet(box.w, box.h); pixels = picture.ctx.createImageData(box.w, box.h);
  glowing = new Sheet(box.w, box.h); glowPixels = glowing.ctx.createImageData(box.w, box.h);
  soft = [2, 4, 8, 16].map((n) => new Sheet(box.w / n, box.h / n));
  $("scenes").value = name;
  $("try").textContent = scene.try;
  $("rate").value = RATES.indexOf(RATES.reduce((a, b) => (Math.abs(b - box.heatRate) < Math.abs(a - box.heatRate) ? b : a)));
  const small = Math.abs(box.platePower) > 0 && Math.abs(box.platePower) < 500; // heaters in gas need watts, a plate needs kilowatts
  Object.assign($("plate"), small ? { min: -100, max: 200, step: 10 } : { min: -4000, max: 20000, step: 500 });
  $("plate").value = box.platePower;
  $("walls").value = box.bath ? "bath" : box.open ? "open" : "closed";
  $("load").value = (box.lids[0]?.load ?? 0) / ATM;
  since = null;
  changed = false;
  tell(); sample(); draw(); read();
}
class Sheet { constructor(w, h) { this.canvas = Object.assign(document.createElement("canvas"), { width: w, height: h }); this.ctx = this.canvas.getContext("2d"); } }

function clock() { const { pace, heatRate } = run.box; $("rate-now").textContent = `${heatRate}×${pace < 0.9 * heatRate ? `, now ${Math.round(pace)}×` : ""}`; }
function tell() {
  const { box } = run;
  clock();
  $("size-now").textContent = `${size} cm`;
  $("plate-now").textContent = Math.abs(box.platePower) < 500 && $("plate").max < 500 ? `${minus(String(box.platePower))} W` : `${minus(String(box.platePower / 1000))} kW`;
  $("load-now").textContent = `${((box.lids[0]?.load ?? 0) / ATM).toFixed(2)} atm`;
  $("foreseen").textContent = run.foreseen ? `${run.foreseen.words} ${celsius(run.foreseen.T)}, worked out beforehand.` : "";
  for (const it of document.querySelectorAll(".for-lid")) it.hidden = !box.lids.length;
  $("clocks").textContent = box.heatRate > 1 ? `Heat runs up to ${box.heatRate} times faster than falling, or you would wait an hour for a kettle this deep. Where a lot boils at once it slows down, so that the steam doesn’t rush out faster than it would.` : "Heat and falling run on the same clock.";
  let has = ink === "plate" || box.heaters.length > 0;
  if (!has) for (let i = 0; i < box.N; i++) if (box.mat[i] === PLATE) { has = true; break; }
  for (const it of document.querySelectorAll(".for-plate")) it.hidden = !has;
}

// --- drawing by hand ------------------------------------------------------------------------------------------------

function square(e) {
  const r = canvas.getBoundingClientRect(), { box } = run;
  return { x: (e.clientX - r.left) / r.width * box.w, y: (e.clientY - r.top) / r.height * box.h };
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
    if (kind && box.mat[i] === kind && (box.wet[i] > 0) === !!melted) continue;
    if (kind && melted !== undefined && box.mat[i] && !melted) continue;
    if (!kind && !box.mat[i]) continue;
    if (kind && kind !== WALL && melted && box.mat[i]) continue; // a liquid is poured into gas alone
    box.put(i, kind, t + K);
  }
}
/** The heat gun: 3 kW, on the clock of heat, over the squares under the brush. */
function blast(dt) {
  if (!drawing || !pointer || (ink !== "heat" && ink !== "cool")) return;
  const { box } = run, r = Math.max(size / 2, 1), under = [];
  for (let y = Math.floor(pointer.y - r); y <= pointer.y + r; y++) for (let x = Math.floor(pointer.x - r); x <= pointer.x + r; x++)
    if (x >= 0 && y >= 0 && x < box.w && y < box.h && (x + 0.5 - pointer.x) ** 2 + (y + 0.5 - pointer.y) ** 2 <= r * r + 0.1 && box.mat[box.at(x, y)] !== WALL) under.push(box.at(x, y));
  const solid = under.filter((i) => box.mat[i]), to = solid.length ? solid : under;
  for (const i of to) if (ink === "heat" ? box.T[i] < 2600 : box.T[i] > 60) box.warm(i, (ink === "heat" ? 1 : -1) * 3000 * box.pace * dt / (solid.length ? to.length : to.length * 40));
}

canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  canvas.focus({ preventScroll: true });
  canvas.setPointerCapture(e.pointerId);
  drawing = true;
  pointer = square(e);
  if (ink === "probe") move(true);
  else stroke(pointer, pointer);
  draw();
});
canvas.addEventListener("pointermove", (e) => {
  const now = square(e);
  if (drawing) { if (ink === "probe") { pointer = now; move(false); } else if (ink !== "heat" && ink !== "cool") stroke(pointer, now); }
  pointer = now;
  if (!playing) { draw(); read(); }
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, (e) => { drawing = false; if (e.pointerType !== "mouse") setTimeout(() => { if (!drawing) { pointer = null; read(); } }, 2500); tell(); });
canvas.addEventListener("pointerleave", (e) => { if (!drawing && e.pointerType === "mouse") { pointer = null; read(); draw(); } });
let held = 0;
function move(pick) { // the nearest thermometer follows the finger
  if (pick) held = probes.map(([x, y], n) => [Math.hypot(x + 0.5 - pointer.x, y + 0.5 - pointer.y), n]).sort((a, b) => a[0] - b[0])[0][1];
  probes[held] = [Math.max(0, Math.min(run.box.w - 1, Math.floor(pointer.x))), Math.max(0, Math.min(run.box.h - 1, Math.floor(pointer.y)))];
}

// --- pictures --------------------------------------------------------------------------------------------------------

const light = () => document.documentElement.dataset.theme === "light";
function draw() {
  const { box } = run, r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), W = Math.round(r.width * d), H = Math.round(r.height * d);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const hot = paint(box, pixels.data, look, light() ? [243, 242, 246] : [13, 12, 17], light());
  picture.ctx.putImageData(pixels, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(picture.canvas, 0, 0, W, H);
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
      ctx.drawImage(to.canvas, 0, 0, W, H);
      from = to.canvas;
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
  const q = W / box.w, pens = light() ? PENS_LIGHT : PENS;
  probes.forEach(([x, y], n) => {
    ctx.beginPath(); ctx.arc((x + 0.5) * q, (y + 0.5) * q, 5 * d, 0, 7);
    ctx.fillStyle = pens[n]; ctx.fill(); ctx.lineWidth = 2 * d; ctx.strokeStyle = light() ? "#fff" : "#000"; ctx.stroke();
  });
  if (pointer && ink !== "probe") {
    ctx.beginPath(); ctx.arc(pointer.x * q, pointer.y * q, Math.max(size / 2, 0.5) * q, 0, 7);
    ctx.lineWidth = d; ctx.strokeStyle = light() ? "#000" : "#fff"; ctx.stroke();
  }
}

function sample() {
  const { box } = run;
  trace.push([box.heatTime, ...probes.map(([x, y]) => box.T[box.at(x, y)])]);
  if (trace.length > 480) { trace = trace.filter((_, n) => n % 2 === 0); every *= 2; }
}
function plot() {
  const g = graph.getContext("2d"), d = Math.min(devicePixelRatio || 1, 2), w = graph.clientWidth, h = graph.clientHeight, css = getComputedStyle(document.documentElement);
  if (!w) return;
  if (graph.width !== Math.round(w * d) || graph.height !== Math.round(h * d)) { graph.width = Math.round(w * d); graph.height = Math.round(h * d); }
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, w, h);
  const ink = css.getPropertyValue("--soft"), line = css.getPropertyValue("--line"), all = trace.flatMap((it) => it.slice(1)), guess = run.foreseen?.T;
  if (guess) all.push(guess);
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
  if (guess) { g.setLineDash([5, 4]); g.strokeStyle = ink; g.beginPath(); g.moveTo(left, y(guess - K)); g.lineTo(right, y(guess - K)); g.stroke(); g.setLineDash([]); }
  const pens = light() ? PENS_LIGHT : PENS;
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
    const r = canvas.getBoundingClientRect(), a = pointer.x / box.w * r.width, b = pointer.y / box.h * r.height;
    here.style.left = a > r.width - 230 ? "" : `${a + 18}px`; here.style.right = a > r.width - 230 ? `${r.width - a + 18}px` : "";
    here.style.top = `${Math.max(4, Math.min(r.height - 76, b - 30))}px`;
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

function frame() {
  if (playing && !document.hidden) {
    const begin = performance.now();
    for (let n = 0; n < 2 && performance.now() - begin < 9; n++) {
      blast(run.box.dt);
      run.step();
      if (run.box.platePower !== Number($("plate").value)) { $("plate").value = run.box.platePower; tell(); }
      for (const it of run.box.events) if (it.kind === "burst") say(`The glass burst at ${(it.strain / ATM).toFixed(1)} atm over the air outside`);
      if (run.box.steps % every === 0) sample();
    }
    draw(); read(false);
  }
  requestAnimationFrame(frame);
}

// --- controls --------------------------------------------------------------------------------------------------------

$("scenes").innerHTML = scenes.map((it) => `<option value="${it.name}">${it.title}</option>`).join("");
$("scenes").addEventListener("change", (e) => { rate = 0; look = ""; open(e.target.value); mark(); });
const turn = (by) => { rate = 0; look = ""; open(scenes[(scenes.findIndex((it) => it.name === name) + by + scenes.length) % scenes.length].name); mark(); };
$("before").addEventListener("click", () => turn(-1));
$("after").addEventListener("click", () => turn(1));
$("again").addEventListener("click", () => open());
$("play").addEventListener("click", () => { playing = !playing; $("play").textContent = playing ? "Pause" : "Play"; });
$("palette").innerHTML = [...TOOLS.map(([id, words, colour]) => [id, words, colour]), ...INKS.map(([id, words, kind, t, melted]) => [id, words, id === "lava" ? "#ff7b2e" : id === "hotiron" ? "#e8502a" : kind ? swatch(kind, !!melted && kind === WATER) : "transparent"])]
  .map(([id, words, colour]) => `<button type="button" role="radio" data-ink="${id}"><i style="background:${colour}"></i>${words}</button>`).join("");
$("palette").addEventListener("click", (e) => { const it = e.target.closest("[data-ink]"); if (it) { ink = it.dataset.ink; mark(); tell(); } });
document.querySelector(".looks").innerHTML = LOOKS.map(([id, words]) => `<button type="button" role="radio" data-look="${id}">${words}</button>`).join("");
document.querySelector(".looks").addEventListener("click", (e) => { const it = e.target.closest("[data-look]"); if (it) { look = it.dataset.look; mark(); draw(); } });
function mark() {
  for (const it of document.querySelectorAll("[data-ink]")) it.setAttribute("aria-checked", String(it.dataset.ink === ink));
  for (const it of document.querySelectorAll(".looks [data-look]")) it.setAttribute("aria-checked", String(it.dataset.look === look));
}
$("size").addEventListener("input", (e) => { size = Number(e.target.value); tell(); });
$("rate").addEventListener("input", (e) => { rate = run.box.heatRate = RATES[Number(e.target.value)]; tell(); });
$("plate").addEventListener("input", (e) => { run.box.platePower = Number(e.target.value); tell(); read(); });
$("load").addEventListener("input", (e) => { const { box, scene } = run; for (const lid of box.lids) box.loadLid(lid, Math.max(Number(e.target.value) * ATM, 100)); if (scene.name === "weight") run.foreseen = scene.foresee(box); tell(); read(); });
$("walls").addEventListener("change", (e) => { run.box.walls(e.target.value); tell(); read(); });
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input, select, textarea, button, a")) return;
  if (e.key === " ") { e.preventDefault(); $("play").click(); }
  if (e.key === "r") $("again").click();
});
addEventListener("resize", () => { draw(); plot(); });
new MutationObserver(() => { draw(); plot(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-look"] });

open();
mark();
$("lab").dataset.ready = "yes";
dispatchEvent(new CustomEvent("lab-ready", { detail: { link: () => new URLSearchParams({ scene: name, ...(rate ? { heat: rate } : {}) }).toString() } }));
requestAnimationFrame(frame);
