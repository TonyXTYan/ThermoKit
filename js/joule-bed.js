// Water in a bed of grounds, or in a sieve, for the Joule Box: how fast it goes through, and what it dissolves on the way. Nothing here draws.
//
//   soak(box, t)     moves water into, through and out of every porous square for t seconds
//   dissolve(box, t) takes the soluble part of the coffee into that water
//
// A porous square holds its solid, some water (`fog`, which there stands for water in the pores) and gas in what is left of the pores.
//
// Darcy:   the volume that crosses a face is A K/μ (ψ₁ − ψ₂)/dx, with ψ = p + ρgz, and μ(T) that of water.
// Full     squares take no more than they give, which sets their pressure: Σ flows = 0, solved by relaxation.
// Others   have the pressure of their gas, less the suction of the pores. Gas seeps so much faster than water that it is taken to be in balance: its pressure
//          follows from that of the gas outside, by the same law with the share of the pores that it has.
// Shut in  is gas with no way out through the pores. Nearly nothing can squeeze it, so such a square goes with the full ones, with half of their
//          permeability (Bouwer 1966). Where the pressure falls below that of its vapour it boils, which pushes water out.
// `hold`   is the part of the pores that never lets go, inside the grains. Water moves with the cube of how full the rest is (Brooks & Corey 1964
//          with their exponent for one size of pore, 3).
// Water outside touches the bed with its hydrostatic pressure. What goes in comes off its surface, and what comes out goes on top.
//
// Left out: the heat that pressing water through makes, 10 J per litre for each 0.1 atm, and what dissolved coffee weighs and adds to the viscosity.

import { bedArrays, bedKernel } from "./joule-kernel.js";
import { matter, STEAM, WATER, vapourPressure } from "./joule-data.js";
import { G } from "./joule-box.js";

const RHO = 1000, water = matter[WATER].liquid;
/** Viscosity of water, Pa s, within 2.5 % from 0 to 370 °C (Al-Shemmeri, Engineering Fluid Mechanics, 2012). */
export const viscosity = (T) => 2.414e-5 * 10 ** (247.8 / (Math.max(T, 250) - 140));
/** kg of water that a porous square can hold. A thirtieth of the pores keeps some gas. */
export const capacity = (box, i) => { const it = matter[box.mat[i]]; return 0.97 * RHO * (box.V - box.m[i] / it.solid.rho); };
/** How full the part of the pores is that water can move in, 0 to 1. */
export function fullness(box, i) {
  const { hold } = matter[box.mat[i]].porous, s = box.fog[i] / capacity(box, i);
  return Math.max(0, Math.min(1, (s - hold) / (1 - hold)));
}
const warmth = (T) => water.e + water.a * T; // J for each kg

/** Pressures of the gas as the flow evens them out, without the ripples that single squares get when something moves next to them. */
const calm = ({ P, phat, Vg, out }) => P.map((p, i) => (Vg[i] > 0 && !out[i] && phat[i] > 0 ? phat[i] : p));
/** The water outside that touches the bed: which squares hang together, where their surfaces are, and ψ of all of it. */
function bodies(box, bed) {
  const { W, wet, mat, out, Vg, m, V, dx, sizes, label, large } = box, P = calm(box), of = new Map(), found = [];
  const its = (i) => wet[i] && mat[i] === WATER && !out[i];
  for (const i of bed) for (const by of [-W, 1, -1, W]) {
    if (!its(i + by) || of.has(i + by)) continue;
    const body = { tops: [], psi: NaN }, queue = [i + by], ends = [], sides = [];
    of.set(i + by, body);
    for (const a of queue) for (const b of [a - W, a + 1, a - 1, a + W]) {
      if (its(b)) { if (!of.has(b)) { of.set(b, body); queue.push(b); } continue; }
      if (!(Vg[b] > 0) || (mat[b] && !out[b])) continue;
      if (b !== a - W) { sides.push({ psi: P[b] + RHO * G * (box.H - (b === a + W ? 2 : 1.5) - ((a / W) | 0)) * dx, open: true }); continue; }
      const high = (box.H - 2 - ((a / W) | 0)) * dx + m[a] / (RHO * V) * dx, psi = P[b] + RHO * G * high; // the height of its surface over the floor
      body.tops.push({ a, b, high });
      ends.push({ psi, open: out[b] || !(sizes?.[label[b]] < large) });
    }
    if (!ends.length) ends.push(...sides); // a drop that hangs under the bed
    const wide = ends.some((it) => it.open) ? ends.filter((it) => it.open) : ends; // a small bubble rings
    if (wide.length) body.psi = wide.reduce((sum, it) => sum + it.psi, 0) / wide.length;
    body.tops.sort((p, q) => q.high - p.high);
    found.push(body);
  }
  return of;
}

