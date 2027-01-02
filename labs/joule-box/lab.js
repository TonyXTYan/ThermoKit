// The Joule Box's page: the picture, the tools and the readings round js/joule-box.js.
import { gallery } from "../../js/lab-panel/gallery.js";
import { looks as shared } from "../../js/lab-panel/looks.js";
import { labPanel } from "../../js/lab-panel/panel.js";
import { named } from "../../js/lab-panel/share.js";
import { fitBox, groups, sceneOf, scenes, start } from "../../js/joule-scenes.js";
import { matter, gases, WALL, WATER, PLATE, ATM } from "../../js/joule-data.js";
import { KINDS, MOST, place as put, pressureAt, rescaled, sensorsOf, written } from "../../js/joule-sensors.js";
import { fullness } from "../../js/joule-bed.js";
import { read as unpack, write as pack } from "../../js/joule-file.js";
import { LARGEST, POWERS, RUSHES, blow } from "./brush.js";
import { Far } from "./far.js";
import { choices } from "./choices.js";
import { chart, label, marker } from "./graph.js";
import { GLOWS, graphics } from "./graphics.js";
import { CHEMISTRY, INKS, act, already } from "./hands.js";
import { WHY, lightFor } from "./light.js";
import { Log, table } from "./log.js";
import { Pace } from "./pace.js";
import { dressing, halo, halves, paint, swatch } from "./draw.js";
import { SHAPES, edge, region } from "./shapes.js";
import { Steady } from "./steady.js";
import { readings, stepped } from "./steps.js";
import { tips } from "./tips.js";
import { SETTING_WORDS, explain, inkLine } from "./words.js";
import { acted } from "./works.js";
import { worn } from "./worn.js";
import { SQUARES, fresh, linked, settings, settled, sizes } from "./settings.js";

const looks = { plain: shared.plain, ...shared }; // the first is the one that the lab opens with
const $ = (id) => document.getElementById(id);
const canvas = $("box"), ctx = canvas.getContext("2d"), graphs = { t: $("graph"), p: $("graph-p") };
const RATES = [1, 3, 10, 15, 20, 30, 60, 120, 240];
const K = 273.15;

const TOOLS = [["heat", "Heat", "#ff7a45"], ["cool", "Cool", "#58b7f0"], ["blow", "Pressure +", "#ffc46b"], ["suck", "Pressure −", "#9d8cf0"], ["t", "Thermo­meter", "#ff9b5c"], ["p", "Pressure sensor", "#5cc8f2"], ["fire", "Fire", "#ff5a1f"], ["erase", "Eraser", "#f2a0b0"]];

const asked = new URLSearchParams(location.search);
let { name } = sceneOf(asked.get("scene"));
/** What was chosen by hand in place of the scene's own. It holds until another scene comes. */
let set = settings(asked, sceneOf(name));
let look = "", ink = "heat", form = "circle", playing = true, run, sensors = [], logs = null, pointer = null, drawing = false, changed = false, past = [];
let panel, shape = "", place = { z: 1, x: 0, y: 0 }, picture, pixels, glowing, glowPixels, soft, backdrop = null, owed = 0, before = 0;
/** The brushes that give or take as long as they are down, and which way. How strong each kind is, as a place in its list. */
const GIVES = { heat: ["heat", 1], cool: ["heat", -1], blow: ["air", 1], suck: ["air", -1], fire: ["fire", 1] }, STRENGTHS = { heat: POWERS, air: RUSHES, fire: POWERS }, strength = { heat: 2, air: 3, fire: 2 };
/** How wide the brush is, in centimetres: one width for matter, one for heat and cold, and one for air. A rectangle is as high as `tall` says. */
const size = { matter: 4, heat: 4, air: 8, fire: 3 }, tall = { matter: 2, heat: 2, air: 4, fire: 2 }, gives = () => Object.hasOwn(GIVES, ink), which = () => (gives() ? GIVES[ink][0] : "matter");
const pace = new Pace();
/** The box works in a thread of its own while it plays, where the browser has them. Otherwise, and until that thread is there, the page does the steps itself. */
const far = new Far(thread());
function thread() { try { return new Worker(new URL("./worker.js", import.meta.url), { type: "module" }); } catch { return null; } }
/** Does something to the box by hand, in both threads. */
function hand(it) { act(run, it); if (far.has(run)) far.hand(it); }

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
const atm = (p) => `${(p / ATM).toFixed(p < 20 * ATM ? 3 : 1)} atm`;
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
  const strong = box.brew[i] > 0 ? `, ${(100 * box.brew[i] / (it.porous ? box.fog[i] : box.m[i])).toFixed(1)}% coffee` : "";
  if (it.porous) return `<b>${celsius(T)}</b>${words}<br><span>${grams(box.m[i])}, ${box.fog[i] > 1e-7 ? `with ${grams(box.fog[i])} of water in its pores${strong}` : "dry"}${fullness(box, i) >= 0.999 ? ", full" : ""}</span>`;
  return `<b>${celsius(T)}</b>${words}<br><span>${grams(box.m[i])}${strong}${gas.length && !box.wet[i] ? `, with air at ${(p / ATM).toFixed(2)} atm` : ""}</span>`;
}

// --- a scene ---------------------------------------------------------------------------------------------------------

