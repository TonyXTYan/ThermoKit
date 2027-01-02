// Paths of a fixed amount of monatomic gas. All are reversible and quasistatic but
// two: a load that changes at once, and walls that leak heat while time passes.
// Q enters the gas and W is done by the gas. 1 kPa·L = 1 (N/m)·m² = 1 J.
// The molar gas constant R = N_A k_B in J/(mol K), from the defining SI constants
// https://www.bipm.org/en/measurement-units/si-defining-constants
export const R = 6.02214076e23 * 1.380649e-23;

// Illustrative defaults for the single gas phase. If X denotes L in 3D or
// m² in 2D, a has units J X/mol² and b has units X/mol.
export const defaultInteractions = Object.freeze({ a: 900, b: 0.8 });

function positive(value, name) {
  if (!(Number.isFinite(value) && value > 0)) throw new RangeError(name + " must be positive and finite");
  return value;
}

function interactions(parameters) {
  if (!parameters || typeof parameters !== "object") throw new RangeError("Expected gas parameters");
  const { a = defaultInteractions.a, b = defaultInteractions.b } = parameters;
  if (!Number.isFinite(a) || a < 0 || !Number.isFinite(b) || b < 0) {
    throw new RangeError("Gas parameters must be non-negative and finite");
  }
  return { a, b };
}

/** Expanding 1/(1 − bρ) through (bρ)² for molar density ρ = n/V gives
 * P/(ρRT) = 1 + B₂(T)ρ + B₃ρ², including the attraction −aρ² in P. */
export function virialCoefficients(gas) {
  const { a, b } = interactions(gas);
  return { B2: b - a / (R * positive(gas.T, "Temperature")), B3: b ** 2 };
}

/** Signed contributions to pressure at the current temperature and density. */
export function corrections(gas) {
  const { n, T, V, model = "ideal" } = gas;
  const ideal = n * R * T / V;
  if (model === "ideal") return { ideal, excluded: 0, attraction: 0, third: 0 };
  if (model !== "vdw" && model !== "virial") throw new RangeError("Unknown gas model " + model);
  const { a, b } = interactions(gas);
  const rho = n / V, packing = b * rho;
  if (packing >= 1) throw new RangeError("Molar size must exceed the excluded size");
  const attraction = a === 0 ? 0 : -a * rho ** 2;
  const excluded = ideal * packing;
  return model === "vdw"
    ? { ideal, excluded: excluded / (1 - packing), attraction, third: 0 }
    : { ideal, excluded, attraction, third: excluded * packing };
}

/** Equilibrium at amount n (mol) and absolute T (K). In 3D, V is volume (L)
 * and P is pressure (kPa). In 2D, V holds area (m²) and P is force per unit
 * length (N/m). Each translational dimension contributes nRT/2 to U.
 * Integrating (∂U/∂V) at fixed T = T(∂P/∂T) at fixed V − P gives −an²/V. */
export function state(n, T, V, dim = 3, model = "ideal", parameters = defaultInteractions) {
  if (dim !== 2 && dim !== 3) throw new RangeError("Gas dimension must be 2 or 3");
  positive(n, "Amount");
  positive(T, "Temperature");
  positive(V, dim === 2 ? "Area" : "Volume");
  const { a, b } = model === "ideal" ? { a: 0, b: 0 } : interactions(parameters);
  const { ideal, excluded, attraction, third } = corrections({ n, T, V, model, a, b });
  const P = positive(ideal + excluded + attraction + third, "Pressure");
  const U = (dim / 2) * (n * R * T) + attraction * V;
  if (!Number.isFinite(U)) throw new RangeError("Energy out of range");
  return { n, T, V, P, dim, model, a, b, U };
}

// Keep interactions and amount fixed during every leg of the experiment.
const sameGas = (s, T, V) => state(s.n, T, V, s.dim, s.model, s);

function logRatio(from, to) {
  const change = (to - from) / from;
  return Math.abs(change) < 0.5 ? Math.log1p(change) : Math.log(to / from);
}

