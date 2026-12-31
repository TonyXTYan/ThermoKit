// Thermometers and pressure sensors for the Joule Box: what each of them reads, and which ones a box has. Nothing here draws.
//
//   temperatureAt(box, i)   K, or null outside the box
//   pressureAt(box, i)      { p } in Pa with `of`, what it is the pressure of, or { p: null, why } where the model has none
//
// The model has a pressure in gas alone: of what is in the square, by the ideal-gas law. Liquid at rest gets it from there: its surface has that of
// the gas on it, and a centimetre further down it is ρg·1 cm more. That is also what decides in the model where a liquid boils and which way it is pushed.
// In the pores of ground coffee or a sieve it is what drives the water there.
// Solids and grains have weight but no stress, so there is no number for them. Between grains a sensor reads the air.

import { capacity } from "./joule-bed.js";
import { G } from "./joule-box.js";
import { matter } from "./joule-data.js";

export const temperatureAt = (box, i) => (box.out[i] ? null : box.T[i]);

const seen = { stamp: new Int32Array(0), head: new Float64Array(0), queue: new Int32Array(0), n: 0 };
/** Whether liquid stands still enough for hydrostatics: it isn't in the air, as a drop or a jet, and there is no gas mixed into its square. */
const rests = (box, i) => box.wet[i] && !box.out[i] && !(box.Vg[i] > 0) && Math.abs(box.vy[i]) < 0.4 && !(box.Vg[i + box.W] > 0 && !box.mat[i + box.W] && !small(box, i + box.W));
/** A bubble. Its size is from the last time that the liquids moved. */
const small = (box, i, most = box.large) => box.sizes?.[box.label[i]] <= most;

export function pressureAt(box, i) {
  const { W, V, mat, wet, out, Vg, P } = box;
  if (out[i]) return { p: null, why: "outside the box" };
  const froth = wet[i] && Vg[i] > 0;
  if (froth || (!mat[i] && small(box, i, 6))) {
    // A bubble that has just formed rings, and a sliver of gas in a nearly full square swings even more. The water beside it says what it settles to.
    if (!froth || Vg[i] < V / 2) for (const by of [W, 1, -1, -W]) {
      const p = rests(box, i + by) ? still(box, i + by) : null;
      if (p !== null) return { p: p - (by === W ? 1 : by === -W ? -1 : 0) * (weight(box, i + by) + weight(box, i)) / 2, of: "a bubble" };
    }
    return { p: P[i], of: froth ? "the gas in the froth" : "gas" };
  }
  if (!mat[i]) return { p: P[i], of: "gas" };
  if (matter[mat[i]].porous) { // what is in the pores, from how fast it seeps. What isn't yet known there is the pressure of the gas
    const soaked = box.fog[i] >= 0.999 * capacity(box, i);
    return { p: box.pore[i] > 0 ? box.pore[i] : P[i], of: soaked ? "the water in the pores" : "the air in the pores" };
  }
  if (!wet[i]) return Vg[i] > 0 ? { p: P[i], of: "the air between the grains" } : { p: null, why: "a solid has no pressure here" };
  if (!rests(box, i)) return { p: null, why: "falling or splashing" };
  const p = still(box, i);
  return p === null ? { p, why: "shut in, with no surface" } : { p, of: "liquid" };
}
/** What a square of matter presses on the one below, Pa. */
const weight = ({ m, area }, i) => m[i] * G / area;
/** Hydrostatic pressure in the middle of a square of liquid, or null where that liquid has no surface at all. */
function still(box, i) {
  const { W, N, mat, wet, out, Vg, P, loose } = box;
  // Through the liquid that hangs together with this square, to all of its surfaces. `head` is how much higher the pressure is than at i.
  if (seen.stamp.length < N) Object.assign(seen, { stamp: new Int32Array(N), head: new Float64Array(N), queue: new Int32Array(N), n: 0 });
  const { stamp, head, queue } = seen, mark = ++seen.n, half = (a) => weight(box, a) / 2, found = [], bubbles = [], under = [], pores = [], slivers = [];
  let at = 0, end = 0;
  queue[end++] = i; stamp[i] = mark; head[i] = 0;
  while (at < end) {
    const a = queue[at++];
    for (const by of [-W, 1, -1, W]) {
      const b = a + by, down = by === W ? 1 : by === -W ? -1 : 0;
      if (b < 0 || b >= N || stamp[b] === mark || out[b] === 2 || (out[b] && down >= 0)) continue; // the sides of an open box hold liquid in
      if (rests(box, b)) { stamp[b] = mark; head[b] = head[a] + down * (half(a) + half(b)); queue[end++] = b; continue; }
      // A sliver of gas in the pores of a bed, or in a square that is nearly full, swings by many atmospheres. In a bed `pore` has what the water there feels. Neither counts
      // unless there is nothing else.
      if (matter[mat[b]]?.porous) { if (box.pore[b] > 0) pores.push(box.pore[b] - down * half(a) - head[a]); }
      else if (Vg[b] > 0) (wet[b] && Vg[b] < box.V / 2 ? slivers : small(box, b) ? bubbles : found).push(P[b] + (down < 0 ? half(a) + 2 * half(b) : down > 0 ? -half(a) : 0) - head[a]);
      else if (down < 0 && mat[b] && loose[b] && !wet[b]) { // something floats on it
        let top = b, load = 0;
        while (mat[top] && loose[top] && !wet[top] && !out[top]) { load += 2 * half(top); top -= W; }
        if (Vg[top] > 0 && !mat[top]) under.push(P[top] + load + half(a) - head[a]);
      }
    }
  }
  const all = [found, bubbles, under, pores, slivers].find((it) => it.length) ?? [];
  return all.sort((a, b) => a - b)[all.length >> 1] ?? null; // the middle one, since single squares of a boiling surface ring
}