/** Another box: the scene `next` with the settings `to`. The one that was here goes on the pile first, with the settings that it had. */
function open(next = name, to = set, anew = false) {
  if (run && (changed || run.box.steps > 0)) remember(false);
  if (anew) look = "";
  name = next; set = to;
  const scene = known();
  run = start(name, { ...wanted(), fine: sizes(set, scene).fine, seed: 1 + Math.floor(Math.random() * 1e9), ...(set.heat ? { heatRate: set.heat } : {}) });
  const { box } = run;
  if (set.plate !== undefined) box.platePower = set.plate;
  if (set.volts !== undefined) box.volts = set.volts;
  if (set.load !== undefined) weigh();
  if (set.edge) box.walls(set.edge);
  box.begin();
  sensors = sensorsOf(set.sensors, run).map(numbered);
  logs = blank();
  look = look || scene.look || "matter";
  changed = false;
  shown();
}
const known = () => sceneOf(name);
/** Each sensor has a number of its own on the graphs, which nothing else gets once it is gone. `kinds` has all that there ever were. */
const kinds = new Map();
const numbered = (it) => { const id = kinds.size + 1; kinds.set(id, it.kind); return { ...it, id }; };
const weigh = () => hand({ do: "load", to: set.load });
/** What the page has to do when another box comes in. */
function shown() {
  far.leave();
  const { box, scene } = run;
  name = scene.name;
  picture = new Sheet(box.w, box.h); pixels = picture.ctx.createImageData(box.w, box.h);
  glowing = new Sheet(box.w, box.h); glowPixels = glowing.ctx.createImageData(box.w, box.h);
  soft = halves(box.w, box.h).map(([w, h]) => new Sheet(w, h));
  backdrop = null;
  since = null;
  panel.called(run.opened ? "Your own box" : scene.title);
  $("try").textContent = run.opened ? `From a file. It started as “${scene.title}”.` : scene.try;
  $("view").value = look;
  $("labels").value = set.labels ?? "";
  pace.anew(); lagging();
  steady.anew();
  $("rate").value = RATES.indexOf(RATES.reduce((a, b) => (Math.abs(b - box.heatRate) < Math.abs(a - box.heatRate) ? b : a)));
  const small = Math.abs(box.platePower) > 0 && Math.abs(box.platePower) < 500; // heaters in gas need watts, a plate needs kilowatts
  Object.assign($("plate"), small ? { min: -100, max: 200, step: 10 } : { min: -4000, max: 20000, step: 500 });
  $("plate").value = box.platePower;
  $("volts").value = box.volts;
  $("walls").value = box.bath ? "bath" : box.open ? "open" : "closed";
  $("squares").value = sizes(set, scene).squares;
  $("fine").value = run.fine;
  $("load").value = (box.lids[0]?.load ?? 0) / ATM;
  panel.buttons.undo.disabled = !past.length;
  tell(); point(); fits(); draw(); read();
}
/** The box as it is goes on the pile that Undo takes from: only a hold on it when another takes its place, and a copy before a stroke. */
function remember(copy) {
  past.push({ run, sensors, logs: copy ? logs.map((it) => it.copy()) : logs, changed, look, set, foreseen: run.foreseen, saved: copy ? run.box.save() : null, taps: run.taps.map((it) => it.left) });
  if (past.length > 12) past.shift();
  panel.buttons.undo.disabled = false;
}
/** Sensors change nothing in the box, so taking such a change back leaves the box as it is, and it goes on. */
function rememberSensors() {
  past.push({ alone: true, sensors, was: set.sensors });
  if (past.length > 12) past.shift();
  panel.buttons.undo.disabled = false;
}
function undo() {
  const it = past.pop();
  if (!it) return;
  if (it.alone) { panel.buttons.undo.disabled = !past.length; sensors = it.sensors; set = settled(set, { sensors: it.was }); point(); draw(); read(); return; }
  const { labels } = set; // how the picture is shown isn't what Undo is about
  ({ run, sensors, logs, changed, look, set } = it);
  set = settled(set, { labels });
  run.foreseen = it.foreseen;
  if (it.saved) run.box.load(it.saved);
  run.taps.forEach((tap, n) => { tap.left = it.taps[n]; });
  shown();
}

// --- the shape of the box ---------------------------------------------------------------------------------------------

/** How many centimetres suit the canvas. They are as real as they look, so another shape is another box and not a stretched one. */
const wanted = () => fitBox(...panel.size, SQUARES[sizes(set, known()).squares], known().least);
const suits = () => { const { W, H } = wanted(), { box, fine } = run; return Math.abs(W - box.w / fine) <= 3 && Math.abs(H - box.h / fine) <= 3; };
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
  const { box, fine } = run;
  $("shape").textContent = `${box.w} × ${box.h} squares of ${["1", "½", "⅓", "¼"][fine - 1]} cm`;
  $("refit").hidden = suits();
}
class Sheet { constructor(w, h) { this.canvas = Object.assign(document.createElement("canvas"), { width: w, height: h }); this.ctx = this.canvas.getContext("2d"); } }

