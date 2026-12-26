// Steady adiabatic separator. All readings are stagnation quantities
// in the supply and outlet reservoirs. One kg of dry ideal air enters.
// The split is a phenomenological input, not a vortex-flow prediction.
const cp = 1.0045, R = .287;
export function vortex({ inlet = 300, pressure = 6, split = 50, separation = 50 } = {}) {
  for (const [n, lo, hi] of [[inlet,260,360],[pressure,2,10],[split,10,90],[separation,0,100]]) {
    if (!Number.isFinite(n) || n < lo || n > hi) throw new RangeError("Outside the vortex tube settings");
  }
  const fraction = split / 100;
  const idealDrop = inlet * (1 - pressure ** (-R / cp));
  const span = idealDrop * separation / 100;
  // Positive energy removed from the cold fraction equals that gained
  // by the hot fraction, cp f (Tin − Tc) = cp (1−f) (Th − Tin).
  function outlets(f) {
    const cold = inlet - (1 - f) * span, hot = inlet + f * span;
    return { cold, hot, cooling: cp * f * (1 - f) * span };
  }
  const result = outlets(fraction);
  const entropy = R * Math.log(pressure) + cp * (fraction * Math.log(result.cold / inlet)
    + (1 - fraction) * Math.log(result.hot / inlet));
  // The four views inspect simultaneous streams. No time-dependent
  // temperature or pointwise internal state is inferred from the balance.
  const kinds = ["inlet", "swirl", "hot outlet", "cold core"];
  const states = ["inlet", "swirl", "hot", "cold", "outlets"].map(phase => ({phase}));
  function at(t) {
    if (!Number.isFinite(t) || t < 0 || t > 4) throw new RangeError("Outside the tube");
    return states[Math.floor(t)];
  }
  return { cycle: "vortex", kinds, states, at, inlet, pressure, fraction, idealDrop, span, entropy,
    ...result, outlets, input: cp * inlet, coldEnergy: fraction * cp * result.cold,
    hotEnergy: (1 - fraction) * cp * result.hot };
}
