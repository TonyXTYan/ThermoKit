// Adapted from QMKit demos/kit/define.js, MIT © 2026 Tony Yan. See THIRD_PARTY_NOTICES.md and tools/from-qmkit.mjs.
/**
 * A setting on a slider: `[least, most, step]`, then its starting value.
 *   text(value, params)   how its value reads, "4.5" by default
 *   off(params)           true while it means nothing, so that a control for it is greyed out
 *   when(params)          false while it does not apply, so that there is no control for it
 *   look: true            it changes only what is drawn, never the simulation
 *   limits(params)        [least, most] for now, where another setting leaves only a part of the range
 */
export const range = (label, [min, max, step], value, more = {}) => ({ kind: "range", label, min, max, step, value, text: String, ...more });

/**
 * A setting picked from a few: `[[value, words], …]`, then its starting value. Takes `off`, `when` and `look` as a slider does, and
 * `brings(value)`: other settings that start anew with each pick, by name.
 */
export const choice = (label, options, value, more = {}) => ({
  kind: "choice", label, options, value, ...more, text: (v) => options.find(([o]) => o === v)?.[1] ?? String(v),
});

/** Checks a demo's parts when it is written rather than when it is first drawn, and fills in what may be left out. */
export function define(demo) {
  for (const need of ["name", "title", "params", "clock", "simulate", "pictures"]) {
    if (!demo[need]) throw new TypeError(`lab ${demo.name ?? "with no name"}: it needs ${need}`);
  }
  if (!demo.pictures.stage) throw new TypeError(`lab ${demo.name}: one of its pictures must be called stage`);
  for (const [name, p] of Object.entries(demo.params)) {
    if (settleOne(demo, name, p.value) !== p.value) throw new TypeError(`lab ${demo.name}: ${name} cannot start at ${p.value}`);
  }
  return Object.freeze({ readings: frame => frame, ...demo, backends: ["js"] });
}

function settleOne(demo, name, given) {
  const p = Object.hasOwn(demo.params, name) && demo.params[name];
  const wrong = (why) => new RangeError(`lab ${demo.name}: ${name} ${why}`);
  if (!p) throw wrong(`is not one of its settings, which are ${Object.keys(demo.params).join(", ")}`);
  if (p.kind === "range") {
    const v = Number(given);
    if (given === "" || !Number.isFinite(v)) throw wrong(`must be a number, not "${given}"`);
    return Math.min(Math.max(p.whole ? Math.round(v) : v, p.min), p.max);
  }
  const found = p.options.find(([o]) => String(o) === String(given));
  if (found) return found[0];
  // Between numbers, as when a slide moves from one to the next, anything within their range will do, but for sizes of a grid and the like.
  const all = p.options.map(([o]) => o);
  const v = Number(given);
  if (p.whole && given !== "" && Number.isFinite(v)) return all.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
  if (all.every((o) => typeof o === "number") && given !== "" && Number.isFinite(v)) return Math.min(Math.max(v, Math.min(...all)), Math.max(...all));
  throw wrong(`can be ${all.join(", ")}, not "${given}"`);
}

export const defaults = (demo) => Object.fromEntries(Object.entries(demo.params).map(([k, p]) => [k, p.value]));

/** `given` on top of `from`: names checked, text turned into numbers, and numbers kept in range. */
export function settle(demo, given = {}, from = defaults(demo)) {
  const all = Object.entries(given).filter(([, value]) => value !== undefined).map(([name, value]) => [name, settleOne(demo, name, value)]);
  // What a new pick brings goes first, so that a setting given with it stands.
  const brought = all.map(([name, value]) => (value === from[name] ? {} : demo.params[name].brings?.(value)));
  const out = Object.assign({ ...from }, ...brought, Object.fromEntries(all));
  if (Object.keys(demo.params).some((name) => !(name in out))) return out; // one by itself, whose limits nobody knows yet
  for (const [name, { limits }] of Object.entries(demo.params)) {
    if (!limits) continue;
    const [min, max] = limits(out);
    out[name] = Math.min(Math.max(out[name], min), max);
  }
  return out;
}