function clock() { const { pace, heatRate } = run.box; $("rate-now").textContent = `${heatRate}×${pace < 0.9 * heatRate ? `, now ${Math.round(pace)}×` : ""}`; }
/** Says so where the box is slower than the clock on the wall, on the picture and beside the settings that change it. */
function lagging() {
  const { words } = pace, it = $("slow"), more = $("slower");
  it.hidden = more.hidden = !words;
  if (it.textContent !== words) it.textContent = words;
  const why = words && `${words}: this computer can’t work it out any faster. It’s no less exact for that. ${run.fine > 1 ? "Larger squares" : sizes(set, run.scene).squares === "few" ? "A calmer scene" : "A smaller box"} would be faster.${run.box.kernel ? "" : " This browser can’t run the fast loops in WebAssembly, so it uses the slower ones in JavaScript."}`;
  if (more.textContent !== why) more.textContent = why;
}
function tell() {
  const { box } = run;
  clock();
  $("size-now").textContent = form === "fill" ? "all of it" : `${size[which()]} cm`;
  $("tall-now").textContent = `${tall[which()]} cm`;
  if (gives()) { const it = STRENGTHS[which()][strength[which()]]; $("power-now").textContent = which() === "air" ? `${it / ATM} atm/s` : it < 1000 ? `${it} W` : `${it / 1000} kW`; }
  $("plate-now").textContent = Math.abs(box.platePower) < 500 && $("plate").max < 500 ? `${minus(String(box.platePower))} W` : `${minus(String(box.platePower / 1000))} kW`;
  $("load-now").textContent = `${((box.lids[0]?.load ?? 0) / ATM).toFixed(2)} atm`;
  $("foreseen").textContent = run.foreseen ? `${run.foreseen.words} ${run.foreseen.to ? `${(run.foreseen.T - K).toFixed(0)} to ${celsius(run.foreseen.to).replace(/\.\d/, "")}` : celsius(run.foreseen.T)}, worked out beforehand.` : "";
  $("for-lid").hidden = !box.lids.length;
  $("clocks").textContent = box.heatRate > 1 ? `Heat runs up to ${box.heatRate} times faster than falling, or you would wait an hour for a kettle this deep. Where a lot boils at once it slows down, so that the steam doesn’t rush out faster than it would.` : "Heat and falling run on the same clock.";
  let has = ink === "plate" || box.heaters.length > 0;
  if (!has) for (let i = 0; i < box.N; i++) if (box.mat[i] === PLATE) { has = true; break; }
  $("for-plate").hidden = !has;
  wired();
}

/** The voltage, and the current that it drives, while there are electrodes or the hand is about to draw one. */
function wired() {
  const { box } = run;
  $("for-volts").hidden = !(ink === "cathode" || ink === "anode" || box.poles.length || box.volts);
  if (Number($("volts").value) !== box.volts) $("volts").value = box.volts;
  $("volts-now").textContent = `${box.volts} V${box.amps > 0 ? `, ${box.amps.toFixed(box.amps < 10 ? 1 : 0)} A` : ""}`;
}

// --- drawing by hand ------------------------------------------------------------------------------------------------

function square(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / panel.zoom - place.x) / place.z, y: ((e.clientY - r.top) / panel.zoom - place.y) / place.z };
}
/** The brush, in squares (shapes.js). */
const brush = () => ({ shape: form, width: size[which()] * run.fine, height: (form === "rectangle" ? tall : size)[which()] * run.fine });
function stroke(a, b) { hand({ do: "stroke", ink, a, b, ...brush() }); changed = true; }
/** The brush that gives or takes heat or air, from where it last was to where it is. While the box stands still, each move of the hand gives a sixtieth of a second of it. */
let heated = null, strokes = 0, veil = null;
const gun = () => (drawing && pointer && gives() ? { at: pointer, ...brush(), power: GIVES[ink][1] * STRENGTHS[which()][strength[which()]], air: which() === "air", fire: which() === "fire", stroke: strokes } : null);
function blast(dt) {
  const it = gun();
  if (!it) return;
  blow(run.box, heated, it, dt);
  heated = it.at;
}

/** The brush goes down at a place, moves with or without drawing, and comes up. A finger, a mouse and the keys all do it through these, and only what put it down lifts it: `drawing` is "hand" or "keys". */
function down(at, by) {
  if (drawing) return;
  const gone = ink === "erase" && nearest(at, reach());
  if (gone) { pointer = at; take(gone.id); say("Taken away. Undo brings it back."); return; }
  drawing = by;
  pointer = heated = at;
  strokes++;
  if (KINDS[ink]) grab();
  else { remember(true); stroke(pointer, pointer); if (!playing) blast(1 / 60); }
  draw();
  if (!playing) read();
}
function along(to) {
  if (drawing) { if (KINDS[ink]) { pointer = to; carry(); } else if (!gives() && form !== "fill") stroke(pointer, to); } // one press fills once
  pointer = to;
  if (!playing) { blast(1 / 60); draw(); read(); }
}
function up(by) { if (drawing !== by) return; drawing = false; if (held) { if (KINDS[ink]) letGo(); held = null; } tell(); read(); }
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
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if ((e.key === "Delete" || e.key === "Backspace") && pointer && !drawing) { const it = nearest(pointer, reach()); if (it) { e.preventDefault(); take(it.id); } return; }
  if (e.key !== "Enter" && !ARROWS[e.key]) return;
  e.preventDefault();
  const { w, h } = run.box, at = pointer ?? { x: (w >> 1) + 0.5, y: (h >> 1) + 0.5 };
  if (e.key === "Enter") { if (!e.repeat) down(at, "keys"); return; }
  const [x, y] = ARROWS[e.key].map((n) => n * (e.shiftKey ? 4 : 1)), inside = (n, most) => Math.max(0.5, Math.min(most - 0.5, n));
  along({ x: inside(at.x + x, w), y: inside(at.y + y, h) });
});
canvas.addEventListener("keyup", (e) => { if (e.key === "Enter") up("keys"); });
canvas.addEventListener("blur", () => up("keys"));

// --- sensors ---------------------------------------------------------------------------------------------------------

