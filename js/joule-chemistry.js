// Chemistry of the Joule Box beside plain burning: fireworks, which bring their own oxygen, and water that a current takes apart. All of it keeps every atom and every joule.
//
//   bang(box, dt)            what has caught fire among `box.bangs` burns on. Rockets climb, and burst into stars
//   light(box, i)            sets fire to a square of firework matter
//   current(box, hot)        the current through the water between `box.poles` at `box.volts`, its heat, and the charge that has come, in `box.due`
//   seethe(box, id, its)     turns that charge into bubbles of hydrogen and oxygen in the body of water `id`. `plumb` calls it, since it knows where water can go
//
// A box that has none of this pays nothing for it.

import { ATM, BANG, H2, HUES, O2, R, SMOKE, STAR, STEAM, WATER, gases, matter } from "./joule-data.js";

const gives = Object.entries(BANG.gives).map(([k, part]) => [Number(k), part]);
const full = (box, i) => { const { solid, pack } = matter[box.mat[i]]; return solid.rho * pack * box.V; };

// --- fireworks -----------------------------------------------------------------------------------------------------------

/** A rocket: the parts of its mass that lift it and that count down to the burst, how long both take in s, and how fast its exhaust is, in m/s. It bursts into `stars` within `wide` cm, as fast as `burst` m/s. */
export const FLIGHT = { lift: 0.0108, lasts: 0.26, wait: 0.003, after: 0.14, exhaust: 450, stars: 40, wide: 2.9, burst: 3.4, charge: 0.25 };
/** The smoke shines so strongly above this, in K, that it gets no hotter. */
const HOTTEST = 2500;
/** No powder burns above this pressure here, or shut in between walls it would reach hundreds of atmospheres. */
export const STOPS = 50 * ATM;

/** Mass `dm` of the matter in square i becomes gas and smoke in square j. Both hold the same energy before and after: what the burning sets free was in it already. */
function off(box, i, j, dm, work = 0) {
  const { m, U, g } = box, u = box.specific(i) + (box.vx[i] ** 2 + box.vy[i] ** 2) / 2;
  m[i] -= dm;
  let left = dm;
  gives.forEach(([k, part], n) => { const q = n === gives.length - 1 ? left : part * dm; left -= q; g[k][j] += q; box.with(k); });
  U[i] -= dm * box.specific(i); // the energy of motion isn't in U
  U[j] += dm * u - work + dm * box.fall(i, j);
}
const free = (box, j) => box.Vg[j] > 0 && !box.out[j] && !box.wet[j];
/** Sets fire to it, if it is firework matter. A rocket needs no more than a spark, and goes by what is gone of it. */
export function light(box, i) {
  const it = matter[box.mat[i]]?.bang;
  if (!it || box.out[i]) return false;
  if (it.rocket) { if (box.m[i] >= full(box, i) * (1 - 1e-9)) { off(box, i, i, 1e-4 * full(box, i)); box.settle(i); } return true; }
  const more = box.cap[i] * (BANG.ignites + 130 - box.T[i]);
  if (more > 0) box.warm(i, more);
  return true;
}
const colour = (box, i, much) => { box.flame[i] = Math.max(box.flame[i], much); box.hue[i] = 1 + box.grain[i] % HUES; };

