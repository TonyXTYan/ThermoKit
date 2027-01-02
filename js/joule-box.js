// Joule Box: a box of squares, each holding real mass and real energy. It draws nothing and needs no browser.
//
//   const box = new JouleBox({ W: 160, H: 100 });
//   box.fill(40, 60, 80, 90, WATER, 293.15);  box.step();  box.energyCount();
//
// Each square is dx wide, dx high and `depth` deep. It holds at most one kind of matter, and gas in the room that this leaves.
// One temperature and one energy U stand for all of it. Every process moves mass and energy from one square to another,
// or across the edge of the box, where it is counted. Nothing sets a temperature: T always follows from U and from what is there.
//
// Kept exactly, to rounding: the mass of every element, and U + kinetic + potential energy with what crossed the edge.
// Approximate: how grains and liquids move on the grid, how fast gases mix, and the rates of evaporation and burning.
// docs/joule-box.md has the equations.
//
// Squares of 1 cm are the usual ones. `scale` is dx in centimetres: what stands for something of a real size, like the still layer at
// a surface, a large bubble or how far a thing falls in a step, is that size in squares, so that finer squares show the same box in more detail.
//
// Two clocks: heat, evaporation from surfaces and charring run up to `heatRate` times faster than falling and
// flowing, and slow down where much vapour forms at once (#pacing).

import { kernelFor } from "./joule-kernel.js";
import { R, T_REF, SIGMA, ATM, AIR, N2, O2, STEAM, CO2, WOODGAS, MAGNESIA, WHITE, gases, fires, matter, NONE, WALL, WATER, SAND, WOOD, COAL, PLATE, GLASS, SHARDS, LID, vapourPressure } from "./joule-data.js";
import { blend, capacity, dissolve, soak } from "./joule-bed.js";
import { bang, current, seethe } from "./joule-chemistry.js";

export const G = 9.80665;
const K = gases.length, GAMMA = 1.4;
// What each square has, as a number.
const REALS = ["U", "T", "m", "fog", "Vg", "P", "phat", "vx", "vy", "ux", "uy", "kx", "ky", "cap", "bend", "k", "X", "fx", "fy", "wx", "wy", "wfx", "wfy", "rhs", "gasE", "tmp", "tmp2", "flame", "wind", "lit", "pore", "brew", "left", "melts"];
const CALM = 0.2; // m/s: the speed, over the whole width of the box, at which new vapour may leave before the heat clock slows
const waterLiquid = matter[WATER].liquid;

// The coefficients of joule-data.js in flat arrays, which the inner loops read.
const GE = Float64Array.from(gases, (it) => it.e), GA = Float64Array.from(gases, (it) => it.a), GB = Float64Array.from(gases, (it) => it.b), GR = Float64Array.from(gases, (it) => it.r);
const of = (which, key) => Float64Array.from(matter, (it) => it?.[which]?.[key] ?? 0);
const SE = of("solid", "e"), SA = of("solid", "a"), SB = of("solid", "b"), LE = of("liquid", "e"), LA = of("liquid", "a"), LB = of("liquid", "b");
const HAS = Uint8Array.from(matter, (it) => (it?.solid && !it.inert ? 1 : 0) + (it?.liquid ? 2 : 0));
const POROUS = Uint8Array.from(matter, (it) => (it?.porous ? 1 : 0));
const TM = Float64Array.from(matter, (it) => (it?.solid && it.liquid ? it.Tm : 0)), LF = Float64Array.from(matter, (it) => it?.L ?? 0);
const WE = waterLiquid.e, WA = waterLiquid.a;
const at25 = (p) => p.e + p.a * T_REF + p.b * T_REF * T_REF / 2, AT25 = gases.map(at25), BASE = matter.map((it) => (it && !it.inert ? at25(it.liquid && it.Tb ? it.liquid : it.solid) : 0));

/** Vapour pressures by half kelvins, since a logarithm in every square and step would be slow. */
const TABLE = 3000;
const tables = matter.map((it) => {
  if (!it?.Tb) return null;
  const p = new Float64Array(TABLE + 2);
  for (let n = 1; n < p.length; n++) p[n] = Math.min(vapourPressure(it, n / 2, !it.solid || !it.liquid || n / 2 >= it.Tm), 1e9);
  return p;
});
function saturation(kind, T) {
  const x = Math.min(Math.max(2 * T, 1), TABLE), n = Math.floor(x), p = tables[kind];
  return p[n] + (p[n + 1] - p[n]) * (x - n);
}

/** The temperature at which e + aT + bT²/2 = 0. */
const root = (e, a, b) => (e < 0 ? -2 * e / (a + Math.sqrt(a * a - 2 * b * e)) : 0.1);