export function soak(box, t) {
  const { W, H, mat, out, Vg, T, U, fog, brew, pore, dx, depth } = box;
  if (!box.bed.length) return;
  const bed = box.bed = []; // again, since loose grounds may have moved in this step
  for (let i = W; i < box.N; i++) if (mat[i] && matter[mat[i]].porous) bed.push(i);
  if (!bed.length) return;
  const P = calm(box);
  const n = bed.length, at = new Map(bed.map((i, c) => [i, c])), of = bodies(box, bed);
  const K = new Float64Array(n), cap = new Float64Array(n), z = new Float64Array(n), suck = new Float64Array(n), hold = new Float64Array(n), boil = new Float64Array(n);
  // The faces of each square as plain lists: up to four each, from `from4`, with the square on the other side, or -1 for water outside and -2 for gas.
  const fast = box.plain ? null : bedKernel(n), { from4, to, way, full, g, beyond, press, lead, air, thin, diag, rest, dir, turned, psi, low, k, C, D, Q, inAt, fromAt, into, from, down, come, leave, have, space, give, take, high, order, face } = fast ?? Object.fromEntries(bedArrays(n).map(([key, Kind, size]) => [key, new Kind(size)]));
  for (let c = 0; c < n; c++) {
    const i = bed[c], it = matter[mat[i]].porous;
    K[c] = it.K * depth / viscosity(T[i]); cap[c] = capacity(box, i); z[c] = (H - 1.5 - ((i / W) | 0)) * dx; suck[c] = it.suction; hold[c] = it.hold * cap[c];
    air[c] = pore[i] > 0 ? pore[i] : P[i]; psi[c] = air[c] + RHO * G * z[c]; boil[c] = vapourPressure(matter[WATER], T[i]);
  }
  // The faces: between two porous squares, to water outside, and to gas, into which water only comes out.
  const inner = [], one = [], two = [], outer = [], airy = new Uint8Array(n); // conductances, and the squares on both sides
  for (let c = 0; c < n; c++) {
    const i = bed[c];
    for (const by of [1, W, -1, -W]) {
      const j = i + by, d = at.get(j);
      if (d !== undefined) { if (by > 0) { one.push(c); two.push(d); inner.push(2 * K[c] * K[d] / (K[c] + K[d])); } continue; }
      const body = of.get(j), high = z[c] + (by === -W ? dx / 2 : by === W ? -dx / 2 : 0);
      if (body) { if (Number.isFinite(body.psi)) outer.push({ c, j, body, g: 2 * K[c], psi: body.psi }); }
      else if (Vg[j] > 0 && out[j] !== 2 && !(mat[j] && !out[j])) { airy[c] = 1; outer.push({ c, j, g: 2 * K[c], psi: P[j] + RHO * G * high, p: P[j], exit: true }); }
    }
  }
  {
    const put = (c, d, by, ψ, p) => { const e = from4[c] + thick[c]++; to[e] = d; g[e] = by; beyond[e] = ψ; press[e] = p; }, thick = new Uint8Array(n);
    for (const c of [...one, ...two]) from4[c + 1]++;
    for (const it of outer) from4[it.c + 1]++;
    for (let c = 0; c < n; c++) from4[c + 1] += from4[c];
    for (let e = 0; e < inner.length; e++) { put(one[e], two[e], inner[e], 0, 0); put(two[e], one[e], inner[e], 0, 0); }
    for (const it of outer) put(it.c, it.exit ? -2 : -1, it.g, it.psi, it.p ?? 0);
  }
  const room = new Float64Array(n), was = new Float64Array(n), held = new Float64Array(n), warm = new Float64Array(n), more = new Float64Array(n), heat = new Float64Array(n), other = new Uint8Array(n); // `other`: water came or went
  const least = (c) => (full[c] ? boil[c] : air[c]) + RHO * G * z[c] - suck[c], share = (c) => Math.min(1, Math.max(0, (fog[bed[c]] - hold[c]) / (cap[c] - hold[c])) ** 3);

  // Pressure of the gas in the pores, by conjugate gradients, until no square is more than a pascal off the balance of its faces.
  const seep = (ways) => {
    let size = 0, far = 0;
    for (let q = 0; q < ways; q++) {
      const c = way[q];
      let a = 0, b = 0;
      for (let e = from4[c]; e < from4[c + 1]; e++) { const d = to[e], f = lead[e] = d >= 0 ? (full[d] ? 0 : g[e] * Math.min(thin[c], thin[d])) : d === -2 ? g[e] * thin[c] : 0; a += f; b += f * ((to[e] < 0 ? press[e] : air[to[e]]) - air[c]); }
      diag[c] = a; rest[c] = b; dir[c] = a > 0 ? b / a : 0;
      size += b * dir[c]; far = Math.max(far, Math.abs(dir[c]));
    }
    for (let turn = 0; turn < 300 && far > 1; turn++) {
      let along = 0;
      for (let q = 0; q < ways; q++) {
        const c = way[q];
        let s = diag[c] * dir[c];
        for (let e = from4[c]; e < from4[c + 1]; e++) if (to[e] >= 0) s -= lead[e] * dir[to[e]];
        turned[c] = s; along += s * dir[c];
      }
      if (!(along > 0)) break;
      const step = size / along;
      let next = 0;
      far = 0;
      for (let q = 0; q < ways; q++) {
        const c = way[q];
        if (!(diag[c] > 0)) continue;
        air[c] += step * dir[c]; rest[c] -= step * turned[c];
        const by = rest[c] / diag[c];
        next += rest[c] * by;
        if (by > far || -by > far) far = Math.abs(by);
      }
      const keep = next / size;
      size = next;
      for (let q = 0; q < ways; q++) { const c = way[q]; dir[c] = (diag[c] > 0 ? rest[c] / diag[c] : 0) + keep * dir[c]; }
    }
  };

  let left = t;
  for (let round = 0; round < 12 && left > 0; round++) {
    full.fill(1);
    let ways = 0;
    for (let c = 0; c < n; c++) {
      const part = fog[bed[c]] / cap[c];
      thin[c] = 1 - 0.99 * part;
      if (airy[c] && part < 0.9999) { full[c] = 0; way[ways++] = c; }
    }
    for (let q = 0; q < ways; q++) for (let e = from4[way[q]]; e < from4[way[q] + 1]; e++) { const d = to[e]; if (d >= 0 && full[d] && fog[bed[d]] < 0.9999 * cap[d]) { full[d] = 0; way[ways++] = d; } }
    if (fast) fast.seep(ways); else seep(ways);
    for (let c = 0; c < n; c++) {
      low[c] = least(c); k[c] = share(c);
      if (!full[c]) psi[c] = low[c]; else if (fog[bed[c]] < cap[c] * 0.9999) k[c] = Math.max(0.5, k[c]);
    }
    if (fast) fast.level();
    else for (let turn = 0, far = Infinity; turn < 400 && far > 0.5; turn++) { // to half a pascal
      far = 0;
      for (let q = 0; q < n; q++) {
        const c = turn & 1 ? n - 1 - q : q;
        if (!full[c]) continue;
        let a = 0, b = 0;
        const own = psi[c];
        for (let e = from4[c]; e < from4[c + 1]; e++) {
          const d = to[e], other = d < 0 ? beyond[e] : psi[d];
          if (d === -2 && other >= own) continue;
          const f = g[e] * (other > own ? (d >= 0 ? k[d] : 1) : k[c]);
          a += f; b += f * other;
        }
        let now = a > 0 ? b / a : low[c];
        if (now < low[c]) now = low[c];
        const next = own + 1.5 * (now - own), by = now > own ? now - own : own - now;
        psi[c] = next > low[c] ? next : low[c];
        if (by > far) far = by;
      }
    }
    // kg/s over each face, and how long until some square is full or has given all it has.
    let all = 0;
    const go = (c, d, q, ψ, e) => { C[all] = c; D[all] = d; Q[all] = q; high[all] = ψ; face[all++] = e; if (c >= 0) leave[c] += q; if (d >= 0) come[d] += q; };
    come.fill(0); leave.fill(0);
    for (let e = 0; e < inner.length; e++) {
      const c = one[e], d = two[e], by = psi[c] - psi[d], q = RHO * inner[e] * by * k[by > 0 ? c : d];
      if (q > 0) go(c, d, q, psi[c], -1); else if (q < 0) go(d, c, -q, psi[d], -1);
    }
    for (let e = 0; e < outer.length; e++) {
      const it = outer[e], { c } = it, by = psi[c] - it.psi;
      if (by > 0) { const q = RHO * it.g * by * k[c]; if (q > 0) go(c, -1, q, psi[c], e); } else if (by < 0 && !it.exit) go(-1, c, -RHO * it.g * by, it.psi, e);
    }
    if (!all) break;
    let dt = left;
    for (let c = 0; c < n; c++) {
      const net = come[c] - leave[c], i = bed[c];
      if (net > 0 && !full[c]) dt = Math.min(dt, (cap[c] - fog[i]) / net);
      else if (net < 0) dt = Math.min(dt, Math.max(0.3 * (fog[i] - hold[c]), 0.02 * cap[c]) / -net);
    }
    dt = Math.min(left, Math.max(dt, left / (12 - round)));
    left -= dt;
    // No square takes more than it has room for, nor gives more than it has.
    // What comes in may be less than planned, and then less goes on. All water runs from high ψ to low, so a sweep that way carries what is missing
    // through the whole bed, and one the other way carries what doesn't fit. Two or three of them agree.
    for (let c = 0; c < n; c++) { const w = fog[bed[c]]; have[c] = Math.max(w - hold[c], 0); space[c] = Math.max(cap[c] - w, 0); }
    if (fast) fast.share(all, dt); else {
    // What comes into square c, and what leaves it, in lists again: `into[e]` for e from inAt[c] to inAt[c + 1], and in the same way `from`.
    inAt.fill(0); fromAt.fill(0); give.fill(1); take.fill(1);
    for (let e = 0; e < all; e++) { if (C[e] >= 0) fromAt[C[e] + 2]++; if (D[e] >= 0) inAt[D[e] + 2]++; }
    for (let c = 2; c < n + 2; c++) { fromAt[c] += fromAt[c - 1]; inAt[c] += inAt[c - 1]; }
    for (let e = 0; e < all; e++) { if (C[e] >= 0) from[fromAt[C[e] + 1]++] = e; if (D[e] >= 0) into[inAt[D[e] + 1]++] = e; }
    for (let c = 0; c < n; c++) down[c] = c;
    down.sort((c, d) => psi[d] - psi[c] || c - d);
    for (let turn = 0, off = 1; turn < 50 && off > 1e-9; turn++) {
      off = 0;
      for (const c of down) if (leave[c] > 0) {
        let sum = 0;
        for (let q = inAt[c]; q < inAt[c + 1]; q++) { const e = into[q], a = C[e] < 0 ? 1 : give[C[e]]; sum += Q[e] * (a < take[c] ? a : take[c]); }
        const to = Math.min(give[c], (have[c] / dt + sum) / leave[c]);
        off = Math.max(off, give[c] - to); give[c] = to;
      }
      for (let q = n - 1; q >= 0; q--) {
        const c = down[q];
        if (!(come[c] > 0)) continue;
        let sum = 0;
        for (let q = fromAt[c]; q < fromAt[c + 1]; q++) { const e = from[q], a = D[e] < 0 ? 1 : take[D[e]]; sum += Q[e] * (a < give[c] ? a : give[c]); }
        const to = Math.min(take[c], (space[c] / dt + sum) / come[c]);
        off = Math.max(off, take[c] - to); take[c] = to;
      }
    }
    }
    for (let c = 0; c < n; c++) { const i = bed[c]; room[c] = Vg[i]; was[c] = T[i]; held[c] = fog[i]; warm[c] = box.cap[i]; }
    more.fill(0); heat.fill(0); // the water that has come, and what it brought
    other.fill(0);
    // In the same order, so that all that a square gets is there before it gives. More than it holds can go through in one round, and that leaves
    // with the warmth and the strength of the mixture.
    if (fast) fast.sort(all);
    else { for (let e = 0; e < all; e++) order[e] = e; order.subarray(0, all).sort((p, q) => high[q] - high[p] || p - q); }
    for (let q = 0; q < all; q++) {
      const e = order[q], c = C[e], d = D[e], a = c < 0 ? 1 : give[c], b = d < 0 ? 1 : take[d];
      let dm = Q[e] * (a < b ? a : b) * dt;
      if (c >= 0) dm = Math.min(dm, fog[bed[c]] - Math.min(hold[c], held[c]));
      if (!(dm > 0)) continue;
      if (c >= 0) other[c] = 1;
      if (d >= 0) other[d] = 1;
      if (c < 0) { const [kg, E] = draw(box, outer[face[e]], bed[d], dm); more[d] += kg; heat[d] += E; continue; }
      if (more[c] > 0) { was[c] = (warm[c] * was[c] + heat[c] - water.e * more[c]) / (warm[c] + water.a * more[c]); warm[c] += water.a * more[c]; more[c] = heat[c] = 0; }
      const i = bed[c], strong = brew[i] / fog[i];
      if (d < 0) {
        const { j, body } = outer[face[e]]; // a bubble that fills up belongs to the water round it from then on
        pay(box, i, { j, body: body ?? of.get(j - W) ?? of.get(j - 1) ?? of.get(j + 1) ?? of.get(j + W) }, dm, was[c], strong);
        continue;
      }
      const j = bed[d], E = dm * warmth(was[c]), s = Math.min(dm * strong, brew[i]), by = E + dm * G * (z[c] - z[d]);
      fog[i] -= dm; fog[j] += dm; U[i] -= E; U[j] += by; more[d] += dm; heat[d] += by;
      brew[i] -= s; brew[j] += s;
    }
    for (let c = 0; c < n; c++) if (other[c]) box.breathe(bed[c], room[c]);
    for (let c = 0; c < n; c++) if (other[c]) box.settle(bed[c]);
  }
  for (let c = 0; c < n; c++) pore[bed[c]] = full[c] ? psi[c] - RHO * G * z[c] : air[c];
}
const drop = (box, i, j) => G * box.dx * (((j / box.W) | 0) - ((i / box.W) | 0)); // J/kg from i down to j

