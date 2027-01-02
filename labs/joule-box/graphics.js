// The settings for what works out the box and what draws it. They are about this computer and not about the box, so the browser keeps them, and a link doesn't have them.
// HDR is the page's own, which the menu behind its circle has too: `data-hdr` on <html>, and the event "physics-kits-hdr". A radio button with the name "hdr" sets it (tools/pages/parts.mjs).
import { choices } from "./choices.js";
import { WHY } from "./light.js";

const KEY = "thermokit-joule-box-graphics";
export const KEPT = { engine: ["auto", "rust", "card", "js"], drawn: ["auto", "card", "canvas"], glow: ["off", "soft", "strong"], frames: ["screen", "60", "30"], readout: ["off", "on"] };
export const USUAL = { engine: "auto", drawn: "auto", glow: "soft", frames: "screen", readout: "off", high: 4 };
export const GLOWS = { off: 0, soft: 1, strong: 1.8 }, HIGHEST = 8;
const NAMES = { rust: "Rust", card: "GPU", js: "JavaScript" };

/** What the browser has kept, with the usual for whatever makes no sense. */
export function kept(text) {
  let its = null;
  try { its = JSON.parse(text ?? "null"); } catch { /* not ours */ }
  const high = Number(its?.high);
  return { ...Object.fromEntries(Object.entries(KEPT).map(([key, all]) => [key, all.includes(its?.[key]) ? its[key] : USUAL[key]])), high: its && high >= 1.5 && high <= HIGHEST ? high : USUAL.high };
}
const ms = (n) => `${n < 10 ? n.toFixed(1) : n.toFixed(0)} ms`;
/** What the timings say, in words. `card` is the name of the card, or null. */
export function timed({ ms: its, card }, acted = false) {
  const all = Object.entries(its).sort(([, a], [, b]) => a - b);
  if (!all.length) return "";
  const [[best, least]] = all, list = ["rust", "card", "js"].filter((key) => key in its).map((key) => `${NAMES[key]} ${ms(its[key])}`).join(", ");
  const verdict = all.length > 1 && all[1][1] < 1.05 * least ? `${NAMES[best]} and ${NAMES[all[1][0]]} are about as quick.` : `${NAMES[best]} is the quickest.`;
  return `For a step of this box: ${list}. ${verdict} Real time needs 8.3 ms.${card === null ? " There is no GPU that it can use." : acted ? " The GPU here is a processor that acts as one." : ""}`;
}

/**
 * Fills `part`, the place for them in the panel. `change(what)` hears of every choice: "engine", "drawn", "hdr", "glow", "frames" or "readout". `time()` measures the engines and gives { ms, card }, or null.
 * Gives the choices as they are, and `tell` for what the page finds out: { work, drawn, why, threads }.
 */
export function graphics(part, { change, time, acted = () => false }) {
  const root = document.documentElement, $ = (id) => part.querySelector(`#${id}`);
  let store = null;
  try { store = localStorage.getItem(KEY); } catch { /* it lasts for this page */ }
  const set = kept(store), put = (key, value) => { set[key] = value; try { localStorage.setItem(KEY, JSON.stringify(set)); } catch { /* as above */ } change(key); };
  const on = () => root.dataset.hdr !== "off", row = (id, given) => choices($(id), { name: id, value: set[id], change: (value) => put(id, value), ...given });
  const engine = row("engine", { label: "Engine", tip: "setting:Engine", options: [["auto", "Auto"], ["rust", "Rust"], ["card", "GPU"], ["js", "JavaScript"]] });
  const drawn = row("drawn", { label: "Drawing", tip: "setting:Drawing", options: [["auto", "Auto"], ["card", "GPU"], ["canvas", "Canvas"]] });
  const hdr = choices($("for-hdr"), { name: "hdr", label: "HDR", tip: "setting:HDR", value: on() ? "on" : "off", options: [["on", "On"], ["off", "Off"]] });
  row("glow", { label: "Glow", tip: "setting:Glow", options: [["off", "Off"], ["soft", "Soft"], ["strong", "Strong"]] });
  row("frames", { label: "Frames", tip: "setting:Frames", options: [["screen", "Follow the screen"], ["60", "60"], ["30", "30"]] });
  row("readout", { label: "Readout", tip: "setting:Readout", options: [["off", "Off"], ["on", "On"]] });
  addEventListener("physics-kits-hdr", () => { hdr.value = on() ? "on" : "off"; shown(); change("hdr"); });
  const high = $("high");
  Object.assign(high, { min: 1.5, max: HIGHEST, step: 0.5, value: set.high });
  high.addEventListener("input", () => { set.high = high.valueAsNumber; shown(); });
  high.addEventListener("change", () => put("high", high.valueAsNumber));
  const now = { work: null, drawn: "canvas", why: "gpu", threads: true };
  const say = (it, words) => { if (it.textContent !== words) it.textContent = words; it.hidden = !words; };
  function shown() {
    const { work, why, threads } = now, hot = !why;
    say($("engine-now"), !threads ? "This browser gives the lab no thread, so Rust runs in the page." : !work ? "It shows here once the box runs." : `Now ${NAMES[work.engine]}, ${ms(work.ms)} a step.${work.trying ? " Measuring." : set.engine === "card" && work.engine !== "card" ? " No GPU that it can use." : set.engine === "rust" && work.engine === "js" ? " No Rust in this browser." : ""}`);
    say($("drawn-now"), now.drawn === "card" ? "Now the GPU." : set.drawn === "card" ? `Now the canvas: ${WHY[why] === WHY.gpu ? "this browser has no WebGPU" : WHY.card}.` : "Now the canvas.");
    say($("hdr-now"), hot ? "" : `Not here: ${WHY[why]}.`);
    for (const key of ["on", "off"]) hdr.allow(key, hot);
    $("for-high").hidden = !hot || !on();
    $("high-now").textContent = `${set.high}× white`;
    say($("graphics-now"), [work && NAMES[work.engine], now.drawn === "card" ? "drawn by the GPU" : "drawn by the canvas", hot && on() && "HDR"].filter(Boolean).join(", "));
  }
  const more = part.querySelector("details"), OPEN = `${KEY}-open`;
  try { more.open = localStorage.getItem(OPEN) === "yes"; more.addEventListener("toggle", () => { try { localStorage.setItem(OPEN, more.open ? "yes" : "no"); } catch { /* it lasts for this page */ } }); } catch { /* as above */ }
  const button = $("time");
  button.addEventListener("click", async () => {
    if (button.getAttribute("aria-busy") === "true") return;
    button.setAttribute("aria-busy", "true"); // not `disabled`, which would take the focus away
    say($("timed"), "Measuring. The box stands still for a few seconds.");
    const it = await time();
    button.setAttribute("aria-busy", "false");
    say($("timed"), it ? timed(it, acted(it.card)) : "It can’t be measured here.");
  });
  const tell = (what) => { Object.assign(now, what); shown(); };
  for (const key of ["rust", "card", "js"]) engine.allow(key, true);
  shown();
  return { set, tell, now, get hdr() { return on(); }, threads(there) { for (const key of ["rust", "card", "js"]) engine.allow(key, there); button.disabled = !there; tell({ threads: there }); }, drawn };
}