// Integral of (∂P/∂T) dV / (nR) from the starting size to x. The attraction
// is independent of T so contributes to energy but drops out of entropy.
function expansion({ n, V, model, b }, x) {
  if (model === "vdw") return logRatio(V - n * b, x - n * b);
  const ideal = logRatio(V, x);
  if (model === "ideal") return ideal;
  const change = (b * n / V) * ((x - V) / x);
  return ideal + change * (1 + b * n * (1 / V + 1 / x) / 2);
}

/** Entropy change in J/K along a path of a fixed sample. */
export function entropyChange(start, end) {
  if (start.n !== end.n || start.dim !== end.dim || start.model !== end.model ||
      start.a !== end.a || start.b !== end.b) {
    throw new RangeError("Entropy change requires the same gas sample");
  }
  return start.n * R * (start.dim / 2 * logRatio(start.T, end.T) + expansion(start, end.V));
}

function energyChange(start, end) {
  const { dim, n, T, V, a } = start;
  const kinetic = (dim / 2) * n * R * (end.T - T);
  return a === 0 ? kinetic : kinetic + a * n ** 2 / V * ((end.V - V) / end.V);
}

// What ∂P/∂T is at this size. The thermal pressure of each model is linear in T.
function thermalSlope(s, V) {
  const { ideal, excluded, third } = corrections({ ...s, T: 1, V });
  return ideal + excluded + third;
}

/** An insulated piston whose load changes all at once. The gas pushes against the new
 * load the whole way to V, where it settles with its own pressure equal to that load.
 * ΔU = −P ΔV and P = P(T, V) at the end are both linear in the last T. Return that T
 * and the load. Compressed this way, no load is large enough to go below the size
 * where the denominator vanishes: 2/5 of the first volume for an ideal gas in 3D. */
export function suddenEnd(start, V) {
  const { n, T, V: size, dim, model, a } = start;
  const c = dim / 2 * n * R, pull = model === "ideal" ? 0 : a * n ** 2, by = V - size;
  const slope = thermalSlope(start, V), held = c + slope * by;
  if (!(held > 0)) throw new RangeError("No load presses the gas this far at once");
  const last = (c * T - pull * by / (size * V) + pull / V ** 2 * by) / held;
  return { T: last, load: slope * last - pull / V ** 2 };
}

// (1 − e^(−x))/x and (1 − that)/x, without loss near x = 0.
const shrink = x => x === 0 ? 1 : -Math.expm1(-x) / x;
function settle(x) {
  if (Math.abs(x) > 0.3) return (1 - shrink(x)) / x;
  let term = 0.5, sum = term;
  for (let k = 3; k < 20; k++) sum += term *= -x / k;
  return sum;
}

/** Walls that conduct `conductance` W/K to a room at `room` K, while the piston goes to V
 * in `seconds`. It moves so that the entropy which expansion alone would give the gas
 * grows evenly in time: an ideal gas grows by the same factor each second. With a
 * constant heat capacity c, c dT/dt = −(expansion rate) T + conductance (room − T)
 * then has an exact solution. Return the last temperature and the heat into the gas. */
export function leakyEnd(start, V, { seconds, conductance, room }) {
  const c = start.dim / 2 * start.n * R;
  if (!(seconds >= 0 && conductance >= 0) || !Number.isFinite(seconds * conductance)) throw new RangeError("Time and conductance must be zero or more");
  const pull = seconds * conductance / c, x = start.n * R * expansion(start, V) / c + pull;
  const warm = pull * positive(room, "Room temperature");
  const mean = start.T * shrink(x) + warm * settle(x);
  return { T: start.T * Math.exp(-x) + warm * shrink(x), Q: c * (warm - pull * mean) };
}

// Integrate W = ∫ P dV, then use ΔU = Q − W. For an adiabat Q is zero by definition.
function work(a, b, kind, leg) {
  switch (kind) {
    case "isochoric": return 0;
    case "isobaric": return a.P * (b.V - a.V);
    case "sudden": return -energyChange(a, b);
    case "leaky": return leakyEnd(a, b.V, leg).Q - energyChange(a, b);
    case "adiabatic": return -energyChange(a, b);
    case "isothermal": return a.T * entropyChange(a, b) - energyChange(a, b);
    default: throw new RangeError("Unknown process " + kind);
  }
}

