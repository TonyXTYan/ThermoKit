// What a hand can do to a box, each as a plain object, so that it can also be done to the same box in another thread:
//
//   act(run, { do: "stroke", ink, a, b, width })   draws from a to b, in squares
//   act(run, { do: "rate" | "plate" | "load" | "walls", to })
//
// Heat is not one of them: it goes on for as long as the brush is held, with every step (brush.js).
import { WALL, WATER, SAND, STONE, COPPER, IRON, LEAD, GLASS, NITROGEN, DRYICE, ETHANOL, WOOD, COAL, COFFEE, SIEVE, H2, PLATE, ATM } from "../../js/joule-data.js";

const K = 273.15;
/** What can be drawn with: a name, words, a kind of matter, °C, and whether it is molten. */
export const INKS = [
  ["sand", "Sand", SAND, 20], ["water", "Water", WATER, 20, true], ["ice", "Ice", WATER, -15], ["stone", "Stone", STONE, 20], ["lava", "Lava", STONE, 1200, true],
  ["copper", "Copper", COPPER, 20], ["iron", "Iron", IRON, 20], ["hotiron", "Red-hot iron", IRON, 1000], ["lead", "Lead", LEAD, 20], ["glass", "Glass", GLASS, 20],
  ["nitrogen", "Nitrogen", NITROGEN, 77 - K, true], ["dryice", "Dry ice", DRYICE, -79], ["ethanol", "Spirit", ETHANOL, 20, true], ["wood", "Wood", WOOD, 20], ["coal", "Charcoal", COAL, 20], ["coffee", "Coffee", COFFEE, 20], ["sieve", "Sieve", SIEVE, 20], ["embers", "Embers", COAL, 850], ["hydrogen", "Hydrogen", 0, 20],
  ["plate", "Hot plate", PLATE, 20], ["wall", "Wall", WALL, 20], ["air", "Air", 0, 20],
];

function dab(box, ink, cx, cy, width) {
  const r = width / 2, it = INKS.find(([id]) => id === ink);
  if (!it) return;
  const [, , kind, t, melted] = it;
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    if (x < 0 || y < 0 || x >= box.w || y >= box.h || (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > r * r + 0.1) continue;
    const i = box.at(x, y);
    if (ink === "hydrogen") { if (!box.mat[i]) box.gas(i, { [H2]: 1 }); continue; }
    if (kind && box.mat[i] === kind && (box.wet[i] > 0) === !!melted) continue;
    if (kind && melted !== undefined && box.mat[i] && !melted) continue;
    if (!kind && !box.mat[i] && !box.g[H2][i]) continue;
    if (kind && kind !== WALL && melted && box.mat[i]) continue; // a liquid is poured into gas alone
    box.put(i, kind, t + K);
  }
}
const ACTS = {
  stroke({ box }, { ink, a, b, width }) {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, width / 3)));
    for (let s = 1; s <= n; s++) dab(box, ink, a.x + (b.x - a.x) * s / n, a.y + (b.y - a.y) * s / n, width);
    box.refresh();
  },
  rate({ box }, { to }) { box.heatRate = to; },
  plate({ box }, { to }) { box.platePower = to; },
  load(run, { to }) {
    const { box, scene } = run;
    for (const lid of box.lids) box.loadLid(lid, Math.max(to * ATM, 100));
    if (scene.name === "weight") run.foreseen = scene.foresee(box);
  },
  walls({ box }, { to }) { box.walls(to); },
};
export const act = (run, it) => ACTS[it.do](run, it);
