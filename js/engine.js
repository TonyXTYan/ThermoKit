import { R } from "./thermo.js";

// Air-standard closed cycle. Ideal diatomic air with three translational
// and two rotational degrees of freedom gives Cv = 5nR/2 and γ = 7/5.
// 1 kPa·L = 1 J. Choose a fixed charge at bottom dead centre (BDC).
const gamma = 1.4;
const P1 = 100, V1 = 0.5, T1 = 300;
const n = P1 * V1 / (R * T1);
const Cv = n * R / (gamma - 1), Cp = Cv + n * R;
const turn = 2 * Math.PI, rod = 3.5; // connecting rod in crank radii
const initialRpm = 1800;

// θ runs from BDC (0) to top dead centre (π) and back (2π).
// The crank pin's axial coordinate is cos θ. The rod's axial projection
// is √(rod² − sin²θ). The piston moves through two crank radii.
function stroke(angle) {
  return (1 + Math.cos(angle) + rod - Math.sqrt(rod ** 2 - Math.sin(angle) ** 2)) / 2;
}

// Invert stroke on the expansion half-turn using the cosine rule.
function expansionAngle(fraction) {
  const distance = rod + 1 - 2 * fraction;
  return turn - Math.acos((rod ** 2 - 1 - distance ** 2) / (2 * distance));
}

// Compression always takes energy from the wheel. During expansion a
// stationary point of K occurs when (P − P₁)dV/dθ equals the load torque.
// Bracket the crossings, then refine each by bisection in path position.
function speedLimits(at, swept, torque, start) {
  function surplus(t) {
    const { angle, P } = at(t);
    const s = Math.sin(angle);
    const slope = -s * (1 - Math.cos(angle) / Math.sqrt(rod ** 2 - s ** 2)) / 2;
    return (P - P1) * swept * slope - torque;
  }
  const speeds = [initialRpm, at(start).rpm];
  let positive = false;
  for (let i = 1; i <= 32; i++) {
    let lo = start + (3 - start) * (i - 1) / 32;
    let hi = start + (3 - start) * i / 32;
    if ((surplus(hi) > 0) === positive) continue;
    for (let j = 0; j < 36; j++) {
      const mid = (lo + hi) / 2;
      if ((surplus(mid) > 0) === positive) lo = mid;
      else hi = mid;
    }
    speeds.push(at(hi).rpm);
    positive = !positive;
  }
  return { minRpm: Math.min(...speeds), maxRpm: Math.max(...speeds) };
}

/** Ideal Otto or Diesel cycle. Heat into the charge and work done by it
 * are positive. One closed cycle takes a single revolution. There is no
 * gas exchange, friction or reciprocating mass. Playback advances in legs,
 * stretching instantaneous constant-volume transfers at dead centres. */
export function engineCycle({ cycle = "otto", compression = 10, heat = 750, inertia = 0.08 } = {}) {
  if (cycle !== "otto" && cycle !== "diesel") throw new RangeError("Expected an Otto or Diesel cycle");
  for (const [name, value, min, max] of [
    ["Compression ratio", compression, 6, 20], ["Heat input (J)", heat, 300, 900],
    ["Flywheel inertia (kg m²)", inertia, 0.04, 0.20],
  ]) {
    if (!Number.isFinite(value) || value < min || value > max) throw new RangeError(name + " out of range");
  }
  const diesel = cycle === "diesel";
  const kinds = ["adiabatic", diesel ? "isobaric" : "isochoric", "adiabatic", "isochoric"];

  // TV^(γ−1) is constant on each adiabat. Heat addition raises T by
  // Q/Cp at fixed P (V ∝ T) or Q/Cv at fixed V. Rejection is at fixed V.
  const V2 = V1 / compression, swept = V1 - V2;
  const T2 = T1 * compression ** (gamma - 1);
  const T3 = T2 + heat / (diesel ? Cp : Cv);
  const cutoff = diesel ? T3 / T2 : 1;
  const V3 = V2 * cutoff;
  const endHeat = diesel ? expansionAngle((V3 - V2) / swept) : Math.PI;
  const T4 = T3 * (V3 / V1) ** (gamma - 1);
  const W = heat - Cv * (T4 - T1);

  // Constant resisting torque takes out the net work over one revolution.
  // The underside of the piston displaces atmosphere at P₁. Both the
  // atmosphere work and the change in wheel energy vanish over a cycle.
  const torque = W / turn;
  const initialK = inertia * (turn * initialRpm / 60) ** 2 / 2;
  function state(angle, V, T, Q) {
    const dU = Cv * (T - T1);
    const work = Q - dU;
    const loadWork = W * (angle / turn);
    const atmosphereWork = P1 * (V - V1);
    const kinetic = initialK + (work - loadWork - atmosphereWork);
    if (kinetic <= 0) throw new RangeError("The flywheel stalled");
    const rpm = initialRpm * Math.sqrt(kinetic / initialK);
    return { angle, V, T, n, dim: 3, model: "ideal", a: 0, b: 0, P: n * R * T / V, U: Cv * T, dU, Q, W: work,
      loadWork, atmosphereWork, kinetic, rpm };
  }
  const states = [
    state(0, V1, T1, 0),
    state(Math.PI, V2, T2, 0),
    state(endHeat, V3, T3, heat),
    state(turn, V1, T4, heat),
    state(turn, V1, T1, W),
  ];

  // Advance uniformly in angle on moving strokes, in T on isochores.
  // This parameter is a teaching timeline, independent of the inferred rpm.
  function at(t) {
    if (!Number.isFinite(t) || t < 0 || t > 4) throw new RangeError("Position outside the cycle");
    if (Number.isInteger(t)) return states[t];
    const i = Math.floor(t), fraction = t - i;
    const a = states[i], b = states[i + 1];
    if (kinds[i] === "isochoric") {
      const T = a.T + fraction * (b.T - a.T);
      return state(a.angle, a.V, T, a.Q + Cv * (T - a.T));
    }
    const angle = a.angle + fraction * (b.angle - a.angle);
    const V = V2 + swept * stroke(angle);
    if (kinds[i] === "isobaric") {
      const T = T2 * V / V2;
      return state(angle, V, T, Cp * (T - T2));
    }
    return state(angle, V, a.T * (a.V / V) ** (gamma - 1), a.Q);
  }
  return { states, kinds, at, cycle, compression, heat, inertia, gamma, cutoff,
    W, Q: W, dU: 0, efficiency: W / heat, torque, ...speedLimits(at, swept, torque, diesel ? 1 : 2) };
}