// Accumulate from a common starting state to avoid drift in the internal energy.
function advance(initial, from, to, kind, leg) {
  const W = from.W + work(from, to, kind, leg);
  const dU = energyChange(initial, to);
  const Q = kind === "adiabatic" || kind === "sudden" ? from.Q : W + dU;
  if (!Number.isFinite(W) || !Number.isFinite(Q)) throw new RangeError("Energy transfer out of range");
  return { ...to, Q, W, dU };
}

// At fixed size thermal pressure is linear in T. Evaluate its slope at 1 K.
function atPressure(start, P, V) {
  const { ideal, excluded, attraction, third } = corrections({ ...start, T: 1, V });
  return sameGas(start, (P - attraction) / (ideal + excluded + third), V);
}

function endpoint(start, kind, x, leg) {
  const { T, V, dim } = start;
  if (kind === "isochoric") return sameGas(start, x, V);
  positive(x, dim === 2 ? "Area" : "Volume");
  if (kind === "isobaric") return x === V ? start : atPressure(start, start.P, x);
  if (kind === "adiabatic") return sameGas(start, T * Math.exp(-2 * expansion(start, x) / dim), x);
  if (kind === "isothermal") return sameGas(start, T, x);
  if (kind === "sudden") return sameGas(start, suddenEnd(start, x).T, x);
  if (kind === "leaky") return sameGas(start, leakyEnd(start, x, leg).T, x);
  throw new RangeError("Unknown process " + kind);
}

const origin = (s) => ({ ...sameGas(s, s.T, s.V), Q: 0, W: 0, dU: 0 });

/** Take one leg to x (L in 3D, m² in 2D), or to temperature x in kelvin for an
 * isochoric leg. The returned Q, W and dU refer to this leg alone. */
export function process(start, kind, x, leg) {
  const a = origin(start);
  return advance(a, a, endpoint(a, kind, x, leg), kind, leg);
}

// The size at which the expansion integral from `start` has a given value. Newton's
// method begins on the side from which it cannot overshoot, since the integral is concave.
function expandedTo(start, value) {
  const { n, V, model, b } = start;
  const free = model === "ideal" || (model === "virial" && value < 0) ? 0 : n * b;
  let x = free + (V - free) * Math.exp(value);
  if (model === "virial") for (let i = 0; i < 40; i++) {
    const step = (value - expansion(start, x)) * n * R / thermalSlope(start, x);
    x += step;
    if (Math.abs(step) <= 1e-15 * x) break;
  }
  return x;
}

// A moment within a leg. Most legs are processes cut short. Progress is linear in size or
// temperature, and between leaking walls in time.
function within(from, to, kind, f, leg) {
  if (kind === "leaky") {
    const now = { ...leg, seconds: leg.seconds * f };
    return [endpoint(from, kind, from.V === to.V ? from.V : expandedTo(from, expansion(from, to.V) * f), now), now];
  }
  const field = kind === "isochoric" ? "T" : "V", x = from[field] + (to[field] - from[field]) * f;
  if (kind !== "sudden") return [endpoint(from, kind, x, leg), leg];
  // Not in equilibrium: T is what the energy would give a gas at rest, and P is the load.
  const { dim, n, T, V, a, model } = from, { load } = suddenEnd(from, to.V);
  const pull = model === "ideal" ? 0 : a * n ** 2 * (x - V) / (V * x);
  const state = sameGas(from, T - (load * (x - V) + pull) / (dim / 2 * n * R), x);
  return [{ ...state, P: load, unsettled: true }, leg];
}

// Prescribe the exact corners so that a closed cycle returns to its initial state.
// The parameter t counts legs, with linear progress in V (T at constant V, and time
// between leaking walls).
function route(corners, kinds, legs = []) {
  const states = [origin(corners[0])];
  for (const [i, kind] of kinds.entries()) {
    states.push(advance(states[0], states[i], corners[i + 1], kind, legs[i]));
  }
  function at(t) {
    if (!Number.isFinite(t) || t < 0 || t > kinds.length) throw new RangeError("Position outside the path");
    if (Number.isInteger(t)) return states[t];
    const i = Math.floor(t);
    const from = states[i], [now, leg] = within(from, states[i + 1], kinds[i], t - i, legs[i]);
    return advance(states[0], from, now, kinds[i], leg);
  }
  const { Q, W, dU } = states[kinds.length];
  return { states, kinds, legs, at, Q, W, dU };
}