export function bang(box, dt) {
  const { N, W, mat, m, T, U, P, flame, loose, grain } = box;
  if (box.present[SMOKE]) for (let i = 0; i < N; i++) if (T[i] > HOTTEST + 300 && !mat[i] && box.g[SMOKE][i] > 0 && !box.out[i]) box.shine(i, 0.9 * box.cap[i] * (T[i] - HOTTEST));
  for (const i of [...box.bangs]) {
    const it = matter[mat[i]]?.bang;
    if (!it || !(m[i] > 0)) continue;
    if (T[i] > HOTTEST + 300) box.shine(i, 0.9 * box.cap[i] * (T[i] - HOTTEST)); // burning or not
    const all = full(box, i), gone = 1 - m[i] / all;
    if (T[i] < BANG.ignites && !(it.rocket && gone > 1e-5)) continue;
    const around = [i + W, i - 1, i + 1, i - W];
    if (P[i] > STOPS || !around.some((j) => free(box, j) && (!mat[j] || !around.some((k) => box.wet[k])))) continue; // shut in, or wet: it waits while water touches it, until it has a bubble of its own
    if (it.rocket) { fly(box, i, all, gone, dt); continue; }
    const last = m[i] < 0.002 * all * (mat[i] === STAR ? 1 : 5), dm = last ? m[i] : m[i] * -Math.expm1(-dt / it.tau);
    off(box, i, i, dm);
    box.settle(i);
    if (mat[i] === STAR) colour(box, i, Math.min(1, 0.35 + m[i] / (0.06 * all)));
    else flame[i] = Math.min(1, flame[i] + 20 * dm / all);
    box.shine(i, Math.min(Math.max(it.glow * BANG.heat * dm, box.cap[i] * (T[i] - HOTTEST)), 0.8 * box.cap[i] * T[i]));
    if (last) { box.gone(i); continue; }
    if (m[i] < 0.6 * all && mat[i] !== STAR) for (const j of around) { // it passes the fire on to the next
      const next = matter[mat[j]]?.bang;
      if (!next || box.out[j] || T[j] > BANG.ignites) continue;
      if (next.rocket) { light(box, j); continue; }
      const q = Math.min(box.cap[j] * (BANG.ignites + 60 - T[j]), 0.5 * box.cap[i] * (T[i] - BANG.ignites));
      if (q > 0) { U[i] -= q; U[j] += q; box.settle(i); box.settle(j); }
    }
  }
  function fly(box, i, all, gone, dt) {
    const { vx, vy } = box, { lift, lasts, wait, after, exhaust } = FLIGHT, own = grain[i] / 255, j = free(box, i + W) && !mat[i + W] ? i + W : i;
    if (!loose[i]) { loose[i] = 1; const v = vx[i]; vx[i] = 0.9 * (own - 0.5); U[i] -= m[i] * (vx[i] ** 2 - v ** 2) / 2; }
    if (gone < lift) {
      const dm = all * lift / lasts * (0.9 + 0.2 * own) * dt, was = vy[i], left = m[i] - dm, to = was - exhaust * dm / left;
      off(box, i, j, dm, left * (to * to - was * was) / 2); // what it gains in speed comes out of the heat of its exhaust
      vy[i] = to;
    } else if (gone < lift + wait) off(box, i, j, all * wait / after * (0.8 + 0.4 * own) * dt);
    else return burst(box, i);
    flame[j] = Math.min(1, flame[j] + 0.6);
    box.settle(i); if (j !== i) box.settle(j);
    box.shine(j, Math.min(box.cap[j] * (T[j] - HOTTEST), 0.8 * box.cap[j] * T[j]));
  }
}
/** A rocket comes apart into stars of its colour, each in a square of gas near it, and on its way outwards. Part of it burns at once: that lights them and throws them. */
function burst(box, i) {
  const { W, N, mat, m, U, vx, vy, grain } = box, { stars, wide, burst: fast, charge } = FLIGHT, r = wide / box.scale, x = i % W, y = (i / W) | 0, near = [];
  for (let b = Math.ceil(-r); b <= r; b++) for (let a = Math.ceil(-r); a <= r; a++) {
    const j = i + a + b * W;
    if ((a || b) && a * a + b * b <= r * r && x + a > 0 && x + a < W - 1 && y + b > 0 && y + b < box.H - 1 && j < N && !mat[j] && free(box, j)) near.push([j, a / r, b / r]);
  }
  for (let n = near.length - 1; n > 0; n--) { const k = (box.random() * (n + 1)) | 0; [near[n], near[k]] = [near[k], near[n]]; }
  near.length = Math.min(near.length, stars);
  const M = m[i], E = M * (box.specific(i) + (vx[i] ** 2 + vy[i] ** 2) / 2), own = grain[i] % HUES, other = (own + 1 + ((grain[i] / HUES) | 0) % (HUES - 1)) % HUES, [ux, uy] = [vx[i], vy[i]];
  if (!near.length) { off(box, i, i, M); return box.gone(i); } // no room for a single one
  U[i] -= M * box.specific(i);
  m[i] = 0; vx[i] = vy[i] = 0; mat[i] = box.loose[i] = box.wet[i] = box.vit[i] = 0;
  box.fit(i);
  box.flame[i] = 1; box.hue[i] = 1 + own;
  const each = M / near.length, two = box.random() < 0.5;
  for (const [j, a, b] of near) {
    const star = each * (1 - charge), v = fast * (0.75 + 0.5 * box.random());
    let left = each * charge;
    gives.forEach(([k, part], n) => { const q = n === gives.length - 1 ? left : part * each * charge; left -= q; box.g[k][j] += q; box.with(k); });
    mat[j] = STAR; m[j] = star; box.loose[j] = 1; box.wet[j] = box.vit[j] = 0;
    vx[j] = ux + v * a; vy[j] = uy / 2 + v * b;
    grain[j] = (two && Math.hypot(a, b) < 0.55 ? other : own) + HUES * ((box.random() * 50) | 0);
    U[j] += E / near.length + each * box.fall(i, j) - star * (vx[j] ** 2 + vy[j] ** 2) / 2;
    box.stamp[j] = box.steps;
    box.fit(j); box.settle(j);
    colour(box, j, 1);
  }
  box.events.push({ type: "burst", i });
}

