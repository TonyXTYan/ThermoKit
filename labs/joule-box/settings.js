// What a visitor chose in place of the scene's own values. A link carries it, and Undo brings back what belonged to the earlier box.
// Settings are never changed in place: `settled` gives new ones. So whoever keeps them, as the pile for Undo does, keeps them as they were.

import { readSensors } from "../../js/joule-sensors.js";

/** How large a box is, about, in cm². With squares of 1 cm that is also how many it has. */
export const SQUARES = { few: 6500, usual: 10240, many: 20000 };
/** Into how many a centimetre can be cut. */
export const FINE = [1, 2, 3];
const EDGES = ["open", "closed", "bath"];

/** From the words of a link: the clock of heat, the power of the plate in W, the weight on the lid in atm, the edge, the size of the box and of its squares, and the sensors. What isn't there, or makes no sense, stays the scene's own. */
export function settings(asked = new URLSearchParams()) {
  const between = (key, low, high) => { const n = Number(asked.get(key) || NaN); return Number.isFinite(n) ? Math.min(high, Math.max(low, n)) : undefined; };
  return Object.freeze({
    heat: between("heat", 1, 240), plate: between("plate", -4000, 20000), load: between("load", 0, 3),
    edge: EDGES.find((it) => it === asked.get("edge")), squares: Object.hasOwn(SQUARES, asked.get("squares") ?? "") ? asked.get("squares") : "usual",
    fine: FINE.find((it) => String(it) === asked.get("fine")) ?? 1,
    sensors: readSensors(asked.get("sensors")) ? asked.get("sensors") : undefined,
  });
}
export const settled = (set, what) => Object.freeze({ ...set, ...what });
/** For another scene. Only the size of the box and of its squares goes along, which is about the computer and not about the scene. */
export const fresh = ({ squares, fine }) => settled(settings(), { squares, fine });
/** The part of them that a link needs. */
export const linked = (set) => Object.fromEntries(Object.entries(set).filter(([key, it]) => it !== undefined && !(key === "squares" && it === "usual") && !(key === "fine" && it === 1)));
