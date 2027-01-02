import { water, r134a } from "./fluid-data.js";

// Fixed-mass basis of 1 kg through steady-flow components. T in kelvin,
// P in kPa, v in m³/kg, h, Q, W in kJ/kg and s in kJ/(kg K).
// Q is heat into the stream and W is shaft work out, both cumulative.
// Pressure losses and changes in kinetic and gravitational energy are omitted.
const mix = (a, b, fraction) => a + (b - a) * fraction;
function check(label, value, min, max) {
  if (!Number.isFinite(value) || value < min || value > max) throw new RangeError(label + " out of range");
}

// Four-point Lagrange interpolation on regular saturation temperature grids.
function row(rows, index) {
  if (Number.isInteger(index)) return rows[index];
  const i = Math.max(0, Math.min(rows.length - 4, Math.floor(index) - 1));
  const x = index - i;
  const a = -(x - 1) * (x - 2) * (x - 3) / 6, b = x * (x - 2) * (x - 3) / 2;
  const c = -x * (x - 1) * (x - 3) / 2, d = x * (x - 1) * (x - 2) / 6;
  return rows[i].map((v, j) => a * v + b * rows[i + 1][j] + c * rows[i + 2][j] + d * rows[i + 3][j]);
}

function saturation(data, celsius) {
  const index = (celsius - data.start) / data.step;
  const line = row(data.sat, index);
  const [P, hf, sf, vf, slope, compressibility] = line;
  const T = celsius + 273.15, hg = line.at(-2), vg = line.at(-1);
  // The two phases have equal Gibbs free energy, hence hfg = T sfg.
  const sg = sf + (hg - hf) / T;
  return { data, index, T, P, hf, sf, vf, slope, compressibility, hg, sg, vg };
}

function dome(data) {
  const points = data.sat.map((_, i) => {
    const { T, P, hf, sf, hg, sg, vf, vg } = saturation(data, data.start + i * data.step);
    return [T, P, hf, sf, hg, sg, vf, vg];
  }).concat(data.top);
  // The table has no volume for its last points near the critical one.
  return points.map(([T, P, h, s, , , v]) => ({ T, P, h, s, v }))
    .concat(points.slice(0, -1).reverse().map(([T, P, , , h, s, , v]) => ({ T, P, h, s, v })));
}
const steamDome = dome(water), refrigerantDome = dome(r134a);

function wet(sat, quality) {
  const { T, P, hf, sf, vf, hg, sg, vg, data } = sat;
  const phase = quality === 0 ? "Liquid" : quality === 1 ? (data === water ? "Steam" : "Vapour")
    : data === water ? "Wet steam" : "Mixture";
  return { T, P, quality, phase, h: mix(hf, hg, quality), s: mix(sf, sg, quality), v: mix(vf, vg, quality) };
}

// A superheated state may be specified by temperature (boiler), entropy
// (ideal compressor/turbine) or enthalpy (actual outlet). Each column is
// monotone. Invert the same cubic in temperature for h and s, so adjacent
// legs join continuously. The saturated endpoint is at zero excess.
function vapour(sat, column, target) {
  const { data, P, T, hg, sg, vg, index } = sat;
  const values = row(data.excess, index / 2);
  const grid = [0, ...data.over];
  const read = (i, col) => col === 0 ? grid[i] : i === 0 ? (col === 3 ? 1 : 0) : values[3 * (i - 1) + col - 1];
  let hi = 1;
  while (hi < grid.length - 1 && read(hi, column) < target) hi++;
  const lo = Math.max(0, Math.min(grid.length - 4, hi - 2));
  // Newton divided differences in superheat above saturation.
  const [x0, x1, x2, x3] = grid.slice(lo, lo + 4);
  function cubic(col) {
    const a = read(lo, col), b = read(lo + 1, col), c = read(lo + 2, col), d = read(lo + 3, col);
    const ab = (b - a) / (x1 - x0), bc = (c - b) / (x2 - x1), cd = (d - c) / (x3 - x2);
    const abc = (bc - ab) / (x2 - x0), bcd = (cd - bc) / (x3 - x1), abcd = (bcd - abc) / (x3 - x0);
    return x => a + (x - x0) * (ab + (x - x1) * (abc + (x - x2) * abcd));
  }
  const h = cubic(1), s = cubic(2), v = cubic(3);
  let delta = target;
  if (column) {
    let lower = grid[hi - 1], upper = grid[hi];
    const value = column === 1 ? h : s;
    for (let i = 0; i < 40; i++) {
      delta = (lower + upper) / 2;
      if (value(delta) > target) upper = delta;
      else lower = delta;
    }
  }
  return { T: T + delta, P, h: hg + h(delta), s: sg + s(delta), v: vg * v(delta),
    quality: null, phase: data === water ? "Steam" : "Vapour" };
}

