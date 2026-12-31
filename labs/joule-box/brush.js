// The brushes of the Joule Box that give and take: heat, and air.
import { ATM, WALL } from "../../js/joule-data.js";

/** The largest brush in centimetres, for matter and for heat, and how strong the one for heat can be, in W on the clock of falling. */
export const LARGEST = { matter: 12, heat: 40, air: 40 }, POWERS = [300, 1000, 3000, 10000, 30000, 100000];
/** How fast the one for air raises the pressure where the gas can't get away, in Pa a second on the clock of falling, and how fast it lowers that from 1 atm. */
export const RUSHES = [0.1, 0.3, 1, 3, 10, 30].map((it) => it * ATM);

/** The places where a round brush of `size` squares is on its way from a to b: the squares under it, walls left out, and the part of the time it is there. */
function* places(box, a, b, size) {
  const r = Math.max(size / 2, 1), n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, size / 3)));
  for (let s = 0; s <= n; s++) {
    const cx = a.x + (b.x - a.x) * s / n, cy = a.y + (b.y - a.y) * s / n, under = [];
    for (let y = Math.max(0, Math.floor(cy - r)); y <= cy + r && y < box.h; y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= cx + r && x < box.w; x++)
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r + 0.1 && box.mat[box.at(x, y)] !== WALL) under.push(box.at(x, y));
    yield [under, (s === 0 || s === n ? 0.5 : 1) / n]; // halves at the ends, where the next move goes on
  }
}

/**
 * Gives a box the heat `q`, or takes it if q < 0, shared out along the way of a round brush of `size` squares from a to b. Each place on the way
 * gives its part to the solids and liquids under the brush. Gas alone takes a fortieth of it, or it would be white-hot at once.
 * Check 60 K and 2600 K before the stroke. Limit the energy by the current heat capacity times `most` kelvins.
 * A final stroke can cross a threshold. The rest of the step can change the temperature independently.
 */
export function heatAlong(box, a, b, size, q, most = 50) {
  const gets = new Map();
  for (const [under, part] of places(box, a, b, size)) {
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
export function airAlong(box, a, b, size, dp) {
  const gets = new Map();
  for (const [under, part] of places(box, a, b, size)) for (const i of under) if (!box.mat[i]) gets.set(i, (gets.get(i) ?? 0) + dp * part);
  for (const [i, had] of gets) {
    const p = box.P[i], T = box.T[i];
    if (had > 0 ? p < 20 * ATM && T < 2600 : p > ATM / 20 && T > 60) box.pump(i, had > 0 ? Math.min(had, 20 * ATM - p) : Math.max(p * Math.expm1(had / ATM), ATM / 20 - p));
  }
}

/** What a brush { at, width, power, air } does in `dt` seconds on its way from `from`. Heat goes by the clock of heat, and air by that of falling. */
export function blow(box, from, it, dt) {
  if (it.air) airAlong(box, from, it.at, it.width, it.power * dt); else heatAlong(box, from, it.at, it.width, it.power * box.pace * dt);
}