/** Which sensor the hand has, and whether it has come anywhere new. */
let held = null;
const within = ({ x, y }) => x >= -1 && y >= -1 && x < run.box.w + 1 && y < run.box.h + 1;
const nearest = (at, reach) => sensors.map((it) => [Math.hypot(it.x + 0.5 - at.x, it.y + 0.5 - at.y), it]).filter(([d]) => d <= reach).sort((a, b) => a[0] - b[0])[0]?.[1];
const reach = () => Math.max(1.5 * run.fine, 16 / (place.z * panel.zoom)); // squares, but at least a finger's width on the screen
const here = (kind, { x, y }) => put(kind, Math.floor(x), run.box.h - 1 - Math.floor(y), run.box);
/** A place in the scene, and whatever is there now, for the sensors as they are. */
function arranged(next) { sensors = next; set = settled(set, { sensors: written(sensors, run.box) }); }
function add(kind, at) {
  if (sensors.filter((it) => it.kind === kind).length >= MOST) { say(`${MOST} of a kind is the most. Move one, or take one away.`); return null; }
  rememberSensors();
  const it = numbered(here(kind, at));
  arranged([...sensors, it]);
  return it.id;
}
function take(id) {
  if (!sensors.some((it) => it.id === id)) return;
  rememberSensors();
  arranged(sensors.filter((it) => it.id !== id));
  draw(); read();
}
/** A press near a sensor picks it up, whichever kind the tool is for. Elsewhere it puts a new one there, which then follows the hand too. */
function grab() {
  const it = nearest(pointer, reach());
  held = it ? { id: it.id, moved: false } : { id: add(ink, pointer), moved: true };
  if (held.id === null) held = null;
}
function carry() {
  const it = held && sensors.find((it) => it.id === held.id), to = it && here(it.kind, pointer);
  if (!it || (to.x === it.x && to.y === it.y)) return;
  if (!held.moved) { rememberSensors(); held.moved = true; }
  arranged(sensors.map((other) => (other === it ? { ...it, ...to } : other)));
}
/** Dropped outside the box, it is gone. The way there is one step for Undo, with the move. */
function letGo() {
  if (pointer && !within(pointer)) { if (!held.moved) rememberSensors(); arranged(sensors.filter((it) => it.id !== held.id)); say("Taken away. Undo brings it back."); }
  else if (held.moved && !playing) point(); // its first point on the graph, without waiting for the next step
}
/** The list under the graphs: what each one reads now, and a button to take it away. */
function list() {
  for (const kind of ["t", "p"]) {
    const its = sensors.filter((it) => it.kind === kind), row = $(`list-${kind}`), pens = marker.pens(light());
    if (row.dataset.ids !== its.map((it) => it.id).join()) {
      row.dataset.ids = its.map((it) => it.id).join();
      row.replaceChildren(...its.map((it, n) => {
        const li = document.createElement("li"), sign = document.createElement("i"), words = document.createElement("output"), off = document.createElement("button");
        sign.className = kind; sign.textContent = n + 1;
        off.type = "button"; off.textContent = "×"; off.title = "Take it away"; off.setAttribute("aria-label", `Take away ${KINDS[kind].words.toLowerCase()} ${n + 1}`);
        off.onclick = () => { take(it.id); ($(`list-${kind}`).querySelectorAll("button")[Math.max(0, n - 1)] ?? $(`add-${kind}`)).focus(); };
        li.append(sign, words, off);
        return li;
      }));
    }
    its.forEach((it, n) => { const li = row.children[n]; li.children[0].style.background = pens[n]; const words = reading(it); if (li.children[1].textContent !== words) li.children[1].textContent = words; });
    $(`add-${kind}`).disabled = its.length >= MOST;
    graphs[kind].hidden = !its.length;
  }
}
const steady = new Steady();
const valueOf = (it) => steady.of(it, run.box.touched, () => KINDS[it.kind].read(run.box, run.box.at(it.x, it.y)));
function reading(it) {
  const v = valueOf(it);
  if (it.kind === "t") return celsius(v);
  const { of, why } = pressureAt(run.box, run.box.at(it.x, it.y));
  return v === null ? `No reading: ${why}` : `${atm(v)}${of ? `, ${of}` : ""}`;
}
/** The same in few words, for the picture. */
function brief(it) { const v = valueOf(it); return v === null ? "no reading" : it.kind === "t" ? celsius(v) : atm(v); }

// --- pictures --------------------------------------------------------------------------------------------------------

