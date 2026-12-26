// Adapted from QMKit demos/kit/run.js, MIT © 2026 Tony Yan. See THIRD_PARTY_NOTICES.md and tools/from-qmkit.mjs.
import { settle } from "./define.js";

/** Random numbers from 0 up to 1 that are the same every time for the same seed (mulberry32). */
export function randomFrom(seed) {
  let a = Math.floor(seed) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * `new Run(demo, settings, { seed })`. The clock counts in the demo's own unit, `demo.clock.unit`: pairs, passes, turns.
 * With a seed, everything it does depends only on the settings, the seed and the time, however the time was cut into frames.
 * Without one, each start is another sample.
 */
export class Run {
  #sim;
  #frame = null;
  constructor(demo, given = {}, { seed = null } = {}) {
    Object.assign(this, { demo, seed });
    this.params = settle(demo, given);
    this.reset();
  }
  /** Back to time 0. `sample` is the seed this start goes by, also where none was asked for: with it, anyone can have the same again. */
  reset() {
    this.sample = this.seed ?? Math.floor(Math.random() * 2 ** 32);
    this.close();
    this.#sim = this.demo.simulate(this.params, { random: randomFrom(this.sample) });
    this.#frame = null;
  }
  close() {
    this.#sim?.destroy?.();
  }
  get t() {
    return this.#sim.t;
  }
  /** Where the run stops, or Infinity. */
  get end() {
    return this.#sim.end ?? this.demo.clock.end ?? Infinity;
  }
  /** How far the clock goes in a second when it plays. */
  get pace() {
    return this.demo.clock.pace(this.params, this.#sim);
  }
  set(given) {
    const before = this.params;
    this.params = settle(this.demo, given, before);
    const changed = Object.keys(this.params).filter((k) => this.params[k] !== before[k]);
    if (changed.length) this.#frame = null;
    const deep = changed.filter((k) => !this.demo.params[k].look);
    if (!deep.length) return "look";
    if (this.#sim.set?.(this.params, deep)) return "kept";
    this.reset();
    return "fresh";
  }
  advance(by) {
    const to = Math.min(this.t + by, this.end);
    if (to > this.t) {
      this.#sim.advance(to - this.t);
      this.#frame = null;
    }
  }
  /** One of the demo's own steps on, a twentieth of the whole where it names none. */
  step(n = 1) {
    this.seek(this.t + n * stepOf(this.demo, this.end));
  }
  /** To a time, earlier or later. Going back starts again from 0, unless the simulation can go anywhere at once. */
  seek(t) {
    const to = Math.min(Math.max(t, 0), this.end);
    if (this.#sim.seek) {
      this.#sim.seek(to);
      this.#frame = null;
      return;
    }
    if (to < this.t) this.reset();
    this.advance(to - this.t);
  }
  /** What there is to draw and to read now, as plain data. */
  get frame() {
    return (this.#frame ??= this.#sim.frame());
  }
  /** The numbers behind the picture. */
  get readings() {
    return this.demo.readings(this.frame, this.params);
  }
}
export const stepOf = (demo, end) => demo.clock.step ?? (Number.isFinite(end) ? end / 20 : 1);
