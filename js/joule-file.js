// A Joule Box as a file, and back. Nothing here draws or saves anything by itself.
//
//   await write(run, page)   the text of a file with the box as it is, to the last digit. `page` is what the page wants to find in it again: { settings, look },
//                            and of the settings only words and numbers come back
//   await read(text)         { run, page }: a box that goes on exactly as the one that was written. A file that makes no sense throws an error with plain words
//
//   pack(run), unpack(run, it)   the same between two threads of one page, without words, checks or compression
//
// The file is JSON. What the box has for every square is one block in it, compressed: all numbers of 8 bytes, then those of 4 and 1. Bytes of the same weight
// stand together, since neighbours differ least in the first ones. A file can come from anyone, so nothing in it is taken for granted: each number has to be
// in its range, and words only choose from what is there already.

import { G } from "./joule-box.js";
import { WALL, matter } from "./joule-data.js";
import { LEAST, MOST, scenes, start } from "./joule-scenes.js";

const FORMAT = "joule-box", VERSION = 1;
// What the next step needs, or the picture. The rest is worked out anew in every step.
const REAL = ["U", "T", "m", "fog", "Vg", "P", "phat", "vx", "vy", "ux", "uy", "kx", "ky", "cap", "bend", "X", "wx", "wy", "pore", "brew", "left", "lit", "flame", "stretch"];
const WHOLE = ["stamp"], BYTE = ["mat", "wet", "loose", "vit", "out", "dir", "grain"];
const COUNTS = ["t", "steps", "seed", "pace", "heatTime", "vapour", "brisk", "platePower", "heatRate", "touched", "lost", "burstAt", "start", "volts"], LATER = { volts: 0 }; // what files from before it was there don't have
const POSITIVE = new Set(["T", "m", "fog", "Vg", "P", "phat", "cap", "X", "wx", "wy", "pore", "brew", "left", "due"]);

/** Every array with something in it that the next step needs, in a fixed order. */
const blocks = (box, kinds) => [...REAL.map((key) => box[key]), ...(box.phi ? [box.phi, box.due] : []), ...kinds.map((k) => box.g[k]), ...WHOLE.map((key) => box[key]), ...BYTE.map((key) => box[key])];
const through = async (bytes, stream, most = Infinity) => {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader(), parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); size += value.length;
    if (size > most) { reader.cancel().catch(() => {}); throw new Error("too long"); }
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
};
/** Bytes of the same weight together, or with `back` each number together again. */
function sorted(from, wide, back = false) {
  const n = from.length / wide, to = new Uint8Array(from.length);
  for (let b = 0; b < wide; b++) for (let i = 0, a = b * n, c = b; i < n; i++, a++, c += wide) { if (back) to[c] = from[a]; else to[a] = from[c]; }
  return to;
}
const words = (bytes) => { let s = ""; for (let i = 0; i < bytes.length; i += 0x6000) s += btoa(String.fromCharCode(...bytes.subarray(i, i + 0x6000))); return s; };
const unworded = (text) => { const s = atob(text), to = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) to[i] = s.charCodeAt(i); return to; };

export async function write(run, page = {}) {
  const { box, fine, scene } = run, parts = blocks(box, box.kinds).map((it) => sorted(new Uint8Array(it.buffer, it.byteOffset, it.byteLength), it.BYTES_PER_ELEMENT));
  const all = new Uint8Array(parts.reduce((sum, it) => sum + it.length, 0));
  let at = 0;
  for (const it of parts) { all.set(it, at); at += it.length; }
  return JSON.stringify({ format: FORMAT, version: VERSION, page, ...rest(run), squares: words(await through(all, new CompressionStream("gzip"))) });
}
/** What a box has besides its squares, in plain objects. */
function rest({ box, fine, scene, taps, foreseen }) {
  return {
    scene: scene.name, ...(box.phi ? { cell: true } : {}), W: box.w / fine, H: box.h / fine, fine, open: box.open, bath: box.bath, spent: box.spent,
    counts: Object.fromEntries(COUNTS.map((key) => [key, box[key]])), energy: { ...box.count }, vented: [...box.moles.vent], kinds: [...box.kinds], taps: taps.map((it) => it.left), foreseen: foreseen ? [foreseen.T, foreseen.to ?? null] : null,
    pieces: box.pieces.map(({ its, v, way }) => ({ its: [...its], v, way })), lids: box.lids.map(({ x0, x1, y, thick, load, v, s, bank, touch }) => ({ x0, x1, y, thick, load, v, s, bank, touch })),
    pools: [...box.pools ?? []].map(([region, { g, E, mh, at }]) => [region, [...g], E, mh, at]),
  };
}

// --- between two threads -----------------------------------------------------------------------------------------------