/** Two routes to (pFactor P, vFactor V), at fixed V first and then at
 * fixed pressure first. states[i] and at(t) include cumulative Q, W and dU. */
export function paths(start, pFactor, vFactor) {
  const a = origin(start);
  const P = a.P * positive(pFactor, "Pressure factor");
  const V = a.V * positive(vFactor, "Expansion factor");
  const b = atPressure(a, P, a.V);
  const c = atPressure(a, a.P, V);
  const end = atPressure(a, P, V);
  return [
    route([a, b, end], ["isochoric", "isobaric"]),
    route([a, c, end], ["isobaric", "isochoric"]),
  ];
}

/** Any steps one after another from a start, each [kind, x, leg] as process() takes
 * them. states[i] and at(t) include cumulative Q, W and dU, as for paths(). */
export function trail(start, steps) {
  const corners = [origin(start)];
  for (const [kind, x, leg] of steps) corners.push(endpoint(corners.at(-1), kind, x, leg));
  return route(corners, steps.map(([kind]) => kind), steps.map(([, , leg]) => leg));
}

/** Whether the pressure of this state falls as it expands at constant T. RTv > 2a is
 * enough for both interacting gases, whatever b is. An ideal gas always passes. */
export const stable = ({ n, T, V, a }) => R * T * V > 2 * a * n;

// Find the point on the cold isotherm with the same entropy as hot.
// For the virial polynomial the expansion integral is strictly increasing
// and exceeds ln(V/Vhot), so the ideal gas provides an upper bound.
function coldCorner(hot, T) {
  const { n, V, dim, model, b } = hot;
  const ratio = (hot.T / T) ** (dim / 2);
  let x = V * ratio;
  if (model === "vdw") x = n * b + (V - n * b) * ratio;
  if (model === "virial" && b > 0) {
    const target = dim / 2 * logRatio(T, hot.T);
    let lo = V, hi = x;
    for (let i = 0; i < 60; i++) {
      x = lo + (hi - lo) / 2;
      if (x === lo || x === hi) break;
      if (expansion(hot, x) < target) lo = x;
      else hi = x;
    }
  }
  return sameGas(hot, T, x);
}

/** A reversible Carnot cycle starting at (hot, V0). The ratio specifies
 * expansion on the hot isotherm only. Reversing exchanges work
 * output for work input. Qhot and Qcold are signed heats entering the gas.
 * The efficiency and both coefficients of performance describe the reservoir
 * pair, independent of which direction is being displayed. */
export function carnot(n, hot, cold, ratio, V0 = 10, reverse = false, dim = 3, model = "ideal", parameters) {
  const a = state(n, hot, V0, dim, model, parameters);
  if (positive(cold, "Cold temperature") >= hot) throw new RangeError("Cold temperature must be below hot");
  if (positive(ratio, "Expansion ratio") <= 1) throw new RangeError("Expansion ratio must exceed one");
  const b = sameGas(a, hot, V0 * ratio);
  const d = coldCorner(a, cold);
  const c = coldCorner(b, cold);
  const corners = [a, b, c, d, a];
  const kinds = ["isothermal", "adiabatic", "isothermal", "adiabatic"];
  const path = reverse ? route(corners.reverse(), kinds.reverse()) : route(corners, kinds);

  // The isotherms transfer opposite entropies. Compute W from ΔT
  // directly to avoid subtracting two large, nearly equal reservoir heats.
  const entropy = (reverse ? -1 : 1) * entropyChange(a, b);
  const gap = hot - cold;
  const W = entropy * gap;
  Object.assign(path.states[4], { Q: W, W });
  return {
    ...path, W, Q: W, Qhot: entropy * hot, Qcold: -entropy * cold,
    efficiency: gap / hot, copCooling: cold / gap, copHeating: hot / gap,
  };
}
