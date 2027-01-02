// The brushes of the Joule Box that give and take: heat, and air.
import { ATM, WALL } from "../../js/joule-data.js";
import { region, stride, under } from "./shapes.js";

/** The largest brush in centimetres, for matter and for heat, and how strong the one for heat can be, in W on the clock of falling. */
export const LARGEST = { matter: 12, heat: 40, air: 40 }, POWERS = [300, 1000, 3000, 10000, 30000, 100000];
/** How fast the one for air raises the pressure where the gas can't get away, in Pa a second on the clock of falling, and how fast it lowers that from 1 atm. */
export const RUSHES = [0.1, 0.3, 1, 3, 10, 30].map((it) => it * ATM);

/**
 * The places where a brush is on its way from a to b: the squares under it, walls left out, and the part of the time it is there. A width in squares is enough for a round one (shapes.js).
 * With the shape "fill" it is at b all the time, and has the whole body there, frozen or molten, or all gas that hangs together.
 */
function* places(box, a, b, brush) {
  const it = typeof brush === "number" ? { width: brush } : brush, free = (squares) => squares.filter((i) => box.mat[i] !== WALL);
  if (it.shape === "fill") { yield [free(region(box, b)), 1]; return; }
  const wide = { ...it, width: Math.max(it.width, it.shape === "rectangle" ? 1 : 2) }, n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / stride(it)));
  for (let s = 0; s <= n; s++) yield [free(under(box, wide, a.x + (b.x - a.x) * s / n, a.y + (b.y - a.y) * s / n)), (s === 0 || s === n ? 0.5 : 1) / n]; // halves at the ends, where the next move goes on
}

/**
 * Gives a box the heat `q`, or takes it if q < 0, shared out along the way of a brush from a to b. Each place on the way
 * gives its part to the solids and liquids under the brush. Gas alone takes a fortieth of it, or it would be white-hot at once.
 * However large q is and however long the brush stays over it, no square changes by more than about `most` kelvins, nor goes far past 60 K or 2600 K.
 */
export function heatAlong(box, a, b, brush, q, most = 50) {
  const gets = new Map();
  for (const [under, part] of places(box, a, b, brush)) {
    const solid = under.filter((i) => box.mat[i]), to = solid.length ? solid : under;
    for (const i of to) gets.set(i, (gets.get(i) ?? 0) + q * part / (solid.length ? to.length : to.length * 40));
  }
  for (const [i, had] of gets) if (q > 0 ? box.T[i] < 2600 : box.T[i] > 60) box.warm(i, Math.max(-most * box.cap[i], Math.min(most * box.cap[i], had)));
}

/**
 * Lets air in along the way, or gas out if dp < 0, in every square of gas under the brush: as much as raises its pressure by dp where the brush is all the time.
 * Gas goes out as with a vacuum pump, which takes the same volume every second whatever the pressure: that falls by the same share each time, and by dp at 1 atm.
 * It stops at 20 atm and at a twentieth of one, and above 2600 K and below 60 K. Bubbles in a liquid and the pores of a powder are left alone.
 */
export function airAlong(box, a, b, brush, dp) {
  const gets = new Map();
  for (const [under, part] of places(box, a, b, brush)) for (const i of under) if (!box.mat[i]) gets.set(i, (gets.get(i) ?? 0) + dp * part);
  for (const [i, had] of gets) {
    const p = box.P[i], T = box.T[i];
    if (had > 0 ? p < 20 * ATM && T < 2600 : p > ATM / 20 && T > 60) box.pump(i, had > 0 ? Math.min(had, 20 * ATM - p) : Math.max(p * Math.expm1(had / ATM), ATM / 20 - p));
  }
}

/** What a brush { at, width, shape, height, power, air } does in `dt` seconds on its way from `from`. Heat goes by the clock of heat, and air by that of falling. */
export function blow(box, from, it, dt) {
  if (it.air) airAlong(box, from, it.at, it, it.power * dt); else heatAlong(box, from, it.at, it, it.power * box.pace * dt);
}
