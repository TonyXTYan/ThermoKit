// The brushes of the Joule Box that give and take: heat, and air.
import { ATM, CO2, N2, O2, STEAM, WALL, gases } from "../../js/joule-data.js";
import { light } from "../../js/joule-chemistry.js";
import { region, stride, under } from "./shapes.js";

/** The largest brush in centimetres, for matter and for heat, and how strong the one for heat can be, in W on the clock of falling. */
export const LARGEST = { matter: 12, heat: 40, air: 40, fire: 20 }, POWERS = [300, 1000, 3000, 10000, 30000, 100000];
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

/** What comes out of a gas burner with air to spare, by mass, and how hot, in K. */
const FLAME = { mix: [[N2, 0.74], [O2, 0.06], [STEAM, 0.09], [CO2, 0.11]], T: 1900 };
/**
 * A burner's flame along the way, with `q` joules on the clock of falling. Hot gas comes into every square of gas under the brush, and brings its enthalpy. What is solid or liquid there takes half as much
 * as the brush for heat would give it, `warmth`, and fireworks catch fire. In a square that is shut in it stops at 3 atm.
 */
export function flameAlong(box, a, b, brush, q, warmth) {
  const h = FLAME.mix.reduce((s, [k, part]) => { const v = gases[k]; return s + part * (v.e + (v.a + v.r) * FLAME.T + v.b * FLAME.T ** 2 / 2); }, 0), over = FLAME.mix.reduce((s, [k, part]) => { const v = gases[k]; return s + part * ((v.a + v.r) * (FLAME.T - box.T0) + v.b * (FLAME.T ** 2 - box.T0 ** 2) / 2); }, 0);
  const gets = new Map();
  for (const [under, part] of places(box, a, b, brush)) for (const i of under) gets.set(i, (gets.get(i) ?? 0) + part / under.length);
  for (const [i, part] of gets) {
    if (box.mat[i]) { if (!light(box, i) && box.T[i] < FLAME.T) box.warm(i, Math.min(warmth * part / 2, 50 * box.cap[i])); continue; }
    const had = box.gasMass(i), dm = Math.min(q * part / over, 0.3 * had + 1e-7);
    if (!(box.P[i] < 3 * ATM) || box.out[i]) continue;
    const was = box.squareEnergy(i);
    for (const [k, share] of FLAME.mix) { box.g[k][i] += share * dm; box.with(k); box.moles.vent[k] -= share * dm; }
    box.U[i] += dm * h;
    box.touched++;
    box.settle(i);
    box.count.hand += box.squareEnergy(i) - was;
    box.flame[i] = Math.max(box.flame[i], 0.75); box.hue[i] = 0;
  }
}

/** What a brush { at, width, shape, height, power, air, fire } does in `dt` seconds on its way from `from`. Heat goes by the clock of heat, and air and fire by that of falling. */
export function blow(box, from, it, dt) {
  if (it.fire) flameAlong(box, from, it.at, it, it.power * dt, it.power * box.pace * dt); else if (it.air) airAlong(box, from, it.at, it, it.power * dt); else heatAlong(box, from, it.at, it, it.power * box.pace * dt);
}
