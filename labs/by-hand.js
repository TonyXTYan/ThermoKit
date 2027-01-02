import { trail, stable, suddenEnd } from "../js/thermo.js";
import { hottest } from "./temperature.js";

// A path that the reader makes. With insulated walls, moving the piston changes the
// energy by work alone. Heat goes in with the piston locked, or free to move at constant
// pressure. A free piston carries a load, which can change at once or grain by grain.
// Where the walls leak, time passes as well. Each move is a step, and the steps play back
// like any other path.
export const handRoom = [6, 30]; // the sizes that the piston reaches, in L or m²
const kinds = { v: "adiabatic", t: "isochoric", f: "isobaric", d: "sudden", w: "leaky" }, most = 60;
const same = (x, y) => Math.abs(x - y) < 1e-6 * y;
const near = 0.25, wide = 0.5; // how close counts as there, and what one tap of heat does to a free piston, in L
export const pouring = 10; // seconds to add or take the grains one by one, where the walls leak
const pause = 0.6; // seconds without a move after which a stroke is over

// The heat that went into the gas and the heat that came out, each by itself.
const parts = 64;
function heats(path, upTo) {
  let hot = 0, cold = 0, Tmax = -Infinity, Tmin = Infinity;
  for (let i = 0; i < upTo; i++) {
    if (path.kinds[i] === "adiabatic" || path.kinds[i] === "sudden") continue;
    const end = Math.min(1, upTo - i), leaky = path.kinds[i] === "leaky", n = leaky ? parts : 1;
    let last = path.at(i);
    for (let k = 0; k <= n; k++) {
      const s = path.at(i + end * k / n), q = s.Q - last.Q;
      if (q > 0) hot += q; else cold -= q;
      Tmax = Math.max(Tmax, s.T);
      Tmin = Math.min(Tmin, s.T);
      last = s;
    }
  }
  return { hot, cold, Tmax, Tmin };
}

