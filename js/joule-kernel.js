// The slow loops of the Joule Box in Rust, as WebAssembly with SIMD (rust/joule/, built by tools/joule-wasm.mjs). A box asks for a kernel of its own:
//
//   kernelFor(W, H, { reals, bytes, kinds, matter })   an instance whose memory has room for that many arrays of numbers and of bytes, one for each square, and for
//                                   gases of that many kinds, or null where WebAssembly or its SIMD is missing. Then the box runs the same loops in JavaScript
//   kernel.real(), kernel.byte()    the next of these arrays
//   kernel.join(box)                hands over the box that has them
//   kernel.use(card)                from here on this card (joule-card.js) solves for the pressure, or with null the kernel again
import { wasm } from "./joule-wasm.js";

let code;
/** The compiled module, or null. It is small enough to compile at once. */
function compiled() {
  if (code !== undefined) return code;
  try { code = new WebAssembly.Module(Uint8Array.from(atob(wasm), (c) => c.charCodeAt(0))); } catch { code = null; }
  return code;
}

const COLUMNS = 13; // of the table of matter
/** Rows of numbers about each kind of matter, in the order in which rust/joule/src/gas.rs has them. What a kind lacks is not a number. */
const table = (matter) => matter.flatMap((it) => {
  const s = it?.inert ? undefined : it?.solid, l = it?.liquid;
  return [(s ? 1 : 0) + (l ? 2 : 0), it?.Tm, it?.L, s?.e, s?.a, s?.b, l?.e, l?.a, l?.b, it?.Tb, it?.Tc, it?.solid?.rho, l?.rho].map((n) => n ?? NaN);
});

export function kernelFor(W, H, { reals, bytes, kinds, matter }) {
  const it = compiled();
  if (!it) return null;
  let card = null;
  const run = new WebAssembly.Instance(it, { Math, card: { solve: (fresh, enough) => card?.solve(run, fresh, enough) ?? 0 } }).exports, N = W * H, wide = (n) => (n + 63) & ~63, square = wide(8 * N), one = 48; // bytes for each gas in the table that `gases` fills in
  const sizes = [square * reals, wide(N) * bytes, wide(one * kinds), wide(8 * COLUMNS * matter.length), 256, wide(run.pressure_setup(0, W, H, 0, 0, 0, 0, 0, 0)), wide(run.along_setup(0, W, H, kinds, 0)), wide(run.gas_setup(0, W, H, 0, 0, 0, 1))];
  const from = run.room(sizes.reduce((a, b) => a + b, 0));
  if (!from) return null;
  const places = sizes.map((_, n) => from + sizes.slice(0, n).reduce((a, b) => a + b, 0)), [, , gases, table_, desk, pressure, along, gas] = places, { buffer } = run.memory;
  let at = from;
  const take = (Kind, size) => { const a = new Kind(buffer, at, N); at += size; return a; }, list = (arrays) => { new Uint32Array(buffer, desk, arrays.length).set(arrays.map((a) => a.byteOffset)); return desk; };
  new Float64Array(buffer, table_, COLUMNS * matter.length).set(table(matter));
  let count = 0;
  const vent = (k) => new Float64Array(buffer, gases + one * k + 40, 1)[0];
  return {
    real: () => take(Float64Array, square),
    byte: () => take(Uint8Array, wide(N)),
    /** Which arrays all of it works on. */
    join(b) {
      const { D, r, gm, open } = b.levels[0];
      run.pressure_setup(pressure, W, H, ...[b.phat, b.rhs, D, b.wx, b.wy, b.out].map((a) => a.byteOffset));
      run.along_setup(along, W, H, kinds, list([b.Vg, b.T, b.U, b.ux, b.uy, b.wx, b.wy, b.fx, b.fy, b.ky, b.tmp2, open, b.out]));
      run.gas_setup(gas, W, H, list([b.U, b.T, b.m, b.fog, b.Vg, b.P, b.phat, b.ux, b.uy, b.kx, b.ky, b.cap, b.bend, b.X, b.fx, b.fy, b.wx, b.wy, b.rhs, b.gasE, b.tmp2, D, r, gm, open, b.k, b.wind, b.melts, b.out, b.mat, b.wet, b.vit]), table_, gases, b.scale);
    },
    /** The gases that there are now, each { m, a, b, r, e }, and the mist after them. */
    gases(its) {
      its.forEach(({ m, a, b, r, e }, k) => { new Uint32Array(buffer, gases + one * k, 1)[0] = m.byteOffset; new Float64Array(buffer, gases + one * k + 8, 5).set([a, b, r, e, 0]); });
      count = its.length;
      run.gas_kinds(count - 1);
    },
    /** All of the flow but what stands in pores. `seep(i)` says how easily gas passes a square with grains. `left` is the energy that has left the box so far. */
    flow(dt, { dx, area, V }, left, seep) {
      const grains = run.gas_start(dt, dx, V), its = new Uint32Array(buffer, run.gas_list(), grains), to = new Float64Array(buffer, run.gas_seeps(), N);
      for (const i of its) to[i] = seep(i);
      const rounds = run.gas_go(dt, dx, area, V, left);
      return { rounds, left: run.gas_result(0), eddies: run.gas_result(1), over: run.gas_result(2), moles: Array.from({ length: count }, (_, k) => vent(k)) };
    },
    use(other) { card = other; run.pressure_card(other ? 1 : 0); },
    get card() { return card; },
    settle: () => run.gas_settle(),
    conduct(t, { depth, steps, bath }, { heat, given }) { const q = run.gas_conduct(t, depth, steps & 1, bath || 0, heat, given); return { heat: q, given: run.gas_given() }; },
    /** The next pair, from square i on, whose pressures are far apart, or N. */
    uneven: (pass, i) => run.gas_uneven(pass, i),
    /** The next wisp of gas that holds less heat than passes through it, or N. */
    thin: (i, most) => run.gas_thin(i, most),
  };
}

