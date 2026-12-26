// Mass routing in a closed staged-combustion cycle. Use rounded formula
// masses (g/mol) for CH₄ + 2 O₂ → CO₂ + 2 H₂O. One equivalent weighs 80 g.
// The ideal heat ledger burns just the matched amounts at each stage.
// It does not estimate the composition or temperature of real rich gas.
const batch = 16 + 2 * 32;
const energy = (393.51 + 2 * 241.826 - 74.87) / batch; // kJ/g = MJ/kg of stoichiometric feed

export function staged({ variant = "full", crossfeed = 10, feed = 5 } = {}) {
  if (!["fuel", "oxidiser", "full"].includes(variant)) throw new RangeError("Unknown staged cycle");
  if (!Number.isFinite(feed) || feed < 1 || feed > 10 ||
      !Number.isFinite(crossfeed) || crossfeed < 5 || crossfeed > 30) {
    throw new RangeError("Outside the staged cycle settings");
  }
  const split = crossfeed / 100;
  const fuel = feed * 16 / batch, oxygen = feed - fuel;
  // Each branch carries fractions of both tank streams. In full flow
  // both branches get a turbine. In the single-turbine cases one
  // branch carries an unreacted stream straight to the main chamber.
  function branch(name, f, o) {
    return { name, fuel: fuel * f, oxygen: oxygen * o, mass: fuel * f + oxygen * o,
      released: Math.min(f, o) * feed * energy };
  }
  const otherFuel = variant === "fuel" ? 0 : split;
  const otherOxygen = variant === "oxidiser" ? 0 : split;
  const upper = branch(variant === "oxidiser" ? "Direct fuel" : "Fuel-rich turbine", 1 - otherFuel, otherOxygen);
  const lower = branch(variant === "fuel" ? "Direct oxygen" : "Oxygen-rich turbine", otherFuel, 1 - otherOxygen);
  const direct = variant === "fuel" ? lower.mass : variant === "oxidiser" ? upper.mass : 0;
  const through = feed - direct;
  const total = feed * energy;
  const early = upper.released + lower.released, main = total - early;
  const kinds = ["pumps", variant === "full" ? "preburners" : "preburner",
    variant === "full" ? "turbines" : "turbine", "chamber"];
  // Playback follows the stages. Linear interpolation within each burn
  // is only a visual aid, with no assumed reaction or residence time.
  function at(t) {
    if (!Number.isFinite(t) || t < 0 || t > 4) throw new RangeError("Outside the flow path");
    if (t === 4) return { released: total, remaining: 0 };
    const released = early * Math.min(1, Math.max(0, t - 1)) + main * Math.max(0, t - 3);
    return { released, remaining: total - released };
  }
  return { cycle: "staged-combustion", variant, split, feed, fuel, oxygen, upper, lower, through, direct,
    early, main, total, kinds, at, states: [0,1,2,3,4].map(at) };
}
