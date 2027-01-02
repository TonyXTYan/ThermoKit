import { ink, soft, hot, label, round } from "./space.js";

// The first law drawn on a cylinder. A band for Q enters or leaves at the base, a band
// for W at the piston, and a level beside the gas shows how much U has changed. All
// three count from the start of the path and have one scale, in units of the picture
// per joule: the widths of the bands and the height of the level.
export const workTone = "var(--work)";
export const storedTone = "var(--stored)";
// The page has these in labs/style.css, and slides and cards take them from here.
export const energyColours = {
  dark: { work: "#b794f6", stored: "#56d0c8" },
  light: { work: "#7446c4", stored: "#00806b" },
};

const widest = 150, tallest = 168, foot = 250; // the widest band, the highest level, and the bottom of its column
const mid = 247; // the axis of the cylinder
const rungs = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

// The scale holds for all paths and every moment, so that nothing is redrawn to another
// scale while the path runs.
const scales = new WeakMap();
export function energyScale({ path, both, hand }) {
  if (scales.has(path)) return scales.get(path);
  // A loop that has only begun is drawn as if it had PV to deal with.
  let peak = hand?.loop ? hand.start.P * hand.start.V : 0, low = 0, high = 0;
  for (const p of [path, ...both]) for (let i = 0; i <= 12 * p.kinds.length; i++) {
    const { Q, W, dU } = p.at(i / 12);
    peak = Math.max(peak, Math.abs(Q), Math.abs(W), Math.abs(dU));
    low = Math.min(low, dU);
    high = Math.max(high, dU);
  }
  peak ||= 1;
  const ten = 10 ** Math.floor(Math.log10(peak)), nice = ten * rungs.find(r => r * ten >= peak * (1 - 1e-12));
  const perJoule = Math.min(widest / nice, tallest / (high - low || 1));
  const found = { perJoule, low, high };
  scales.set(path, found);
  return found;
}

// 5000 J and the like, as long as it fits beside the base.
function ruler(perJoule) {
  const most = 62 / perJoule, ten = 10 ** Math.floor(Math.log10(most));
  return ten * [5, 2, 1].find(r => r * ten <= most);
}

export function energyText(x) {
  const big = Math.abs(x) >= 1e6, size = Math.abs(big ? x / 1000 : x).toFixed(1);
  return (Number(size) === 0 ? "" : x < 0 ? "−" : "+") + size + (big ? " kJ" : " J");
}
// What the sign means, in words. Less than half of the last digit counts as nothing.
const way = (x, more, less, none) => Math.abs(x) < 0.05 ? none : x > 0 ? more : less;
export const energyWords = ({ Q, W, dU }) => ({
  Q: way(Q, "Q went in", "Q went out", "Q"),
  W: way(W, "W done by the gas", "W done on the gas", "W"),
  dU: way(dU, "ΔU gained", "ΔU lost", "ΔU"),
});

// An arrow whose shaft is as wide as its energy. `tail` and `tip` are heights.
function band(left, right, tail, tip) {
  const neck = tip + (tip < tail ? 1 : -1) * Math.min(24, Math.max(11, 0.22 * (right - left)), 0.45 * Math.abs(tip - tail)), middle = (left + right) / 2;
  return `M${round(left)} ${round(tail)}V${round(neck)}H${round(left - 6)}L${round(middle)} ${round(tip)}L${round(right + 6)} ${round(neck)}H${round(right)}V${round(tail)}Z`;
}
const filled = (d, tone, name) => `<path class="${name}" d="${d}" fill="${tone}" fill-opacity=".78" stroke="${tone}" stroke-width="1.5" stroke-linejoin="round"/>`;
const dashed = (d, tone) => `<path class="other-path" d="${d}" fill="none" stroke="${tone}" stroke-width="1.6" stroke-dasharray="4 3" stroke-linejoin="round" opacity=".75"/>`;