/** What lies behind the box: the paper of the look, a shade darker round it. */
function behind(W, H, d) {
  const key = [panel.style, light(), W, H, run.box.w, run.box.h, look === "matter"].join();
  if (backdrop?.key === key) return backdrop.canvas;
  const [w, h] = panel.size, it = theme(), sheet = new Sheet(W, H), c = sheet.ctx, { z, x, y } = place, bw = run.box.w * z, bh = run.box.h * z, cm = z * run.fine;
  c.scale(d, d);
  c.fillStyle = it.paper; c.fillRect(0, 0, w, h);
  // Metres on this paper start at the lower left of the box, so the lines are 10 cm apart.
  it.skin?.paper(c, it, { width: w, height: h, left: -x / (100 * cm), low: -(h - y - bh) / (100 * cm), cell: 0.1, scale: 100 * cm, grid: look === "matter" });
  c.beginPath(); c.rect(0, 0, w, h); c.rect(x, y, bw, bh);
  c.globalAlpha = 0.28; c.fillStyle = it.shade; c.fill("evenodd"); c.globalAlpha = 1;
  sheet.canvas.id = key; // the card looks here whether it is another one
  backdrop = { key, canvas: sheet.canvas };
  return backdrop.canvas;
}
/** The squares and their glow on a canvas, with what lies behind them. */
function squares(c, { W, H, d, left, top, wide, high, it }) {
  const { box } = run, [w0, h0] = panel.size, bright = GLOWS[made.set.glow] * (light() ? 0.4 : 1);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = "source-over";
  c.drawImage(behind(W, H, d), 0, 0);
  const hot = paint(box, pixels.data, look, dressing(it), light());
  picture.ctx.putImageData(pixels, 0, 0);
  c.save();
  c.beginPath(); c.rect(left, top, wide, high); c.clip();
  c.imageSmoothingEnabled = false;
  c.drawImage(picture.canvas, left, top, wide, high);
  if (hot && look === "matter" && bright > 0) {
    halo(box, glowPixels.data);
    glowing.ctx.putImageData(glowPixels, 0, 0);
    c.imageSmoothingEnabled = true;
    c.globalCompositeOperation = "lighter";
    let from = glowing.canvas;
    for (const [n, strength] of [[0, 0.5], [1, 0.55], [2, 0.6], [3, 0.5]]) { // half the size each time, and stretched: a soft halo without a blur filter
      const to = soft[n], { width: w, height: h } = to.canvas;
      to.ctx.clearRect(0, 0, w, h);
      to.ctx.drawImage(from, 0, 0, w, h);
      c.globalAlpha = Math.min(1, strength * bright);
      c.drawImage(to.canvas, left, top, wide, high);
      from = to.canvas;
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
  }
  if (look === "matter" && it.skin?.over) { c.setTransform(d, 0, 0, d, 0, 0); it.skin.over(c, it, { width: w0, height: h0 }); }
  c.restore();
}
/** The same on the graphics card, under the canvas, which then has only what stands over the squares. */
function shine({ W, H, d, left, top, wide, high, it }) {
  const { box } = run, hot = paint(box, pixels.data, look, dressing(it), light()) && look === "matter";
  if (hot) halo(box, glowPixels.data, false); else glowPixels.data.fill(0);
  card.draw({ w: box.w, h: box.h, pixels: pixels.data, heat: glowPixels.data, back: behind(W, H, d), size: [W, H], rect: [left, top, wide, high], glow: GLOWS[made.set.glow] * (light() ? 0.4 : 1), high: !dull() && made.hdr ? made.set.high : 1 });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (look === "matter" && it.skin?.over) {
    const [w0, h0] = panel.size;
    ctx.save();
    ctx.beginPath(); ctx.rect(left, top, wide, high); ctx.clip();
    ctx.setTransform(d, 0, 0, d, 0, 0); it.skin.over(ctx, it, { width: w0, height: h0 });
    ctx.restore();
  }
}
/** `whole` puts all of it on the canvas, as for a picture to save. */
function draw(whole = false) {
  const { box } = run, d = Math.min(devicePixelRatio || 1, 2), [w0, h0] = panel.size, W = Math.round(w0 * d), H = Math.round(h0 * d), it = theme();
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const z = Math.min(w0 / box.w, h0 / box.h), X = (w0 - z * box.w) / 2, Y = (h0 - z * box.h) / 2;
  place = { z, x: X, y: Y };
  const left = Math.round(X * d), top = Math.round(Y * d), wide = Math.round(z * box.w * d), high = Math.round(z * box.h * d), at = { W, H, d, left, top, wide, high, it };
  if (shines() && whole !== true) shine(at); else squares(ctx, at);
  drew++;
  ctx.lineWidth = 1.5 * d; ctx.strokeStyle = it.edge; ctx.setLineDash(box.open ? [7 * d, 6 * d] : []); // a dashed edge lets air through
  ctx.beginPath();
  if (box.open) { ctx.moveTo(left, top + high); ctx.lineTo(left, top); ctx.lineTo(left + wide, top); ctx.lineTo(left + wide, top + high); } else ctx.rect(left, top, wide, high);
  ctx.stroke();
  ctx.setLineDash([]);
  if (box.open) { ctx.beginPath(); ctx.moveTo(left, top + high); ctx.lineTo(left + wide, top + high); ctx.stroke(); } // the floor holds
  const q = z * d, count = { t: 0, p: 0 };
  const marks = sensors.map((it) => [it, count[it.kind]++, left + (it.x + 0.5) * q, top + (it.y + 0.5) * q]), e = d / panel.zoom;
  if (set.labels) { // clear of the markers too
    const taken = marks.map(([, , x, y]) => ({ left: x - 9 * e, top: y - 9 * e, w: 18 * e, h: 18 * e }));
    for (const [it, n, x, y] of marks) taken.push(label(ctx, brief(it), n, x, y, e, light(), taken));
  }
  const aimed = ink === "erase" && pointer && !drawing ? nearest(pointer, reach()) : null; // what a press would take away
  if (pointer && form === "fill" && !KINDS[ink] && !aimed && !(drawing && !gives())) reached({ left, top, wide, high, ink: it.ink });
  for (const [it, n, x, y] of marks) marker(ctx, it.kind, n, x, y, e, light(), it.id === held?.id || it.id === aimed?.id);
  if (pointer && !KINDS[ink] && !aimed && form !== "fill") {
    const { width, height } = brush();
    ctx.lineWidth = d; ctx.strokeStyle = it.ink;
    ctx.beginPath();
    if (form === "rectangle") ctx.rect(left + edge(pointer.x, width) * q, top + edge(pointer.y, height) * q, width * q, height * q);
    else ctx.arc(left + pointer.x * q, top + pointer.y * q, Math.max(width / 2, 0.5) * q, 0, 7);
    ctx.stroke();
  }
}
/** All that the brush would fill, a little paler or darker in the picture, or nothing where a press would change nothing. */
function reached({ left, top, wide, high, ink: colour }) {
  const { box } = run, found = region(box, pointer, !gives());
  if (!found.length || (!gives() && already(box, ink, found[0]))) return;
  const { ctx: c, canvas: sheet } = veil?.canvas.width === box.w && veil.canvas.height === box.h ? veil : (veil = new Sheet(box.w, box.h)), px = c.createImageData(box.w, box.h);
  c.fillStyle = colour; c.fillRect(0, 0, 1, 1);
  const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
  for (const i of found) px.data.set([r, g, b, 44], 4 * ((Math.floor(i / box.W) - 1) * box.w + i % box.W - 1));
  c.putImageData(px, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sheet, left, top, wide, high);
  ctx.restore();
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

/** Two logs of all sensors: one for the graphs, with about as many points as they have room for, and one for the table. */
const blank = () => [new Log(4, 240), new Log(2, 6000)];
/** Notes what the sensors read at a time { t, clock }. */
function note(time, now) {
  const { h } = run.box, cm = (n) => Math.round((n + 0.5) / run.fine * 1000) / 1000, its = now.map(({ id, x, y, value }) => ({ id, value, x: cm(x), up: cm(h - 1 - y) }));
  for (const log of logs) log.take(time, its);
}
/** A point on the graphs at once, without waiting for the next steps. */
function point() { note({ t: run.box.heatTime, clock: run.box.t }, readings(run, sensors)); for (const log of logs) log.close(); }
function plot() {
  const css = getComputedStyle($("lab")), colours = { ink: css.getPropertyValue("--soft"), line: css.getPropertyValue("--line"), pens: marker.pens(document.documentElement.dataset.theme === "light") };
  for (const [kind, sheet] of Object.entries(graphs)) {
    const its = sensors.filter((it) => it.kind === kind);
    if (!its.length || sheet.hidden) continue;
    const goal = kind === "t" && run.foreseen ? [run.foreseen.T - K, ...(run.foreseen.to ? [run.foreseen.to - K] : [])] : [];
    chart(sheet, logs[0].points, its, kind === "t" ? { of: (T) => T - K, unit: "°C", least: 10, goal } : { of: (p) => p / ATM, unit: "atm", least: 0.02, goal }, colours);
  }
}
let last = 0;
function read(force = true) {
  const { box } = run, now = performance.now();
  const tip = $("here"), near = pointer && (held ? sensors.find((it) => it.id === held.id) : (KINDS[ink] || (ink === "erase" && !drawing)) && nearest(pointer, reach()));
  if (pointer && !(drawing && !gives() && !KINDS[ink])) {
    const x = Math.max(0, Math.min(box.w - 1, Math.floor(pointer.x))), y = Math.max(0, Math.min(box.h - 1, Math.floor(pointer.y))), words = near ? `<b>${KINDS[near.kind].words} ${sensors.filter((it) => it.kind === near.kind).indexOf(near) + 1}</b>${reading(near)}` : describe(box.at(x, y));
    tip.hidden = !words;
    tip.innerHTML = words;
    const r = canvas.getBoundingClientRect(), room = canvas.parentElement.getBoundingClientRect(), a = r.left - room.left + (place.x + pointer.x * place.z) * panel.zoom, b = r.top - room.top + (place.y + pointer.y * place.z) * panel.zoom;
    tip.style.left = a > room.width - 230 ? "" : `${a + 18}px`; tip.style.right = a > room.width - 230 ? `${room.width - a + 18}px` : "";
    tip.style.top = `${Math.max(4, Math.min(r.bottom - room.top - 76, b - 30))}px`;
  } else tip.hidden = true;
  if (!force && now - last < 200) return;
  last = now;
  steady.show();
  if (made.now.threads !== (far.thread !== null)) made.threads(far.thread !== null);
  made.tell({ work: far.work });
  clock();
  lagging();
  const e = box.energyCount(), s = box.shares(), rows = [[box.volts ? "Heat and current put in" : "Heat you or the plate gave", e.heat], ["Put in by hand or tap", e.hand], [box.open ? "Shone in from outside" : null, e.glow], [box.open ? "Came in with air and splashes" : null, e.vent], ["Change in the box", e.change, "sum"]];
  $("count").innerHTML = rows.filter(([w]) => w).map(([w, v, c = ""]) => `<dt class="${c}">${w}</dt><dd class="${c}">${joules(v)}</dd>`).join("")
    + `<dt>It holds, above 25 °C</dt><dd></dd>` + [["as warmth", s.warmth], ["as melting and boiling", s.latent], ...(s.fuel > 1 ? [["as fuel", s.fuel]] : []), ["as motion and height", s.moving]].map(([w, v]) => `<dt>&emsp;${w}</dt><dd>${joules(v)}</dd>`).join("");
  $("check").textContent = `Unaccounted for: ${Math.abs(e.error) < 1e-3 ? "less than 0.001 J" : joules(Math.abs(e.error))}.`;
  law(e);
  list();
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
const say = (words) => panel.say(words);

// --- what draws the picture, and what works it out ----------------------------------------------------------------------

/** The graphics card's own canvas, once there is one (light.js), and why there is none. */
let card = null, none = globalThis.navigator?.gpu ? "card" : "gpu", starting = null, drew = 0;
const wide = matchMedia("(dynamic-range: high)");
/** Whether the card draws. A processor that acts as one does so only if somebody asks. */
const shines = () => card !== null && (made.set.drawn === "card" || (made.set.drawn === "auto" && !card.slow));
/** Why nothing is brighter than white, as a name in WHY, or nothing where it can be. */
const dull = () => (!card ? none : !shines() ? "canvas" : !card.hdr ? "tones" : !wide.matches ? "screen" : "");
function lit() {
  if (!card && !starting && none !== "gpu" && made.set.drawn !== "canvas") starting = lightFor().then((it) => {
    if (it.no) { none = it.no; lit(); return; }
    card = it;
    it.canvas.className = "light";
    it.canvas.setAttribute("aria-hidden", "true");
    canvas.after(it.canvas);
    it.lost.then(() => { it.canvas.remove(); card = null; none = "card"; lit(); }); // starting stays, so it isn't tried over and over
    lit();
  }).catch(() => { none = "card"; lit(); });
  const why = dull();
  if (card) card.canvas.hidden = !shines();
  Object.assign(globalThis, { labHdr: !why, labHdrWhy: WHY[why] });
  made.tell({ drawn: shines() ? "card" : "canvas", why });
  lay();
  if (run) draw();
}
/** The card's canvas lies exactly under the other. */
function lay() {
  if (!card) return;
  const { style } = card.canvas;
  style.left = `${canvas.offsetLeft}px`; style.top = `${canvas.offsetTop}px`; style.width = canvas.style.width; style.height = canvas.style.height;
}
wide.addEventListener("change", lit);
const made = graphics(document.querySelector('[data-part="graphics"]'), {
  change: (what) => { if (what === "engine") far.use(made.set.engine); else if (what === "readout") metered(); else lit(); },
  time: async () => { const it = await far.time(run, sensors); if (!playing) far.leave(); pace.anew(); return it; },
  acted,
});
far.engine = made.set.engine;
/** Pictures a second, how long a step takes, and what does both. */
let since_ = 0, metre = "";
function metered(now = performance.now()) {
  const it = $("meter"), rate = 1000 * drew / (now - since_), { work } = far;
  it.hidden = made.set.readout !== "on";
  if (since_ && now - since_ < 950) return;
  metre = `${playing ? `${Math.round(rate)} pictures a second` : "Paused"}${work && playing ? ` · ${work.ms.toFixed(1)} ms a step in ${{ rust: "Rust", card: "Rust and on the GPU", js: "JavaScript" }[work.engine]}` : ""} · drawn by ${shines() ? `the GPU${!dull() && made.hdr ? ", HDR" : ""}` : "the canvas"}`;
  since_ = now; drew = 0;
  if (it.textContent !== metre) it.textContent = metre;
}

// --- what leaves the lab and comes back ------------------------------------------------------------------------------

/** What goes into a link to the lab as it stands. The panel has the page's style in it already. */
const link = () => new URLSearchParams({ scene: name, ...linked(set, run.scene), ...panel.link(), ...worn(document.documentElement.dataset) }).toString();
const save = () => pack(run, { settings: Object.fromEntries(new URLSearchParams(linked({ ...set, sensors: written(sensors, run.box) }, run.scene))), look });
/** A box from a file. All of it is made ready first, so a file that turns out to be wrong anywhere leaves the box that is here as it was. */
async function bring(text) {
  const { run: other, page } = await unpack(text), to = settings(new URLSearchParams({ ...page.settings, fine: other.fine }), other.scene), its = sensorsOf(to.sensors, other);
  up(drawing);
  remember(false);
  run = Object.assign(other, { opened: true }); set = to;
  look = [...$("view").options].some((o) => o.value === page.look) ? page.look : "matter";
  sensors = its.map(numbered);
  logs = blank();
  changed = true;
  shown();
}
/** The log as a table for the visitor. A page inside another one may have its own way, `labSave`, which says whether the file was kept. */
$("log").addEventListener("click", async () => {
  const all = logs[1].copy(), count = { t: 0, p: 0 }, gone = { t: 0, p: 0 }, stay = new Set(sensors.map((it) => it.id)), file = named(`joule-box-${name}`, "csv");
  all.close();
  const was = [...new Set(all.points.flatMap((it) => [...it.at.keys()]))].filter((id) => !stay.has(id)).sort((a, b) => a - b);
  const words = `\ufeff${table(all.points, [...sensors.map(({ id, kind }) => ({ id, kind, name: `${KINDS[kind].words} ${++count[kind]}` })), ...was.map((id) => ({ id, kind: kinds.get(id), name: `${KINDS[kinds.get(id)].words} taken away ${++gone[kinds.get(id)]}` }))])}`;
  const blob = new Blob([words], { type: "text/csv" });
  if (globalThis.labSave) { try { if (!await globalThis.labSave(file, blob)) say("Nothing was saved."); } catch { say("That couldn’t be saved."); } return; }
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: file });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
});

// --- the loop --------------------------------------------------------------------------------------------------------

/** One step, here. */
function tick() { took([stepped(run, sensors, () => blast(run.box.dt))]); }
/** What the page makes of steps that are done, here or in the other thread. */
function took(steps) {
  for (const { t, clock: fallen, before, after, burst, now } of steps) {
    steady.begin(before);
    note({ t, clock: fallen }, now);
    steady.take(now, after);
    if (burst) say(`The glass burst at ${(burst / ATM).toFixed(1)} atm over the air outside`);
  }
  if (run.box.platePower !== Number($("plate").value)) { $("plate").value = run.box.platePower; tell(); }
  wired();
}
let drawn = null; // where the brush was in the last picture
function frame(now) {
  requestAnimationFrame(frame);
  const most = Number(made.set.frames) || 0;
  if (most && now - before < 1000 / most - 4) return;
  const wall = Math.max(0, now - before) / 1000, passed = Math.min(0.05, wall);
  before = now;
  panel.clock(run.box.t);
  if (made.set.readout === "on") metered(now);
  if (!playing || document.hidden) return;
  const from = run.box.t;
  let news = true;
  if (far.ready) {
    if (!far.has(run)) far.take(run, sensors);
    const steps = far.news();
    if (steps) took(steps);
    far.due(passed * panel.speed, 0.05 * panel.speed, sensors, gun());
    heated = pointer;
    news = steps !== null;
  } else {
    owed += passed * panel.speed;
    const begin = performance.now();
    while (owed >= run.box.dt) {
      tick();
      owed -= run.box.dt;
      if (performance.now() - begin > (pace.slow ? 28 : 14)) { owed = 0; break; } // too much for this computer: the box runs slower, and no less exactly
    }
  }
  if (wall < 1) pace.took(wall, run.box.t - from, wall * panel.speed); else pace.anew(); // the page has been out of sight
  if (news || drawn !== pointer) { draw(); drawn = pointer; }
  read(false);
}
const play = () => { far.leave(); pace.anew(); playing = !playing; panel.playing(playing); };

// --- controls --------------------------------------------------------------------------------------------------------

/** Something was chosen by hand for the box that is here. */
const choose = (what) => { set = settled(set, what); changed = true; };
const visit = (next) => { const was = past.length; open(next, fresh(set), true); if (past.length > was || past.length === 12) say("Undo brings back the box that was here."); };
const swatches = (rows, kind) => rows.map(([id, words, colour]) => `<button type="button" data-ink="${id}" data-tip="${kind}:${id}"><i style="background:${colour}"></i>${words}</button>`).join("");
$("tools").innerHTML = swatches(TOOLS, "tool");
const first = INKS.findIndex(([id]) => id === CHEMISTRY);
for (const [id, inks] of [["palette", INKS.slice(0, first)], ["chemistry", INKS.slice(first)]]) $(id).innerHTML = swatches(inks.map(([id, words, kind, , melted]) => [id, words, { lava: "#ff7b2e", hotiron: "#e8502a", embers: "#e8502a", hydrogen: "#5c8fe0", methane: "#4fb0a6", wall: "var(--edge)" }[id] ?? (kind ? swatch(kind, !!melted && kind === WATER) : "transparent")]), "ink");
for (const it of [$("tools"), $("palette"), $("chemistry")]) it.addEventListener("click", (e) => { const to = e.target.closest("[data-ink]"); if (to) pick(to.dataset.ink); });
function pick(next) { ink = next; mark(); tell(); draw(); }
function mark() { for (const it of document.querySelectorAll("[data-ink]")) it.setAttribute("aria-pressed", String(it.dataset.ink === ink));
  $("size").max = LARGEST[which()]; $("size").value = size[which()]; // in this order, or the old limit would cut it off
  $("tall").max = LARGEST[which()]; $("tall").value = tall[which()];
  $("about").textContent = inkLine(ink);
  $("for-power").hidden = !gives();
  if (gives()) $("power").value = strength[which()];
}
for (const kind of ["t", "p"]) $(`add-${kind}`).addEventListener("click", () => { pick(kind); say("Press in the box to put it there."); });
$("labels").addEventListener("change", (e) => { set = settled(set, { labels: e.target.value || undefined }); draw(); });
$("view").addEventListener("change", (e) => { look = e.target.value; draw(); });
$("squares").addEventListener("change", (e) => { open(name, settled(set, { squares: e.target.value })); say("Started over. Undo brings the old one back."); });
$("fine").addEventListener("change", (e) => { const fine = Number(e.target.value); open(name, settled(set, { fine, sensors: rescaled(set.sensors, fine / run.fine) })); say("Started over. Undo brings the old one back."); });
$("refit").addEventListener("click", () => open());
choices($("form"), { name: "form", label: "Shape", options: SHAPES, value: form, change: (to) => {
  form = to;
  const two = to === "rectangle";
  $("for-tall").hidden = !two;
  $("spans").classList.toggle("two", two);
  $("size").disabled = to === "fill";
  document.querySelector('label[for="size"]').textContent = two ? "Width" : "Brush";
  tell(); draw();
} });
$("tall").addEventListener("input", (e) => { tall[which()] = Number(e.target.value); tell(); draw(); });
$("size").addEventListener("input", (e) => { size[which()] = Number(e.target.value); tell(); draw(); });
$("power").addEventListener("input", (e) => { strength[which()] = Number(e.target.value); tell(); });
$("rate").addEventListener("input", (e) => { hand({ do: "rate", to: RATES[Number(e.target.value)] }); choose({ heat: run.box.heatRate }); tell(); });
$("volts").addEventListener("input", (e) => { hand({ do: "volts", to: Number(e.target.value) }); choose({ volts: run.box.volts }); tell(); });
$("plate").addEventListener("input", (e) => { hand({ do: "plate", to: Number(e.target.value) }); choose({ plate: run.box.platePower }); tell(); read(); });
$("load").addEventListener("input", (e) => { choose({ load: Number(e.target.value) }); weigh(); tell(); read(); });
$("walls").addEventListener("change", (e) => { choose({ edge: e.target.value }); hand({ do: "walls", to: set.edge }); tell(); read(); draw(); });
new MutationObserver(() => { if (run) { draw(); plot(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-look"] });

const cards = scenes.map(({ name: id, title, group }) => ({ id, name: title, group }));
const all = gallery($("gallery"), { scenes: cards, groups, still, load: (it) => visit(it.id), now: () => cards.find((it) => it.id === name) });
panel = labPanel($("lab"), {
  name: "thermokit-joule-box", looks, also: [$("gallery")],
  scenes: { open: all.open, preset: "Load preset…" },
  time: { play, again: () => open(), step: () => { if (playing) play(); tick(); read(); draw(); }, speed: () => {}, undo },
  share: { link, name: () => `joule-box-${name}`, save, open: bring, picture: () => { draw(true); setTimeout(draw); }, words: { save: "Save", open: "Load", opened: "Opened. Undo brings back the box that was here." } },
  change: (what) => { if (what === "size") { resized(); lay(); } else if (run) { draw(); plot(); } },
});
for (const it of $("lab").querySelectorAll(".pick > label, .control > label")) if (Object.hasOwn(SETTING_WORDS, it.textContent)) it.dataset.tip = `setting:${it.textContent}`;
tips($("lab"), (key) => explain(key, TOOLS));
panel.playing(playing);
mark();
resized();
lit();
$("lab").dataset.ready = "yes";
dispatchEvent(new CustomEvent("lab-ready", { detail: { link } }));
requestAnimationFrame(frame);