// --- electrolysis --------------------------------------------------------------------------------------------------------

export const FARADAY = 96485.33212;
/**
 * The cell: all water in the box counts as the thin lye that is used for this, 1 mol of sodium hydroxide in a litre, with a conductivity of about 20 S/m. Nothing happens below `least`, in volts:
 * 1.23 that the reaction itself needs, and a round 0.6 to get it going at two good electrodes. `even` is the voltage at which it would neither warm nor cool the water, ΔH/2F.
 */
export const CELL = { sigma: 20, least: 1.83, even: 1.481 };

/**
 * The potential in the water, from −½ at the minus to ½ at the plus electrode, by over-relaxation from where it was. Gives the current for each volt, in S, and where it goes in.
 * The charge that has come waits in `box.due`, in the water at the minus electrode, until it is enough for bubbles. So each body of water has its own.
 */
export function current(box, hot) {
  const { N, W, mat, wet, poles, volts } = box;
  box.faces = null; box.amps = 0;
  if (!poles.length) { box.phi = box.due = null; return; }
  const phi = box.phi ??= new Float64Array(N), due = box.due ??= new Float64Array(N);
  if (!(volts > CELL.least)) return;
  const end = new Float64Array(matter.length), ways = [1, -1, W, -W], seen = new Uint8Array(N), place = new Int32Array(N), faces = { minus: [], plus: [] };
  matter.forEach((it, k) => { end[k] = (it?.pole ?? 0) / 2; });
  const water = (i) => mat[i] === WATER && wet[i] && !(box.Vg[i] > 0);
  for (let i = W; i < N - W; i++) if (!seen[i] && water(i)) body(i);
  if (box.amps > 0) box.faces = faces;
  /** One body of water, from square `first` on. If it doesn't reach both electrodes it carries nothing. */
  function body(first) {
    const cells = [first];
    let both = 0, fresh = 0, long = 1; // how many squares it is from there to the farthest one, through the water
    seen[first] = 1;
    for (let n = 0, edge = 1; n < cells.length; n++) {
      if (n === edge) { long++; edge = cells.length; }
      for (const way of ways) {
        const j = cells[n] + way, e = end[mat[j]];
        if (e) both |= e > 0 ? 1 : 2; else if (j >= W && j < N - W && !seen[j] && water(j)) { seen[j] = 1; cells.push(j); }
      }
    }
    if (both !== 3) { for (const i of cells) phi[i] = 0; return; }
    for (const i of cells) if (phi[i] === 0) fresh++;
    // Until no square changes by more than a thousandth of a step between two squares. What a bubble leaves behind goes in a few rounds. A new field takes the factor that is best for its length.
    const best = 2 / (1 + Math.sin(Math.PI / (long + 1))), mild = fresh > 0.2 * cells.length ? 0 : 30, sure = 1e-3 / long;
    // The neighbours of each square once, and not in every round. The one past the last stands for what isn't water.
    const size = cells.length, near = new Int32Array(4 * size).fill(size), from = new Float64Array(size), parts = new Float64Array(size), u = new Float64Array(size + 1);
    cells.forEach((i, n) => { place[i] = n; u[n] = phi[i]; });
    for (let n = 0; n < size; n++) for (let c = 0; c < 4; c++) { const j = cells[n] + ways[c], e = end[mat[j]]; if (e) { parts[n] += 2; from[n] += 2 * e; } else if (mat[j] === WATER && water(j)) { parts[n]++; near[4 * n + c] = place[j]; } }
    for (let turn = 0, most = 1; turn < 4 || (most > sure && turn < 60 + 20 * long); turn++) {
      const factor = turn < mild ? 1.75 : best;
      most = 0;
      for (let n = 0, k = 0; n < size; n++, k += 4) {
        const by = (from[n] + u[near[k]] + u[near[k + 1]] + u[near[k + 2]] + u[near[k + 3]]) / parts[n] - u[n];
        u[n] += factor * by;
        if (by > most) most = by; else if (-by > most) most = -by;
      }
    }
    cells.forEach((i, n) => { phi[i] = u[n]; });
    const warm = [], ins = [];
    let minus = 0, plus = 0, whole = 0, waits = 0;
    for (const i of cells) {
      let here = 0;
      for (let c = 0; c < 4; c++) {
        const j = i + ways[c], e = end[mat[j]];
        if (e) {
          const q = 2 * (e - phi[i]), much = Math.max(0, e > 0 ? q : -q);
          if (e > 0) { faces.plus.push([i, much]); plus += much; } else { ins.push([i, much]); minus += much; }
          here += q * (e - phi[i]);
        } else if (mat[j] === WATER && water(j)) here += (phi[j] - phi[i]) ** 2 / 2;
      }
      warm.push(here); whole += here;
      waits += due[i]; due[i] = 0;
    }
    const amps = CELL.sigma * box.depth * Math.min(minus, plus) * (volts - CELL.least), flows = amps > 1e-9 && whole > 0;
    if (flows) waits += amps * hot;
    for (const it of ins) { due[it[0]] += minus > 0 ? waits * it[1] / minus : waits / ins.length; faces.minus.push(it); }
    if (!flows) return;
    box.amps += amps;
    const q = amps * (volts - CELL.even) * hot / whole; // the rest of volts × amps is in the gas, and is counted when that comes
    cells.forEach((i, n) => { if (warm[n] > 0) box.warm(i, Math.min(q * warm[n], 20 * box.cap[i])); });
  }
}