/** Water kg goes from square i to j, with its warmth, what is dissolved in it, and what it falls by. Both settle, so the next kg leaves at the new temperature. */
function pass(box, i, j, kg) {
  const { m, U, T, brew, vx, vy } = box, part = kg / m[i], e = kg * warmth(T[i]), s = part * brew[i], fast = (a) => kg * (vx[a] ** 2 + vy[a] ** 2) / 2;
  m[i] -= kg; U[i] -= e; brew[i] -= s;
  m[j] += kg; U[j] += e + fast(i) - fast(j) + kg * drop(box, i, j); brew[j] += s;
  if (part >= 1 || !(m[i] > 0)) { m[i] = 0; box.gone(i); } else { box.fit(i); box.settle(i); }
  box.settle(j);
}
/** `dm` kg from the water outside into porous square i, at square a of water next to it. The surface makes up for it. Gives the kg that came and the energy with them. */
function draw(box, { j: a, body }, i, dm) {
  const { m, U, T, fog, brew } = box, { tops } = body;
  if (!box.wet[a] || !(m[a] > 0)) return [0, 0]; // used up a moment ago
  for (let need = dm; need > 0 && tops.length;) {
    const top = tops[0].a;
    if (top === a) break;
    if (!(m[top] > 0) || !box.wet[top]) { tops.shift(); continue; }
    const some = Math.min(need, m[top]);
    if (some === m[top]) tops.shift();
    pass(box, top, a, some);
    need -= some;
  }
  const got = Math.min(dm, m[a]);
  if (!(got > 0) || !box.wet[a]) return [0, 0];
  const e = got * warmth(T[a]), s = got / m[a] * brew[a], by = e + got * (box.vx[a] ** 2 + box.vy[a] ** 2) / 2 + got * drop(box, a, i);
  m[a] -= got; U[a] -= e; brew[a] -= s;
  fog[i] += got; U[i] += by; brew[i] += s;
  if (m[a] > 0) { box.fit(a); box.settle(a); } else box.gone(a);
  return [got, by];
}

