// What a hand can do to a box, each as a plain object, so that it can also be done to the same box in another thread:
//
//   act(run, { do: "stroke", ink, a, b, width, shape, height })   draws from a to b, in squares, with a brush of shapes.js. With the shape "fill" only b counts. The ink "erase" leaves air
//   act(run, { do: "rate" | "plate" | "volts" | "load" | "walls", to })
//
// Heat is not one of them: it goes on for as long as the brush is held, with every step (brush.js).
import { region, stride, under } from "./shapes.js";
import { WALL, WATER, SAND, STONE, COPPER, IRON, LEAD, GLASS, NITROGEN, DRYICE, ETHANOL, WOOD, COAL, COFFEE, SIEVE, POWDER, FUSE, STAR, ROCKET, MAGNESIUM, CATHODE, ANODE, H2, METHANE, PLATE, ATM, matter } from "../../js/joule-data.js";

const K = 273.15;
/** What can be drawn with: a name, words, a kind of matter, °C, and whether it is molten. */
export const INKS = [
  ["sand", "Sand", SAND, 20], ["water", "Water", WATER, 20, true], ["ice", "Ice", WATER, -15], ["stone", "Stone", STONE, 20], ["lava", "Lava", STONE, 1200, true],
  ["copper", "Copper", COPPER, 20], ["iron", "Iron", IRON, 20], ["hotiron", "Red-hot iron", IRON, 1000], ["lead", "Lead", LEAD, 20], ["glass", "Glass", GLASS, 20],
  ["nitrogen", "Nitrogen", NITROGEN, 77 - K, true], ["dryice", "Dry ice", DRYICE, -79], ["ethanol", "Spirit", ETHANOL, 20, true], ["wood", "Wood", WOOD, 20], ["coal", "Charcoal", COAL, 20], ["coffee", "Coffee", COFFEE, 20], ["sieve", "Sieve", SIEVE, 20], ["embers", "Embers", COAL, 850], ["hydrogen", "Hydrogen", 0, 20],
  ["plate", "Hot plate", PLATE, 20], ["wall", "Wall", WALL, 20],
  ["rocket", "Rocket", ROCKET, 20], ["star", "Star", STAR, 20], ["powder", "Powder", POWDER, 20], ["fuse", "Fuse", FUSE, 20], ["methane", "Methane", 0, 20], ["magnesium", "Magne­sium", MAGNESIUM, 20],
  ["cathode", "Electrode −", CATHODE, 20], ["anode", "Electrode +", ANODE, 20],
];
/** The first of those that stand under Chemistry. */
export const CHEMISTRY = "rocket";
const GASES = { hydrogen: H2, methane: METHANE };
/** What a pair of electrodes starts with, in volts. */
export const VOLTS = 20;
const ERASER = ["erase", "Eraser", 0, 20];

const inkOf = (ink) => (ink === "erase" ? ERASER : INKS.find(([id]) => id === ink));
/** Whether a square holds just what the ink would put there, so that nothing is done to it. */
export function already(box, ink, i) {
  const [, , kind, , melted] = inkOf(ink);
  return kind ? box.mat[i] === kind && box.wet[i] > 0 === !!melted : ink === "erase" && !box.mat[i] && !box.kinds.some((k) => k > 3 && box.g[k][i] > 0);
}
/** Puts the ink into these squares. What is poured goes into gas alone, unless it was `meant` for just these squares. */
function dab(box, ink, squares, meant = false) {
  const it = inkOf(ink);
  if (!it) return;
  const [, , kind, t, melted] = it;
  for (const i of squares) {
    if (GASES[ink]) { if (!box.mat[i]) box.gas(i, { [GASES[ink]]: 1 }); continue; }
    if (already(box, ink, i) || (melted && box.mat[i] && !meant)) continue;
    box.put(i, kind, t + K);
  }
}
const ACTS = {
  stroke({ box }, { ink, a, b, ...brush }) {
    if (matter[inkOf(ink)?.[2]]?.pole && !box.volts && !box.poles.length) box.volts = VOLTS;
    if (brush.shape === "fill") dab(box, ink, region(box, b, true), true);
    else {
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / stride(brush)));
      for (let s = 1; s <= n; s++) dab(box, ink, under(box, brush, a.x + (b.x - a.x) * s / n, a.y + (b.y - a.y) * s / n));
    }
    box.refresh();
  },
  rate({ box }, { to }) { box.heatRate = to; },
  plate({ box }, { to }) { box.platePower = to; },
  volts({ box }, { to }) { box.volts = to; },
  load(run, { to }) {
    const { box, scene } = run;
    for (const lid of box.lids) box.loadLid(lid, Math.max(to * ATM, 100));
    if (scene.name === "weight") run.foreseen = scene.foresee(box);
  },
  walls({ box }, { to }) { box.walls(to); },
};
export const act = (run, it) => ACTS[it.do](run, it);
