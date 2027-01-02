// What a visitor chose in place of the scene's own values. A link carries it, and Undo brings back what belonged to the earlier box.
// Settings are never changed in place: `settled` gives new ones. So whoever keeps them, as the pile for Undo does, keeps them as they were.

import { readSensors } from "../../js/joule-sensors.js";

/** How large a box is, about, in cm². With squares of 1 cm that is also how many it has. `few` is as small as the scene allows. */
export const SQUARES = { few: 0, usual: 10240, many: 20000 };
/** Into how many a centimetre can be cut. */
export const FINE = [1, 2, 3, 4];
/** The size of the box and of its squares: what was chosen by hand, or else what suits the scene. */
export const sizes = (set, scene) => ({ squares: set.squares ?? scene.squares ?? "usual", fine: set.fine ?? scene.fine ?? 1 });
const EDGES = ["open", "closed", "bath"];

/** From the words of a link: the clock of heat, the power of the plate in W, the voltage of the electrodes, the weight on the lid in atm, the edge, the size of the box and of its squares, the sensors, and whether each has a label with what it reads. What isn't there, or makes no sense, stays the scene's own.
 *  So does the size of the squares where it is that of the `scene`: it came along for the sensors, and nobody chose it. */
export function settings(asked = new URLSearchParams(), scene = {}) {
  const between = (key, low, high) => { const n = Number(asked.get(key) || NaN); return Number.isFinite(n) ? Math.min(high, Math.max(low, n)) : undefined; };
  return Object.freeze({
    heat: between("heat", 1, 240), plate: between("plate", -4000, 20000), volts: between("volts", 0, 60), load: between("load", 0, 3),
    edge: EDGES.find((it) => it === asked.get("edge")), squares: Object.hasOwn(SQUARES, asked.get("squares") ?? "") ? asked.get("squares") : undefined,
    fine: FINE.find((it) => String(it) === asked.get("fine") && it !== (scene.fine ?? 1)),
    labels: asked.get("labels") === "on" ? "on" : undefined,
    sensors: readSensors(asked.get("sensors")) ? asked.get("sensors") : undefined,
  });
}
export const settled = (set, what) => Object.freeze({ ...set, ...what });
/** For another scene. Only the size of the box and of its squares goes along, where it was chosen by hand, and the labels: that is about the computer and the visitor, and not about the scene. */
export const fresh = ({ squares, fine, labels }) => settled(settings(), { squares, fine, labels });
/** The part of them that a link needs. The places of the sensors count in squares, so the size of those goes with them. */
export const linked = (set, scene = {}) => Object.fromEntries(Object.entries(set.sensors ? { ...set, fine: sizes(set, scene).fine } : set).filter(([, it]) => it !== undefined));