/** `dm` kg from porous square i to the water or gas at j next to it. */
function pay(box, i, { j, body }, dm, T0, strong) {
  const { m, U, fog, brew, V, mat, wet, loose, vit, vx, vy, W, out, Vg } = box, E = dm * warmth(T0), s = Math.min(dm * strong, brew[i]);
  fog[i] -= dm; U[i] -= E; brew[i] -= s;
  if (out[j]) { box.count.vent -= E + dm * G * box.dx * (box.H - 2 - ((i / W) | 0)); box.moles.vent[STEAM] += dm; box.lost += s; return; } // over the edge
  const drops = (to) => { mat[to] = WATER; wet[to] = loose[to] = 1; vit[to] = 0; m[to] = vx[to] = vy[to] = brew[to] = box.dir[to] = 0; box.X[to] = 1; };
  if (mat[j] !== WATER || !wet[j]) drops(j);
  m[j] += dm; U[j] += E + dm * drop(box, i, j) - dm * (vx[j] ** 2 + vy[j] ** 2) / 2; brew[j] += s;
  box.settle(j);
  // What is too much for that square goes to the lowest place on the surface that has room, and where that is full too, on top of it. So the surface rises, as high
  // as it has to: water doesn't squeeze together. A drop with no such surface runs to the nearest place with room, down first.
  const full = RHO * V, some = full * (1 - 1e-9), tops = body?.tops ?? [];
  const holds = (a) => a >= 0 && !out[a] && (mat[a] ? mat[a] === WATER && wet[a] : Vg[a] > 0);
  const fill = (a) => { if (!mat[a]) drops(a); if (m[a] < some) { pass(box, j, a, Math.min(m[j] - full, full - m[a])); box.fit(a); box.settle(a); } };
  for (let k = tops.length - 1, tries = tops.length + box.H; k >= 0 && tries > 0 && m[j] > full; tries--) {
    const { a, b } = tops[k];
    if (a !== j && holds(a) && m[a] < some) fill(a);
    else if (holds(b)) {
      fill(b);
      if (m[b] >= some) { tops[k] = { a: b, b: b - W, high: (box.H - 1 - ((b / W) | 0)) * box.dx }; tops.sort((p, q) => q.high - p.high); k = tops.length; } // the surface is one square higher there
    }
    k--;
  }
  if (m[j] > full * (1 + 1e-9)) {
    const seen = new Set([j]);
    for (const a of seen) {
      if (a !== j) fill(a);
      if (!(m[j] > full)) break;
      for (const c of [a + W, a - 1, a + 1, a - W]) if (holds(c)) seen.add(c);
    }
  }
  box.fit(j); box.settle(j);
}

