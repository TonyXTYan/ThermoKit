import { axes } from "./stat-axes.js";
import { ink, soft, hot, label, round } from "./space.js";
import { energyText, workTone, storedTone } from "./energy-bands.js";

// Q, W and ΔU along the path, in joules since its start. The other path is dashed.
export const energyLines = [["Q", hot], ["W", workTone], ["dU", storedTone]];
const sign = { Q: "Q", W: "W", dU: "ΔU" };
const along = path => Array.from({ length: 1 + 40 * path.kinds.length }, (_, i) => i / 40);

// Round numbers for the scale, zero among them.
function rounds(low, high) {
  const rough = (high - low) / 5 || 1, ten = 10 ** Math.floor(Math.log10(rough)), step = ten * [1, 2, 2.5, 5, 10].find(r => r * ten >= rough);
  const first = Math.floor(low / step), last = Math.ceil(high / step);
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}

// Names at the right end of the lines, pushed apart where they would touch.
function apart(list, gap, low, high) {
  const sorted = list.toSorted((a, b) => a.y - b.y);
  sorted.forEach((it, i) => { it.y = Math.max(it.y, low, i ? sorted[i - 1].y + gap : low); });
  for (let i = sorted.length - 1; i >= 0; i--) sorted[i].y = Math.min(sorted[i].y, high - gap * (sorted.length - 1 - i));
  return sorted;
}

export function energyChart({ path, other, gas, t, pointer }) {
  const end = Math.max(1, path.kinds.length), rows = along(path), others = other ? along(other).filter(at => at <= end) : [];
  const all = [path, ...(other ? [other] : [])].flatMap(p => p.states.concat([0.5, 1.5].filter(at => at < p.kinds.length).map(p.at))).flatMap(s => [s.Q, s.W, s.dU]);
  // A path that goes nowhere has no energies to scale by, and its zeros still need a place.
  const still = all.every(x => Math.abs(x) < 0.05), low = still ? -1 : Math.min(0, ...all), ticks = rounds(low, still ? 1 : Math.max(0, ...all));
  const plot = axes({ x: [0, end * 1.12], y: [ticks[0], ticks.at(-1)], yticks: ticks, xlabel: "Legs of the path", ylabel: "Energy (J)",
    xticks: Array.from({ length: end + 1 }, (_, i) => i).filter(i => end <= 10 || i % Math.ceil(end / 10) === 0) });
  const lines = (p, at, width, more) => energyLines.map(([key, tone]) => plot.curve(at.map(t => [t, p.at(t)[key]]), tone, width, more)).join("");
  const read = pointer == null ? null : Math.min(path.kinds.length, Math.max(0, (pointer - plot.x(0)) / (plot.x(1) - plot.x(0))));
  const shown = read == null ? gas : path.at(read), place = plot.x(read ?? t);
  const last = path.states.at(-1);
  const ends = apart(energyLines.map(([key, tone]) => ({ key, tone, y: plot.y(last[key]) + 5 })), 17, 40, 262);
  const left = place > 330, lane = left ? place - 10 : place + 10;
  const tags = read == null ? "" : `<g class="cursor" pointer-events="none"><path d="M${round(place)} 40V258" stroke="${ink}" stroke-width="1.2"/>
    ${apart(energyLines.map(([key, tone]) => ({ key, tone, y: plot.y(shown[key]) - 8 })), 19, 54, 252).map(({ key, tone, y }) =>
      `<text x="${round(lane)}" y="${round(y)}" text-anchor="${left ? "end" : "start"}" font-size="15" font-weight="600" fill="${ink}" stroke="var(--paper)" stroke-width="5" stroke-linejoin="round" paint-order="stroke"><tspan fill="${tone}">${sign[key]}</tspan> ${energyText(shown[key])}</text>`).join("")}</g>`;
  return `${plot.grid}${low < 0 ? `<path d="M${plot.x(0)} ${plot.y(0)}H489" stroke="var(--edge)" stroke-width="1.4"/>` : ""}
    <g opacity=".7">${others.length ? lines(other, others, 1.8, 'stroke-dasharray="6 5"') : ""}</g>
    ${path.kinds.length ? lines(path, rows, 2.4) : ""}
    ${path.kinds.length ? ends.map(({ key, tone, y }) => label(round(plot.x(end) + 9), round(y), sign[key], tone, 16, "start")).join("") : ""}
    ${read == null ? `<path d="M${round(place)} 40V258" stroke="${soft}" stroke-width="1.3" stroke-dasharray="4 4"/>` : ""}
    ${energyLines.map(([key, tone]) => plot.dot(read ?? t, shown[key], tone, 5)).join("")}${tags}`;
}
