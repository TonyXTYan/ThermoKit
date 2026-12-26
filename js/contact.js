import { R } from "./thermo.js";

// Two closed, rigid cells, each internally equilibrated. The pair is isolated.
// For a classical monatomic ideal gas with d translational degrees
// of freedom, U = C T and C = d n R / 2 at fixed area or volume.
// Representative molar masses in kg/mol (NIST Chemistry WebBook, He and Ar).
const helium = .004002602, argon = .039948;
const kB = 1.380649e-2; // exact SI Boltzmann constant in zJ/K

function initial({ ta = 600, tb = 300, na = 1, nb = 2, dim = 3 } = {}) {
  // The shared dimension selector supplies strings. The numerical API
  // also accepts the corresponding integer.
  if (dim === "2" || dim === "3") dim = Number(dim);
  if (dim !== 2 && dim !== 3) throw new RangeError("Gas dimension must be 2 or 3");
  for (const [x, lo, hi] of [[ta,150,900],[tb,150,900],[na,.5,4],[nb,.5,4]]) {
    if (!Number.isFinite(x) || x < lo || x > hi) throw new RangeError("Outside the thermal contact settings");
  }
  const c = dim * R / 2;
  return { ta, tb, na, nb, dim, ca: c * na, cb: c * nb };
}

// At fixed area or volume and amount, integrating dS = dU/T gives Cv ln(T/T₀).
// With nearly equal temperatures the two first-order terms almost cancel.
// Combine them algebraically, then add the series for ln(1+x) − x.
function remainder(x) {
  return x*x * (-1/2 + x * (1/3 + x * (-1/4 + x * (1/5 - x/6))));
}

function entropy({ ta, tb, ca, cb }, q) {
  const ua = ca * ta, ub = cb * tb;
  if (!Number.isFinite(q) || q >= ua || q <= -ub) throw new RangeError("Both temperatures must stay positive");
  if (q === 0) return { dsa: 0, dsb: 0, ds: 0 };
  const a = -q / ua, b = q / ub;
  const dsa = ca * (a < -.5 ? Math.log((ua-q) / ua) : Math.log1p(a));
  const dsb = cb * (b < -.5 ? Math.log((ub+q) / ub) : Math.log1p(b));
  const ds = Math.max(Math.abs(a), Math.abs(b)) < .001
    ? q * (ta - tb) / (ta * tb) + ca * remainder(a) + cb * remainder(b)
    : dsa + dsb;
  return { dsa, dsb, ds };
}

/** Total entropy change (J/K) at any admissible energy split, including
 * hypothetical states beyond equilibrium. Positive q (J) goes from A to B. */
export function entropyAt(settings, q) {
  return entropy(initial(settings), q).ds;
}

/** f is the fraction of the heat required to reach equilibrium, not time.
 * Settings are initial temperatures (K), amounts (mol) and dim (2 or 3). Returned ta and
 * tb are current temperatures. Energies and heat are in J, capacities in J/K. */
export function contact(settings, f = 0) {
  if (!Number.isFinite(f) || f < 0 || f > 1) throw new RangeError("Outside the thermal contact path");
  const start = initial(settings);
  const { na, nb, ca, cb, dim } = start;
  // At the entropy maximum, dS/dq = 1/Tb − 1/Ta = 0 and total U is fixed.
  const gap = start.ta - start.tb;
  const eq = start.ta - gap * nb / (na + nb);
  const qEq = ca * gap * nb / (na + nb);
  const q = f === 0 ? 0 : f * qEq;
  const ta = f === 1 ? eq : start.ta - q / ca;
  const tb = f === 1 ? eq : start.tb + q / cb;
  return { ta, tb, na, nb, dim, ca, cb, eq, q, qEq, ua: ca * ta, ub: cb * tb,
    ...entropy(start, q),
    // RMS speeds (m/s) and mean translational kinetic energies per atom (zJ).
    va: Math.sqrt(dim * R * ta / helium), vb: Math.sqrt(dim * R * tb / argon),
    ka: dim / 2 * kB * ta, kb: dim / 2 * kB * tb };
}