/**
 * Most of what dissolves has to come out of the grains, by diffusion. That takes `tau` for a fine grind at 90 °C, and longer in colder water, as
 * D ∝ T/μ (Stokes & Einstein). It slows down as the water in the pores gets near the most that it can hold, `most` kg/m³.
 */
export function dissolve(box, t) {
  const { bed, mat, left, brew, fog, T } = box;
  for (const i of bed) {
    const it = matter[mat[i]].soluble;
    if (!it || !(left[i] > 0) || !(fog[i] > 0)) continue;
    const tau = it.tau * (363.15 / T[i]) * viscosity(T[i]) / viscosity(363.15), room = it.most * fog[i] / RHO, wetted = Math.min(1, fog[i] / (matter[mat[i]].porous.hold * capacity(box, i)));
    // dc/dt = (s/w)(1 − c/most)/τ with s what is left: the exact step for each of the two alone, and the smaller of them.
    const dm = Math.min(left[i] * -Math.expm1(-t / tau * wetted * Math.max(0, 1 - brew[i] / room)), Math.max(0, room - brew[i]));
    left[i] -= dm; brew[i] += dm;
  }
}
/** Dissolved coffee evens out within the water outside, 30 times faster than by heat alone, as its warmth does. */
export function blend(box, t) {
  const { N, W, wet, mat, m, brew, dx } = box, f = -Math.expm1(-4 * 30 * 1.4e-7 * t / dx ** 2) / 4;
  let any = false;
  for (let i = W; i < N - W && !any; i++) any = wet[i] && brew[i] > 0;
  if (!any) return;
  for (const by of [1, W]) for (let i = W; i < N - W; i++) {
    const j = i + by;
    if (!wet[i] || !wet[j] || mat[i] !== WATER || mat[j] !== WATER || !(m[i] > 0 && m[j] > 0) || brew[i] === brew[j]) continue;
    const q = f * (brew[i] / m[i] - brew[j] / m[j]) * m[i] * m[j] / (m[i] + m[j]) * 2;
    brew[i] -= q; brew[j] += q;
  }
}