export class JouleBox {
  constructor({ W = 160, H = 100, dx = 0.01, depth = 0.1, heatRate = 30, dt = 1 / 120, open = true, T0 = 293.15, p0 = ATM, humidity = 0.5, seed = 1, calm = CALM, fast = true } = {}) {
    // A ring of squares round the box is its edge: walls, or the air outside.
    this.w = W; this.h = H;
    W += 2; H += 2;
    const N = W * H;
    this.made = { depth, heatRate, dt, open, T0, p0, humidity, calm, fast };
    Object.assign(this, { W, H, N, dx, depth, heatRate, dt, T0, p0, humidity, calm, scale: dx / 0.01, area: dx * depth, V: dx * dx * depth, large: 40 / (dx / 0.01) ** 2, t: 0, steps: 0 });
    this.plain = !fast;
    this.#lay();
    this.present = Uint8Array.from({ length: K }, (_, k) => (k < 3 ? 1 : 0)); // nitrogen, oxygen and steam always count
    this.kinds = [N2, O2, STEAM];
    this.loose = new Uint8Array(N);   // 1 if it falls
    this.dir = new Int8Array(N);
    this.grain = new Uint8Array(N);   // a fixed random number for each piece, for drawing
    this.rough = new Uint8Array(N);
    this.stamp = new Int32Array(N).fill(-1);
    this.pieces = [];                 // solid pieces that fall whole
    this.label = new Int32Array(N);
    this.queue = new Int32Array(N);
    this.pace = heatRate;             // what the heat clock runs at now
    this.heatTime = 0;                // s on the heat clock
    this.vapour = 0;                  // m³ of vapour that formed in this step
    this.brisk = 0;
    this.platePower = 0;              // W over all of the hot plate
    this.bath = null;                 // temperature of walls that conduct, K
    this.touched = 0;                 // how often a hand, or the plate, has changed something
    this.heaters = [];                // hot wires that heat the gas in some squares, each with its part of the plate's power
    this.lids = [];                   // walls that slide
    this.bangs = [];                  // squares of firework matter, and of electrodes (joule-chemistry.js)
    this.poles = [];
    this.hue = new Uint8Array(N);     // the colour of a flame: from 1 as a star left it, WHITE over magnesium, or 0 for an ordinary one. Only for the picture
    this.volts = 0;                   // between the electrodes
    this.due = null;                  // C that has come and isn't gas yet, in each square of water at the minus electrode
    this.amps = 0;
    this.phi = null;                  // the potential in the water, for each volt, while there are electrodes
    this.faces = null;
    this.bed = [];                    // porous squares. There `fog` is the water in the pores, `pore` its pressure where they are full, and `left` what can still dissolve
    this.lost = 0;                    // kg of dissolved coffee that dried up, or left the box. `brew` is what is in the water
    this.stretch = new Float64Array(N); // how much more room a square has, in squares, next to a lid that stands between two rows
    this.gasTable = { e: GE, a: GA, b: GB };
    this.burstAt = 1;
    this.count = { heat: 0, glow: 0, work: 0, vent: 0, hand: 0, drift: 0, given: 0 }; // `given` is Q/T, the entropy that the bath gave
    this.moles = { vent: new Float64Array(K) };
    this.events = [];
    this.seed = seed >>> 0 || 1;
    this.open = open;
    const damp = humidity * saturation(WATER, T0) / p0;
    this.air = new Float64Array(K);
    const Ma = 1 / (AIR[N2] / gases[N2].M + AIR[O2] / gases[O2].M), Mw = gases[STEAM].M, mean = damp * Mw + (1 - damp) * Ma;
    this.air[N2] = AIR[N2] * (1 - damp) * Ma / mean;
    this.air[O2] = AIR[O2] * (1 - damp) * Ma / mean;
    this.air[STEAM] = damp * Mw / mean;
    this.airR = R / mean;
    for (let i = 0; i < N; i++) {
      const x = i % W, y = (i / W) | 0, edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      this.grain[i] = this.random() * 256;
      if (edge) {
        this.out[i] = open && y < H - 1 ? 1 : 2;
        if (this.out[i] === 2) this.mat[i] = WALL;
      }
      this.#air(i);
    }
    // What the steps make for themselves. All have their place from the start: a box that gets new fields one by one, as from `load`, turns slow.
    this.pushx = this.pushy = this.ratio = this.guess = this.mark = this.gasPart = this.flowing = this.sizes = this.whole = this.mean = this.pools = undefined;
    this.rounds = this.leftover = this.eddies = 0;
    this.begin();
  }
  /** Room for what each square has. The kernel, where there is one, has all of it in its own memory. */
  #lay() {
    const { W, H, N } = this, kernel = this.kernel = this.plain ? null : kernelFor(W, H, { reals: REALS.length + K + 4, bytes: 4, kinds: K + 1, matter }), real = () => kernel?.real() ?? new Float64Array(N), byte = () => kernel?.byte() ?? new Uint8Array(N);
    for (const name of REALS) this[name] = real();
    this.g = Array.from({ length: K }, real);
    this.mat = byte();   // what is here
    this.wet = byte();   // 1 while it runs like a liquid
    this.vit = byte();   // 1 for sand that has melted once, and so is glass
    this.out = byte();   // 1 for the air outside, 2 for the walls
    this.levels = this.#levels({ D: real(), r: real(), gm: real(), open: real() });
    kernel?.join(this);
  }

  random() {
    let s = this.seed;
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    this.seed = s >>> 0;
    return this.seed / 4294967296;
  }
  at(x, y) { return x + 1 + (y + 1) * this.W; }

  // --- one square ---------------------------------------------------------------------------------------------

  /** Pressure of still outside air at the height of a square. */
  outside(i) {
    return this.p0 * Math.exp(G * this.dx * (((i / this.W) | 0) - 1) / (this.airR * this.T0));
  }
  #air(i) {
    const { T0 } = this;
    this.T[i] = T0;
    this.Vg[i] = matter[this.mat[i]]?.inert ? 0 : this.V;
    const p = this.outside(i), mass = p * this.Vg[i] / (this.airR * T0);
    let U = 0;
    for (let k = 0; k < K; k++) {
      this.g[k][i] = this.air[k] * mass;
      U += this.g[k][i] * (gases[k].e + gases[k].a * T0 + gases[k].b * T0 * T0 / 2);
    }
    this.fog[i] = 0;
    this.U[i] = U;
    this.P[i] = this.phat[i] = p;
    this.X[i] = 0;
  }
  /** Room for gas, in m³. Matter that all but fills its square, a liquid say, leaves none. */
  #room(i) {
    const kind = this.mat[i];
    if (!kind) return this.V * (1 + this.stretch[i]);
    const it = matter[kind];
    if (it.inert) return 0;
    if (it.porous) return Math.max(this.V - this.m[i] / it.solid.rho - this.fog[i] / 1000, 0.005 * this.V);
    const free = this.V - this.m[i] / (it[this.wet[i] && it.liquid ? "liquid" : it.solid ? "solid" : "liquid"]).rho;
    return free < (it.pack && !this.wet[i] ? 0.02 : 0.5) * this.V ? 0 : free;
  }
  /** T, melted fraction, heat capacity and pressure from U and what is there. */
  settle(i) {
    const { g, kinds } = this, n = kinds.length;
    let e = -this.U[i], a = 0, b = 0, nR = 0;
    for (let c = 0; c < n; c++) {
      const k = kinds[c], m = g[k][i];
      if (m > 0) { e += m * GE[k]; a += m * GA[k]; b += m * GB[k]; nR += m * GR[k]; }
    }
    const f = this.fog[i];
    if (f > 0) { e += f * WE; a += f * WA; }
    const kind = this.mat[i], m = this.m[i];
    let T, X = 0;
    if (kind !== 0 && m > 0) {
      const has = HAS[kind];
      if (has !== 3 || this.vit[i]) {
        const liquid = has !== 1;
        X = liquid ? 1 : 0;
        a += m * (liquid ? LA : SA)[kind]; b += m * (liquid ? LB : SB)[kind];
        T = root(e + m * (liquid ? LE : SE)[kind], a, b);
      } else {
        const Tm = TM[kind], solid = e + a * Tm + b * Tm * Tm / 2 + m * (SE[kind] + SA[kind] * Tm + SB[kind] * Tm * Tm / 2);
        if (solid >= 0) { // colder than it takes to be at the melting point
          a += m * SA[kind]; b += m * SB[kind];
          T = solid === 0 ? Tm : root(e + m * SE[kind], a, b);
        } else {
          const melted = -solid / (m * LF[kind] + 1e-300);
          if (melted < 1) { a += m * SA[kind]; b += m * SB[kind]; T = Tm; X = melted; }
          else { a += m * LA[kind]; b += m * LB[kind]; T = root(e + m * LE[kind], a, b); X = 1; }
        }
      }
    } else {
      if (!(a > 0)) { this.P[i] = 0; this.cap[i] = this.bend[i] = 0; this.X[i] = 0; return; } // nothing at all: it keeps the temperature it had
      T = root(e, a, b);
    }
    this.X[i] = X;
    this.T[i] = T;
    this.cap[i] = a + b * T;
    this.bend[i] = b; // how fast that grows with T
    this.P[i] = this.Vg[i] > 0 ? nR * T / this.Vg[i] : 0;
  }
  gasMass(i) {
    const { g, kinds } = this;
    let m = 0;
    for (let c = 0; c < kinds.length; c++) m += g[kinds[c]][i];
    return m;
  }
  /** Energy of the gas and mist alone. */
  #gasEnergy(i) {
    const { g, kinds } = this, T = this.T[i], h = T * T / 2, f = this.fog[i];
    let U = f > 0 ? f * (WE + WA * T) : 0;
    for (let c = 0; c < kinds.length; c++) { const k = kinds[c], m = g[k][i]; if (m > 0) U += m * (GE[k] + GA[k] * T + GB[k] * h); }
    return U;
  }
  #gasHeat(i) { // Cv of the gas
    const { g, kinds } = this, T = this.T[i];
    let c = 0;
    for (let n = 0; n < kinds.length; n++) { const k = kinds[n]; c += g[k][i] * (GA[k] + GB[k] * T); }
    return c;
  }
  /** Notes that a gas is there from now on. */
  #with(k) {
    if (this.present[k]) return;
    this.present[k] = 1;
    this.kinds = [...this.kinds, k].sort((a, b) => a - b);
  }
  /** Energy per kg of the matter here, at its own temperature and melted fraction. */
  #specific(i) {
    const it = matter[this.mat[i]], T = this.T[i], X = this.X[i];
    let u = 0;
    if (X < 1 && it.solid) u += (1 - X) * (it.solid.e + it.solid.a * T + it.solid.b * T * T / 2);
    if (X > 0 && it.liquid) u += X * (it.liquid.e + it.liquid.a * T + it.liquid.b * T * T / 2);
    return u;
  }
  /** The water in the pores of a square, in kg. It is kept in `fog` as mist is, but no gas takes it along. */
  #held(i) { return POROUS[this.mat[i]] ? this.fog[i] : 0; }
  /** Moves a share of the gas in one square to another, with its energy. */
  #share(from, to, part) {
    if (!(part > 0)) return;
    const held = this.#held(from);
    const E = (this.#gasEnergy(from) - held * (WE + WA * this.T[from])) * part;
    let mass = (this.fog[from] - held) * part;
    this.fog[from] -= mass; this.fog[to] += mass;
    for (let k = 0; k < K; k++) if (this.present[k]) {
      const m = this.g[k][from] * part;
      this.g[k][from] -= m; this.g[k][to] += m;
      mass += m;
    }
    this.U[from] -= E; this.U[to] += E + mass * this.#fall(from, to);
  }
  /**
   * Water has come into the pores of square i, or left them, so that they had `was` m³ of room for gas before. That gas makes way at the pressure that it has: what has
   * no room goes to the neighbour with gas at the lowest pressure, and what is missing comes from the one with the highest.
   */
  breathe(i, was) {
    const { Vg, P, out, wet, fog, mat } = this;
    this.fit(i);
    const more = Vg[i] - was, free = (j) => Vg[j] > 0 && !out[j] && !(wet[j] && Vg[j] < this.V / 2) && !(POROUS[mat[j]] && fog[j] > 0.999 * capacity(this, j));
    if (Math.abs(more) < 1e-6 * was) return;
    let to = -1;
    for (const j of this.#around(i)) if (free(j) && (to < 0 || (more < 0 ? P[j] < P[to] : P[j] > P[to]))) to = j;
    if (to < 0) return;
    if (more < 0) this.#share(i, to, -more / was);
    else this.#share(to, i, Math.min(more / (Vg[to] + more), 0.5));
    this.settle(i); this.settle(to);
  }
  /** Potential energy that a kilogram gives up between two squares. */
  #fall(from, to) { return G * this.dx * (((to / this.W) | 0) - ((from / this.W) | 0)); }
  /** After matter came, went, melted or froze: makes room for the gas, or sends it next door. */
  fit(i) {
    if (this.out[i]) return;
    const room = this.#room(i), had = this.Vg[i];
    if (room === had) { this.settle(i); return; }
    if (room > 0) {
      this.Vg[i] = room;
      if (had === 0) { // a new gap, into which some of the gas next door spreads
        for (const j of this.#around(i)) if (this.Vg[j] > 0 && !this.out[j]) {
          this.#share(j, i, room / (room + this.Vg[j]) / 2);
          this.settle(j);
          if (this.gasMass(i) > 0) break;
        }
      }
    } else {
      if (this.gasMass(i) > 0) {
        let near = -1;
        for (const j of this.#around(i)) if (this.Vg[j] > 0 && (near < 0 || this.P[j] < this.P[near])) near = j;
        if (near < 0) { this.Vg[i] = Math.min(had, this.V * 0.05); this.settle(i); return; } // shut in: it stays as a bubble too small to see
        const size = this.sizes?.[this.label[near]] ?? 0;
        if (this.out[near] || size >= this.N) this.#vent(i, near, 1);
        else if (size >= 6) this.#toPool(i, this.label[near], 0);
        else { this.#share(i, near, 1); this.settle(near); }
      }
      this.Vg[i] = 0;
    }
    this.settle(i);
  }
  #around(i) { return [i - this.W, i - 1, i + 1, i + this.W].filter((j) => j >= 0 && j < this.N); }
  /** Gas that leaves for the air outside. */
  #vent(from, to, part) {
    const held = this.#held(from), mist = (this.fog[from] - held) * part, E = (this.#gasEnergy(from) - held * (WE + WA * this.T[from])) * part;
    this.count.vent -= (this.gasMass(from) * part + mist) * G * this.dx * (this.H - 2 - ((from / this.W) | 0));
    for (let k = 0; k < K; k++) if (this.present[k]) {
      const m = this.g[k][from] * part;
      this.g[k][from] -= m;
      this.moles.vent[k] += m;
    }
    this.moles.vent[STEAM] += mist;
    this.fog[from] -= mist;
    this.U[from] -= E;
    this.count.vent -= E;
  }

  // --- by hand ------------------------------------------------------------------------------------------------

  /** Puts matter in a square, in place of what was there. `mass` in kg, a full square by default. The hand's count takes the difference. */
  put(i, kind, T = this.T0, { mass, loose, composition } = {}) {
    if (this.out[i]) return;
    this.touched++;
    const it = matter[kind], before = this.squareEnergy(i);
    this.vx[i] = this.vy[i] = 0;
    this.vit[i] = 0;
    this.m[i] = this.brew[i] = this.left[i] = this.pore[i] = 0;
    this.mat[i] = kind;
    if (!kind || it.inert) {
      this.wet[i] = this.loose[i] = 0;
      this.#air(i);
      if (kind) { for (let k = 0; k < K; k++) this.g[k][i] = 0; this.U[i] = 0; this.cap[i] = 0; this.P[i] = 0; }
      else if (composition || T !== this.T0) this.#gasOf(i, composition ?? this.air, T, this.outside(i));
    } else {
      const melted = it.liquid && (!it.solid || T >= it.Tm + (it.L ? 1e-9 : 0));
      const p = melted ? it.liquid : it.solid;
      this.wet[i] = melted ? 1 : 0;
      this.loose[i] = loose ?? (melted || !it.fixed) ? 1 : 0;
      this.m[i] = mass ?? p.rho * this.V * (it.pack && !melted ? it.pack : 1);
      this.X[i] = melted ? 1 : 0;
      if (it.soluble) this.left[i] = it.soluble.part * this.m[i];
      this.fog[i] = 0;
      this.Vg[i] = this.#room(i);
      for (let k = 0; k < K; k++) this.g[k][i] = 0;
      this.fog[i] = 0;
      this.T[i] = T;
      if (this.Vg[i] > 0) this.#gasOf(i, composition ?? this.air, T, this.outside(i));
      else this.U[i] = 0;
      this.U[i] += this.m[i] * (p.e + p.a * T + p.b * T * T / 2);
    }
    this.grain[i] = this.random() * 256;
    if (!it?.inert) this.settle(i);
    this.count.hand += this.squareEnergy(i) - before;
  }
  #gasOf(i, mix, T, p) {
    let r = 0;
    for (let k = 0; k < K; k++) r += (mix[k] ?? 0) * gases[k].r;
    const mass = p * this.Vg[i] / (r * T);
    let U = 0;
    for (let k = 0; k < K; k++) {
      const m = (mix[k] ?? 0) * mass;
      this.g[k][i] = m;
      if (m > 0) this.#with(k);
      U += m * (gases[k].e + gases[k].a * T + gases[k].b * T * T / 2);
    }
    this.fog[i] = 0;
    this.U[i] = U;
    this.T[i] = T;
  }
  /** Gas of any mixture, by mass fraction, in a square, at a pressure. */
  gas(i, mix, T = this.T0, p = this.outside(i)) {
    if (this.out[i]) return;
    this.touched++;
    const before = this.squareEnergy(i);
    this.mat[i] = this.wet[i] = this.loose[i] = this.vit[i] = 0;
    this.m[i] = this.brew[i] = this.left[i] = 0;
    this.Vg[i] = this.V;
    this.#gasOf(i, mix, T, p);
    this.settle(i);
    this.phat[i] = this.P[i];
    this.count.hand += this.squareEnergy(i) - before;
  }
  /** A rectangle, from x0, y0 up to but not including x1, y1. */
  fill(x0, y0, x1, y1, kind, T, more) {
    for (let y = Math.max(y0, 0); y < Math.min(y1, this.h); y++) for (let x = Math.max(x0, 0); x < Math.min(x1, this.w); x++) this.put(this.at(x, y), kind, T, more);
  }
  disc(cx, cy, r, kind, T, more) {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++)
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r && x >= 0 && y >= 0 && x < this.w && y < this.h) this.put(this.at(x, y), kind, T, more);
  }
  /**
   * The same box, before anything has moved in it, with each square cut into n by n: the same masses, energies, lids and pieces,
   * in more detail. Each new square holds an equal share of the old one.
   */
  refined(n) {
    const box = new JouleBox({ ...this.made, W: this.w * n, H: this.h * n, dx: this.dx / n, seed: this.seed }), part = 1 / (n * n);
    const cut = (i) => { const x = i % this.W - 1, y = ((i / this.W) | 0) - 1, its = []; for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) its.push(box.at(x * n + a, y * n + b)); return its; };
    for (let i = 0; i < this.N; i++) if (!this.out[i]) for (const j of cut(i)) {
      for (const key of ["mat", "wet", "loose", "vit", "T", "X"]) box[key][j] = this[key][i];
      for (const key of ["U", "m", "fog", "Vg", "brew", "left"]) box[key][j] = this[key][i] * part;
      for (let k = 0; k < K; k++) { box.g[k][j] = this.g[k][i] * part; if (box.g[k][j] > 0) box.#with(k); }
      box.settle(j);
      box.phat[j] = box.P[j];
    }
    box.pieces = this.pieces.map((it) => ({ ...it, its: new Set([...it.its].flatMap(cut)) }));
    box.heaters = this.heaters.map((it) => ({ ...it, its: it.its.flatMap(cut) }));
    box.lids = this.lids.map((it) => ({ ...it, x0: it.x0 * n, x1: it.x1 * n, y: it.y * n, thick: it.thick * n }));
    box.platePower = this.platePower;
    box.volts = this.volts;
    box.burstAt = this.burstAt;
    box.begin();
    return box;
  }
  /** Gives a square heat, in joules, or takes it. It never takes more than a tenth of what is left above absolute zero in one go. */
  warm(i, q) {
    if (this.out[i] || !(this.cap[i] > 0)) return 0;
    if (q < 0) q = Math.max(q, -0.1 * this.cap[i] * this.T[i]);
    this.touched++;
    this.U[i] += q;
    this.count.heat += q;
    this.settle(i);
    return q;
  }
  /**
   * Lets air into a square of gas, or gas out of it, until its pressure has changed by `dp`. The air comes from a line at the temperature outside, so a kilogram
   * brings its enthalpy, u + p/ρ, and what leaves takes its own along. In a shut box that warms what is there on the way up and cools it on the way down, as with a real
   * pump. At least a hundredth of the pressure stays. Gives the kg that came.
   */
  pump(i, dp) {
    if (this.out[i] || this.mat[i] || !(this.Vg[i] > 0) || !dp) return 0;
    this.touched++;
    const { g, moles, kinds } = this, before = this.squareEnergy(i);
    let dm = 0;
    if (dp > 0) {
      let r = 0, c = 0, u = 0; // of the air outside, per kg
      for (let k = 0; k < K; k++) if (this.air[k] > 0) { const it = gases[k], a = this.air[k]; r += a * it.r; c += a * (it.a + it.b * this.T0); u += a * (it.e + it.a * this.T0 + it.b * this.T0 ** 2 / 2); }
      dm = dp * this.Vg[i] / ((1 + r / c) * r * this.T0);
      for (let k = 0; k < K; k++) if (this.air[k] > 0) { this.#with(k); g[k][i] += this.air[k] * dm; moles.vent[k] -= this.air[k] * dm; }
      this.U[i] += dm * (u + r * this.T0);
    } else {
      // What stays spreads without heat as the rest leaves: T ∝ ρ^(γ−1) and p ∝ ρ^γ. The rest takes what that costs along.
      const heat = (this.#gasHeat(i) + this.fog[i] * WA) * this.T[i], g1 = this.P[i] * this.Vg[i] / heat;
      if (!(heat > 0)) return 0;
      const stay = Math.pow(Math.max(0.01, 1 + dp / this.P[i]), 1 / (1 + g1)), had = this.#gasEnergy(i);
      for (const k of kinds) { const m = g[k][i] * (1 - stay); g[k][i] -= m; moles.vent[k] += m; dm -= m; }
      const mist = this.fog[i] * (1 - stay);
      this.fog[i] -= mist; moles.vent[STEAM] += mist; dm -= mist;
      this.T[i] *= Math.pow(stay, g1);
      this.U[i] += this.#gasEnergy(i) - had;
    }
    this.settle(i);
    this.count.hand += this.squareEnergy(i) - before;
    return dm;
  }
  /** Forgets how the box got to where it is: the energy count starts from here. */
  begin() {
    for (const key in this.count) this.count[key] = 0;
    this.moles.vent.fill(0);
    this.start = this.total();
  }

  // --- the energy count ------------------------------------------------------------------------------------------

  /** Everything a square holds, J: internal, and potential above the floor. */
  squareEnergy(i) {
    return this.U[i] + (this.m[i] + this.gasMass(i) + this.fog[i]) * G * this.dx * (this.H - 2 - ((i / this.W) | 0)) + this.m[i] * (this.vx[i] ** 2 + this.vy[i] ** 2) / 2;
  }
  total() {
    let E = 0;
    for (let i = 0; i < this.N; i++) if (!this.out[i]) E += this.squareEnergy(i);
    for (let i = 0; i < this.N; i++) E += this.kx[i] + this.ky[i];
    for (const lid of this.lids) E += this.#lidEnergy(lid);
    if (this.pools?.size) for (const it of this.pools.values()) { let m = 0; for (const q of it.g) m += q; E += it.E + (m * (this.H - 2) - it.mh) * G * this.dx; } // on its way
    return E;
  }
  /** What came in, what is there, and by how much they differ. */
  energyCount() {
    const { heat, glow, work, vent, hand } = this.count, change = this.total() - this.start;
    return { change, heat, glow, work, vent, hand, error: change - (heat + glow + work + vent + hand) };
  }
  /** Where the energy is, J: what is over 25 °C as warmth, what melting and boiling took, what is left to burn, and motion. */
  shares() {
    let all = 0, latent = 0, fuel = 0, moving = 0;
    for (let i = 0; i < this.N; i++) {
      moving += this.kx[i] + this.ky[i];
      if (this.out[i]) continue;
      all += this.U[i];
      moving += this.squareEnergy(i) - this.U[i];
      for (const k of this.kinds) { const m = this.g[k][i]; if (m > 0) (gases[k].fuel ? fuel += m * AT25[k] : k === STEAM ? latent += m * AT25[k] : 0); }
      const kind = this.mat[i], m = this.m[i];
      if (!kind || !(m > 0)) continue;
      const it = matter[kind], X = this.X[i];
      if (it.gas !== undefined && gases[it.gas].fuel || it.burns || it.bang) fuel += m * BASE[kind];
      else if (kind === WATER) latent -= m * (1 - X) * it.L;
      else if (it.Tb) latent -= m * (AT25[it.gas] - BASE[kind]);
      else if (it.L) latent += m * X * it.L;
    }
    for (const lid of this.lids) moving += this.#lidEnergy(lid);
    return { warmth: all - latent - fuel, latent, fuel, moving };
  }
  /**
   * Entropy of a square, J/K: of each gas at its own partial pressure, and of what is solid or liquid. From the same constants as the
   * energy and the vapour pressures, on the scale where every element's crystal has none at 0 K.
   */
  entropy(i) {
    const T = this.T[i], L = Math.log(T);
    let S = 0;
    if (this.Vg[i] > 0) for (const k of this.kinds) {
      const m = this.g[k][i], v = gases[k];
      if (m > 0) S += m * (v.z + (v.a + v.r) * L + v.b * T - v.r * Math.log(m * v.r * T / this.Vg[i]));
    }
    if (this.fog[i] > 0) S += this.fog[i] * (waterLiquid.z + waterLiquid.a * L);
    const it = matter[this.mat[i]], m = this.m[i];
    if (it && !it.inert && m > 0) {
      const X = !it.solid ? 1 : !it.liquid || (this.vit[i] && !it.L) ? 0 : this.X[i], s = (p) => p.z + p.a * L + p.b * T;
      S += m * ((X < 1 ? (1 - X) * s(it.solid) : 0) + (X > 0 ? X * s(it.liquid) : 0));
    }
    return S;
  }
  /** Entropy of all that is in the box, J/K. In a closed box that nobody touches it never falls. */
  disorder() {
    let S = 0;
    for (let i = 0; i < this.N; i++) if (!this.out[i]) S += this.entropy(i);
    return S;
  }
  /** Mass of each gas's stuff, whatever its phase, and of each other kind of matter. */
  masses() {
    const gas = new Float64Array(K), solid = new Float64Array(matter.length);
    for (let i = 0; i < this.N; i++) if (!this.out[i]) {
      for (let k = 0; k < K; k++) gas[k] += this.g[k][i];
      gas[STEAM] += this.fog[i];
      const it = matter[this.mat[i]];
      if (it?.Tb) gas[it.gas] += this.m[i];
      else if (it) solid[this.mat[i]] += this.m[i];
    }
    return { gas, solid };
  }

  // --- one step -------------------------------------------------------------------------------------------------

  step(dt = this.dt) {
    this.steps++;
    this.events.length = 0;
    this.#pacing(dt);
    const hot = dt * this.pace;
    this.heatTime += hot;
    this.refresh();
    if (this.platePower) { this.#plates(hot); for (const { its, part } of this.heaters) for (const i of its) if (this.platePower < 0 ? this.T[i] > 150 : this.T[i] < 1300) this.warm(i, part * this.platePower * hot / its.length); }
    this.conduct(hot);
    this.radiate(hot);
    this.react(dt, hot);
    if (this.bangs.length) bang(this, dt);
    if (this.poles.length || this.phi) current(this, hot);
    this.evaporate(hot / 2); this.#thin(hot);
    this.flow(dt);
    this.evaporate(hot / 2); this.#thin(hot);
    this.mist(dt);
    this.plumb(dt);
    soak(this, hot); dissolve(this, hot); blend(this, hot);
    for (let n = Math.round(1 / this.scale); n > 0 && this.pieces.length; n--) this.#sink(dt * Math.min(this.scale, 1));
    for (const lid of this.lids) this.#slideLid(lid, dt);
    this.move(dt);
    this.#spread();
    this.even();
    this.#thin(hot);
    this.#strain();
    this.t += dt;
  }
  /**
   * A wisp of gas between solids or liquids takes their temperature long before the next step: with so little heat capacity, conduction
   * is done in a fraction of one. So it doesn't stay as hot or as cold as filling an empty square, or emptying a full one, made it.
   */
  #thin(hot) {
    const { N, W, mat, Vg, T, U, cap, k, wind, depth, out } = this, most = 2 * depth * hot;
    for (let i = W; i < N - W; i++) {
      if (this.kernel && (i = this.kernel.thin(i, most)) >= N) break;
      if (mat[i] || out[i] || !(cap[i] > 0)) continue;
      const own = 8.2e-5 * T[i] * wind[i] * most; // the conductance of a face, times the time
      if (3 * cap[i] > 4 * own) continue;
      let all = 0, sum = 0;
      for (const j of [i - 1, i + 1, i - W, i + W]) if (mat[j] && k[j] > 0 && !out[j] && cap[j] > 50 * cap[i]) { const c = own * k[j] / (own / most + k[j]); all += c; sum += c * T[j]; }
      if (!(all > 3 * cap[i])) continue;
      const d = (sum / all - T[i]) * -Math.expm1(-all / cap[i]), q = d * (cap[i] + this.bend[i] * d / 2); // its capacity changes on the way
      for (const j of [i - 1, i + 1, i - W, i + W]) if (mat[j] && k[j] > 0 && !out[j] && cap[j] > 50 * cap[i]) { U[j] -= q * own * k[j] / (own / most + k[j]) / all; this.settle(j); }
      U[i] += q;
      this.settle(i);
    }
  }
  /**
   * How far the heat clock may run ahead. Steam leaves a boiling pot at the speed that the heat makes it, so with heat sixty times
   * too fast the steam would rush out sixty times too fast and throw the water out. So the whole heat clock slows down while more
   * vapour forms than `calm` allows, though never to less than a sixth, nor below the
   * clock of motion, where everything is to scale.
   */
  #pacing(dt) {
    const made = Math.max(this.vapour, 0) / dt / this.pace, calm = this.calm * this.w * this.area; // m³/s if heat ran at the rate of motion
    this.vapour = 0;
    this.brisk += (made - this.brisk) * (made > this.brisk ? 0.3 : 0.03);
    this.pace = Math.min(this.heatRate, Math.max(1, this.heatRate / 6, calm / (this.brisk + 1e-12)));
  }
  /** Everything that `load` needs to bring the box back to how it is now, in memory of its own. What is only worked with inside a step is left out. */
  save() {
    const own = (it) => (ArrayBuffer.isView(it) ? it.slice() : Array.isArray(it) && ArrayBuffer.isView(it[0]) ? it.map(own) : structuredClone(it)); // a clone of a view would take all the memory behind it along
    return Object.fromEntries(Object.entries(this).filter(([key]) => !["levels", "gasTable", "flowing", "kernel"].includes(key)).map(([key, it]) => [key, own(it)]));
  }
  /** Puts back what `save` gave, also into a box of another size. */
  load(saved) {
    if (saved.W !== this.W || saved.H !== this.H) {
      Object.assign(this, { W: saved.W, H: saved.H, N: saved.N });
      this.#lay();
      this.flowing = undefined;
      for (const [key, it] of Object.entries(this)) if (it instanceof Float64Array && !(key in saved)) this[key] = undefined;
    }
    for (const [key, was] of Object.entries(saved)) {
      if (key === "plain") continue;
      if (key === "g") was.forEach((it, k) => this.g[k].set(it));
      else if (ArrayBuffer.isView(this[key]) && this[key].length === was?.length) this[key].set(was); // others may hold on to these arrays
      else this[key] = structuredClone(was);
    }
    this.touched++;
  }
  /** Conductivities, and the phase that each square moves as. */
  refresh() {
    const { mat, m, V, W, wet, X, N, T, out, k, ux, uy, wind, scale } = this;
    this.bed = []; this.bangs = []; this.poles = [];
    for (let i = 0; i < N; i++) {
      if (out[i]) { k[i] = 0; continue; }
      const kind = mat[i], air = 8.2e-5 * T[i]; // W/(m K), air: 0.024 at 293 K, 0.11 at 1400 K
      wind[i] = 1;
      if (!kind) {
        k[i] = air;
        // Wind thins the still layer at a surface. Over a flat plate 1 cm long Nu = 0.664 √Re Pr^⅓ on average, where half a square
        // of still gas gives 2 per square. The same factor holds for what evaporates into the wind, and for oxygen on its way to charcoal.
        const a = ux[i] + ux[i + 1], b = uy[i] + uy[i + W], v2 = (a * a + b * b) / 4;
        if (v2 > 1e-4) { const Re = Math.sqrt(v2) * 0.01 * this.gasMass(i) / V / (1.8e-5 * (T[i] / 293) ** 0.7); if (Re * scale * scale > 11.6) wind[i] = 0.294 * Math.sqrt(Re) * scale; }
        continue;
      }
      const it = matter[kind];
      if (it.inert) { k[i] = 0; continue; }
      if (!(m[i] > 0)) { this.gone(i); k[i] = air; continue; }
      const flows = this.vit[i] ? T[i] > 1700 : it.liquid ? (X[i] >= 1 ? 1 : X[i] <= 0 ? 0 : wet[i]) : 0;
      if (Number(flows) !== wet[i]) {
        wet[i] = Number(flows);
        if (it.fixed) this.loose[i] = 1; // what has once melted falls when it is solid again
        if (it.vitreous && flows) this.vit[i] = 1;
        this.dir[i] = this.random() < 0.5 ? -1 : 1;
        this.fit(i);
      }
      const p = (X[i] >= 0.5 && it.liquid) || it.solid || it.liquid, full = it.pack && !wet[i] ? 1 : Math.min(m[i] / (p.rho * V), 1);
      k[i] = p.k * full + air * (1 - full);
      if (it.bang) this.bangs.push(i); else if (it.pole) this.poles.push(i);
      if (it.porous) { this.bed.push(i); k[i] += 0.6 * this.fog[i] / (1000 * V); }
    }
    if (this.steps % 64 === 0) for (let g = 3; g < K; g++) if (this.present[g] && !this.g[g].some((m) => m > 0)) this.present[g] = 0;
    if (this.steps % 64 === 0) this.kinds = [...this.present.keys()].filter((g) => this.present[g]);
  }
  #plates(hot) {
    let n = 0;
    for (let i = 0; i < this.N; i++) if (this.mat[i] === PLATE) n++;
    if (!n) return;
    const q = this.platePower * hot / n;
    for (let i = 0; i < this.N; i++) if (this.mat[i] === PLATE && (q < 0 ? this.T[i] > 150 : this.T[i] < 1300)) this.warm(i, q);
  }

  // --- heat -----------------------------------------------------------------------------------------------------

  /**
   * Conduction. Two neighbours with heat capacities C₁, C₂ and conductance g between them, and nothing else, come together as
   * exp(−g t/C) with C = C₁C₂/(C₁+C₂). Each pair takes that exact step in turn. So heat only ever flows from hot to cold, neither
   * passes the other, and no step is too long to be stable.
   */
  conduct(t) {
    if (this.kernel) { this.#gases(); Object.assign(this.count, this.kernel.conduct(t, this, this.count)); return; }
    const { N, W, H, T, cap, bend, k, depth, out, mat, wet, U, wind } = this, bath = this.bath;
    const { melts } = this;
    let fastest = 0;
    for (let i = 0; i < N; i++) {
      const kind = mat[i];
      melts[i] = kind && !this.vit[i] ? TM[kind] : 0;
      if (kind && cap[i] > 0) { const f = k[i] / cap[i]; if (f > fastest) fastest = f; }
    }
    // Metals need several rounds in a step. What gas and poor conductors pass on is small in one, and goes in the first.
    const n = Math.min(Math.max(Math.ceil(2 * fastest * depth * t), 1), Math.ceil(8 / this.scale ** 2));
    for (let round = 0; round < n; round++) {
      const all = round === 0;
      for (let c = 0; c < 4; c++) {
        const pass = (round + this.steps) & 1 ? 3 - c : c, by = pass < 2 ? 1 : W, odd = pass & 1;
        for (let y = 1; y < H - 1; y++) {
          if (by === W && (y & 1) !== odd) continue;
          const end = y * W + W - 1;
          let i = y * W + 1;
          if (by === 1 && (i & 1) !== odd) i++;
          for (const go = by === 1 ? 2 : 1; i < end; i += go) {
            const j = i + by, a = k[i], b = k[j];
            if (a === 0 || b === 0) continue;
            const d = T[i] - T[j];
            if (d < 1e-4 && d > -1e-4) continue;
            const ci = cap[i], cj = cap[j], C = ci * cj / (ci + cj);
            if (!(C > 0)) continue;
            // Half a square of one in series with half a square of the other: 1/g = 1/(2ka) + 1/(2kb), for a depth of 1. Where a liquid
            // turns over, its half conducts as much better as #stir says.
            let f = 2 * depth * t / C;
            if (wet[i] !== wet[j] && mat[i] === mat[j]) f *= wet[i] ? a * this.#stir(i, j) : b * this.#stir(j, i); // ice melts at its surface, so the heat need not go into it
            else if (wet[i] === 1 || wet[j] === 1) {
              const p = a * (wet[i] ? this.#stir(i, j) : wind[i]), q = b * (wet[j] ? this.#stir(j, i) : wind[j]);
              f *= p * q / (p + q);
            } else if (!mat[i] !== !mat[j]) {
              const p = a * wind[i], q = b * wind[j];
              f *= p * q / (p + q);
            } else f *= a * b / (a + b);
            if (f > 0.25) f /= n; else if (!all) continue;
            let q = C * d * (f < 0.01 ? f * (1 - f / 2) : 1 - Math.exp(-f));
            const Ti = T[i] - q / ci, Tj = T[j] + q / cj, mi = melts[i], mj = melts[j];
            // A heat capacity changes on the way, which counts where a wisp of gas cools by a thousand kelvins.
            if (d > 20 || d < -20) {
              cap[i] = ci - bend[i] * q / ci; cap[j] = cj + bend[j] * q / cj;
              q *= ci < cj ? 1 - bend[i] * q / (2 * ci * ci) : 1 + bend[j] * q / (2 * cj * cj);
            }
            U[i] -= q; U[j] += q;
            if (mi !== 0 && (T[i] - mi) * (Ti - mi) <= 0) this.settle(i); else T[i] = Ti;
            if (mj !== 0 && (T[j] - mj) * (Tj - mj) <= 0) this.settle(j); else T[j] = Tj;
          }
        }
      }
      if (bath) for (let i = 0; i < N; i++) if (out[i] === 2) for (const j of [i - 1, i + 1, i - W, i + W]) {
        if (j < 0 || j >= N || out[j] || !(cap[j] > 0) || !(k[j] > 0)) continue;
        const q = cap[j] * (bath - T[j]) * -Math.expm1(-2 * depth * k[j] * t / n / cap[j]);
        U[j] += q; this.count.heat += q; this.count.given += q / bath;
        this.settle(j);
      }
    }
    for (let i = 0; i < N; i++) if (!out[i] && cap[i] > 0) this.settle(i);
  }
  /**
   * How much better a liquid square l carries heat to its neighbour j than when it stands still, since it stirs in layers thinner than
   * the square. Next to something else, a thin liquid takes about 1 kW/(m² K) by natural convection and 20 where it boils in bubbles.
   * From a wall hotter than 27/32 of the critical temperature (Spiegler and others, 1963) a film of its vapour keeps them apart, and
   * 0.4 is left. Round numbers from the boiling curve of water at 1 atm. Within the liquid, denser on top of lighter turns over at once,
   * and warm beside cold flows.
   */
  #stir(l, j) {
    const it = matter[this.mat[l]], Tl = this.T[l], Tj = this.T[j], film = (n) => Math.max(1, n * this.scale); // the layer is as thin in a small square, which is thinner itself
    if (!it.Tb) return 1; // molten metal conducts well as it is, and lava is too stiff
    if (this.mat[j] === this.mat[l]) {
      if (!this.wet[j]) return Tl - it.Tm > 2 ? film(8) : 1;
      if (j - l === 1 || l - j === 1) return 30;
      const up = l < j ? l : j, low = l < j ? j : l;
      if (this.mat[l] === WATER) { // the same without its powers, wherever that is clear
        const a = Math.abs(this.T[up] - 277.18), b = Math.abs(this.T[low] - 277.18);
        if (a >= b) return 1;
        if (a > 1 && b - a > 0.01) return 1000;
      }
      return this.#dense(up) > this.#dense(low) * (1 + 1e-7) ? 1000 : 1;
    }
    if (!this.mat[j]) return 1;
    const over = Tj - Tl;
    if (Tl > it.Tb - 3 && over > 0) { const least = (27 / 32 * it.Tc - it.Tb) || 150, f = (over - least) / (0.6 * least); return film(f < 0 ? 160 : f < 1 ? 160 - 156.5 * f : 3.5); }
    return over > 2 || over < -2 ? film(8) : 1;
  }
  /**
   * Glow: a face that looks through gas at another, straight along its row or column, trades σA(T₁⁴ − T₂⁴) with it.
   * Faces at the sides don't count, and all of them are black.
   */
  radiate(t) {
    const { N, W, H, T, cap, mat, out, area, m } = this;
    let hottest = 0;
    for (let i = 0; i < N; i++) if (mat[i] && T[i] > hottest) hottest = T[i];
    if (hottest < 450) { // cool things trade little, and slowly: once in eight steps does
      if (this.steps % 8) return;
      t *= 8;
    }
    const trade = (i, j) => { // −1 for the outside
      const Tj = j < 0 ? this.T0 : T[j], h = SIGMA * area * (T[i] * T[i] + Tj * Tj) * (T[i] + Tj);
      const C = j < 0 ? cap[i] : cap[i] * cap[j] / (cap[i] + cap[j]), q = C * (T[i] - Tj) * -Math.expm1(-h * t / C);
      if (!Number.isFinite(q)) return;
      this.U[i] -= q; this.settle(i);
      if (j < 0) this.count.glow -= q;
      else { this.U[j] += q; this.lit[j] += q; this.lit[i] -= q; this.settle(j); }
    };
    const scan = (from, by, n) => {
      let last = out[from] === 1 ? -1 : -2, gap = true;
      for (let c = 1, i = from + by; c < n; c++, i += by) {
        if (out[i] === 1) { if (gap && last >= 0) trade(last, -1); break; }
        if (out[i] === 2) break;
        if (!mat[i] || (m[i] < 50 * this.V && !matter[mat[i]].inert)) { gap = true; continue; }
        const solid = !matter[mat[i]].inert;
        if (solid && gap && c > 1) {
          if (last >= 0) trade(i, last);
          else if (last === -1) trade(i, -1);
        }
        last = solid ? i : -2;
        gap = false;
      }
    };
    for (let y = 1; y < H - 1; y++) scan(y * W, 1, W);
    for (let x = 1; x < W - 1; x++) scan(x, W, H);
  }

  // --- vapour ----------------------------------------------------------------------------------------------------

  /** Evaporation and condensation at every face between a volatile liquid or solid and gas. */
  evaporate(t) {
    const { N, W, mat, m, Vg, out, T } = this, slow = -Math.expm1(-5e-5 / this.dx * this.area / this.V * t); // through half a square of still air, 2D/dx
    for (let i = 0; i < N; i++) {
      if (!mat[i] || out[i]) continue;
      const it = matter[mat[i]];
      if (!it.Tb || !(m[i] > 0)) continue;
      if (Vg[i] > 0) this.#trade(i, i, it, slow);
      for (let c = 0; c < 4 && m[i] > 0; c++) {
        const j = i + (c === 0 ? -W : c === 1 ? 1 : c === 2 ? -1 : W);
        if (Vg[j] > 0 && !out[j]) this.#trade(i, j, it, slow);
      }
      if (m[i] <= 1e-4 * this.V * 1000 && (T[i] > it.Tb || m[i] <= 1e-15)) this.gone(i); // the last drop flashes into gas, with the energy that it has
    }
  }
  #trade(i, j, it, slow) {
    const { T, Vg, P, U, m } = this, k = it.gas, g = this.g[k], v = gases[k], Ti = T[i], Tj = T[j];
    const ps = saturation(this.mat[i], Ti), pv = g[j] * v.r * Tj / Vg[j];
    if (ps < pv ? g[j] < 1e-14 : ps - pv < 1e-6 * ps) return;
    const h = v.e + (v.a + v.r) * Ti + v.b * Ti * Ti / 2, L = h - this.#specific(i);
    const part = ps > P[j] ? 0.35 : Math.min(slow * this.wind[j], 0.35); // a boiling surface keeps up with its heat within a few steps
    let dm = part * (ps - pv) / (v.r * Tj / Vg[j] + ps * L * L / (v.r * Ti * Ti) / (this.cap[i] || 1e-9));
    if (dm > 0) dm = Math.min(dm, m[i], L > 0 ? m[i] / (1 + 4 * L * m[i] / (this.cap[i] * Ti)) : m[i]); // what stays pays with its warmth, and keeps three quarters of it at least
    else {
      if (m[i] > 1.02 * this.V * (it.liquid ?? it.solid).rho) return;
      dm = Math.max(dm, -0.5 * g[j]);
    }
    // What leaves takes its enthalpy along, u + pv, since it pushes its way into the gas. In a square of its own that work stays inside.
    const from = dm > 0 ? Ti : Tj, q = dm * (v.e + (v.a + v.r) * from + v.b * from * from / 2);
    this.#with(k);
    m[i] -= dm; g[j] += dm;
    if (P[j] > 1000) this.vapour += dm * v.r * Tj / P[j];
    U[i] += dm * this.#speed2(i);
    if (i !== j) { U[i] -= q; U[j] += q + dm * this.#fall(i, j); this.settle(j); }
    this.settle(i);
  }
  /** A square whose matter has all boiled away or burned. */
  gone(i) {
    const left = this.m[i];
    if (left > 0) { this.#lose(i, left); }
    this.mat[i] = this.wet[i] = this.loose[i] = this.vit[i] = 0;
    this.vx[i] = this.vy[i] = 0;
    this.m[i] = 0;
    this.lost += this.brew[i]; this.brew[i] = this.left[i] = 0;
    this.fit(i);
    this.settle(i);
  }
  #lose(i, left) { // the last trace joins the gas of its own square, or the nearest like it
    const it = matter[this.mat[i]];
    if (it.gas !== undefined) { this.g[it.gas][i] += left; this.#with(it.gas); }
    else this.count.drift += left;
  }
  /** Mist: steam that condenses in the air, drifts with it, sinks and gathers to water. */
  mist(dt) {
    const { N, W, T, Vg, fog, mat, out, cap, U } = this, steam = this.g[STEAM], v = gases[STEAM], full = 1000 * this.V;
    for (let i = N - 1; i >= 0; i--) {
      if (out[i] || !(Vg[i] > 0) || (steam[i] <= 0 && fog[i] <= 0)) continue;
      const Ti = T[i], ps = saturation(WATER, Ti), pv = steam[i] * v.r * Ti / Vg[i];
      if (fog[i] > 0 || pv > 1.02 * ps) {
        const L = v.e + v.a * Ti + v.b * Ti * Ti / 2 - waterLiquid.e - waterLiquid.a * Ti;
        let dm = 0.5 * (pv - ps) / (v.r * Ti / Vg[i] + ps * L * L / (v.r * Ti * Ti) / (cap[i] || 1e-9));
        if (dm > 0 && ps > 0) dm = Math.min(dm, 0.5 * cap[i] / L * (1 / (1 / Ti - v.r / L * Math.log(pv / ps)) - Ti)); // it warms the gas to its dew point at most
        dm = Math.max(Math.min(dm, 0.5 * steam[i]), -fog[i]);
        steam[i] -= dm; fog[i] += dm;
        this.settle(i);
      }
      if (POROUS[mat[i]]) { this.fit(i); continue; }
      if (fog[i] <= 0) continue;
      const below = i + W;
      if (mat[i] === WATER && this.wet[i]) this.#gather(i, i);
      else if (mat[below] === WATER && this.wet[below] && this.m[below] < full) this.#gather(i, below);
      else if (!mat[i] && fog[i] > 0.02 * full) {
        // Enough of it here for a drop.
        const f = fog[i];
        mat[i] = WATER; this.wet[i] = this.loose[i] = 1; this.vit[i] = 0;
        this.m[i] = f; fog[i] = 0;
        this.vx[i] = this.vy[i] = 0;
        this.Vg[i] = this.#room(i);
        this.settle(i);
      } else if (Vg[below] > 0 && !out[below] && !(POROUS[mat[below]] && fog[below] >= capacity(this, below))) { // it sinks at 0.2 m/s
        const part = Math.min(0.2 * dt / this.dx, 1), f = fog[i] * part, E = f * (waterLiquid.e + waterLiquid.a * T[i]) + f * G * this.dx;
        fog[i] -= f; fog[below] += f;
        U[i] -= E - f * G * this.dx; U[below] += E;
        this.settle(i); if (POROUS[mat[below]]) this.fit(below); this.settle(below);
      }
    }
  }
  #gather(i, to) {
    const f = this.fog[i], E = f * (waterLiquid.e + waterLiquid.a * this.T[i]);
    this.fog[i] = 0; this.m[to] += f;
    if (i !== to) { this.U[i] -= E; this.U[to] += E + f * G * this.dx; this.settle(to); }
    this.settle(i);
  }

  // --- burning ---------------------------------------------------------------------------------------------------

  /** Fuel gas burns wherever it is hot enough and has oxygen. Wood gives off gas as it heats, and charcoal burns at its surface. */
  react(dt, hot) {
    this.#skins(hot);
    const { N, W, T, g, mat, m, U, out, Vg, flame } = this, ox = g[O2], hot0 = this.tmp;
    const fast = -Math.expm1(-dt / 0.02);
    for (let i = 0; i < N; i++) { flame[i] *= 0.8; if (this.hue[i] && flame[i] < 0.02) this.hue[i] = 0; }
    for (const { fuel, o, w, c, glow, speed, least } of fires) {
      if (!this.present[fuel]) continue;
      hot0.set(T);
      const f = g[fuel], Mf = gases[fuel].M, at = gases[fuel].ignites, shine = glow * (AT25[fuel] * Mf - w * AT25[STEAM] * gases[STEAM].M);
      for (let i = 0; i < N; i++) {
        if (!(f[i] > 1e-12) || !(ox[i] > 0) || out[i]) continue;
        // A flame is thinner than a square. So gas burns where it is hot enough, and where something next to it is, a flame eats its way
        // in at the speed that it has in a still mixture: about a quarter has to burn before the square can go on by itself.
        const lit = hot0[i] > at;
        if (!lit && !(hot0[i - 1] > at) && !(hot0[i + 1] > at) && !(hot0[i - W] > at) && !(hot0[i + W] > at)) continue;
        if (!lit && ox[i] * gases[O2].r * T[i] < least * this.P[i] * Vg[i]) continue; // too little oxygen for a flame to spread
        const n = (lit ? fast : Math.min(0.25 * speed * dt / this.dx, 0.6)) * Math.min(f[i] / Mf, ox[i] / (o * gases[O2].M));
        // The same U with other molecules: the heat of burning is in their heats of formation.
        f[i] -= n * Mf; ox[i] -= n * o * gases[O2].M;
        g[STEAM][i] += n * w * gases[STEAM].M;
        if (c) { g[CO2][i] += n * c * gases[CO2].M; this.#with(CO2); }
        // Exact balance of mass, whatever the rounding of the molar masses.
        const off = n * (Mf + o * gases[O2].M - w * gases[STEAM].M - c * gases[CO2].M);
        g[STEAM][i] += off;
        flame[i] += n * 1e5 / this.scale ** 2;
        this.settle(i);
        if (n * shine > 1e-9) this.#shine(i, Math.min(n * shine, 0.5 * this.cap[i] * T[i]));
      }
    }
    for (let i = 0; i < N; i++) {
      const it = matter[mat[i]];
      if (!it || out[i] || !(it.chars || it.burns) || T[i] < 450) continue;
      for (let c = 0; c < 5; c++) {
        const j = c === 4 ? i : i + (c === 0 ? -W : c === 1 ? 1 : c === 2 ? -1 : W);
        if (!(Vg[j] > 0) || out[j] || !(m[i] > 0)) continue;
        if (it.chars) {
          const dm = m[i] * -Math.expm1(-it.chars.A * Math.exp(-it.chars.Ta / T[i]) * hot / 2), v = gases[it.gas];
          if (!(dm > 0)) continue;
          // No faster than the wood's own warmth can pay for in one step.
          const L = v.e + (v.a + v.r) * T[i] + v.b * T[i] ** 2 / 2 - this.#specific(i), some = Math.min(dm, 0.02 * this.cap[i] * T[i] / Math.max(L, 1e4));
          const q = some * (v.e + (v.a + v.r) * T[i] + v.b * T[i] ** 2 / 2);
          m[i] -= some; g[it.gas][j] += some; this.#with(it.gas);
          if (i !== j) { U[i] -= q; U[j] += q + some * this.#fall(i, j); this.settle(j); }
          this.settle(i);
        } else if (T[i] > it.ignites && ox[j] > 0) {
          const { M: carbon, o, gas: to, boils } = it.burns, keeps = T[i] > boils ? 0 : it.burns.keeps, dO = ox[j] * -Math.expm1(-2e-5 * (T[j] / 293) ** 1.75 * 2 / this.dx * this.wind[j] * this.area / Vg[j] * hot), n = Math.min(dO / (o * gases[O2].M), m[i] / carbon);
          const u = this.#specific(i) * n * carbon, was = (to === CO2 ? 393522 : BASE[mat[i]] * carbon) * n;
          m[i] -= n * carbon; ox[j] -= n * o * gases[O2].M;
          g[to][j] += n * (carbon + o * gases[O2].M); this.#with(to);
          if (i !== j) { U[i] += keeps * was - u; U[j] -= keeps * was - u - n * carbon * this.#fall(i, j); this.settle(j); }
          this.settle(i);
          flame[i] += n * 1e5 / this.scale ** 2;
          if (to === MAGNESIA) { flame[j] = Math.min(1, flame[j] + n * 2e6 / this.scale ** 2); this.hue[j] = WHITE; if (T[j] > 3400) this.#shine(j, 0.9 * this.cap[j] * (T[j] - 3400)); } // no hotter than such a flame is
        }
      }
      if (m[i] < 1e-3 * it.solid.rho * this.V) this.#ash(i);
    }
  }
  /** A flame shines its light up, down and to both sides, a quarter each, on the first thing in its way. */
  /**
   * Fuel with a flame at its surface. The outer skin of wood is charred long before the square has warmed through, since wood conducts
   * so poorly, and a burning pool boils at the top while it is lukewarm below. So where more heat arrives at a face than goes on inwards
   * and glows away with the skin at its own temperature Ts (`skin`), the rest makes gas: q_gas + q_glow = q_in + σA(Ts⁴ − T⁴) + ṁ (h_gas(Ts) − u(T)).
   */
  #skins(hot) {
    const { N, W, mat, m, T, U, Vg, k, wind, cap, depth, out, lit, area, wet } = this;
    for (let i = 0; i < N; i++) {
      const it = matter[mat[i]], Ts = it?.skin;
      if (!Ts || out[i] || !(m[i] > 0) || T[i] >= Ts) continue;
      const v = gases[it.gas], pass = 2 * k[i] * (wet[i] ? Math.max(1, 8 * this.scale) : 1) * depth * hot, faces = [];
      let come = lit[i], go = 0;
      for (const by of [-W, 1, -1, W]) {
        const j = i + by;
        if (!(Vg[j] > 0) || mat[j] || out[j]) continue;
        const from = 2 * k[j] * wind[j] * depth * hot, c = cap[j], both = from * pass / (from + pass);
        const into = c * (T[j] - Ts) * -Math.expm1(-from / c), had = c * (T[j] - T[i]) * -Math.expm1(-both / c); // what conduct() has moved
        const glow = SIGMA * area * (Ts ** 4 - T[i] ** 4) * hot;
        faces.push({ j, by, more: into - had, glow });
        come += into; go += pass * (Ts - T[i]) + glow;
      }
      if (!faces.length || !(come > go)) continue;
      const u = this.#specific(i), h = v.e + (v.a + v.r) * Ts + v.b * Ts * Ts / 2, L = h - u;
      const dm = Math.min((come - go) / L, 0.2 * m[i]), part = dm * L / (come - go), each = dm / faces.length;
      this.#with(it.gas);
      for (const { j, by, more, glow } of faces) {
        const q = Math.max(more * part, -0.3 * cap[j] * T[j]), g = Math.min(glow * part, 0.05 * cap[i] * T[i]);
        U[j] -= q; U[i] += q - each * h - g + each * this.#speed2(i); U[j] += each * h + each * this.#fall(i, j);
        m[i] -= each; this.g[it.gas][j] += each;
        this.#beam(i, by, g);
        this.settle(j);
      }
      this.settle(i);
    }
    lit.fill(0);
  }
  // For joule-chemistry.js, which works on a box from outside.
  with(k) { this.#with(k); }
  specific(i) { return this.#specific(i); }
  /** C that has come from the battery and isn't gas yet. */
  get charge() { return this.due?.reduce((sum, q) => sum + q, 0) ?? 0; }
  nearest(i) { return this.#nearest(i); }
  fall(i, j) { return this.#fall(i, j); }
  shine(i, q) { if (q > 0) this.#shine(i, q); }
  #speed2(i) { return (this.vx[i] ** 2 + this.vy[i] ** 2) / 2; } // what leaves a moving square leaves its energy of motion behind
  /** Heat q that has left square i as light, along one direction to the first thing in its way. */
  #beam(i, by, q) {
    const { mat, out, m } = this;
    let j = i + by;
    while (!mat[j] && !out[j]) j += by;
    if (out[j] === 1) this.count.glow -= q;
    else if (matter[mat[j]].inert || !(m[j] > 0)) this.U[i] += q; // a wall sends it back
    else {
      // Light doesn't make a wisp hotter than what it comes from: that shines back. Below 2600 K nothing here comes near it.
      const some = Math.min(q, Math.max(0, (Math.max(this.T[i], 2600) - this.T[j]) * this.cap[j]));
      this.U[j] += some; this.U[i] += q - some; this.lit[j] += some; this.settle(j);
    }
  }
  #shine(i, q) {
    const { W } = this;
    this.U[i] -= q;
    for (const by of [1, -1, W, -W]) this.#beam(i, by, q / 4);
    this.settle(i);
  }
  #ash(i) {
    const it = matter[this.mat[i]];
    if (it.chars) return this.gone(i);
    if (this.m[i] < 1e-9) this.gone(i); // charcoal and magnesium burn to the last
  }

  // --- gas -------------------------------------------------------------------------------------------------------

  /**
   * Gas flow. Speeds stand on the faces between squares. The pressure at the end of the step is solved for, so that sound, which
   * would cross a square in 30 µs, sets no limit on the step. Then the masses move with the flow, always from the square that they leave.
   */
  flow(dt) {
    const { N, V, T, U, out, mat, fog, kinds } = this, A1 = this.levels[0].open;
    // Water in pores doesn't blow about. For as long as the gas moves, it and its warmth stand aside. Mist that the gas brings joins it.
    const aside = this.bed.filter((i) => POROUS[mat[i]] && fog[i] > 0).map((i) => { const f = fog[i], E = f * (WE + WA * T[i]); fog[i] = 0; U[i] -= E; return [i, f, E]; });
    if (this.kernel) {
      this.#gases();
      const { rounds, left, eddies, over, moles } = this.kernel.flow(dt, this, this.count.vent, (i) => this.#seeps(i));
      this.rounds = rounds; this.eddies = eddies; this.leftover = Math.sqrt(over / N) * dt / V; this.count.vent = left;
      moles.forEach((n, c) => { this.moles.vent[c < kinds.length ? kinds[c] : STEAM] += n; });
    } else this.#blow(dt);
    for (const [i, f, E] of aside) { fog[i] += f; U[i] += E; }
    if (this.kernel) this.kernel.settle(); else for (let i = 0; i < N; i++) if (A1[i] > 0 && !out[i]) this.settle(i);
    this.even();
    this.#relieve();
    this.#renew();
  }
  /** Tells the kernel which gases there are, and the mist. */
  #gases() {
    this.kernel.gases([...this.kinds.map((k) => ({ m: this.g[k], a: GA[k], b: GB[k], r: GR[k], e: GE[k] })), { m: this.fog, a: WA, b: 0, r: 0, e: WE }]);
  }
  /** All of the flow but what stands in pores. */
  #blow(dt) {
    const { N, W, H, Vg, P, T, phat, ux, uy, wx, wy, rhs, out, mat, dx, area, V, gasE, U, wet, fx, fy, fog, g, kinds } = this;
    const { gm: rho, open: A1 } = this.levels[0], part = this.tmp2, D = this.levels[0].D, pushx = this.pushx ??= new Float64Array(N), pushy = this.pushy ??= new Float64Array(N);
    this.#drift(dt);
    rho.fill(0);
    for (const k of kinds) { const q = g[k]; for (let i = 0; i < N; i++) rho[i] += q[i]; }
    const rough = this.rough; // squares with grains, through which gas seeps
    for (let i = 0; i < N; i++) {
      const v = Vg[i];
      if (v > 0) { rho[i] = (rho[i] + fog[i]) / v; A1[i] = v < V ? v / V : 1; } else { rho[i] = 0; A1[i] = 0; }
      D[i] = v > 0 && !out[i] ? v / dt : 0;
      rhs[i] = D[i] * P[i];
      rough[i] = mat[i] !== 0 && !wet[i] && v > 0 ? 1 : 0;
    }
    // The gas's own cp/cv, where there is any.
    const ratio = this.ratio ??= new Float64Array(N), cv = this.levels[0].r;
    ratio.fill(0); cv.fill(0);
    for (const k of kinds) { const q = g[k], a = GA[k], b = GB[k], r = GR[k]; for (let i = 0; i < N; i++) { const m = q[i]; if (m > 0) { ratio[i] += m * r; cv[i] += m * (a + b * T[i]); } } }
    for (let i = 0; i < N; i++) {
      ratio[i] = cv[i] > 0 ? 1 + ratio[i] / cv[i] : GAMMA;
      if (out[i] === 1) phat[i] = P[i];
      else if (A1[i] === 0) phat[i] = 0;
      else if (!(phat[i] > 0)) phat[i] = P[i];
    }
    for (let c = 0; c < 2; c++) {
      const by = c ? W : 1, u = c ? uy : ux, w = c ? wy : wx, push = c ? pushy : pushx, fall = c ? G * dt : 0;
      for (let j = by; j < N; j++) {
        const i = j - by, vi = A1[i], vj = A1[j];
        if (vi === 0 || vj === 0 || (out[i] && out[j]) || (c === 0 && j % W === 0)) { u[j] = 0; w[j] = 0; push[j] = 0; continue; }
        let r = (rho[i] + rho[j]) / 2;
        if (r < 0.02) r = 0.02;
        let seep = 1;
        if (rough[i] || rough[j]) seep = 1 / (1 + dt * 1.8e-5 / (Math.min(rough[i] ? this.#seeps(i) : 1, rough[j] ? this.#seeps(j) : 1) * r)); // Darcy
        u[j] = (u[j] + fall) * seep;
        push[j] = seep * dt / (r * dx);
      }
    }
    // Gas that crosses a face takes γ p of the side that it leaves out of that square's p V, with p as it is at the end of the step.
    // That p is what is being solved for, so where it comes out far from the first guess, once more.
    let far = 0;
    this.rounds = 0;
    for (let turn = 0; turn < 3; turn++) {
      const guess = this.guess ??= new Float64Array(N);
      guess.set(phat);
      for (let i = 0; i < N; i++) rhs[i] = D[i] * P[i];
      for (let c = 0; c < 2; c++) {
        const by = c ? W : 1, u = c ? uy : ux, w = c ? wy : wx, push = c ? pushy : pushx;
        for (let j = by; j < N; j++) {
          if (push[j] === 0) continue;
          const i = j - by, a = guess[i], b = guess[j], v = u[j] - push[j] * (b - a), from = v > 0 ? i : j;
          const C = ratio[from] * area * (A1[i] < A1[j] ? A1[i] : A1[j]) * (turn || Math.abs(a - b) > 0.05 * a ? guess[from] : (a + b) / 2);
          w[j] = C * push[j];
          rhs[i] -= C * u[j]; rhs[j] += C * u[j];
        }
      }
      this.#solve(phat, rhs, wx, wy, 0.01); // the first guesses need not be so good
      far = 0;
      for (let i = 0; i < N; i++) if (A1[i] > 0 && !out[i]) { const d = Math.abs(phat[i] - guess[i]) / (guess[i] + 1); if (d > far) far = d; }
      if (far < 0.03) break;
    }
    this.#polish(phat, rhs, wx, wy);
    // Speeds at the end of the step, and the volume that crosses each face.
    part.fill(0);
    far = 0;
    for (let i = 0; i < N; i++) if (A1[i] > 0 && !out[i] && Math.abs(P[i] - phat[i]) > far * P[i]) far = Math.abs(P[i] - phat[i]) / P[i];
    for (let c = 0; c < 2; c++) {
      const by = c ? W : 1, u = c ? uy : ux, push = c ? pushy : pushx;
      for (let j = by; j < N; j++) {
        if (push[j] === 0) continue;
        const i = j - by;
        let v = u[j] - push[j] * (phat[j] - phat[i]);
        if (v > 100 || v < -100) { const c = 20 * Math.sqrt(T[i] < T[j] ? T[i] : T[j]); if (v > c) v = c; else if (v < -c) v = -c; } // no faster than sound
        u[j] = v;
        const q = area * (A1[i] < A1[j] ? A1[i] : A1[j]) * v * dt;
        if (q > 0) part[i] += q; else part[j] -= q;
      }
    }
    let most = 0;
    for (let i = 0; i < N; i++) if (part[i] !== 0 && !out[i] && part[i] > most * Vg[i]) most = part[i] / Vg[i];
    const { ky } = this;
    if (most > 0.5 || far > 0.05) this.#sweepAlong(dt, part);
    else {
    for (let i = 0; i < N; i++) part[i] = out[i] || part[i] === 0 ? 0 : part[i] / Vg[i];
    const gas = this.gasPart ??= [0, 1, 2].map(() => new Float64Array(N)), [ea, eb, er] = gas;
      // Energy of the gas alone, and what it takes along when it leaves: with the work p dV that it does on what is ahead of it. What
      // stays behind has spread without heat, T ∝ (1 − share)^(γ − 1).
      gasE.fill(0); ea.fill(0); eb.fill(0); er.fill(0);
      for (const k of kinds) {
        const q = g[k], e = GE[k], a = GA[k], b = GB[k], r = GR[k];
        for (let i = 0; i < N; i++) { const m = q[i]; if (m > 0) { gasE[i] += m * e; ea[i] += m * a; eb[i] += m * b; er[i] += m * r; } }
      }
      for (let i = 0; i < N; i++) {
        if (A1[i] === 0) continue;
        const Ti = T[i], pV = er[i] * Ti, f = fog[i], F = part[i];
        gasE[i] += ea[i] * Ti + eb[i] * Ti * Ti / 2 + (f > 0 ? f * (WE + WA * Ti) : 0);
        if (F > 0.02) {
          const g1 = er[i] / (ea[i] + eb[i] * Ti);
          gasE[i] += pV / g1 * ((1 - Math.exp((1 + g1) * Math.log(1 - F))) / F - 1);
        } else gasE[i] += pV;
      }
      // The share of the square it leaves that crosses each face.
      for (let c = 0; c < 2; c++) {
        const by = c ? W : 1, u = c ? uy : ux, w = c ? wy : wx, f = c ? fy : fx;
        for (let j = by; j < N; j++) {
          const v = u[j];
          if (w[j] === 0 || v === 0) { f[j] = 0; continue; }
          const i = j - by;
          f[j] = area * (A1[i] < A1[j] ? A1[i] : A1[j]) * v * dt / Vg[v > 0 ? i : j];
        }
      }
      for (let c = 0; c < 2; c++) {
        const f = c ? fy : fx, by = c ? W : 1;
        for (let j = by; j < N; j++) {
          const s = f[j];
          if (s === 0) continue;
          const i = j - by, from = s > 0 ? i : j, E = gasE[from] * s, oi = out[i], oj = out[j];
          let down = 0, high = 0;
          if (c) down = s * rho[from] * Vg[from] * G * dx; // what gravity does goes to the speed, and so to `ky`
          if (oi || oj) high = s * rho[from] * Vg[from] * G * dx * (H - 2 - ((c && oi ? i : j) / W | 0));
          if (oi) this.count.vent += E + high; else U[i] -= E;
          if (oj) this.count.vent -= E + high; else U[j] += E;
          if (c) ky[j] += down;
        }
      }
      this.#carry(fog, STEAM);
      for (const k of kinds) this.#carry(g[k], k);
    }
    // Kinetic energy comes out of the warmth on both sides of a face, and goes back there.
    rho.fill(0);
    for (const k of kinds) { const q = g[k]; for (let i = 0; i < N; i++) rho[i] += q[i]; }
    for (let i = 0; i < N; i++) rho[i] = A1[i] > 0 ? (rho[i] + fog[i]) / Vg[i] : 0;
    const { m } = this;
    for (let c = 0; c < 2; c++) {
      const u = c ? uy : ux, k = c ? ky : this.kx, by = c ? W : 1;
      for (let j = by; j < N; j++) {
        const had = k[j], v = u[j];
        if (had === 0 && v === 0) continue;
        const i = j - by, now = v === 0 ? 0 : (rho[i] + rho[j]) / 4 * V * (A1[i] < A1[j] ? A1[i] : A1[j]) * v * v, q = had - now;
        k[j] = now;
        const a = out[i] ? 0 : rho[i] * Vg[i] + m[i], b = out[j] ? 0 : rho[j] * Vg[j] + m[j]; // by mass
        if (a + b > 0) { U[i] += q * a / (a + b); U[j] += q * b / (a + b); } else this.count.vent -= q;
      }
    }
  }
  /**
   * How easily gas seeps through a square with grains, m²: 2 × 10⁻¹⁰ for half a millimetre. Finer grounds are much tighter, and water in their pores is in the
   * way. What boils there does so on the clock of heat, so the gas gets as much more time to leave.
   */
  #seeps(i) {
    const it = matter[this.mat[i]].porous;
    return it ? it.K * this.pace * Math.max(1 - this.fog[i] / capacity(this, i), 0.01) : 2e-10;
  }
  /** The gas of two neighbours becomes one, as when it rushes into an empty square. */
  #mix(i, j) {
    const { g, kinds, fog, U, Vg } = this, f = Vg[i] / (Vg[i] + Vg[j]), a = this.#gasEnergy(i), b = this.#gasEnergy(j);
    let up = 0; // mass that i gains
    for (const k of kinds) { const m = g[k][i], n = g[k][j], sum = m + n; g[k][i] = f * sum; g[k][j] = sum - f * sum; up += f * sum - m; }
    const m = fog[i], sum = m + fog[j];
    fog[i] = f * sum; fog[j] = sum - f * sum; up += f * sum - m;
    const E = a + b + up * this.#fall(j, i);
    U[i] += f * E - a; U[j] += E - f * E - b;
    this.settle(i); this.settle(j);
  }
  /**
   * Boiling can make steam faster than four squares a step can carry it off through the gaps of a froth. What is left over the pressure
   * that the flow evens out to then leaves in one go: to the air outside if the way is open, or else to all of its region.
   */
  #relieve() {
    const { N, W, P, phat, Vg, label, sizes, mat, out, U, T } = this;
    if (!sizes || sizes.length < 2) return;
    for (let i = W; i < N - W; i++) {
      if (!(Vg[i] > 0) || out[i] || !(P[i] > 1.1 * phat[i]) || !(phat[i] > 1000)) continue;
      const size = sizes[label[i]] ?? 0;
      if (size < 6 || !(matter[mat[i - 1]]?.Tb || matter[mat[i + 1]]?.Tb || matter[mat[i - W]]?.Tb || matter[mat[i + W]]?.Tb)) continue;
      const g1 = P[i] * Vg[i] / (this.#gasHeat(i) * T[i]), part = 1 - Math.pow(phat[i] / P[i], 1 / (1 + g1));
      const work = P[i] * Vg[i] / g1 * (1 - Math.pow(1 - part, 1 + g1) - part); // what stays does work on what goes
      if (size >= N) { U[i] -= work; this.count.vent -= work; this.#vent(i, i, part); }
      else this.#toPool(i, label[i], work, part, true);
      this.settle(i);
    }
    this.#spread();
  }
  /** What little gas is left in an empty square takes the temperature of what is round it. */
  #hollows() {
    const { N, W, Vg, P, out, cap, T, U, mat } = this;
    for (let i = W; i < N - W; i++) {
      if (!(Vg[i] > 0) || P[i] > 200 || out[i] || mat[i]) continue;
      let j = -1;
      for (const n of [i - 1, i + 1, i - W, i + W]) if (!out[n] && cap[n] > cap[i] && (j < 0 || cap[n] > cap[j])) j = n;
      if (j < 0) continue;
      const was = T[i];
      T[i] = T[j];
      const q = this.#gasEnergy(i) - U[i];
      T[i] = was;
      U[i] += q; U[j] -= q;
      this.settle(i); this.settle(j);
    }
  }
  /** The air outside stays as it is, whatever comes and goes. */
  #renew() {
    this.#hollows();
    const { N, W, H } = this;
    for (let i = 0; i < W; i++) { if (this.out[i] === 1) this.#air(i); if (this.out[N - 1 - i] === 1) this.#air(N - 1 - i); }
    for (let y = 1; y < H - 1; y++) { const a = y * W, b = a + W - 1; if (this.out[a] === 1) this.#air(a); if (this.out[b] === 1) this.#air(b); }
  }
  /**
   * Sound crosses some 280 squares in a step, so neighbours can't end one with pressures far apart. Where they would, by more than a
   * twentieth, gas passes from the higher to the lower until the two agree, pair by pair.
   */
  even() {
    const { N, W, P, Vg, out, U, wet, V, mat } = this;
    for (let round = 0; round < 6; round++) {
      let any = 0;
      for (let c = 0; c < 4; c++) {
        const by = c < 2 ? 1 : W, odd = c & 1;
        for (let i = W + 1; i < N - W - 1; i++) {
          if (this.kernel && (i = this.kernel.uneven(c, i)) >= N) break;
          const j = i + by, a = P[i], b = P[j], d = a - b;
          if (d < 0.05 * a && d > -0.05 * b) continue;
          if (((by === 1 ? i % W : (i / W) | 0) & 1) !== odd || !(Vg[i] > 0 && Vg[j] > 0) || out[i] || out[j] || POROUS[mat[i]] || POROUS[mat[j]] || (wet[i] && Vg[i] < V / 2) || (wet[j] && Vg[j] < V / 2)) continue;
          if (a < 0.2 * b || b < 0.2 * a) { this.#mix(i, j); any++; continue; }
          const from = d > 0 ? i : j, to = d > 0 ? j : i, p = P[from], part = Math.abs(d) / (GAMMA * p * (1 + Vg[from] / Vg[to]));
          const heat = this.#gasHeat(from) * this.T[from];
          if (!(heat > 0)) continue; // two empty squares
          const g1 = p * Vg[from] / heat, work = p * Vg[from] / g1 * (1 - part - Math.pow(1 - part, 1 + g1)); // it spreads without heat
          this.#share(from, to, part);
          U[from] -= work; U[to] += work;
          this.settle(from); this.settle(to);
          any++;
        }
      }
      if (!any) break;
    }
  }
  #carry(m, k) {
    const { N, W, fx, fy, out, moles } = this, d = this.levels[0].r;
    d.fill(0);
    for (let j = 1; j < N; j++) { const s = fx[j]; if (s !== 0) { const q = s * m[s > 0 ? j - 1 : j]; d[j - 1] -= q; d[j] += q; } }
    for (let j = W; j < N; j++) { const s = fy[j]; if (s !== 0) { const q = s * m[s > 0 ? j - W : j]; d[j - W] -= q; d[j] += q; } }
    for (let i = 0; i < N; i++) {
      const q = d[i];
      if (q === 0) continue;
      if (out[i]) moles.vent[k] += q;
      else { const now = m[i] + q; m[i] = now < 1e-20 ? 0 : now; } // less is far below rounding, and slow to compute with
    }
  }
  /**
   * A fast wind crosses several squares in a step. What leaves a square is then not what it held, but what it ends up with once all that
   * blows through has mixed in it. For the concentration c of each gas, with the volumes q that cross the faces,
   *     (V + Σ out q) c = m + Σ in q c',
   * and likewise for the warmth, which takes its work p dV along. Every term is positive, so c and T are too, and T stays between those
   * of what mixes, but for that work. Taken in the order in which the wind goes, from below, so that no
   * square gives more than it has.
   */
  #sweepAlong(dt, leaves) {
    const { N, W, H, Vg, T, U, ux, uy, wx, wy, fx, fy, out, area, dx, fog, kinds, ky, moles } = this, A1 = this.levels[0].open, S = this.flowing ??= {
      c: Array.from({ length: K + 1 }, () => new Float64Array(N)), a: new Float64Array(N), b: new Float64Array(N), w: new Float64Array(N), h: new Float64Array(N), t: new Float64Array(N), on: new Uint8Array(N), order: new Int32Array(N), wait: new Int32Array(N), into: new Float64Array(N), side: new Float64Array(N * (K + 1)), start: new Float64Array(N * (K + 1)),
    }, sorts = [...kinds, K], { a, b, w, h, t, on } = S;
    on.fill(0);
    for (let c = 0; c < 2; c++) {
      const by = c ? W : 1, u = c ? uy : ux, face = c ? wy : wx, f = c ? fy : fx;
      for (let j = by; j < N; j++) {
        if (face[j] === 0 || u[j] === 0) { f[j] = 0; continue; }
        const i = j - by;
        f[j] = area * (A1[i] < A1[j] ? A1[i] : A1[j]) * u[j] * dt;
        on[i] = on[j] = 1;
      }
    }
    // What stands there, and the least that it can end up as.
    w.fill(0);
    for (const k of sorts) {
      const m = k === K ? fog : this.g[k], ka = k === K ? WA : GA[k], kb = k === K ? 0 : GB[k], c = S.c[k];
      for (let i = 0; i < N; i++) if (on[i]) { const q = m[i]; w[i] += q * (ka * T[i] + kb * T[i] * T[i] / 2); c[i] = q / (out[i] ? Vg[i] : Vg[i] + leaves[i]); } else c[i] = 0;
    }
    // A square can be worked out once all that blow into it are. That puts them in order, apart from eddies, which take a few turns.
    const { order, wait, into } = S;
    wait.fill(0);
    for (let j = 1; j < N; j++) { const q = fx[j]; if (q !== 0) wait[q > 0 ? j : j - 1]++; }
    for (let j = W; j < N; j++) { const q = fy[j]; if (q !== 0) wait[q > 0 ? j : j - W]++; }
    let head = 0, tail = 0, loops = -1;
    const free = (i) => { // everything that i blows into
      if (fx[i] < 0 && --wait[i - 1] === 0) order[tail++] = i - 1;
      if (fx[i + 1] > 0 && --wait[i + 1] === 0) order[tail++] = i + 1;
      if (i >= W && fy[i] < 0 && --wait[i - W] === 0) order[tail++] = i - W;
      if (i + W < N && fy[i + W] > 0 && --wait[i + W] === 0) order[tail++] = i + W;
    };
    for (let i = 0; i < N; i++) if (on[i] && wait[i] === 0) order[tail++] = i;
    for (let i = 0; i < N; i++) if (out[i] && on[i] && wait[i] > 0) { wait[i] = -1e9; order[tail++] = i; } // the outside waits for nothing
    for (let next = W; ;) {
      while (head < tail) free(order[head++]);
      while (next < N && !(on[next] && wait[next] > 0)) next++;
      if (next >= N) break;
      if (loops < 0) loops = tail;
      wait[next] = -1e9;
      order[tail++] = next;
    }
    for (let i = 0; i < N; i++) into[i] = on[i] && !out[i] ? 1 / (Vg[i] + leaves[i]) : 0;
    this.eddies = loops < 0 ? 0 : tail - loops;
    // All kinds go with the same wind, so they are worked out side by side.
    const live = sorts.filter((k) => k <= STEAM || (k === K ? fog : this.g[k]).some((q) => q > 0)), n = live.length, side = S.side, start = S.start;
    for (let k = 0; k < n; k++) { const c = S.c[live[k]], m = live[k] === K ? fog : this.g[live[k]]; for (let i = 0, at = k; i < N; i++, at += n) { side[at] = c[i]; start[at] = m[i]; } }
    // In later turns only a square into which something new blows is worked out again.
    const tell = (i) => { if (fx[i] < 0) on[i - 1] = 2; if (fx[i + 1] > 0) on[i + 1] = 2; if (fy[i] < 0) on[i - W] = 2; if (fy[i + W] > 0) on[i + W] = 2; };
    for (let turn = 0, from = 0, far = 1; turn < 10 && far > 1e-3; turn++) {
      far = 0;
      for (let o = from; o < tail; o++) {
        const i = order[o], part = into[i];
        if (part === 0 || (turn > 0 && on[i] !== 2)) continue;
        if (loops >= 0) on[i] = 1;
        let fresh = 0;
        const l = fx[i], e = -fx[i + 1], u = fy[i], d = -fy[i + W], at = i * n;
        for (let k = at; k < at + n; k++) {
          let sum = start[k];
          if (l > 0) sum += l * side[k - n];
          if (e > 0) sum += e * side[k + n];
          if (u > 0) sum += u * side[k - W * n];
          if (d > 0) sum += d * side[k + W * n];
          sum *= part;
          const by = sum - side[k];
          side[k] = sum;
          if (by > fresh * (sum + 1e-3)) fresh = by / (sum + 1e-3);
        }
        if (loops >= 0 && fresh > 1e-4) { tell(i); if (fresh > far) far = fresh; }
      }
      if (loops < 0) break;
      from = loops;
    }
    for (let k = 0; k < n; k++) { const c = S.c[live[k]]; for (let i = 0, at = k; i < N; i++, at += n) c[i] = side[at]; }
    a.fill(0); b.fill(0); const r = this.levels[0].r; r.fill(0);
    for (const k of sorts) {
      const c = S.c[k], ka = k === K ? WA : GA[k], kb = k === K ? 0 : GB[k], kr = k === K ? 0 : GR[k];
      for (let i = 0; i < N; i++) { const q = c[i]; if (q > 0) { a[i] += q * ka; b[i] += q * kb; r[i] += q * kr; } }
    }
    const warm = (i, sum) => { // T from the warmth that stays and leaves
      const V = Vg[i] + leaves[i], A = a[i] * V + r[i] * leaves[i], B = b[i] * V;
      if (!(A > 0) || !(sum > 0)) return 0;
      return 2 * sum / (A + Math.sqrt(A * A + 2 * B * sum));
    };
    for (let i = 0; i < N; i++) {
      if (!on[i]) continue;
      const Ti = t[i] = out[i] ? T[i] : warm(i, w[i]);
      h[i] = (a[i] + r[i]) * Ti + b[i] * Ti * Ti / 2;
    }
    for (let turn = 0, from = 0, far = 1; turn < 10 && far > 1e-3; turn++) {
      far = 0;
      for (let n = from; n < tail; n++) {
        const i = order[n];
        if (into[i] === 0 || (turn > 0 && on[i] !== 2)) continue;
        if (loops >= 0) on[i] = 1;
        let sum = w[i], q = fx[i];
        if (q > 0) sum += q * h[i - 1];
        if ((q = fx[i + 1]) < 0) sum -= q * h[i + 1];
        if ((q = fy[i]) > 0) sum += q * h[i - W];
        if ((q = fy[i + W]) < 0) sum -= q * h[i + W];
        const Ti = warm(i, sum), d = Math.abs(Ti - t[i]);
        t[i] = Ti;
        h[i] = (a[i] + r[i]) * Ti + b[i] * Ti * Ti / 2;
        if (d > 0.03) { if (loops >= 0) tell(i); if (d > far * 300) far = d / 300; }
      }
      if (loops < 0) break;
      from = loops;
    }
    // Then it moves, each amount from one side of a face to the other.
    for (let c = 0; c < 2; c++) {
      const by = c ? W : 1, f = c ? fy : fx;
      for (let j = by; j < N; j++) {
        const q = f[j];
        if (q === 0) continue;
        const i = j - by, from = q > 0 ? i : j, oi = out[i], oj = out[j];
        let mass = 0, E = q * h[from];
        for (const k of sorts) {
          const dm = q * S.c[k][from];
          if (dm === 0) continue;
          const m = k === K ? fog : this.g[k], it = k === K ? STEAM : k;
          mass += dm; E += dm * (k === K ? WE : GE[k]);
          if (oi) moles.vent[it] -= dm; else m[i] -= dm;
          if (oj) moles.vent[it] += dm; else m[j] += dm;
        }
        const high = oi || oj ? mass * G * dx * (H - 2 - ((c && oi ? i : j) / W | 0)) : 0;
        if (oi) this.count.vent += E + high; else U[i] -= E;
        if (oj) this.count.vent -= E + high; else U[j] += E;
        if (c) ky[j] += mass * G * dx;
      }
    }
    for (const k of sorts) { const m = k === K ? fog : this.g[k]; for (let i = 0; i < N; i++) if (m[i] < 1e-20) m[i] = 0; }
  }
  /** The flow carries itself along: each face takes the speed that stood where its gas comes from. */
  #drift(dt) {
    const { N, W, H, ux, uy, dx, wx, wy } = this, nx = this.fx, ny = this.fy, c = dt / dx, wide = W - 1.001, tall = H - 1.001, far = 6 / this.scale;
    nx.fill(0); ny.fill(0);
    for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W; x++, i++) {
      const a = ux[i], b = uy[i];
      for (let c2 = 0; c2 < 2; c2++) {
        if ((c2 ? wy[i] : wx[i]) === 0) continue;
        let u, v;
        if (c2) { u = x + 1 < W ? (a + ux[i + 1] + ux[i - W] + ux[i - W + 1]) / 4 : 0; v = b; }
        else { u = a; v = (b + uy[i - 1] + uy[i + W] + uy[i + W - 1]) / 4; }
        if (u === 0 && v === 0) continue;
        let X = u * c, Y = v * c;
        if (X > far) X = far; else if (X < -far) X = -far;
        if (Y > far) Y = far; else if (Y < -far) Y = -far;
        X = x - X; Y = y - Y;
        if (X < 0) X = 0; else if (X > wide) X = wide;
        if (Y < 0) Y = 0; else if (Y > tall) Y = tall;
        const I = X | 0, J = Y | 0, p = X - I, q = Y - J, n = I + J * W, f = c2 ? uy : ux;
        (c2 ? ny : nx)[i] = (1 - q) * ((1 - p) * f[n] + p * f[n + 1]) + q * ((1 - p) * f[n + W] + p * f[n + W + 1]);
      }
    }
    for (let i = 0; i < W; i++) { ny[i + W] = ny[i + W] || uy[i + W]; }
    ux.set(nx); uy.set(ny);
  }

  #levels(top) {
    if (this.kernel) return [top]; // it has its own
    const all = [];
    let { W, H } = this;
    for (;;) {
      const n = W * H, make = () => new Float64Array(n);
      all.push({ W, H, n, D: make(), r: make(), ...(all.length ? {} : top), wx: make(), wy: make(), x: make(), b: make(), z: make(), p: make(), Ap: make(), s: make(), inv: make() });
      if (W <= 6 || H <= 6) break;
      W = (W + 1) >> 1; H = (H + 1) >> 1;
    }
    return all;
  }
  /** Conjugate gradients, with a multigrid cycle to begin each round. The squares outside keep their pressure. */
  #solve(x, b, wx, wy, first = 1) {
    const { out, N, W, levels } = this, top = levels[0], { D, s } = top;
    // The weight of each square, with its neighbours. A square with no gas, and the outside, has none.
    top.wx = wx; top.wy = wy;
    for (let i = 0; i < N; i++) s[i] = out[i] ? 0 : D[i] + wx[i] + wy[i] + (i % W < W - 1 ? wx[i + 1] : 0) + (i + W < N ? wy[i + W] : 0);
    this.#pockets(x, b, wx, wy, s);
    for (let l = 1; l < levels.length; l++) {
      const f = levels[l - 1], c = levels[l];
      c.D.fill(0); c.wx.fill(0); c.wy.fill(0);
      const seen = l === 1 ? out : null;
      for (let y = 0, i = 0; y < f.H; y++) for (let X = 0; X < f.W; X++, i++) {
        const I = (X >> 1) + (y >> 1) * c.W;
        if (l === 1 ? !(s[i] > 0) : false) continue;
        c.D[I] += f.D[i];
        // A face to the outside holds the pressure, as extra weight on the square itself.
        if (X) { if (seen?.[i - 1]) c.D[I] += f.wx[i]; else if (!(X & 1)) c.wx[I] += f.wx[i] / 2; }
        if (y) { if (seen?.[i - f.W]) c.D[I] += f.wy[i]; else if (!(y & 1)) c.wy[I] += f.wy[i] / 2; }
        if (seen && X + 1 < f.W && seen[i + 1]) c.D[I] += f.wx[i + 1];
        if (seen && y + 1 < f.H && seen[i + f.W]) c.D[I] += f.wy[i + f.W];
      }
      for (let i = 0; i < c.n; i++) c.s[i] = c.D[i] + c.wx[i] + c.wy[i] + (i % c.W < c.W - 1 ? c.wx[i + 1] : 0) + (i + c.W < c.n ? c.wy[i + c.W] : 0);
    }
    for (const { n, s: its, inv } of levels) for (let i = 0; i < n; i++) inv[i] = its[i] > 0 ? 1 / its[i] : 0;
    this.#polish(x, b, wx, wy, first);
  }
  /** Conjugate gradients on the levels that #solve has set up. `first` below 1 stops sooner. */
  #polish(x, b, wx, wy, first = 1) {
    const { N, W, levels } = this, { r, z, p, Ap, s } = levels[0];
    let size = 0, left = 0;
    for (let i = 0; i < N; i++) {
      if (!(s[i] > 0)) { r[i] = 0; continue; }
      let a = s[i] * x[i];
      if (wx[i] > 0) a -= wx[i] * x[i - 1];
      if (wx[i + 1] > 0 && i % W < W - 1) a -= wx[i + 1] * x[i + 1];
      if (wy[i] > 0) a -= wy[i] * x[i - W];
      if (wy[i + W] > 0) a -= wy[i + W] * x[i + W];
      r[i] = b[i] - a;
      left += r[i] * r[i];
    }
    // Good to 0.5 Pa in a square. What is left over stays in the masses, and the next step sees it.
    size = (this.V * 0.5 / this.dt / first) ** 2 * N;
    let rz = 0;
    for (let n = 0; n < 60 && left > size; n++) {
      this.#cycle(0, r, z);
      let now = 0;
      for (let i = 0; i < N; i++) now += r[i] * z[i];
      const beta = n ? now / rz : 0;
      rz = now;
      if (!(rz > 0)) break;
      for (let i = 0; i < N; i++) p[i] = z[i] + beta * p[i];
      let pAp = 0;
      for (let i = 0; i < N; i++) {
        if (!(s[i] > 0)) { Ap[i] = 0; continue; }
        let a = s[i] * p[i];
        a -= wx[i] * p[i - 1] + wx[i + 1] * p[i + 1] + wy[i] * p[i - W] + wy[i + W] * p[i + W]; // p has no part outside, or where s is 0
        Ap[i] = a;
        pAp += a * p[i];
      }
      const alpha = rz / pAp;
      left = 0;
      for (let i = 0; i < N; i++) if (s[i] > 0) { x[i] += alpha * p[i]; r[i] -= alpha * Ap[i]; left += r[i] * r[i]; }
      this.rounds++;
    }
    this.leftover = Math.sqrt(left / N) * this.dt / this.V;
  }
  /** Small closed pockets each have a pressure of their own. They are solved by themselves, since on a coarser grid they would mix with what is round them. */
  #pockets(x, b, wx, wy, s) {
    const { N, W, out, queue } = this, mark = this.mark ??= new Uint8Array(N), { open: A1, D, r, p, Ap } = this.levels[0];
    mark.fill(0);
    let start = 0, tail = 0;
    const reach = () => {
      for (let head = start; head < tail; head++) {
        const i = queue[head];
        if (wx[i] > 0 && !mark[i - 1]) { mark[i - 1] = 1; queue[tail++] = i - 1; }
        if (wx[i + 1] > 0 && !mark[i + 1]) { mark[i + 1] = 1; queue[tail++] = i + 1; }
        if (i >= W && wy[i] > 0 && !mark[i - W]) { mark[i - W] = 1; queue[tail++] = i - W; }
        if (i + W < N && wy[i + W] > 0 && !mark[i + W]) { mark[i + W] = 1; queue[tail++] = i + W; }
      }
    };
    for (let i = 0; i < N; i++) if (out[i] === 1) { mark[i] = 1; queue[tail++] = i; }
    reach(); // all that is open to the outside
    for (let i = W; i < N - W; i++) {
      if (mark[i] || !(A1[i] > 0) || !(s[i] > 0)) continue;
      start = tail; mark[i] = 1; queue[tail++] = i;
      reach();
      if (tail - start > 60) continue;
      if (tail - start === 1) x[i] = b[i] / s[i];
      else {
        // Conjugate gradients, until what is left over changes the pressure of no square by more than 0.3 Pa. A pocket is stiff: more would ring louder with every step.
        const times = (v, j) => (wx[j] > 0 ? wx[j] * v[j - 1] : 0) + (wx[j + 1] > 0 ? wx[j + 1] * v[j + 1] : 0) + (wy[j] > 0 ? wy[j] * v[j - W] : 0) + (wy[j + W] > 0 ? wy[j + W] * v[j + W] : 0);
        let off = 0, all = 0, rz = 0; // the mean first: what passes between its squares cancels in the sum over all of them
        for (let n = start; n < tail; n++) { const j = queue[n]; off += b[j] - D[j] * x[j]; all += D[j]; }
        for (let n = start; n < tail; n++) x[queue[n]] += off / all;
        for (let n = start; n < tail; n++) { const j = queue[n]; r[j] = b[j] - s[j] * x[j] + times(x, j); p[j] = 0; }
        for (let turn = 0; turn < 150; turn++) {
          let now = 0, far = 0, pAp = 0;
          for (let n = start; n < tail; n++) { const j = queue[n], d = Math.abs(r[j]) / D[j]; now += r[j] * r[j] / s[j]; if (d > far) far = d; }
          if (far < 0.3) break;
          const beta = turn ? now / rz : 0;
          rz = now;
          for (let n = start; n < tail; n++) { const j = queue[n]; p[j] = r[j] / s[j] + beta * p[j]; }
          for (let n = start; n < tail; n++) { const j = queue[n]; Ap[j] = s[j] * p[j] - times(p, j); pAp += p[j] * Ap[j]; }
          const alpha = rz / pAp;
          if (!(pAp > 0)) break;
          for (let n = start; n < tail; n++) { const j = queue[n]; x[j] += alpha * p[j]; r[j] -= alpha * Ap[j]; }
        }
      }
      for (let n = start; n < tail; n++) s[queue[n]] = 0;
    }
  }
  /** Squares of one colour take the pressure that their neighbours, which are all of the other colour, ask for. */
  #sweep(L, x, b, colour) {
    const { W, H, n, wx, wy, inv } = L;
    for (let y = 0; y < H; y++) {
      const end = (y + 1) * W;
      if (y === 0 || y === H - 1) { // where some neighbours are past the end
        for (let i = y * W + ((y + colour) & 1); i < end; i += 2) if (inv[i] > 0) x[i] = (b[i] + (i ? wx[i] * x[i - 1] : 0) + (i + 1 < n ? wx[i + 1] * x[i + 1] : 0) + (y ? wy[i] * x[i - W] : 0) + (y + 1 < H ? wy[i + W] * x[i + W] : 0)) * inv[i];
        continue;
      }
      for (let i = y * W + ((y + colour) & 1); i < end; i += 2) x[i] = (b[i] + wx[i] * x[i - 1] + wx[i + 1] * x[i + 1] + wy[i] * x[i - W] + wy[i + W] * x[i + W]) * inv[i];
    }
  }
  /** One multigrid cycle from nothing: sweep, solve what is left on a grid of half the size, and sweep back. The weights past the edges are zero. */
  #cycle(l, b, x) {
    const L = this.levels[l], { W, H, n, wx, wy, inv } = L;
    if (l === this.levels.length - 1) {
      x.fill(0);
      for (let c = 0; c < 8; c++) { this.#sweep(L, x, b, 0); this.#sweep(L, x, b, 1); }
      for (let c = 0; c < 8; c++) { this.#sweep(L, x, b, 1); this.#sweep(L, x, b, 0); }
      return;
    }
    // Where all others are zero, the first colour needs none of them, and after the second only the first has anything left over.
    for (let y = 0; y < H; y++) for (let X = 0, i = y * W, on = !(y & 1); X < W; X++, i++, on = !on) x[i] = on ? b[i] * inv[i] : 0;
    this.#sweep(L, x, b, 1);
    const C = this.levels[l + 1], Cb = C.b, Cx = C.x;
    Cb.fill(0);
    for (let y = 0; y < H; y++) for (let X = y & 1, i = X + y * W, row = (y >> 1) * C.W; X < W; X += 2, i += 2) {
      if (!(inv[i] > 0)) continue;
      Cb[(X >> 1) + row] += (i ? wx[i] * x[i - 1] : 0) + (i + 1 < n ? wx[i + 1] * x[i + 1] : 0) + (y ? wy[i] * x[i - W] : 0) + (y + 1 < H ? wy[i + W] * x[i + W] : 0);
    }
    this.#cycle(l + 1, Cb, Cx);
    for (let y = 0; y < H; y++) for (let X = 0, i = y * W, row = (y >> 1) * C.W; X < W; X++, i++) if (inv[i] > 0) x[i] += Cx[(X >> 1) + row];
    this.#sweep(L, x, b, 1); this.#sweep(L, x, b, 0);
  }

  // --- liquids and bubbles ----------------------------------------------------------------------------------------

  /**
   * Connected liquid stands level, and a gas that pushes harder on one of its surfaces moves it towards the others. A square of liquid
   * goes from the surface where p − ρgz is greatest to the one where it is least, if that releases energy. Fountains, siphons that
   * have started, bubbles that grow and geysers all come from this one rule.
   */
  plumb(dt) {
    const { N, W, wet, mat, m, Vg, P, T, out, label, queue, V, dx, vy, loose, stamp, large, scale } = this, crowd = 40 / scale ** 2, turns = 16 / scale;
    this.#spread(); // what is on its way goes by the regions as they were, and those are numbered anew here
    label.fill(-1);
    const sizes = this.sizes = [];
    const tight = (i) => mat[i] && matter[mat[i]].porous?.K < 1e-11; // no pressure evens out through fine grounds within a step
    // Gas first: how large each pocket is.
    let any = false;
    for (let i = 0; i < N; i++) if (wet[i]) { any = true; break; }
    if (!any && !this.lids.length) { sizes.push(N); return; }
    for (let i = 0; i < N; i++) {
      if (label[i] >= 0 || !(Vg[i] > 0) || tight(i) || (wet[i] && Vg[i] < V * 0.5)) continue;
      const id = sizes.length;
      let head = 0, tail = 0, size = 0;
      queue[tail++] = i; label[i] = id;
      while (head < tail) {
        const a = queue[head++];
        size += out[a] ? N : Vg[a] / V;
        for (let c = 0; c < 4; c++) {
          const b = a + (c === 0 ? 1 : c === 1 ? -1 : c === 2 ? W : -W);
          if (b >= 0 && b < N && label[b] < 0 && Vg[b] > 0 && !tight(b) && !(wet[b] && Vg[b] < V * 0.5)) { label[b] = id; queue[tail++] = b; }
        }
      }
      sizes.push(size);
    }
    const whole = this.whole = sizes.slice(); // as large as it was before anything moved in this step
    // Gas that is shut in has one pressure, whatever single squares of it have for a moment while liquid moves next to them. Going by those would
    // let water creep up against the pressure.
    const mean = this.mean = new Float64Array(sizes.length), share = new Float64Array(sizes.length);
    for (let i = 0; i < N; i++) { const l = label[i]; if (l >= 0 && sizes[l] < N) { mean[l] += P[i] * Vg[i]; share[l] += Vg[i]; } }
    for (let l = 0; l < sizes.length; l++) mean[l] = share[l] > 0 ? mean[l] / share[l] : 0;
    const press = (i) => { const l = label[i]; return l >= 0 && l < whole.length && mean[l] > 0 ? mean[l] * Math.pow(whole[l] / Math.max(sizes[l], 0.5), 1.35) : P[i]; }; // as it is by now
    // A square that is a little short of full joins its neighbours too, though nothing is taken from it. Water that boils or seeps away is full of those.
    const rest = (i) => wet[i] && Vg[i] < 0.5 * V && Math.abs(vy[i]) < 0.4 && !(Vg[i + W] > 0 && !mat[i + W] && sizes[label[i + W]] > large);
    const weight = (i) => m[i] / V * G * dx;
    const base = sizes.length;
    let id = base;
    for (let i = 0; i < N; i++) {
      if (label[i] >= 0 || !rest(i)) continue;
      let head = 0, tail = 0;
      queue[tail++] = i; label[i] = id;
      const from = [], to = [];
      let spill = -1, over = 0; // the way out of a box that is full to the brim
      while (head < tail) {
        const a = queue[head++], y = (a / W) | 0;
        for (let c = 0; c < 4; c++) {
          const b = a + (c === 0 ? 1 : c === 1 ? -1 : c === 2 ? W : -W);
          if (label[b] < 0 && rest(b)) { label[b] = id; queue[tail++] = b; continue; }
          if (c === 3 && loose[b] && !wet[b] && mat[b] && !out[b]) { // something floats on it: its weight counts too
            let top = b, load = 0;
            while (loose[top] && !wet[top] && mat[top] && !out[top]) { load += m[top]; top -= W; }
            if (Vg[top] > 0 && !mat[top] && !out[top]) {
              const push = press(top) + load * G * dx / V - weight(a) * y;
              from.push([push, a, top, true]); // it presses the water out,
              to.push([push + weight(a), b, a, top]); // or water comes in below and lifts it
            }
            continue;
          }
          if (!(Vg[b] > 0) || label[b] >= base || label[b] < 0) continue;
          const w = weight(a);
          if (out[b] && matter[mat[a]].Tb && (spill < 0 || c === 3)) { spill = a; over = P[b] - w * ((b / W) | 0); }
          from.push([press(b) - w * y, a, b]);
          if (!mat[b] && !out[b]) to.push([press(b) - w * ((b / W) | 0), b, a]);
        }
      }
      id++;
      if (!to.length) {
        if (spill >= 0) for (let q = 0; q < tail; q++) {
          const a = queue[q], it = matter[mat[a]], here = over + weight(a) * ((a / W) | 0);
          if (it.Tb && saturation(mat[a], T[a]) > 1.12 * here && this.random() < 0.3) { this.#spill(spill); break; }
        }
        continue;
      }
      to.sort((a, b) => a[0] - b[0]);
      // Bubbles start where a liquid is hotter than its boiling point under the weight of what is above it.
      // That weight counts from a surface under much gas: a bubble that has just closed may be at any pressure for a moment.
      let next = 0, tries = 0;
      const level = (to.find(([, b]) => sizes[label[b]] >= large) ?? to[0])[0];
      const place = () => { while (next < to.length && (mat[to[next][1]] || !(Vg[to[next][1]] > 0) || !(sizes[label[to[next][1]]] > 1.9))) next++; return next < to.length; };
      for (let q = 0; q < tail && tries < crowd && place(); q++) {
        const a = queue[q], it = matter[mat[a]], w = weight(a), here = level + w * ((a / W) | 0);
        if (it.Tb && here > 500 && saturation(mat[a], T[a]) > 1.12 * here && !this.#touches(a) && this.random() < 0.3) {
          tries++;
          if (this.bubble(a, a, to[next][1], here)) next++;
          continue;
        }
        for (const s of [a - W, a - 1, a + 1, a + W]) { // dry ice under water
          const ice = matter[mat[s]];
          if (!ice?.Tb || wet[s] || out[s] || here < 500 || saturation(mat[s], T[s]) < 1.12 * here || this.#touches(s) || this.random() > 0.3) continue;
          tries++;
          if (this.bubble(s, a, to[next][1], here)) next++;
          break;
        }
      }
      if (this.faces) seethe(this, label[queue[0]], { where: () => (place() ? to[next][1] : -1), press: (a) => level + weight(a) * ((a / W) | 0) });
      from.sort((a, b) => b[0] - a[0]);
      const wide = to.length, cell = this.faces?.minus.some(([i]) => label[i] === label[queue[0]]);
      let a = 0, b = 0, done = 0;
      while (a < from.length && b < to.length && done < turns) {
        const [push, i1, j1, floats] = from[a], [, i2, , lift] = to[b];
        if (!wet[i1] || Vg[i1] > 0 || !(Vg[j1] > 0) || !(out[j1] || label[j1] >= 0)) { a++; continue; } // a bubble that has just come has no region yet
        if (lift) {
          if (mat[lift] || !(Vg[lift] > 0) || !mat[i2] || wet[i2] || !loose[i2]) { b++; continue; }
          if (push - to[b][0] < 0.6 * weight(i1)) break;
          if (floats || mat[j1]) { a++; continue; }
          for (let c = lift; c < i2; c += W) { this.swap(c, c + W); stamp[c] = this.steps; this.settle(c); }
          this.swap(i1, i2);
          stamp[i2] = this.steps;
          this.settle(i1); this.settle(i2);
          a++; b++; done++;
          continue;
        }
        if (mat[i2] || !(Vg[i2] > 0) || i2 === j1 || !(label[i2] >= 0)) { b++; continue; }
        const w = weight(i1), small = out[j1] ? N : sizes[label[j1]], tight = sizes[label[i2]];
        if (tight < 1.5 && cell && label[this.#over(i2)] !== label[j1]) { b++; continue; } // in water with a current a bubble closes only at the surface above it, or its gas would get into the other tube
        // The gas behind spreads, and the gas in front is squeezed. It has to be able to push that far, or small bubbles would overshoot.
        if (floats) {
          if (push - to[b][0] < 0.6 * w || mat[j1]) { a++; continue; }
          this.swap(i1, i2);
          stamp[i2] = this.steps;
          for (let c = i1; c > j1 + W; c -= W) { this.swap(c - W, c); stamp[c] = this.steps; this.settle(c); }
          this.settle(i2);
          a++; b++; done++;
          continue;
        }
        const here = press(i2); // what has gone into it already presses too
        const behind = press(j1) * Math.pow(small / (small + 0.8), 1.35) - w * ((i1 / W) | 0) + w * ((i2 / W) | 0), drive = behind - here * (tight > 1.5 ? Math.pow(tight / (tight - 1), 1.4) : 1);
        if (!(push > to[b][0])) break;
        if (drive < 0.6 * w) {
          if (behind - here >= 0.6 * w && tight < large) b++; // only this bubble is too small to give way, so it goes to the next
          else if (small < 1.25 * large) a++;
          else break;
          continue;
        }
        const v = Math.sqrt(2 * drive * V / m[i1]);
        if (done > 1 + v * dt / dx * Math.min(8 / scale, wide)) break; // no faster than a wide stream at that speed
        this.shift(i1, j1, i2, tight, small < 1.25 * large ? 0 : Math.min(v, 6) / Math.max(1, wide * scale - 2)); // a wide surface rises slowly, a narrow one spouts
        a++; b++; done++;
        // In a narrow pipe it can rise by several squares in a step, so what is over and beside it now counts as well.
        for (const c of [i2 - W, i2 - 1, i2 + 1]) if (mat[i2] && Vg[c] > 0 && !mat[c] && !out[c]) {
          const it = [press(c) - w * ((c / W) | 0), c, i2];
          let at = b;
          while (at < to.length && to[at][0] < it[0]) at++;
          to.splice(at, 0, it);
        }
      }
    }
  }
  /** What is straight above a square of gas, past the liquid there. */
  #over(i) { let x = i - this.W; while (!this.out[x] && (this.wet[x] || matter[this.mat[x]]?.pole)) x -= this.W; return x; }
  #touches(i) {
    const { Vg, W } = this;
    return Vg[i - 1] > 0 || Vg[i + 1] > 0 || Vg[i - W] > 0 || Vg[i + W] > 0;
  }
  /** The liquid of square i goes to square b, and the gas of j spreads into the room that it leaves. */
  shift(i, j, b, tight, v) {
    const { mat, m, U, V, W, Vg, dx } = this;
    // A bubble that closes goes to the surface. Two surfaces under the same gas trade places with it.
    if (tight < 1.5 || this.label[j] === this.label[b]) { this.swap(i, b); this.stamp[b] = this.steps; return; }
    if (this.P[b] * Vg[b] - this.P[j] * V > 0.2 * this.cap[i] * this.T[i]) return; // a drop can't pay for a push against such a pressure
    const fall = m[i] * G * dx * (((b / W) | 0) - ((i / W) | 0)), kin = m[i] * (this.vx[i] ** 2 + this.vy[i] ** 2) / 2;
    const squeeze = this.clear(b, i);
    if (squeeze === null) return;
    this.#carryOver(i, b);
    this.label[b] = this.label[i]; this.label[i] = this.label[j];
    if (this.sizes[this.label[j]] < this.N) this.sizes[this.label[j]]++;
    // The gas behind does its work as it spreads, reversibly.
    this.Vg[i] = V;
    let work = 0;
    if (this.out[j]) { const was = this.U[i]; this.#air(i); this.count.vent += this.squareEnergy(i) - was; work = this.P[i] * V; this.count.vent += work; this.moles.vent.forEach((_, k) => { this.moles.vent[k] -= this.g[k][i]; }); }
    else {
      work = this.#gasHeat(j) * this.T[j] * (1 - Math.pow(Vg[j] / (Vg[j] + V), 0.33));
      U[j] -= work;
      this.settle(j);
      this.#share(j, i, V / (Vg[j] + V));
      this.settle(j);
      this.T[i] = this.T[j];
    }
    this.settle(i);
    this.phat[i] = this.P[i];
    // The rest is speed, and then warmth.
    const spare = Math.max(work - squeeze + fall, 0), s = Math.min(v, Math.sqrt(2 * spare / m[b]));
    const [ax, ay] = this.#open(b);
    this.vx[b] = ax * s; this.vy[b] = ay * s;
    U[b] += work - squeeze + fall + kin - m[b] * s * s / 2;
    this.settle(b);
  }
  /** Where a jet out of square b would go: away from the liquid behind it. */
  #open(b) {
    const { W, wet } = this;
    if (wet[b + W]) return [0, -1];
    if (wet[b - 1]) return [1, 0];
    if (wet[b + 1]) return [-1, 0];
    return [0, 1];
  }
  /**
   * Sends the gas of square b away and gives the work that takes, p dV. It goes to all of the gas that it is connected with, since
   * sound evens that out within the step, or to the air outside if there is a way.
   */
  clear(b, not) {
    const { Vg, out, W, P } = this, size = this.sizes?.[this.label[b]] ?? 0;
    if (size * this.V > Vg[b] * 1.9) {
      // What it takes to press the whole region into the room that is left, without heat.
      const all = size * this.V, p = P[b] * Math.pow((this.whole?.[this.label[b]] ?? size) / size, 1.4);
      const work = size > 400 ? P[b] * Vg[b] : p * all / 0.4 * (Math.pow(all / (all - Vg[b]), 0.4) - 1);
      if (size >= this.N) { this.count.vent -= work; this.#vent(b, b, 1); }
      else { this.#toPool(b, this.label[b], work); this.sizes[this.label[b]] -= Vg[b] / this.V; }
      this.settle(b);
      return work;
    }
    const inside = [b - W, b - 1, b + 1, b + W].filter((j) => j !== not && !out[j] && Vg[j] > 0 && !(this.wet[j] && Vg[j] < this.V * 0.5));
    if (!inside.length) return null;
    let room = 0, work = 0;
    for (const j of inside) room += Vg[j];
    const r = Math.pow((room + Vg[b]) / room, 0.33) - 1;
    let left = 1;
    for (const j of inside) {
      const part = Vg[j] / room;
      this.#share(b, j, Math.min(part / left, 1));
      left -= part;
      this.settle(j);
      const q = this.#gasHeat(j) * this.T[j] * r;
      this.U[j] += q; work += q;
      this.settle(j);
      this.phat[j] = this.P[j];
    }
    for (const k of this.kinds) this.g[k][b] = 0; // rounding leaves a trace, with no energy to go with it
    this.fog[b] = 0;
    return work;
  }
  #toPool(b, region, work, part = 1, own = false) {
    const pool = (this.pools ??= new Map()).get(region) ?? { g: new Float64Array(K + 1), E: 0, mh: 0, at: b };
    this.pools.set(region, pool);
    const held = this.#held(b), mist = (this.fog[b] - held) * part, E = (this.#gasEnergy(b) - held * (WE + WA * this.T[b])) * part;
    pool.E += E + work; this.U[b] -= E + (own ? work : 0);
    pool.mh += (this.gasMass(b) * part + mist) * ((b / this.W) | 0);
    for (let k = 0; k < K; k++) { const m = this.g[k][b] * part; pool.g[k] += m; this.g[k][b] -= m; }
    pool.g[K] += mist; this.fog[b] = part === 1 ? held : this.fog[b] - mist;
    if (part === 1) for (let k = 0; k < K; k++) this.g[k][b] = 0;
  }
  /** Spreads what was sent away over the squares of its region. */
  #spread() {
    if (!this.pools?.size) return;
    const { N, W, label, Vg, wet, V, g, fog, U, out } = this;
    for (const [region, pool] of this.pools) {
      let room = 0, high = 0;
      const its = (i) => label[i] === region && Vg[i] > 0 && !out[i] && !(wet[i] && Vg[i] < V * 0.5);
      for (let i = 0; i < N; i++) if (its(i)) { room += Vg[i]; high += Vg[i] * ((i / W) | 0); }
      let mass = 0;
      for (const m of pool.g) mass += m;
      let only = -1;
      if (!room) { // the region is gone: into the nearest square of gas, and the flow takes it on from there
        only = this.#nearest(pool.at);
        if (only < 0) { // none anywhere: it waits, under a number that no region ever has
          const key = region < -1 ? region : -2 - pool.at, there = this.pools.get(key);
          if (key === region) continue;
          this.pools.delete(region);
          if (there) { pool.g.forEach((m, k) => { there.g[k] += m; }); there.E += pool.E; there.mh += pool.mh; } else this.pools.set(key, pool);
          continue;
        }
        room = Vg[only]; high = room * ((only / W) | 0);
      }
      const E = pool.E + (mass * high / room - pool.mh) * G * this.dx;
      for (let i = only < 0 ? 0 : only; i < (only < 0 ? N : only + 1); i++) if (only >= 0 || its(i)) {
        const part = Vg[i] / room;
        for (let k = 0; k < K; k++) if (pool.g[k]) g[k][i] += pool.g[k] * part;
        fog[i] += pool.g[K] * part;
        U[i] += E * part;
        this.settle(i);
      }
      this.pools.delete(region);
    }
  }
  /** The square of gas with room for more that is nearest to square b, or −1. */
  #nearest(b) {
    const { N, W, H, Vg, wet, out, V, mat } = this, x = b % W, y = (b / W) | 0;
    let best = -1, near = Infinity;
    for (let r = 0; r < Math.max(W, H) && r * r <= near; r++) for (let q = Math.max(y - r, 0); q <= Math.min(y + r, H - 1); q++) {
      const across = q === y - r || q === y + r ? 1 : 2 * r || 1;
      for (let p = x - r; p <= x + r; p += across) {
        const i = q * W + p, far = (p - x) ** 2 + (q - y) ** 2;
        if (p >= 0 && p < W && far < near && Vg[i] > 0 && !out[i] && !(wet[i] && Vg[i] < V * 0.5) && !POROUS[mat[i]]) { best = i; near = far; }
      }
    }
    return best;
  }
  /** Matter alone, with its energy, from i to the cleared square b. */
  #carryOver(i, b) {
    const { mat, wet, loose, vit, m, U, grain, dir, vx, vy, Vg, stamp } = this;
    mat[b] = mat[i]; wet[b] = wet[i]; loose[b] = loose[i]; vit[b] = vit[i]; m[b] = m[i]; grain[b] = grain[i]; dir[b] = dir[i];
    U[b] = U[i]; this.brew[b] = this.brew[i]; this.left[b] = this.left[i]; this.brew[i] = this.left[i] = 0; this.T[b] = this.T[i]; this.X[b] = this.X[i]; this.cap[b] = this.cap[i]; this.bend[b] = this.bend[i]; this.bend[i] = 0;
    Vg[b] = 0; this.P[b] = this.phat[b] = 0;
    stamp[b] = this.steps;
    mat[i] = wet[i] = loose[i] = vit[i] = 0;
    m[i] = U[i] = vx[i] = vy[i] = 0;
  }
  /** A square of liquid leaves over the edge of a full box, and air comes in where it was. */
  #spill(i) {
    const before = this.squareEnergy(i), it = matter[this.mat[i]];
    if (it.gas !== undefined) this.moles.vent[it.gas] += this.m[i];
    this.lost += this.brew[i]; this.brew[i] = 0;
    this.mat[i] = this.wet[i] = this.loose[i] = this.vit[i] = 0;
    this.m[i] = this.vx[i] = this.vy[i] = 0;
    this.#air(i);
    for (let k = 0; k < K; k++) this.moles.vent[k] -= this.g[k][i];
    this.settle(i);
    this.count.vent += this.squareEnergy(i) - before;
  }
  /** Steam from square i pushes the liquid of square a up to b, and takes its place. Says whether it could. */
  bubble(i, a, b, p) {
    const { m, U, V, W, dx, g } = this, it = matter[this.mat[i]], v = gases[it.gas], T = this.T[i];
    const mass = Math.min(p * V / (v.r * T), 0.9 * m[i]), E = mass * (v.e + v.a * T + v.b * T * T / 2);
    const h = v.e + (v.a + v.r) * T + v.b * T * T / 2; // it needs its latent heat, and that must be there
    if (mass * (h - this.#specific(i)) > 0.2 * this.cap[i] * T) return false;
    const work = this.#lift(a, b, p);
    if (work === null) return false;
    const from = i === a ? b : i;
    m[from] -= mass;
    U[from] -= E + work;
    if (from === b) U[b] -= mass * G * dx * (((b / W) | 0) - ((a / W) | 0)); else U[from] += mass * G * dx * (((a / W) | 0) - ((i / W) | 0));
    this.settle(from); this.settle(b);
    this.vapour += V;
    this.#with(it.gas);
    g[it.gas][a] = mass;
    U[a] = E;
    this.settle(a);
    this.phat[a] = this.P[a];
    return true;
  }
  /** Moves the liquid of square a up to b, against the pressure p, and leaves an empty square. Gives the work that takes, which somebody has to pay, or null if it can't. */
  #lift(a, b, p) {
    const { m, U, V, W, dx, g } = this;
    if (p * V > 0.2 * this.cap[a] * this.T[a]) return null;
    const fall = m[a] * G * dx * (((b / W) | 0) - ((a / W) | 0)), kin = m[a] * (this.vx[a] ** 2 + this.vy[a] ** 2) / 2;
    const size = this.sizes[this.label[b]] ?? 0; // where the liquid goes has to have room for it, or a small bubble would be crushed
    if (!(size > 1.9) || this.P[b] * Math.pow((this.whole[this.label[b]] ?? size) / (size - 1), 1.4) > 1.3 * Math.max(p, this.P[b])) return null;
    const squeeze = this.clear(b, a);
    if (squeeze === null) return null;
    this.#carryOver(a, b);
    this.vx[b] = this.vy[b] = 0;
    U[b] += kin;
    this.label[b] = this.label[a]; this.label[a] = -1;
    this.Vg[a] = V;
    for (let k = 0; k < K; k++) g[k][a] = 0;
    this.fog[a] = 0;
    return squeeze - fall;
  }
  /** The same for a gas that isn't the liquid's own, which comes in afterwards. The liquid pays for the work. */
  make(a, b, p) {
    if (b < 0 || a === b || this.#touches(a)) return false;
    const work = this.#lift(a, b, p);
    if (work === null) return false;
    this.U[b] -= work; this.U[a] = 0;
    this.settle(b);
    return true;
  }

  // --- falling ----------------------------------------------------------------------------------------------------

  swap(i, j) {
    const { U, T, m, fog, Vg, P, cap, bend, X, vx, vy, mat, wet, loose, vit, grain, dir, k, phat, g, present, W, label, brew, left, pore } = this;
    const fall = (((j / W) | 0) - ((i / W) | 0)) * G * this.dx * (m[i] + this.gasMass(i) + fog[i] - m[j] - this.gasMass(j) - fog[j]);
    let a;
    a = U[i]; U[i] = U[j]; U[j] = a;
    a = T[i]; T[i] = T[j]; T[j] = a;
    a = m[i]; m[i] = m[j]; m[j] = a;
    a = fog[i]; fog[i] = fog[j]; fog[j] = a;
    a = brew[i]; brew[i] = brew[j]; brew[j] = a;
    a = left[i]; left[i] = left[j]; left[j] = a;
    a = pore[i]; pore[i] = pore[j]; pore[j] = a;
    a = Vg[i]; Vg[i] = Vg[j]; Vg[j] = a;
    a = P[i]; P[i] = P[j]; P[j] = a;
    a = phat[i]; phat[i] = phat[j]; phat[j] = a;
    a = cap[i]; cap[i] = cap[j]; cap[j] = a;
    a = bend[i]; bend[i] = bend[j]; bend[j] = a;
    a = X[i]; X[i] = X[j]; X[j] = a;
    a = k[i]; k[i] = k[j]; k[j] = a;
    a = vx[i]; vx[i] = vx[j]; vx[j] = a;
    a = vy[i]; vy[i] = vy[j]; vy[j] = a;
    a = mat[i]; mat[i] = mat[j]; mat[j] = a;
    a = wet[i]; wet[i] = wet[j]; wet[j] = a;
    a = loose[i]; loose[i] = loose[j]; loose[j] = a;
    a = vit[i]; vit[i] = vit[j]; vit[j] = a;
    a = grain[i]; grain[i] = grain[j]; grain[j] = a;
    a = dir[i]; dir[i] = dir[j]; dir[j] = a;
    a = label[i]; label[i] = label[j]; label[j] = a; // it still belongs to the same body of gas or liquid
    for (let s = 0; s < K; s++) if (present[s]) { const q = g[s]; a = q[i]; q[i] = q[j]; q[j] = a; }
    U[cap[j] >= cap[i] ? j : i] += fall; // what it falls by warms it, unless its speed takes it up; a wisp of gas that changed places with it couldn't pay
    // The row under a lid that stands between two rows has more or less room for gas. Gas that comes there spreads or closes up by as much,
    // at most half a square, with no work done on anything: U stays, and so the energy count does too.
    if (this.lids.length && this.stretch[i] !== this.stretch[j]) for (const c of [i, j]) if (!mat[c]) { Vg[c] = this.V * (1 + this.stretch[c]); this.settle(c); }
  }
  /** Density of what fills a square, with water's own dependence on temperature. */
  #dense(i) {
    const it = matter[this.mat[i]];
    if (!it) return 0;
    const wet = this.wet[i] && it.liquid, rho = (wet ? it.liquid : it.solid ?? it.liquid).rho;
    // Gebhart & Mollendorf (1977): densest at 4.03 °C.
    if (wet && this.mat[i] === WATER) return rho * (1 - 9.297173e-6 * Math.pow(Math.abs(this.T[i] - 277.18), 1.894816));
    if (wet) return rho * (1 - 1e-3 * (this.T[i] / (it.Tm ?? it.Tb) - 1)); // others: lighter as they warm
    return rho;
  }
  /** Whether what is in i can take the place of what is in j. */
  #yields(j, i) {
    if (this.out[j]) return false;
    const there = this.mat[j];
    if (!there) return true;
    if (!this.loose[j] || !(this.wet[i] || this.wet[j])) return false;
    return this.#dense(j) < 0.999 * this.#dense(i) || (this.wet[j] && this.wet[i] && this.m[j] < 0.5 * this.m[i]);
  }
  #energyOfMotion(i) { return this.m[i] * (this.vx[i] ** 2 + this.vy[i] ** 2) / 2; }
  move(dt) {
    const { W, H, dx, mat, loose, wet, stamp, steps, out, m, vx, vy, U, Vg, V, T } = this, side = steps & 1 ? 1 : -1, most = Math.round(6 / this.scale);
    for (let y = H - 2; y > 0; y--) for (let c = 1; c < W - 1; c++) {
      let i = y * W + (side > 0 ? c : W - 1 - c);
      if (!mat[i] || !loose[i] || stamp[i] === steps || out[i]) continue;
      const it = matter[mat[i]], before = this.#energyOfMotion(i), m0 = m[i];
      stamp[i] = steps;
      this.blow(i, dt);
      const under = i + W, open = !mat[under] && !out[under], falls = open || this.#yields(under, i);
      if (falls || vy[i] < 0) vy[i] += G * dt;
      else if (vy[i] > 0) vy[i] = 0;
      if (falls && !open) vy[i] = Math.min(vy[i], 0.3); // through a liquid
      else if (open && this.sizes?.[this.label[under]] < this.large) vy[i] = Math.min(Math.max(vy[i], 0.6), 1.2); // past a bubble: large ones rise at about 0.7 √(gD), and faster in a crowd
      let n = Math.abs(vy[i]) * dt / dx;
      n = Math.min((n | 0) + (this.random() < n % 1 ? 1 : 0), most);
      const by = vy[i] > 0 ? W : -W;
      let moved = false;
      for (; n > 0; n--) {
        const j = i + by;
        if (!this.#yields(j, i) && !(by < 0 && !mat[j] && !out[j])) { if (by < 0) vy[i] = 0; break; }
        const through = mat[j];
        this.swap(i, j); i = j; moved = true;
        stamp[i] = steps;
        if (through) break;
      }
      // Sideways, by a blast or a jet.
      if (vx[i] !== 0) {
        let k = Math.abs(vx[i]) * dt / dx;
        k = Math.min((k | 0) + (this.random() < k % 1 ? 1 : 0), most);
        const s = vx[i] > 0 ? 1 : -1;
        for (; k > 0; k--) {
          const j = i + s;
          if (mat[j] || out[j]) { vx[i] *= -0.2; break; }
          this.swap(i, j); i = j; moved = true;
          stamp[i] = steps;
        }
        if (mat[i + W] || out[i + W]) vx[i] *= wet[i] ? 0.9 : 0.6; // friction with the ground
        if (Math.abs(vx[i]) < 0.05) vx[i] = 0;
      }
      const gained = this.#energyOfMotion(i) - before;
      if (gained !== 0) U[i] -= gained;
      if (!moved && !falls) i = wet[i] ? this.run(i, it, dt) : this.slide(i, it);
      this.settle(i);
    }
  }
  /** Makes the solid squares that touch in a rectangle one piece, which falls whole and doesn't turn. */
  piece(x0, y0, x1, y1) {
    const its = new Set();
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = this.at(x, y); if (this.mat[i] && !this.wet[i] && !this.out[i]) { this.loose[i] = 0; its.add(i); } }
    this.pieces.push({ its, v: 0, way: 0 });
  }
  /** A piece moves by a square when all that is under it can make way. What it pushes aside goes up past it, column by column. */
  #sink(dt) {
    const { W, mat, wet, out, loose } = this;
    for (const it of this.pieces) {
      for (const i of it.its) if (wet[i] || !mat[i] || loose[i]) it.its.delete(i); // melted off
      if (!it.its.size) continue;
      let free = true, through = 0, foot = 0;
      for (const i of it.its) {
        const j = i + W;
        if (it.its.has(j)) continue;
        foot++;
        if (out[j] || (mat[j] && !wet[j])) { free = false; break; }
        if (mat[j]) { through++; if (this.#dense(j) > this.#dense(i)) { free = false; break; } }
      }
      if (!free) { it.v = 0; it.way = 0; continue; }
      it.v = Math.min(it.v + G * dt, through > foot / 2 ? 0.8 : 6);
      it.way += it.v * dt / this.dx;
      if (it.way < 1) continue;
      it.way = Math.min(it.way - 1, 1);
      const next = new Set();
      for (const i of [...it.its].sort((a, b) => b - a)) { // the lowest first
        this.swap(i, i + W);
        this.settle(i); this.settle(i + W);
        next.add(i + W);
        this.stamp[i] = this.steps;
      }
      it.its = next;
    }
    this.pieces = this.pieces.filter((it) => it.its.size);
  }
  /** The push of a blast on either side, and the drag of a wind. */
  blow(i, dt) {
    const { W, Vg, phat: P, m, area, vx, vy, wet, ux, uy } = this; // the pressure that the flow evens out to, without the ripples of single squares
    const l = i - 1, r = i + 1, a = i - W, b = i + W, gl = Vg[l] > 0, gr = Vg[r] > 0, ga = Vg[a] > 0, gb = Vg[b] > 0;
    if (!(gl || gr || ga || gb)) return;
    const wide = (j) => (this.label[j] < 0 ? this.sizes?.length === 1 : this.sizes?.[this.label[j]] >= this.large); // a small bubble pushes nothing
    // A pressure that differs by more than 3 kPa over a centimetre, thirty times what holds up water, is a blast.
    const px = gl && gr ? P[l] - P[r] : 0, py = ga && gb ? P[a] - P[b] : 0;
    const kick = (v, p) => { const to = Math.max(-6, Math.min(6, v + p * area * dt / m[i])); return Math.max(v - 2, Math.min(v + 2, to)); };
    // What sticks together holds on to its neighbours, lava most of all.
    const least = 3000 * this.scale;
    let hold = least;
    if (wet[i]) {
      const it = this.mat[i], stiff = matter[it].liquid.flow < 0.5;
      for (const j of [l, r, a, b]) if (this.mat[j] === it) { if (stiff) hold = 1e9; else if (wet[j]) hold += least / 2; }
      if (stiff && hold > least && !(Math.abs(px) > hold || Math.abs(py) > hold)) return;
    }
    if (Math.abs(px) > hold && wide(l) && wide(r)) vx[i] = kick(vx[i], px);
    if (Math.abs(py) > hold && wide(a) && wide(b)) vy[i] = kick(vy[i], py);
    // A wind of `fall`, its speed of falling in still air, carries it: 9 m/s for drops of 5 mm of water, more for denser stuff.
    const fall = 9 * Math.sqrt(Math.max(m[i] / this.V / 1000, 0.3));
    if (ga || gb) { const u = (Math.max(ux[a], ux[a + 1]) + Math.min(ux[a], ux[a + 1])) / 2 - vx[i]; if (ga && Math.abs(u) > 1) vx[i] += Math.sign(u) * G * Math.min((u / fall) ** 2, 1.5) * dt; }
    if (gl && gr) { const u = (uy[l] + uy[l + W] + uy[r] + uy[r + W]) / 4 - vy[i]; if (Math.abs(u) > 1) vy[i] += Math.sign(u) * G * Math.min((u / fall) ** 2, 1.5) * dt; }
  }
  /**
   * A heap keeps every slope up to its angle of repose. A grain that stands two or more over the next column drops there. Where a heap
   * keeps only 2 down in 3 along, a surface that falls 3 in 3 columns is too steep as well, and its top grain goes to the third.
   */
  slide(i, it) {
    const { W, N, mat, out } = this, first = this.random() < 0.5 ? 1 : -1;
    for (const s of [first, -first]) {
      const a = i + s, b = a + W;
      if ((mat[a] || out[a]) && !this.#yields(a, i)) continue;
      if (this.#yields(b, i)) {
        if (mat[b] && this.random() > 0.3) return i;
        this.swap(i, a); this.swap(a, b);
        this.stamp[b] = this.steps;
        return b;
      }
      if (!it.solid || it.solid.run === it.solid.rise) continue;
      const c = b + s, d = c + W + s, x = i % W + 3 * s;
      if (x < 1 || x >= W - 1 || d >= N || !this.#yields(c, i) || !this.#yields(d, i) || (mat[d] && this.random() > 0.3)) continue;
      this.swap(i, d);
      this.stamp[d] = this.steps;
      return d;
    }
    return i;
  }
  /** A liquid runs to the nearest edge that it can find, and fills up what isn't full. */
  run(i, it, dt) {
    const { W, mat, out, m, wet, dir, V, vx } = this, flow = it.liquid.flow, d = i + W;
    if (mat[d] === mat[i] && wet[d] && this.pour(i, d, it)) return i;
    if (flow < 1 && this.random() > flow) return i;
    if (dir[i] === 0) dir[i] = this.random() < 0.5 ? 1 : -1;
    for (let turn = 0; turn < 2; turn++) {
      const s = dir[i];
      let at = i, went = 0;
      while (went < 4 / this.scale) {
        const a = at + s;
        if (out[a] || (mat[a] && !(wet[a] && this.#yields(a, at)))) { // `at` is where it is now, and i may hold something else
          if (mat[a] === mat[at] && wet[a] && m[a] + m[at] <= it.liquid.rho * V) { this.merge(at, a); return a; }
          break;
        }
        this.swap(at, a); at = a; went++;
        this.stamp[at] = this.steps;
        if (this.#yields(at + W, at)) { if (mat[at + W] === 0) { this.swap(at, at + W); at += W; this.stamp[at] = this.steps; } return at; }
      }
      if (went) return at;
      dir[i] = -s;
    }
    return i;
  }
  /** Fills up the same liquid below. */
  pour(i, d, it) {
    const { m, U, V, W } = this, room = it.liquid.rho * V - m[d];
    if (room < 1e-3 * it.liquid.rho * V) return false;
    const dm = Math.min(room, m[i]);
    if (dm >= m[i]) { this.merge(i, d); return true; }
    // Gas that is shut in under it, with nowhere to go, comes up instead.
    if (this.Vg[d] > 0 && this.gasMass(d) > 0 && V - (m[i] - dm) / it.liquid.rho < 0.5 * V && ![d - 1, d + 1, d + W].some((j) => this.Vg[j] > 0)) { this.swap(i, d); return true; }
    const q = dm * this.#specific(i), s = this.brew[i] * dm / m[i];
    this.brew[i] -= s; this.brew[d] += s;
    m[i] -= dm; m[d] += dm;
    U[i] -= q; U[d] += q + dm * (G * this.dx + (this.vx[i] ** 2 + this.vy[i] ** 2 - this.vx[d] ** 2 - this.vy[d] ** 2) / 2);
    this.fit(i); this.settle(i); // first the room above, for the gas that has to make way below
    this.fit(d); this.settle(d);
    return true;
  }
  merge(i, d) {
    const { m, U, W } = this, q = m[i] * this.#specific(i), h = ((d / W) | 0) - ((i / W) | 0);
    m[d] += m[i];
    this.brew[d] += this.brew[i]; this.brew[i] = 0;
    U[d] += q + m[i] * G * this.dx * h; U[i] -= q;
    // Momentum is shared, and what that costs in speed is warmth.
    const a = this.m[d] - m[i], KE = m[i] * (this.vx[i] ** 2 + this.vy[i] ** 2) / 2 + a * (this.vx[d] ** 2 + this.vy[d] ** 2) / 2;
    this.vx[d] = (a * this.vx[d] + m[i] * this.vx[i]) / m[d]; this.vy[d] = (a * this.vy[d] + m[i] * this.vy[i]) / m[d];
    U[d] += KE - this.#energyOfMotion(d);
    m[i] = 0; this.vx[i] = this.vy[i] = 0;
    this.mat[i] = this.wet[i] = this.loose[i] = this.vit[i] = 0;
    this.fit(i);
    this.settle(i);
    this.fit(d);
  }

  // --- a lid that slides -------------------------------------------------------------------------------------------

  /**
   * A lid over the squares from x0 up to but not including x1, with its underside on top of row `y`. It weighs as much as makes `load`
   * pascals, on top of the air outside. It carries no heat, and has no friction. So it keeps what is under it at one pressure.
   */
  addLid(x0, x1, y, load, thick = 2) {
    const lid = { x0, x1, y, thick, A: (x1 - x0) * this.area, M: load * (x1 - x0) * this.area / G, load, v: 0, s: 0, bank: 0, touch: false };
    for (let t = 1; t <= thick; t++) for (let x = x0; x < x1; x++) { const i = this.at(x, y - t); this.put(i, LID); }
    this.lids.push(lid);
    return lid;
  }
  addHeater(its, part = 1) { this.heaters.push({ its, part }); }
  /** Another weight on the lid. Lifting it up there took a hand. */
  loadLid(lid, load) {
    const was = this.#lidEnergy(lid);
    this.touched++;
    lid.load = load;
    lid.M = load * lid.A / G;
    this.count.hand += this.#lidEnergy(lid) - was;
  }
  /** How high the lid stands above the floor, m. */
  height(lid) { return (this.h - lid.y + lid.s) * this.dx; }
  #lidEnergy(lid) { return lid.M * (G * this.height(lid) + lid.v * lid.v / 2) + lid.bank; }
  /**
   * M dv/dt = (p below − p above) A − M g. The gas is a stiff spring, so the step takes the force at its end. The lid moves by parts of
   * a square, `s`: the squares under it have so much more room. It goes a whole row further once that is more than half a square.
   * What the gas does on it, −∫p dV without heat, is all that it gets.
   */
  #slideLid(lid, dt) {
    const { W, V, dx, area, mat, wet, out, Vg, P, U, stretch } = this, low = [], high = [];
    if (!(lid.M > 0)) return;
    let F = -lid.M * G, k = 0, room = V, held = false, roof = false;
    for (let x = lid.x0; x < lid.x1; x++) {
      const b = this.at(x, lid.y), a = this.at(x, lid.y - lid.thick - 1);
      low.push(b); high.push(a);
      if (!mat[b] && !out[b]) { F += P[b] * area; k += GAMMA * P[b] * area * area; room = Math.max(room, (this.sizes?.[this.label[b]] ?? 0) * V, (lid.x1 - lid.x0) * V); } else held = true;
      if (out[a] === 2 || out[a] === 1 || (mat[a] && !this.loose[a])) roof = true;
      F -= (out[a] === 1 ? this.outside(a) : out[a] === 2 ? 0 : mat[a] ? this.#above(a) : P[a]) * area;
    }
    let v = (lid.v + F * dt / lid.M) / (1 + k * (lid.x1 - lid.x0) / room * dt * dt / lid.M); // sound crosses all of the gas in a step, so all of it gives
    v = Math.max(-0.4 * dx / dt, Math.min(0.4 * dx / dt, v));
    let ds = v * dt / dx;
    // Its stops: the top of the box, and whatever is not gas under it.
    lid.touch = false;
    if (roof && lid.s + ds > 0) { ds = Math.max(-lid.s, Math.min(ds, 0)); lid.touch = v > 0; }
    const deeper = low.every((b) => !out[b + W] && !mat[b + W]);
    if ((held || !deeper) && ds < 0 && lid.s + ds < -0.45) { ds = Math.min(0, -0.45 - lid.s); lid.touch = true; }
    if (held && ds < 0 && lid.s <= 0) { ds = 0; lid.touch = true; }
    const had = lid.v * lid.v * lid.M / 2;
    let work = -lid.M * G * ds * dx;
    if (lid.touch) v = ds * dx / dt;
    lid.s += ds;
    for (let n = 0; n < low.length; n++) {
      const b = low[n], a = high[n];
      stretch[b] = lid.s;
      if (!mat[b]) {
        const from = Vg[b], to = V * (1 + lid.s), heat = this.#gasHeat(b) * this.T[b];
        if (heat > 0 && to !== from) {
          const g1 = P[b] * from / heat, w = heat * (1 - Math.pow(from / to, g1)) ;
          U[b] -= w; work += w;
        }
        Vg[b] = to;
        this.settle(b);
      }
      // The gas above is pushed out of the way row by row. Until then the lid keeps what that will take.
      const p = out[a] === 1 ? this.outside(a) : out[a] === 2 ? 0 : mat[a] ? this.#above(a) : P[a];
      work -= p * area * ds * dx; lid.bank += p * area * ds * dx;
    }
    const now = Math.min(v * v * lid.M / 2, Math.max(had + work, 0));
    lid.v = Math.sign(v) * Math.sqrt(2 * now / lid.M);
    this.#warmUnder(low, high, had + work - now); // what a step that is too long for the spring loses
    if (lid.s > 0.5) this.#lidUp(lid, low, high);
    else if (lid.s < -0.5) this.#lidDown(lid, low, high);
  }
  #warmUnder(low, high, q) {
    if (q === 0) return;
    let all = 0;
    const its = [...low, ...high].filter((i) => !this.out[i] && this.Vg[i] > 0 && this.cap[i] > 0);
    for (const i of its) all += this.cap[i];
    if (!(all > 0)) { this.count.drift += q; this.count.hand -= q; return; }
    for (const i of its) { this.U[i] += q * this.cap[i] / all; this.settle(i); }
  }
  /** Pressure of the gas over a heap that lies on a lid, and of the heap. */
  #above(a) {
    let load = 0;
    while (this.mat[a] && !this.out[a]) { load += this.m[a]; a -= this.W; }
    return (this.out[a] === 2 ? 0 : this.out[a] ? this.outside(a) : this.P[a]) + load * G / this.area;
  }
  #lidUp(lid, low, high) {
    const { W, V, dx, mat, m, out, Vg, stretch } = this;
    // Room above, over what lies on it.
    const tops = high.map((a) => { while (mat[a] && !out[a] && this.loose[a]) a -= W; return mat[a] || out[a] ? -1 : a; });
    if (tops.includes(-1)) { lid.s = 0.5; lid.v = Math.min(lid.v, 0); for (const b of low) stretch[b] = 0.5; return; }
    for (let n = 0; n < high.length; n++) {
      const work = this.clear(tops[n], -1);
      if (work !== null) lid.bank -= work;
      else { const near = low[n]; if (Vg[near] > 0) { this.#share(tops[n], near, 1); this.settle(near); } }
      for (let c = tops[n]; c < high[n]; c += W) { lid.bank -= m[c + W] * G * dx; this.#carryOver(c + W, c); this.settle(c); }
      mat[high[n]] = LID; Vg[high[n]] = 0; this.settle(high[n]); // at once, so that no gas is sent there from the next one
    }
    lid.y--; lid.s -= 1;
    for (let n = 0; n < high.length; n++) {
      const b = low[n], fresh = b - W;
      this.#free(fresh, V * (1 + lid.s));
      stretch[b] = 0; stretch[fresh] = lid.s;
      if (!mat[b]) { const part = (1 + lid.s) / (2 + lid.s); this.#share(b, fresh, part); Vg[b] = V; this.settle(b); this.settle(fresh); }
    }
    this.#fillFresh(low.map((b) => b - W));
  }
  #lidDown(lid, low, high) {
    const { W, V, mat, Vg, stretch } = this;
    lid.y++; lid.s += 1;
    for (let n = 0; n < low.length; n++) {
      const b = low[n], next = b + W;
      this.#share(b, next, 1);
      for (let k = 0; k < K; k++) this.g[k][b] = 0;
      this.fog[b] = 0;
      stretch[b] = 0; stretch[next] = lid.s;
      Vg[next] = V * (1 + lid.s);
      mat[b] = LID; Vg[b] = 0;
      this.settle(b); this.settle(next);
      const a = high[n], fresh = a + W;
      this.#free(fresh, V);
      // The gas above follows, and gives back what it does on the way.
      if (this.out[a]) { const was = this.squareEnergy(fresh); this.#air(fresh); this.settle(fresh); this.count.vent += this.squareEnergy(fresh) - was; const w = this.P[fresh] * V; this.count.vent += w; lid.bank += w; for (let k = 0; k < K; k++) this.moles.vent[k] -= this.g[k][fresh]; }
      else if (Vg[a] > 0) {
        const heat = this.#gasHeat(a) * this.T[a], w = heat * (1 - Math.pow(Vg[a] / (Vg[a] + V), 0.4));
        this.U[a] -= w; lid.bank += w; this.settle(a);
        this.#share(a, fresh, V / (Vg[a] + V)); this.settle(a); this.settle(fresh);
      }
    }
    this.#fillFresh(high.map((a) => a + W));
  }
  #free(i, room) { // an empty square
    this.mat[i] = this.wet[i] = this.loose[i] = this.vit[i] = 0;
    this.m[i] = this.U[i] = this.vx[i] = this.vy[i] = this.brew[i] = this.left[i] = 0;
    for (let k = 0; k < K; k++) this.g[k][i] = 0;
    this.fog[i] = 0;
    this.Vg[i] = room;
    this.phat[i] = 0;
    this.settle(i);
  }
  #fillFresh(its) { // gas from the side for those that have none, with something lying below
    for (const back of [false, true]) for (const i of back ? its.reverse() : its) {
      if (!(this.Vg[i] > 0) || this.gasMass(i) > 0) { this.phat[i] = this.P[i]; continue; }
      const j = back ? i + 1 : i - 1;
      if (this.Vg[j] > 0 && this.gasMass(j) > 0 && !this.out[j]) { this.#share(j, i, this.Vg[i] / (this.Vg[i] + this.Vg[j])); this.settle(j); this.settle(i); }
      this.phat[i] = this.P[i];
    }
  }

  /** What the edge of the box is: "open" to the air, "closed", which lets nothing through, or "bath", which is closed and kept at T0. */
  walls(kind = this.bath ? "bath" : this.open ? "open" : "closed") {
    this.touched++;
    this.open = kind === "open";
    this.bath = kind === "bath" ? this.T0 : null;
    for (let i = 0; i < this.N; i++) if (this.out[i] && i < this.N - this.W) {
      this.out[i] = this.open ? 1 : 2;
      this.mat[i] = this.open ? 0 : WALL;
      if (this.open) this.#air(i);
      else { for (let k = 0; k < K; k++) this.g[k][i] = 0; this.fog[i] = this.U[i] = this.cap[i] = this.P[i] = this.phat[i] = this.Vg[i] = 0; }
    }
    return kind;
  }

  // --- glass under pressure ---------------------------------------------------------------------------------------

  /** Glass gives way where the pressures on its two sides differ by more than it can bear, and then all of the piece goes. */
  #strain() {
    const { N, W, mat, loose, out, Vg, P } = this, small = (i) => this.label[i] >= 0 && this.sizes[this.label[i]] < 6; // a bubble that has just formed rings, and is no load
    for (let i = 0; i < N; i++) {
      if (mat[i] !== GLASS || loose[i] || out[i]) continue;
      for (const by of [1, W]) {
        let a = i - by, b = i, thick = 0;
        if (mat[a] === GLASS) continue; // counted from its first square
        while (mat[b] === GLASS && !loose[b] && thick < 6 / this.scale) { b += by; thick++; }
        if (!(Vg[a] > 0 && Vg[b] > 0) || small(a) || small(b)) continue;
        const strain = Math.abs(P[a] - P[b]);
        if (strain > matter[GLASS].brittle * this.burstAt * thick * this.scale) return this.#shatter(i, strain);
      }
    }
  }
  #shatter(i, strain) {
    const { mat, loose, W, queue } = this;
    let head = 0, tail = 0;
    queue[tail++] = i; mat[i] = SHARDS;
    while (head < tail) {
      const a = queue[head++];
      loose[a] = 1; this.wet[a] = 0;
      for (const b of [a - 1, a + 1, a - W, a + W]) if (mat[b] === GLASS && !loose[b] && !this.out[b]) { mat[b] = SHARDS; queue[tail++] = b; }
    }
    this.events.push({ kind: "burst", at: i, strain });
  }
}