export class ByHand {
  #idle = Infinity; // since the last move of the piston, in seconds on the clock
  constructor(start, goal, { loop = false, leaky = false, conductance = 4 } = {}) {
    // One tap of heat with the piston locked. Some twenty of them go from the start to the goal.
    const warm = Math.max(25, 5 * Math.round(Math.abs(goal.T - start.T) / 100));
    Object.assign(this, { start, goal, loop, leaky, conductance, warm, steps: [], t: 0 });
    this.#rebuild();
  }
  #rebuild() {
    this.path = trail(this.start, this.steps.map(([code, x, seconds]) =>
      [kinds[code], x, code === "w" ? { seconds, conductance: this.conductance, room: this.start.T } : undefined]));
  }
  get end() { return this.steps.length; }
  get gas() { return this.path.at(this.t); }
  /** Time on the clock up to here. Only strokes and waits between leaking walls take time. */
  get seconds() {
    return this.steps.reduce((sum, [code, , s], i) => sum + (code === "w" ? s * Math.min(1, Math.max(0, this.t - i)) : 0), 0);
  }
  seek(t) { this.t = Math.min(t, this.end); }
  advance(by) { this.seek(this.t + by); }
  /** Whether the gas is in the final state of the two ready-made paths, or back at its start. */
  get there() {
    const { gas, goal } = this;
    return same(gas.V, goal.V) && same(gas.T, goal.T) && !(this.loop && this.t < 2);
  }
  /** What the loop comes to so far: heat in, heat out, the net work, the share of the heat
   * that became work and the most that any engine could make of it between the same temperatures. */
  get balance() {
    const { hot, cold, Tmax, Tmin } = heats(this.path, this.t), { W } = this.gas;
    return { hot, cold, W, share: W > 0 && hot > 0 ? W / hot : null, limit: hot > 0 && cold > 0 ? 1 - Tmin / Tmax : null };
  }
  // How long the step at t takes to play back: a stroke between leaking walls has its own time.
  get #length() {
    const [code, , seconds] = this.steps[Math.min(this.end - 1, Math.floor(this.t))] ?? [];
    return code === "w" ? seconds : code === "d" ? 1 : 3;
  }
  /** How fast the step that is shown plays back, in steps a second. */
  get pace() { return 1 / Math.max(1e-3, this.#length); }
  /** Plays back for some seconds. Each step takes its own time, also within one picture. */
  play(seconds) {
    while (seconds > 0 && this.t < this.end) {
      const next = Math.floor(this.t) + 1, length = this.#length, left = (next - this.t) * length;
      if (seconds < left) return this.seek(this.t + seconds / length);
      this.seek(next);
      seconds -= left;
    }
  }
  /** Where the last stroke between leaking walls began, for the curves that it lies between. */
  get stroke() {
    if (!this.leaky) return null;
    const { states } = this.path;
    let i = Math.min(this.end - 1, Math.floor(this.t));
    // A wait comes after its stroke, and leaves the curves where they are.
    while (i >= 0 && this.steps[i][0] === "w" && states[i].V === states[i + 1].V) i--;
    return i >= 0 && this.steps[i][0] === "w" ? states[i] : this.gas.unsettled ? null : this.gas;
  }
  /** The kind of the step that is on its way, if it is not over yet. */
  get under() { return this.t < this.end ? kinds[this.steps[Math.floor(this.t)][0]] : null; }
  /** What the other way of changing the load would have done from the same state, after such a step. */
  get otherWay() {
    const i = this.end - 1, way = this.steps[i]?.[0] === "d" ? "d" : this.loaded;
    if (way !== "d" && way !== "g") return null;
    const from = this.path.states[i], P = this.path.states[i + 1].P;
    const code = way === "d" ? "v" : "d", V = this.#sizeAt(P, V => trail(from, [[kinds[code], V]]).states[1].P, from.V, 200);
    if (V === null) return null;
    const path = trail(from, [[kinds[code], V]]);
    return { path, W: path.W, mine: this.path.states[i + 1].W - from.W, sudden: code === "d" };
  }

  // What comes next starts where a jump ends, since there is no state to stop in on the way.
  #land() { if (this.gas.unsettled) this.seek(Math.ceil(this.t)); }

  // Go on from where the path is shown, so a step that was rewound ends there.
  #cut() {
    const { t, gas } = this, whole = Math.floor(t);
    if (t > whole) {
      const [code, , seconds] = this.steps[whole];
      const cut = [code, code === "t" ? gas.T : gas.V, ...(code === "w" ? [seconds * (t - whole)] : [])];
      this.steps = [...this.steps.slice(0, whole), cut];
    } else this.steps = this.steps.slice(0, whole);
    this.#rebuild();
  }
  // The same kind of move again only makes the last step longer or shorter.
  #add(code, x, seconds, joined = code !== "d" && code !== "w") {
    const was = this.steps, old = this.path, t = this.t;
    try {
      this.#cut();
      const from = joined && this.steps.at(-1)?.[0] === code ? this.steps.slice(0, -1) : this.steps;
      const corner = from.length === this.steps.length ? this.path.states.at(-1) : this.path.states.at(-2);
      const back = code !== "w" && (code === "t" ? corner.T : corner.V) === x;
      this.steps = back ? from : [...from, code === "w" ? [code, x, seconds] : [code, x]];
      if (this.steps.length > most) throw new RangeError("No room for another step");
      this.#rebuild();
      const last = Math.max(0, this.end - 1);
      const passed = Array.from({ length: 9 }, (_, i) => this.path.at(this.end && last + i / 8));
      if (!passed.every(s => (s.unsettled || stable(s)) && s.T >= 1 && s.T <= Math.max(10 * hottest, 2 * this.goal.T) && s.V >= handRoom[0] && s.V <= handRoom[1])) throw new RangeError("Out of reach");
      this.t = this.end;
      this.loaded = null;
      this.asleep = false;
      return true;
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      Object.assign(this, { steps: was, path: old, t });
      return false;
    }
  }

  /** Push or pull the piston to a size. Close to the goal it stops there. Where the walls
   * leak, the stroke takes the seconds that have passed since the piston was last at rest. */
  move(V, seconds = 0) {
    this.#land();
    V = Math.min(handRoom[1], Math.max(handRoom[0], V));
    if (Math.abs(V - this.goal.V) < near) V = this.goal.V;
    const { gas } = this;
    if (V === gas.V) return false;
    if (!this.leaky) return this.#add("v", V);
    const last = this.t === this.end ? this.steps.at(-1) : null, from = last && this.path.states.at(-2);
    // One stroke goes on while the piston keeps moving the same way.
    const on = last?.[0] === "w" && this.#idle <= pause && from && (last[1] - from.V) * (V - last[1]) > 0;
    // The time at rest that the clock has already given to this stroke is part of it.
    const done = this.#add("w", V, on ? last[2] + seconds : Math.max(seconds, 1 / 60), on);
    if (done) this.#idle = 0;
    return done;
  }
  /** Time passes between leaking walls. Return whether anything changed. */
  wait(seconds) {
    if (!this.leaky || this.asleep || this.t !== this.end) return false;
    const { gas, start } = this, last = this.steps.at(-1);
    this.#idle += seconds;
    // At the temperature of the room there is nothing to wait for.
    if (Math.abs(gas.T - start.T) < 9e-7 * start.T) return false;
    const from = last?.[0] === "w" ? this.path.states.at(-2) : null;
    // A short rest still belongs to the stroke. After it the gas stands by itself.
    const on = from && (this.#idle <= pause || last[1] === from.V), { loaded } = this;
    const done = this.#add("w", gas.V, on ? last[2] + seconds : seconds, !!on);
    this.loaded = on ? loaded : null;
    return done;
  }
  /** One tap of the burner (+1) or the ice (−1). It stops at the goal on its way. */
  heat(sign, free) {
    this.#land();
    const { gas, goal } = this;
    const key = free ? "V" : "T", by = sign * (free ? wide : this.warm), to = gas[key] + by;
    // With the piston locked the goal counts only at its own size.
    const stop = (free || same(gas.V, goal.V)) && sign * (goal[key] - gas[key]) > 1e-9 * goal[key] && sign * (to - goal[key]) >= 0;
    const limit = free ? Math.min(handRoom[1], Math.max(handRoom[0], to)) : Math.max(10, to);
    return limit !== gas[key] && this.#add(free ? "f" : "t", stop ? goal[key] : limit);
  }

  // The size at which a process reaches a pressure. In each of them the pressure falls as the gas grows.
  #sizeAt(P, pressure, from, room) {
    const at = V => { try { return pressure(V); } catch (e) { if (e instanceof RangeError) return V < from ? Infinity : 0; throw e; } };
    let lo = handRoom[0] / 4, hi = room;
    if (at(hi) > P || at(lo) < P) return null;
    for (let i = 0; i < 80 && hi - lo > 1e-13 * hi; i++) {
      const mid = (lo + hi) / 2;
      if (at(mid) > P) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }
  // The step that changes the load by a factor, or nothing where the piston has no room for it.
  #loading(factor, atOnce) {
    const { gas } = this, leaks = !atOnce && this.leaky;
    const code = atOnce ? "d" : leaks ? "w" : "v", leg = leaks ? { seconds: pouring, conductance: this.conductance, room: this.start.T } : undefined;
    const pressure = atOnce ? V => suddenEnd(gas, V).load : V => trail(gas, [[kinds[code], V, leg]]).states[1].P;
    const V = this.#sizeAt(factor * gas.P, pressure, gas.V, handRoom[1]);
    return V === null || V < handRoom[0] ? null : [code, V, leaks ? pouring : undefined];
  }
  canLoad(factor, atOnce) { return !this.gas.unsettled && !!this.#loading(factor, atOnce); }
  /** Multiply the load on the piston, all at once or grain by grain. */
  load(factor, atOnce) {
    this.#land();
    const step = this.#loading(factor, atOnce);
    if (!step || !this.#add(...step, false)) return false;
    this.loaded = atOnce ? "d" : step[0] === "v" ? "g" : "w";
    this.#idle = Infinity;
    return true;
  }

  /** The steps as text for a link, like "v18.5,t450". A stroke between leaking walls has its seconds too: "w18.5@2.4". */
  get text() {
    const short = x => String(Number(x.toPrecision(9)));
    return this.steps.map(([code, x, seconds]) => code + short(x) + (code === "w" ? "@" + short(seconds) : "")).join();
  }
  /** Takes up such a text as far as it makes sense. Anyone can write a link. The clock waits
   * for the next move, so that a link shows what it was made from. */
  open(text) {
    for (const part of String(text).split(",").slice(0, most)) {
      const [, code, x, seconds] = /^(?:([vtfd])(\d+(?:\.\d+)?)|(w)(\d+(?:\.\d+)?)@(\d+(?:\.\d+)?(?:e-\d+)?))$/.exec(part)?.filter((m, i) => !i || m !== undefined) ?? [];
      if (!code || !Number.isFinite(Number(x)) || (code === "w" && !(Number(seconds) <= 1e6)) || !this.#add(code, Number(x), Number(seconds), false)) break;
    }
    this.t = this.end;
    this.asleep = this.end > 0;
  }
}