/** The same arrays with the colours of the flames, and with the bubbles, which only the sensors and the hand ask for between two steps. A file does without them. Bytes stand last, so that each number is at a place that suits it. */
const more = (box, kinds) => { const its = blocks(box, kinds); its.splice(-BYTE.length, 0, box.label); its.push(box.hue); return its; };
/**
 * A box as it is, for another thread: { rest, squares }, with all squares in one buffer that can be handed over. `room` is a buffer from the last time, which is used again if it
 * has the right size. `unpack` puts it into a run of the same scene and size, which then goes on exactly as this one. Unlike a file it comes from the page itself, so nothing is checked.
 */
export function pack(run, room = null) {
  const { box } = run, its = more(box, box.kinds), size = its.reduce((sum, a) => sum + a.byteLength, 0), squares = room?.byteLength === size ? room : new ArrayBuffer(size);
  let at = 0;
  for (const a of its) { new a.constructor(squares, at, a.length).set(a); at += a.byteLength; }
  return { rest: { ...rest(run), amps: box.amps, sizes: box.sizes ? [...box.sizes] : undefined }, squares };
}
export function unpack(run, { rest: it, squares }) {
  const { box } = run;
  potential(box, it);
  let at = 0;
  for (const a of more(box, it.kinds)) { a.set(new a.constructor(squares, at, a.length)); at += a.byteLength; }
  settle(run, it, { taps: it.taps, foreseen: run.foreseen && it.foreseen ? { ...run.foreseen, T: it.foreseen[0], ...(run.foreseen.to ? { to: it.foreseen[1] } : {}) } : run.foreseen,
    pieces: it.pieces.map(({ its, v, way }) => ({ its: new Set(its), v, way })), lids: it.lids.map((lid) => { const A = (lid.x1 - lid.x0) * box.area; return { ...lid, A, M: lid.load * A / G }; }),
    pools: it.pools.map(([region, g, E, mh, at]) => [region, { g: Float64Array.from(g), E, mh, at }]) });
  box.sizes = it.sizes; box.amps = it.amps ?? 0; // which the page shows, and the next step works out anew
}
/** The potential in the water of a cell, and the charge that waits there, are there only where there are electrodes. */
function potential(box, { cell }) { if (cell === true) { box.phi ??= new Float64Array(box.N); box.due ??= new Float64Array(box.N); } else box.phi = box.due = null; }
/** Everything but the squares, once it is known to be right. */
function settle(run, { counts, energy, kinds, vented, spent, open, bath }, { taps, foreseen, pieces, lids, pools }) {
  const { box } = run;
  for (let k = 0; k < box.g.length; k++) { if (!kinds.includes(k)) box.g[k].fill(0); box.present[k] = kinds.includes(k) ? 1 : 0; }
  Object.assign(box, counts, { kinds: [...kinds], pieces, lids, count: { ...energy }, spent, open, bath, pools: pools.length ? new Map(pools) : undefined });
  box.moles.vent.set(vented);
  run.taps.forEach((tap, n) => { tap.left = taps[n]; });
  run.foreseen = foreseen;
}

// A file from when the box knew fewer gases has none of the new ones. In a pool the mist stands last.
const FIRST = 7, padded = (its, n) => (its.length < FIRST ? wrong(damaged) : [...its, ...Array(n - its.length).fill(0)]);
const withMist = (g, n) => (g.length <= FIRST ? wrong(damaged) : [...padded(g.slice(0, -1), n), g.at(-1)]);
const wrong = (what) => { throw new Error(what); };
const damaged = "This file is damaged, so it can’t be opened.";
const number = (n, low = -1e15, high = 1e15) => (typeof n === "number" && n >= low && n <= high ? n : wrong(damaged));
const whole = (n, low, high) => (Number.isInteger(number(n, low, high)) ? n : wrong(damaged));
const list = (it, most) => (Array.isArray(it) && it.length <= most ? it : wrong(damaged));