const baseBand = (Q, px, base) => { const w = Math.abs(Q) * px, [tail, tip] = Q > 0 ? [base + 50, base] : [base, base + 50]; return band(mid - w / 2, mid + w / 2, tail, tip); };
// It stands right of the rod, and reaches behind it only when it has to.
const liftBand = (W, px, [x, y], reach) => { const w = Math.abs(W) * px, right = x + reach, high = Math.max(8, y - 62), [tail, tip] = W > 0 ? [y, high] : [high, y]; return band(right - w, right, tail, tip); };

/** The bands for one frame. `lid` is the point of the piston where W leaves, `reach` how
 * far the band may go to the right of it, and `base` the height just under the gas. */
export function energyBands(frame, { lid, reach = 92, base = 292, labels = ["energy", "other", "gauges"], card = false }) {
  const { gas, other } = frame, { perJoule: px, low, high } = energyScale(frame);
  const words = energyWords(gas), named = labels.includes("energy"), compare = labels.includes("other") && other;
  const zero = foot + low * px, level = zero - gas.dU * px, seen = x => Math.abs(x) * px > 0.3;
  const total = compare && { Q: other.Q, W: other.W, dU: other.dU };
  const { mode, hint } = flowOf(frame);
  // What the heat does at this moment. The page and the slides show the one that fits.
  const now = (way, tone, head) => `<path class="flow-${way}" d="${[146, 160].map(x => `M${x} ${base + 4}v17${head}`).join("")}" fill="none" stroke="${tone}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  const bar = ruler(px);
  return `<g class="energy-bands" data-heat="${mode}" pointer-events="none">
    <desc id="heat-description">${describe(frame, words, hint)}</desc>
    ${frame.load ? loading(frame.load, lid) : ""}
    ${mode === "insulated" ? `<g stroke="currentColor" stroke-width="1.6" fill="none"><path d="M${mid - 84} ${base - 9}h168v7h-168Z"/><path d="${Array.from({ length: 21 }, (_, i) => `M${mid - 82 + 8 * i} ${base - 2}l6-7`).join("")}"/></g>` : ""}
    ${seen(gas.Q) ? filled(baseBand(gas.Q, px, base), hot, "band-heat") : ""}
    ${seen(gas.W) ? filled(liftBand(gas.W, px, lid, reach), workTone, "band-work") : ""}
    ${total && seen(total.Q) ? dashed(baseBand(total.Q, px, base), hot) : ""}
    ${total && seen(total.W) ? dashed(liftBand(total.W, px, lid, reach), workTone) : ""}
    <g class="energy-level"><rect x="114" y="${round(zero - high * px)}" width="22" height="${round(Math.max(2, (high - low) * px))}" rx="3" fill="var(--well)" stroke="${soft}" stroke-width="1.3"/>
      ${seen(gas.dU) ? `<rect class="band-stored" x="115" y="${round(Math.min(zero, level))}" width="20" height="${round(Math.abs(zero - level))}" fill="${storedTone}" fill-opacity=".8"/><path d="M118 ${round(level + (gas.dU > 0 ? 9 : -9))}l7 ${gas.dU > 0 ? -6 : 6} 7 ${gas.dU > 0 ? 6 : -6}" fill="none" stroke="var(--paper)" stroke-width="2.2" ${Math.abs(gas.dU) * px < 14 ? 'visibility="hidden"' : ""}/>` : ""}
      ${total ? `<path class="other-path" d="M109 ${round(zero - total.dU * px)}H141" stroke="${storedTone}" stroke-width="2" stroke-dasharray="4 3"/>` : ""}
      <path d="M110 ${round(zero)}H140" stroke="${ink}" stroke-width="1.8"/></g>
    ${card || !["in", "out", "none"].includes(mode) ? "" : now("in", hot, "m-5-12 5-5 5 5") + now("out", "var(--blue)", "m-5-5 5 5 5-5")}${!card && ["in", "out"].includes(mode) ? label(153, base + 36, frame.kind === "leaky" ? "leak" : "now", soft, 13) : ""}
    ${named ? `<g class="energy-names">
      ${label(26, 186, words.dU, storedTone, 14, "start")}${label(26, 204, energyText(gas.dU), ink, 14, "start")}
      ${label(342, 317, words.Q, hot, 16, "start")}${label(342, 336, energyText(gas.Q), ink, 16, "start")}
      ${label(362, 19, words.W, workTone, 15, "start")}${label(362, 38, energyText(gas.W), ink, 16, "start")}
      <path d="M12 ${base + 36}v6h${round(bar * px)}v-6" fill="none" stroke="${soft}" stroke-width="1.5"/>${label(round(18 + bar * px), base + 44, bar >= 1e6 ? bar / 1000 + " kJ" : bar + " J", soft, 13, "start")}
    </g>` : ""}</g>`;
}

// What rests on a free piston, left of its rod: four discs for the load at the start, and
// a heap where the load changes grain by grain.
function loading({ size, grains }, [x, y]) {
  const at = x - 47;
  if (grains) {
    const high = Math.min(54, 9 * Math.sqrt(4 * size)), wide = 12 + high / 2;
    return `<path class="load grains" d="M${round(at - wide)} ${round(y)}Q${round(at - wide / 3)} ${round(y - high * .55)} ${round(at)} ${round(y - high)}Q${round(at + wide / 3)} ${round(y - high * .55)} ${round(at + wide)} ${round(y)}A${round(wide)} ${round(wide * .3)} 0 0 1 ${round(at - wide)} ${round(y)}Z" style="fill:color-mix(in srgb,var(--ink) 34%,var(--paper))" stroke="${ink}" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="${[[-.45, .1], [-.1, .3], [.3, .12], [.05, .6], [-.2, .05], [.55, .02]].map(([u, v]) => `M${round(at + u * wide)} ${round(y - v * high)}h.1`).join("")}" stroke="${ink}" stroke-width="2" stroke-linecap="round" opacity=".55"/>`;
  }
  const discs = Math.min(9, Math.max(1, Math.round(4 * size))), deep = 6;
  return `<g class="load" style="fill:color-mix(in srgb,var(--ink) 34%,var(--paper))" stroke="${ink}" stroke-width="1.3">${Array.from({ length: discs }, (_, i) => { const top = y - deep * (i + 1); return `<path d="M${round(at - 21)} ${round(top)}v${deep}a21 6 0 0 0 42 0v-${deep}"/><ellipse cx="${round(at)}" cy="${round(top)}" rx="21" ry="6"/>`; }).join("")}</g>`;
}

// What the heat does on the leg that is shown.
function flowOf({ path, kind, leg, t, hand, gas }) {
  if (kind === "leaky") {
    const by = hand.start.T - gas.T, still = Math.abs(by) < 0.005;
    return { mode: still ? "none" : by > 0 ? "in" : "out", hint: `Step ${leg + 1}, leaking walls, ${still ? "as warm as the room" : by > 0 ? "heat leaks in" : "heat leaks out"}` };
  }
  if (kind === "sudden") return { mode: "insulated", hint: `Step ${leg + 1}, the load changed at once, insulated` };
  if (!path.kinds.length) return { mode: "none", hint: "At the start" };
  if (t === path.kinds.length && path.kinds.length > 1) return { mode: "complete", hint: "End of the path" };
  const delta = kind === "adiabatic" ? 0 : path.states[leg + 1].Q - path.states[leg].Q;
  const mode = kind === "adiabatic" ? "insulated" : Math.abs(delta) < 0.05 ? "none" : delta > 0 ? "in" : "out";
  const says = { insulated: "insulated", none: "no heat", in: "heat goes in", out: "heat goes out" }[mode];
  return { mode, hint: `Leg ${leg + 1}, ${kind}, ${says}` };
}
const spoken = x => x.replace("+", "").replace("−", "").replace(" kJ", " kilojoules").replace(" J", " joules");
function describe({ gas, kind }, words, hint) {
  const say = (name, x, none) => words[name].length > 2 ? `${words[name]}: ${spoken(energyText(x))}` : none;
  return `${hint}.${kind === "isochoric" ? " The piston is locked." : ""} Since the start: ${say("Q", gas.Q, "Q is zero")}, ${say("W", gas.W, "W is zero")}, ${say("dU", gas.dU, "ΔU is zero")}.`;
}