// --- which sensors there are -----------------------------------------------------------------------------------------

/** Thermometers are `t`, pressure sensors `p`. */
export const KINDS = { t: { words: "Thermometer", read: temperatureAt }, p: { words: "Pressure sensor", read: (box, i) => pressureAt(box, i).p } };
export const MOST = 6; // of each kind

/** A sensor at [x, squares above the floor]. In a link the place counts from the middle of the floor, so that it means the same in a wider box. */
export const place = (kind, x, up, box) => ({ kind, x: Math.max(0, Math.min(box.w - 1, Math.round(x))), y: Math.max(0, Math.min(box.h - 1, box.h - 1 - Math.round(up))) });
export const written = (sensors, box) => sensors.map(({ kind, x, y }) => `${kind}${x - (box.w >> 1)}.${box.h - 1 - y}`).join("_") || "none";
/** What a link says, or null where it makes no sense. */
export function readSensors(text) {
  if (text === "none") return [];
  const its = (text ?? "").split("_").map((it) => /^([tp])(-?\d{1,3})\.(\d{1,3})$/.exec(it));
  if (its.some((it) => !it)) return null;
  const count = { t: 0, p: 0 };
  return its.map(([, kind, x, up]) => ({ kind, x: Number(x), up: Number(up) })).filter(({ kind }) => ++count[kind] <= MOST);
}
/** The same places in a link for squares of another size: `by` times as many of them to a centimetre. */
export const rescaled = (text, by) => { const its = readSensors(text); return its?.length ? its.map(({ kind, x, up }) => `${kind}${Math.floor((x + 0.5) * by)}.${Math.floor((up + 0.5) * by)}`).join("_") : text; };
/** The sensors that a link asks for, in squares, or else the scene's own, in centimetres. Two that would stand in one square of a smaller box stay two. */
export const sensorsOf = (text, run) => {
  const { box, fine } = run, asked = readSensors(text), of = (kind) => ([x, up]) => place(kind, Math.floor((x + 0.5) * fine), Math.floor((up + 0.5) * fine), box);
  return asked ? asked.map(({ kind, x, up }) => place(kind, x + (box.w >> 1), up, box)) : [...(run.probes.length ? run.probes : [[(box.w / fine) >> 1, 10]]).map(of("t")), ...run.gauges.map(of("p"))];
};
