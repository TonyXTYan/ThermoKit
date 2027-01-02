// Air-standard ramjet, evaluated in the engine frame per kilogram of air.
// T in K, P in kPa, speed in m/s, h and kinetic energy in kJ/kg.
// A subscript t denotes the state obtained by stopping the air isentropically.
const R = .287, gamma = 1.4, cp = 3.5 * R;
const ambientT = 300, ambientP = 100, burnerMach = .2;
// Air that is heated while it keeps its Mach number speeds up, and its pressure drops:
// dP = −ρu du. Its total pressure then goes as Tt^(−γM²/2).
export const heatingLoss = (ratio, M = burnerMach) => ratio ** (-gamma * M ** 2 / 2);
const factor = M => 1 + M ** 2 / 5; // Tt/T from cp (Tt − T) = speed²/2000.

export function ramjet({ mach = 2, heat = 800, recovery = 95 } = {}) {
  for (const [value, lo, hi] of [[mach, 1, 4], [heat, 0, 1200], [recovery, 80, 100]]) {
    if (!Number.isFinite(value) || value < lo || value > hi) throw new RangeError("Outside the ramjet settings");
  }
  return passage(mach, heat, recovery);
}

// The same at any speed, for an engine in flight. Below about Mach 0.4 the air that is
// caught cannot leave against the outside pressure, and \`ratio\` is below 1.
export function passage(mach, heat, recovery) {
  const TtIn = ambientT * factor(mach);
  const PtIn = ambientP * factor(mach) ** (cp / R);
  const PtBurn = PtIn * (recovery / 100);
  const heated = Q => heatingLoss(1 + Q / (cp * TtIn));
  const PtOut = PtBurn * heated(heat), ratio = PtOut / ambientP;
  // An isentropic nozzle matched to ambient pressure has Pt/P = ratio.
  const exitMach = recovery === 100 && !heat ? mach : Math.sqrt(Math.max(0, 5 * (ratio ** (R / cp) - 1)));
  const inside = Math.min(burnerMach, mach); // slower air than that is not slowed any further
  function state(M, Pt, Q) {
    const Tt = TtIn + Q / cp, T = Tt / factor(M);
    const P = Pt / factor(M) ** (cp / R);
    const speed = M * Math.sqrt(1000 * gamma * R * T);
    return { T, P, Tt, Pt, speed, mach: M, ke: speed ** 2 / 2000, h: cp * T,
      v: R * T / P, s: cp * Math.log(T / ambientT) - R * Math.log(P / ambientP),
      Q, W: 0, quality: null, phase: "Air" };
  }
  const flight = state(mach, PtIn, 0);
  const exit = state(exitMach, PtOut, heat);
  const states = [flight, flight, state(inside, PtBurn, 0), state(inside, PtOut, heat), exit];
  const kinds = ["flight", "diffuser", "burner", "nozzle"];

  // Trace a fluid element through four regions. The interpolation describes
  // the direction of change, without resolving shocks or duct geometry.
  function at(t) {
    if (!Number.isFinite(t) || t < 0 || t > 4) throw new RangeError("Position outside the ramjet");
    if (Number.isInteger(t)) return states[t];
    if (t < 1) return flight;
    if (t < 2) {
      const M = mach + (t - 1) * (inside - mach);
      const fraction = mach > inside ? (mach ** 2 - M ** 2) / (mach ** 2 - inside ** 2) : t - 1;
      return state(M, PtIn * (recovery / 100) ** fraction, 0);
    }
    if (t < 3) return state(inside, PtBurn * heated(heat * (t - 2)), heat * (t - 2));
    return state(inside + (t - 3) * (exitMach - inside), PtOut, heat);
  }

  // Specific thrust equals the change in velocity for matched pressure
  // and negligible fuel mass. A cold, lossy inlet can give net drag.
  return { cycle: "ramjet", states, at, kinds, mach, heat, recovery, ratio, heating: PtOut / PtBurn, Q: heat, W: 0,
    thrust: exit.speed - flight.speed };
}
