// Reversible, quasistatic paths of a fixed amount of monatomic gas.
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

// Integrate W = ∫ P dV, then use ΔU = Q − W. For an adiabat Q is zero by definition.
function work(a, b, kind) {
  switch (kind) {
    case "isochoric": return 0;
    case "isobaric": return a.P * (b.V - a.V);
    case "adiabatic": return -energyChange(a, b);
    case "isothermal": return a.T * entropyChange(a, b) - energyChange(a, b);
    default: throw new RangeError("Unknown process " + kind);
  }
}

// Accumulate from a common starting state to avoid drift in the internal energy.
function advance(initial, from, to, kind) {
  const W = from.W + work(from, to, kind);
  const dU = energyChange(initial, to);
  const Q = kind === "adiabatic" ? from.Q : W + dU;
  if (!Number.isFinite(W) || !Number.isFinite(Q)) throw new RangeError("Energy transfer out of range");
  return { ...to, Q, W, dU };
}

// At fixed size thermal pressure is linear in T. Evaluate its slope at 1 K.
function atPressure(start, P, V) {
  const { ideal, excluded, attraction, third } = corrections({ ...start, T: 1, V });
  return sameGas(start, (P - attraction) / (ideal + excluded + third), V);
}

function endpoint(start, kind, x) {
  const { T, V, dim } = start;
  if (kind === "isochoric") return sameGas(start, x, V);
  positive(x, dim === 2 ? "Area" : "Volume");
  if (kind === "isobaric") return x === V ? start : atPressure(start, start.P, x);
  if (kind === "adiabatic") return sameGas(start, T * Math.exp(-2 * expansion(start, x) / dim), x);
  if (kind === "isothermal") return sameGas(start, T, x);
  throw new RangeError("Unknown process " + kind);
}

const origin = (s) => ({ ...sameGas(s, s.T, s.V), Q: 0, W: 0, dU: 0 });

/** Take one leg to x (L in 3D, m² in 2D), or to temperature x in kelvin for an
 * isochoric leg. The returned Q, W and dU refer to this leg alone. */
export function process(start, kind, x) {
  const a = origin(start);
  return advance(a, a, endpoint(a, kind, x), kind);
}

// Prescribe the exact corners so that a closed cycle returns to its initial state.
// The parameter t counts legs, with linear progress in V (T at constant V).
function route(corners, kinds) {
  const states = [origin(corners[0])];
  for (const [i, kind] of kinds.entries()) {
    states.push(advance(states[0], states[i], corners[i + 1], kind));
  }
  function at(t) {
    if (!Number.isFinite(t) || t < 0 || t > kinds.length) throw new RangeError("Position outside the path");
    if (Number.isInteger(t)) return states[t];
    const i = Math.floor(t);
    const from = states[i];
    const field = kinds[i] === "isochoric" ? "T" : "V";
    const x = from[field] + (states[i + 1][field] - from[field]) * (t - i);
    return advance(states[0], from, endpoint(from, kinds[i], x), kinds[i]);
  }
  const { Q, W, dU } = states[kinds.length];
  return { states, kinds, at, Q, W, dU };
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

/** Any steps one after another from a start, each [kind, x] as process() takes
 * them. states[i] and at(t) include cumulative Q, W and dU, as for paths(). */
export function trail(start, steps) {
  const corners = [origin(start)];
  for (const [kind, x] of steps) corners.push(endpoint(corners.at(-1), kind, x));
  return route(corners, steps.map(([kind]) => kind));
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