const atH = (sat, h) => h > sat.hg ? vapour(sat, 1, h - sat.hg) : wet(sat, (h - sat.hf) / (sat.hg - sat.hf));
const atS = (sat, s) => s > sat.sg ? vapour(sat, 2, s - sat.sg) : wet(sat, (s - sat.sf) / (sat.sg - sat.sf));

// At fixed entropy, dh = v dp. Retain the first pressure correction in
// v and T for liquid water using the derivatives at saturation.
function compressed(sat, P) {
  const dp = P - sat.P, correction = sat.compressibility * dp;
  return { P, T: sat.T + dp * sat.slope, s: sat.sf, v: sat.vf * (1 - correction),
    h: sat.hf + sat.vf * dp * (1 - correction / 2), quality: null, phase: "Liquid" };
}

function cycle(kinds, corners, legs, details) {
  const states = [{ ...corners[0], Q: 0, W: 0 }];
  function track(i, state) {
    const from = states[i], dh = state.h - from.h;
    // Adiabatic machines transfer shaft work. Heat exchangers do no
    // shaft work. The throttle is both adiabatic and isenthalpic.
    if (kinds[i] === "valve") return { ...state, Q: from.Q, W: from.W };
    if (["pump", "turbine", "compressor"].includes(kinds[i])) return { ...state, Q: from.Q, W: from.W - dh };
    return { ...state, Q: from.Q + dh, W: from.W };
  }
  for (let i = 0; i < 4; i++) states.push(track(i, corners[(i + 1) % 4]));
  function at(t) {
    check("Position", t, 0, 4);
    const i = Math.floor(t);
    return Number.isInteger(t) ? states[i] : track(i, legs[i](t - i));
  }
  const { Q, W } = states[4];
  return { states, kinds, at, Q, W, ...details };
}

export function rankine({ boiler = 250, condenser = 40, superheat = 100, turbine = 85 } = {}) {
  check("Boiler", boiler, 160, 300);
  check("Condenser", condenser, 30, 60);
  check("Superheat", superheat, 0, 200);
  check("Turbine efficiency", turbine, 70, 100);
  const low = saturation(water, condenser), high = saturation(water, boiler);
  const a = wet(low, 0), b = compressed(low, high.P);
  const c = superheat ? vapour(high, 0, superheat) : wet(high, 1);
  function expansion(sat) {
    const ideal = atS(sat, c.s);
    if (turbine === 100) return ideal;
    return atH(sat, c.h - turbine / 100 * (c.h - ideal.h));
  }
  const d = expansion(low);
  const heat = c.h - b.h, rejected = d.h - a.h;
  const legs = [
    x => compressed(low, mix(low.P, high.P, x)),
    x => {
      const h = mix(b.h, c.h, x);
      if (h >= high.hf) return atH(high, h);
      // Parameterise the subcooled section by the saturated liquid with
      // the same entropy. The endpoint reaches the bubble line exactly.
      const temp = mix(condenser, boiler, (h - b.h) / (high.hf - b.h));
      return compressed(saturation(water, temp), high.P);
    },
    x => expansion(saturation(water, mix(boiler, condenser, x))),
    x => atH(low, mix(d.h, a.h, x)),
  ];
  return cycle(["pump", "boiler", "turbine", "condenser"], [a, b, c, d], legs,
    { cycle: "rankine", dome: steamDome, heat, rejected, efficiency: 1 - rejected / heat });
}

export function refrigeration({ evaporator = -10, condenser = 40, compressor = 80 } = {}) {
  check("Evaporator", evaporator, -30, 10);
  check("Condenser", condenser, 25, 55);
  check("Compressor efficiency", compressor, 60, 100);
  const low = saturation(r134a, evaporator), high = saturation(r134a, condenser);
  const a = wet(low, 1);
  function compression(sat) {
    const ideal = atS(sat, a.s);
    if (compressor === 100) return ideal;
    return atH(sat, a.h + (ideal.h - a.h) / (compressor / 100));
  }
  const b = compression(high), c = wet(high, 0), d = atH(low, c.h);
  const heat = a.h - d.h, rejected = b.h - c.h;
  const legs = [
    x => compression(saturation(r134a, mix(evaporator, condenser, x))),
    x => atH(high, mix(b.h, c.h, x)),
    x => atH(saturation(r134a, mix(condenser, evaporator, x)), c.h),
    x => atH(low, mix(d.h, a.h, x)),
  ];
  return cycle(["compressor", "condenser", "valve", "evaporator"], [a, b, c, d], legs,
    { cycle: "refrigeration", dome: refrigerantDome, heat, rejected, cop: heat / (b.h - a.h) });
}