/** What the loops of a porous bed of n squares work on, in the order in which rust/joule/src/bed.rs asks for them. */
export const bedArrays = (n) => [["from4", Int32Array, n + 1], ["to", Int32Array, 4 * n], ["way", Int32Array, n], ["full", Uint8Array, n], ["g", Float64Array, 4 * n], ["beyond", Float64Array, 4 * n], ["press", Float64Array, 4 * n], ["lead", Float64Array, 4 * n],
  ...["air", "thin", "diag", "rest", "dir", "turned", "psi", "low", "k"].map((key) => [key, Float64Array, n]),
  ["C", Int32Array, 4 * n], ["D", Int32Array, 4 * n], ["Q", Float64Array, 4 * n], ["inAt", Int32Array, n + 2], ["fromAt", Int32Array, n + 2], ["into", Int32Array, 4 * n], ["from", Int32Array, 4 * n], ["down", Int32Array, n],
  ...["come", "leave", "have", "space", "give", "take"].map((key) => [key, Float64Array, n]), ["spare", Int32Array, 4 * n], ["high", Float64Array, 4 * n], ["order", Int32Array, 4 * n], ["face", Int32Array, 4 * n]];
let bench; // one instance does for all beds, since nothing stays in it from one call to the next
/** The same arrays in a kernel's memory, all zeros, with the slow loops: { from4, to, …, seep(ways), level(), share(all, dt), sort(all) }, or null. */
export function bedKernel(n) {
  const it = compiled();
  if (!it) return null;
  bench ??= { run: new WebAssembly.Instance(it, { Math, card: { solve: () => 0 } }).exports, from: 0, size: 0 };
  const { run } = bench, all = bedArrays(n), sizes = all.map(([, Kind, size]) => (Kind.BYTES_PER_ELEMENT * size + 15) & ~15), size = 192 + sizes.reduce((a, b) => a + b, 0);
  if (size > bench.size) { const more = Math.max(size, 2 * bench.size); const from = run.room(more); if (!from) return null; Object.assign(bench, { from, size: more }); }
  const { from } = bench, list = new Uint32Array(run.memory.buffer, from, all.length);
  new Uint8Array(run.memory.buffer, from, size).fill(0);
  let at = from + 192;
  const arrays = Object.fromEntries(all.map(([key, Kind, length], n) => { list[n] = at; const a = new Kind(run.memory.buffer, at, length); at += sizes[n]; return [key, a]; }));
  return { ...arrays, seep: (ways) => run.bed_seep(from, ways), level: () => run.bed_level(from, n), sort: (all) => run.bed_sort(from, all), share: (all, dt) => run.bed_share(from, n, all, dt) };
}