export async function read(text) {
  let it;
  try { it = JSON.parse(text); } catch { wrong("This isn’t a file from the Joule Box."); }
  if (it?.format !== FORMAT) wrong("This isn’t a file from the Joule Box.");
  if (it.version !== VERSION) wrong("This file is from another version of the Joule Box, which this one can’t read.");
  const scene = scenes.find(({ name }) => name === it.scene) ?? wrong("This file is of a scene that isn’t here.");
  const fine = whole(it.fine, 1, 4), W = whole(it.W, 20, MOST.W), H = whole(it.H, 20, MOST.H);
  { const least = scene.least ?? LEAST; if (W < least.W || H < least.H) wrong(damaged); }
  const run = start(scene.name, { fine, W, H }), { box } = run, { N } = box;
  potential(box, it);
  const kinds = list(it.kinds, box.g.length).map((k) => whole(k, 0, box.g.length - 1));
  if (![0, 1, 2].every((k) => kinds.includes(k)) || kinds.some((k, n) => n && k <= kinds[n - 1])) wrong(damaged);
  const to = blocks(box, kinds), size = to.reduce((sum, a) => sum + a.byteLength, 0);
  let all;
  try { all = await through(unworded(it.squares), new DecompressionStream("gzip"), size); } catch { wrong(damaged); }
  if (all.length !== size) wrong(damaged);
  const edge = Uint8Array.from(box.out, (o) => (o ? 1 : 0)), old = to.map((a) => a.constructor);
  // Into arrays of its own first: a file that turns out to be wrong halfway leaves nothing behind.
  let at = 0;
  const got = to.map((a, n) => { const part = sorted(all.subarray(at, at + a.byteLength), a.BYTES_PER_ELEMENT, true); at += a.byteLength; return new old[n](part.buffer); });
  const named = Object.fromEntries([...REAL, ...(box.phi ? ["phi", "due"] : []), ...kinds.map((k) => k), ...WHOLE, ...BYTE].map((key, n) => [key, got[n]]));
  for (const key of [...REAL, ...(box.phi ? ["phi", "due"] : []), ...kinds]) { const low = POSITIVE.has(key) || typeof key === "number" ? -1e-9 : -1e15; for (const v of named[key]) if (!(v >= low && v <= 1e15)) wrong(damaged); }
  for (let i = 0; i < N; i++) {
    const { mat, out, wet, loose, vit, dir, T, m, Vg, X } = named, kind = mat[i];
    if ((out[i] ? 1 : 0) !== edge[i] || out[i] > 2 || (kind && !matter[kind] && kind !== WALL) || wet[i] > 1 || loose[i] > 1 || vit[i] > 1 || dir[i] > 1 || dir[i] < -1 || T[i] > 1e5 || m[i] > 3e4 * box.V || Vg[i] > 3 * box.V || X[i] > 1) wrong(damaged);
  }
  const counts = Object.fromEntries(COUNTS.map((key) => [key, number(it.counts?.[key] ?? LATER[key])]));
  whole(counts.steps, 0, 1e12); whole(counts.touched, 0, 1e12); whole(counts.seed, 1, 2 ** 32 - 1); number(counts.heatRate, 1, 1e5); number(counts.pace, 1, 1e5); number(counts.heatTime, 0); number(counts.burstAt, 0); number(counts.platePower, -1e5, 1e5); number(counts.volts, 0, 1000);
  const energy = Object.fromEntries(Object.keys(box.count).map((key) => [key, number(it.energy?.[key])])), vented = padded(list(it.vented, box.g.length).map((n) => number(n)), box.g.length);
  const index = (i) => (whole(i, 0, N - 1), edge[i] ? wrong(damaged) : i);
  const pieces = list(it.pieces, N).map(({ its, v, way }) => ({ its: new Set(list(its, N).map(index)), v: number(v), way: number(way) }));
  const lids = list(it.lids, box.lids.length).map((lid) => {
    const x0 = whole(lid.x0, 0, box.w - 1), x1 = whole(lid.x1, x0 + 1, box.w), thick = whole(lid.thick, 1, box.h), y = whole(lid.y, thick, box.h), load = number(lid.load, 0, 1e7), A = (x1 - x0) * box.area;
    return { x0, x1, y, thick, A, M: load * A / G, load, v: number(lid.v), s: number(lid.s), bank: number(lid.bank), touch: lid.touch === true };
  });
  const pools = list(it.pools, N).map(([region, g, E, mh, at]) => [whole(region, -1 - N, N), { g: Float64Array.from(withMist(list(g, box.g.length + 1), box.g.length), (m) => number(m)), E: number(E), mh: number(mh), at: at === undefined ? N >> 1 : whole(at, 0, N - 1) }]); // files from before it was kept have no `at`
  const taps = list(it.taps, run.taps.length).map((n) => number(n));
  if (taps.length !== run.taps.length || vented.length !== box.g.length) wrong(damaged);
  const foreseen = it.foreseen === null || !run.foreseen ? run.foreseen : { ...run.foreseen, T: number(it.foreseen?.[0], 0, 1e5), ...(run.foreseen.to ? { to: number(it.foreseen[1], 0, 1e5) } : {}) };

  to.forEach((a, n) => a.set(got[n]));
  settle(run, { counts, energy, kinds, vented, spent: it.spent === true, open: it.open === true, bath: it.bath === null ? null : number(it.bath, 1, 5000) }, { taps, foreseen, pieces, lids, pools });
  return { run, page: { look: typeof it.page?.look === "string" ? it.page.look : undefined, settings: Object.fromEntries(Object.entries(it.page?.settings ?? {}).filter(([, v]) => typeof v === "string" || typeof v === "number")) } };
}
