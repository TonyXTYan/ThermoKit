// The brush of the Joule Box that heats and cools.
import { WALL } from "../../js/joule-data.js";

/** The largest brush in centimetres, for matter and for heat, and how strong the one for heat can be, in W on the clock of falling. */
export const LARGEST = { matter: 12, heat: 40 }, POWERS = [300, 1000, 3000, 10000, 30000, 100000];

/**
 * Gives a box the heat `q`, or takes it if q < 0, shared out along the way of a round brush of `size` squares from a to b. Each place on the way
 * gives its part to the solids and liquids under the brush. Gas alone takes a fortieth of it, or it would be white-hot at once.
 * However large q is and however long the brush stays over it, no square changes by more than about `most` kelvins, nor goes far past 60 K or 2600 K.
 */
export function heatAlong(box, a, b, size, q, most = 50) {
  const r = Math.max(size / 2, 1), n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, size / 3))), gets = new Map();
  for (let s = 0; s <= n; s++) {
    const cx = a.x + (b.x - a.x) * s / n, cy = a.y + (b.y - a.y) * s / n, part = (s === 0 || s === n ? 0.5 : 1) / n, under = []; // halves at the ends, where the next move goes on
    for (let y = Math.max(0, Math.floor(cy - r)); y <= cy + r && y < box.h; y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= cx + r && x < box.w; x++)
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r + 0.1 && box.mat[box.at(x, y)] !== WALL) under.push(box.at(x, y));
    const solid = under.filter((i) => box.mat[i]), to = solid.length ? solid : under;
    for (const i of to) gets.set(i, (gets.get(i) ?? 0) + q * part / (solid.length ? to.length : to.length * 40));
  }
  for (const [i, had] of gets) if (q > 0 ? box.T[i] < 2600 : box.T[i] > 60) box.warm(i, Math.max(-most * box.cap[i], Math.min(most * box.cap[i], had)));
}