/** One of the faces, by how much current goes through it. It has to be in this body of water, and not taken yet. */
function choose(box, all, id, taken) {
  const its = all.filter(([a]) => box.label[a] === id && box.wet[a] && !taken.has(a) && box.m[a] > 0.5 * 1000 * box.V);
  let sum = 0;
  for (const [, q] of its) sum += q;
  let at = box.random() * sum;
  for (const [a, q] of its) if ((at -= q) <= 0) { taken.add(a); return a; }
  return -1;
}
/** Square x takes up `mass` of gas k at T. What that changes in the energy, the battery has given. */
function take(box, x, k, mass, T, push) {
  const was = box.squareEnergy(x), v = gases[k];
  box.g[k][x] += mass; box.with(k);
  box.U[x] += mass * (v.e + (v.a + (push ? v.r : 0)) * T + v.b * T * T / 2);
  box.settle(x);
  box.count.heat += box.squareEnergy(x) - was;
}
/** As many bubbles as the charge is worth, two squares of hydrogen to one of oxygen. `where()` gives a square of gas that the water can go to, and `press(a)` the pressure in the water at a. */
export function seethe(box, id, { where, press }) {
  const { V, W, mat, wet, Vg, m, U, T, out } = box, { faces } = box;
  const its = [...new Set(faces?.minus.filter(([a]) => box.label[a] === id).map(([a]) => a))], ready = (i) => box.label[i] === id && wet[i] && m[i] > 0.5 * 1000 * V;
  if (!its.length || !faces.plus.some(([a]) => box.label[a] === id)) return;
  for (let n = 0; n < 6; n++) {
    const one = (a) => press(a) * V / (R * T[a]), need = 2 * FARADAY * 2 * box.p0 * V / (R * 293);
    let charge = 0;
    for (const a of its) charge += box.due[a];
    if (charge < 1.2 * need) return;
    const taken = new Set(), a = choose(box, faces.minus, id, taken), c = choose(box, faces.plus, id, taken);
    let b = choose(box, faces.minus, id, taken);
    if (b < 0) b = [a - W, a - 1, a + 1, a + W].find((i) => ready(i) && !taken.has(i)) ?? -1; // an electrode with a single face has its second bubble beside the first
    if (a < 0 || b < 0 || c < 0) return;
    // A gas that can't make a bubble of its own joins one that touches it, or else what is straight above. Only if there is neither it comes out as near as it can.
    const gas = (x) => !mat[x] && Vg[x] > 0 && !out[x], up = (i) => { const by = [i - W, i - 1, i + 1, i + W].find(gas); if (by !== undefined) return by; let x = i; while (!out[x] && (wet[x] || matter[mat[x]]?.pole)) x -= W; return gas(x) ? x : box.nearest(i); };
    const moles = [one(a), one(b)], all = moles[0] + moles[1];
    if (!(all > 0) || 2 * FARADAY * all > charge || [a, b, c].some((i) => up(i) < 0)) return;
    for (const i of its) box.due[i] *= 1 - 2 * FARADAY * all / charge;
    let oxygen = 0;
    const warmth = T[c];
    for (const [i, mol] of [[a, moles[0]], [b, moles[1]]]) {
      const t = T[i], dm = mol * gases[STEAM].M, h = mol * gases[H2].M, was = box.squareEnergy(i);
      U[i] -= dm * box.specific(i); m[i] -= dm; box.settle(i); // the water goes first, so that what it was made of is there for the two gases
      box.count.heat += box.squareEnergy(i) - was;
      oxygen += dm - h;
      const to = box.make(i, where(), press(i)) ? i : up(i);
      take(box, to, H2, h, t, to !== i);
      box.phat[to] = box.P[to];
    }
    const to = box.make(c, where(), press(c)) ? c : up(c);
    take(box, to, O2, oxygen, warmth, to !== c);
    box.phat[to] = box.P[to];
  }
}
