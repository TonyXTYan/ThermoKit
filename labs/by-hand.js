import { trail, stable } from "../js/thermo.js";
import { hottest } from "./temperature.js";

// A path that the reader makes. Moving the piston is insulated, so it changes the
// energy by work alone. Heat goes in with the piston locked, or free to move at
// constant pressure. Each move is a step, and the steps play back like any other path.
export const handRoom = [6, 30]; // the sizes that the piston reaches, in L or m²
const kinds = { v: "adiabatic", t: "isochoric", f: "isobaric" }, most = 40;
const same = (x, y) => Math.abs(x - y) < 1e-6 * y;
const near = 0.25, wide = 0.5; // how close counts as there, and what one tap of heat does to a free piston, in L

export class ByHand {
  constructor(start, goal) {
    // One tap of heat with the piston locked. Some twenty of them go from the start to the goal.
    const warm = Math.max(25, 5 * Math.round(Math.abs(goal.T - start.T) / 100));
    Object.assign(this, { start, goal, warm, steps: [], t: 0 });
    this.#rebuild();
  }
  #rebuild() {
    this.path = trail(this.start, this.steps.map(([code, x]) => [kinds[code], x]));
  }
  get end() { return this.steps.length; }
  get gas() { return this.path.at(this.t); }
  seek(t) { this.t = Math.min(t, this.end); }
  advance(by) { this.seek(this.t + by); }
  /** Whether the gas is in the same final state as on the two ready-made paths. */
  get there() {
    const { gas, goal } = this;
    return same(gas.V, goal.V) && same(gas.T, goal.T);
  }

  // Go on from where the path is shown, so a step that was rewound ends there.
  #cut() {
    const { t, gas } = this, whole = Math.floor(t);
    this.steps = this.steps.slice(0, whole).concat(t > whole ? [[this.steps[whole][0], this.steps[whole][0] === "t" ? gas.T : gas.V]] : []);
    this.#rebuild();
  }
  // The same kind of move again only makes the last step longer or shorter.
  #add(code, x) {
    const was = this.steps, old = this.path, t = this.t;
    try {
      this.#cut();
      const from = this.steps.at(-1)?.[0] === code ? this.steps.slice(0, -1) : this.steps;
      const corner = from.length === this.steps.length ? this.path.states.at(-1) : this.path.states.at(-2);
      const back = (code === "t" ? corner.T : corner.V) === x;
      this.steps = back ? from : [...from, [code, x]];
      if (this.steps.length > most) throw new RangeError("No room for another step");
      this.#rebuild();
      const last = Math.max(0, this.end - 1);
      const passed = Array.from({ length: 9 }, (_, i) => this.path.at(this.end && last + i / 8));
      if (!passed.every(s => stable(s) && s.T >= 1 && s.T <= Math.max(10 * hottest, 2 * this.goal.T) && s.V >= handRoom[0] && s.V <= handRoom[1])) throw new RangeError("Out of reach");
      this.t = this.end;
      return true;
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      Object.assign(this, { steps: was, path: old, t });
      return false;
    }
  }

  /** Push or pull the insulated piston to a size. Close to the goal it stops there. */
  move(V) {
    V = Math.min(handRoom[1], Math.max(handRoom[0], V));
    if (Math.abs(V - this.goal.V) < near) V = this.goal.V;
    return V !== this.gas.V && this.#add("v", V);
  }
  /** One tap of the burner (+1) or the ice (−1). It stops at the goal on its way. */
  heat(sign, free) {
    const { gas, goal } = this;
    const key = free ? "V" : "T", by = sign * (free ? wide : this.warm), to = gas[key] + by;
    // With the piston locked the goal counts only at its own size.
    const stop = (free || same(gas.V, goal.V)) && sign * (goal[key] - gas[key]) > 1e-9 * goal[key] && sign * (to - goal[key]) >= 0;
    const limit = free ? Math.min(handRoom[1], Math.max(handRoom[0], to)) : Math.max(10, to);
    return limit !== gas[key] && this.#add(free ? "f" : "t", stop ? goal[key] : limit);
  }

  /** The steps as text for a link, like "v18.5,t450". */
  get text() { return this.steps.map(([code, x]) => code + Number(x.toPrecision(9))).join(); }
  /** Takes up such a text as far as it makes sense. Anyone can write a link. */
  open(text) {
    for (const part of String(text).split(",").slice(0, most)) {
      const x = /^[vtf]\d+(\.\d+)?$/.test(part) ? Number(part.slice(1)) : NaN;
      if (!Number.isFinite(x) || !this.#add(part[0], x)) break;
    }
    this.t = this.end;
  }
}
