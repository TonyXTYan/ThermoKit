// Reversible, quasistatic paths of a fixed amount of monatomic ideal gas.
// Q enters the gas and W is done by the gas. 1 kPa·L = 1 (N/m)·m² = 1 J.
// The molar gas constant R = N_A k_B in J/(mol K), from the defining SI constants
// https://www.bipm.org/en/measurement-units/si-defining-constants
export const R = 6.02214076e23 * 1.380649e-23;

function positive(value, name) {
  if (!(Number.isFinite(value) && value > 0)) throw new RangeError(name + " must be positive and finite");
  return value;
}

/** Equilibrium at amount n (mol) and absolute T (K). In 3D, V is volume (L)
 * and P is pressure (kPa). In 2D, V holds area (m²) and P is force per unit
 * length (N/m). Equipartition gives nRT/2 per translational dimension. */
export function state(n, T, V, dim = 3) {
  if (dim !== 2 && dim !== 3) throw new RangeError("Gas dimension must be 2 or 3");
  const PV = positive(n, "Amount") * R * positive(T, "Temperature");
  const P = positive(PV / positive(V, dim === 2 ? "Area" : "Volume"), "Pressure");
  return { n, T, V, P, dim, U: positive((dim / 2) * PV, "Energy") };
}

const energyChange = (a, b) => (a.dim / 2) * a.n * R * (b.T - a.T);

// Integrate W = ∫ P dV, then use ΔU = Q − W. For an adiabat Q is zero by definition.
function work(a, b, kind) {
  switch (kind) {
    case "isochoric": return 0;
    case "isobaric": return a.P * (b.V - a.V);
    case "adiabatic": return -energyChange(a, b);
    case "isothermal": {
      const change = (b.V - a.V) / a.V;
      const logRatio = Math.abs(change) < 0.5 ? Math.log1p(change) : Math.log(b.V / a.V);
      return a.n * R * a.T * logRatio;
    }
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

function endpoint({ n, T, V, dim }, kind, x) {
  // From dU = −P dV along an adiabat, (dim/2) dT/T = −dV/V.
  if (kind === "isochoric") return state(n, x, V, dim);
  positive(x, dim === 2 ? "Area" : "Volume");
  if (kind === "isobaric") return state(n, T * (x / V), x, dim);
  if (kind === "adiabatic") return state(n, T * (V / x) ** (2 / dim), x, dim);
  if (kind === "isothermal") return state(n, T, x, dim);
  throw new RangeError("Unknown process " + kind);
}

const origin = (s) => ({ ...state(s.n, s.T, s.V, s.dim), Q: 0, W: 0, dU: 0 });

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
  const b = state(a.n, a.T * positive(pFactor, "Pressure factor"), a.V, a.dim);
  const c = state(a.n, a.T * positive(vFactor, "Expansion factor"), a.V * vFactor, a.dim);
  const end = state(a.n, b.T * vFactor, c.V, a.dim);
  return [
    route([a, b, end], ["isochoric", "isobaric"]),
    route([a, c, end], ["isobaric", "isochoric"]),
  ];
}

/** A reversible Carnot cycle starting at (hot, V0). Reversing exchanges work
 * output for work input. Qhot and Qcold are signed heats entering the gas.
 * The efficiency and both coefficients of performance describe the reservoir
 * pair, independent of which direction is being displayed. */
export function carnot(n, hot, cold, ratio, V0 = 10, reverse = false, dim = 3) {
  const a = state(n, hot, V0, dim);
  if (positive(cold, "Cold temperature") >= hot) throw new RangeError("Cold temperature must be below hot");
  if (positive(ratio, "Expansion ratio") <= 1) throw new RangeError("Expansion ratio must exceed one");
  const b = state(n, hot, V0 * ratio, dim);
  const d = state(n, cold, V0 * (hot / cold) ** (dim / 2), dim);
  const c = state(n, cold, d.V * ratio, dim);
  const corners = [a, b, c, d, a];
  const kinds = ["isothermal", "adiabatic", "isothermal", "adiabatic"];
  const path = reverse ? route(corners.reverse(), kinds.reverse()) : route(corners, kinds);

  // The isotherms transfer opposite entropies ±nR ln(r). Compute W from ΔT
  // directly to avoid subtracting two large, nearly equal reservoir heats.
  const entropy = (reverse ? -1 : 1) * n * R * Math.log(ratio);
  const gap = hot - cold;
  const W = entropy * gap;
  Object.assign(path.states[4], { Q: W, W });
  return {
    ...path, W, Q: W, Qhot: entropy * hot, Qcold: -entropy * cold,
    efficiency: gap / hot, copCooling: cold / gap, copHeating: hot / gap,
  };
}
