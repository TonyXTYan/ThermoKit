// Van der Waals fluid. Reduced T/Tc, v/vc (molar volume), p/pc. At the
// critical point vc = 3b, pc = a/(27b²), Tc = 8a/(27Rb).
export const pressure = (temp, volume) => 8 * temp / (3 * volume - 1) - 3 / volume ** 2;

// Put x = 3v−1 and choose the two coexisting phases xₗ = r exp(−u)
// and xᵥ = r exp(u). Equal pressures and ∫(p−p_sat)dv = 0 give r(u)
// explicitly, leaving one monotone temperature equation. See docs/matter.md.
function saturation(u) {
  const c = Math.cosh(u), s = Math.sinh(u), z = u * u;
  // At the critical point the numerator and denominator both vanish as
  // u³. Expand their ratio through u⁶ for a smooth limit.
  const r = u < .03
    ? 2 + z * (1/5 + z * (23/2100 + z * 11/63000))
    : (s * c - u) / (u * c - s);
  const d = (1 + 2 * r * c + r * r) ** 2;
  return {
    temp: 27 / 4 * r * r * (1 + r * c) / d,
    p: 27 * (r * r - 1) / d,
    liquid: (1 + r * Math.exp(-u)) / 3,
    vapour: (1 + r * Math.exp(u)) / 3,
  };
}

export function coexistence(temp) {
  if (!Number.isFinite(temp) || temp < .8) throw new RangeError("Reduced temperature must be at least 0.8");
  if (temp > 1) return null;
  if (temp === 1) return { liquid: 1, vapour: 1, p: 1 };
  let lo = 0, hi = 4;
  for (let i = 0; i < 52; i++) {
    const mid = (lo + hi) / 2;
    if (saturation(mid).temp > temp) lo = mid;
    else hi = mid;
  }
  const { liquid, vapour, p } = saturation((lo + hi) / 2);
  return { liquid, vapour, p };
}

// In the two-phase region x is the vapour *mole* fraction, distinct
// from the volume fraction x vᵥ/v which sets the width of the vapour.
export function equilibriumFluid(temp, volume) {
  if (!Number.isFinite(volume) || volume <= 1 / 3) throw new RangeError("Volume must exceed the excluded volume");
  const sat = coexistence(temp), raw = pressure(temp, volume);
  if (temp >= 1) return {
    temp, volume, sat, raw, p: raw, fraction: null,
    state: temp === 1 && volume === 1 ? "Critical point" : temp > 1 && raw > 1 ? "Supercritical" : "Single phase",
  };
  const fraction = Math.max(0, Math.min(1, (volume - sat.liquid) / (sat.vapour - sat.liquid)));
  return {
    temp, volume, sat, raw, fraction,
    p: fraction > 0 && fraction < 1 ? sat.p : raw,
    state: fraction === 0 ? "Liquid" : fraction === 1 ? "Vapour" : "Liquid + vapour",
  };
}
