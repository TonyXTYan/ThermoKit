// Combustion and the open gas turbine share a basis of 1 kg of dry inlet
// air, represented as O₂ + 3.76 N₂. Molar masses in kg/kmol.
// Standard formation enthalpies in kJ/mol from the NIST Chemistry WebBook
// for gaseous methane, water and carbon dioxide. Water stays vapour (LHV).
const H = 1.008, C = 12.011, O = 15.999, N = 14.007;
const fuels = {
  methane: { carbon: 1, hydrogen: 4, formation: -74.87, symbol: "CH₄" },
  hydrogen: { carbon: 0, hydrogen: 2, formation: 0, symbol: "H₂" },
};
const R = 0.287, cp = 3.5 * R, T0 = 300, P0 = 100;

export function combustion(fuel, excess) {
  if (!Object.hasOwn(fuels, fuel)) throw new RangeError("Unknown fuel");
  if (!Number.isFinite(excess) || excess < 1) throw new RangeError("Complete lean combustion needs λ ≥ 1");
  const { carbon: c, hydrogen: h, formation, symbol } = fuels[fuel];
  const oxygen = c + h / 4;
  const mass = c * C + h * H;
  const stoich = oxygen * (2 * O + 3.76 * 2 * N) / mass;
  const fuelMass = 1 / (stoich * excess);
  const amount = fuelMass / mass;
  const products = {
    CO2: amount * c * (C + 2 * O),
    H2O: amount * h / 2 * (2 * H + O),
    O2: amount * (excess - 1) * oxygen * 2 * O,
    N2: amount * excess * oxygen * 3.76 * 2 * N,
  };
  const lhv = 1000 * (393.51 * c + 241.826 * h / 2 + formation) / mass;
  return { fuel, symbol, excess, stoich, fuelMass, products, lhv, heat: lhv * fuelMass };
}

// Air-standard Brayton model with steady flow. The burner adds the fuel's
// lower heating value to the air. Fuel mass is included in the chemistry
// balance, but the turbine uses constant-cp air throughout. The return leg
// represents replacement of the exhaust by ambient air.
export function brayton({ ratio = 10, compressor = 85, turbine = 90,
  fuel = "methane", excess = 3.2 } = {}) {
  for (const [value, lo, hi] of [[ratio, 2, 25], [compressor, 76, 100], [turbine, 80, 100], [excess, 2.5, 4.5]]) {
    if (!Number.isFinite(value) || value < lo || value > hi) throw new RangeError("Outside the gas turbine settings");
  }
  const burn = combustion(fuel, excess);
  const heat = burn.heat;
  const r = ratio ** (R / cp);
  const T2 = T0 * (1 + (r - 1) * 100 / compressor);
  const T3 = T2 + heat / cp;
  const T4 = T3 * (1 - (1 - 1 / r) * turbine / 100);
  return { ...loop({ T2, T3, T4, ratio, fuel, compressor, turbine }), burn };
}

// The same loop from the temperatures at its corners, for a machine that runs by itself.
export function loop({ T2, T3, T4, ratio, fuel, compressor, turbine }) {
  const heat = cp * (T3 - T2), full = combustion(fuel, 1).heat;
  const burn = combustion(fuel, heat > 0 ? Math.max(1, full / heat) : 1e9);
  const rejected = cp * (T4 - T0), W = heat - rejected;
  const kinds = ["compressor", "combustor", "turbine", "exhaust"];
  function state(T, P, Q) {
    return { T, P, v: R * T / P, h: cp * T, s: cp * Math.log(T / T0) - R * Math.log(P / P0),
      Q, W: Q - cp * (T - T0), phase: "Air", quality: null };
  }
  const states = [state(T0, P0, 0), state(T2, P0 * ratio, 0), state(T3, P0 * ratio, heat),
    state(T4, P0, heat), state(T0, P0, W)];
  function at(t) {
    if (!Number.isFinite(t) || t < 0 || t > 4) throw new RangeError("Position outside the cycle");
    if (Number.isInteger(t)) return states[t];
    const i = Math.floor(t), f = t - i, a = states[i], b = states[i + 1];
    // Interpolate log pressure and log temperature on the work legs.
    // This traces an effective polytrope between calculated endpoints.
    if (i % 2 === 0) return state(a.T * (b.T / a.T) ** f, a.P * (b.P / a.P) ** f, a.Q);
    return state(a.T + f * (b.T - a.T), a.P, a.Q + f * (b.Q - a.Q));
  }
  return { cycle: "brayton", states, at, kinds, burn, ratio, compressor, turbine, heat,
    rejected, W, Q: W, efficiency: heat ? W / heat : 0, drive: cp * (T2 - T0), gross: cp * (T3 - T4) };
}
