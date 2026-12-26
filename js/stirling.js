// Closed Stirling cycle, per kg of ideal diatomic air. Pressure in kPa,
// v in m³/kg and specific energies in kJ/kg. Five active degrees of freedom.
const R = 0.287;
const cv = 2.5 * R;

export function stirling({ hot = 900, cold = 300, ratio = 2, regeneration = 80 } = {}) {
  for (const [name, value, min, max] of [
    ["Hot reservoir (K)", hot, 500, 1500], ["Cold reservoir (K)", cold, 250, 450],
    ["Expansion ratio", ratio, 1.2, 4], ["Regeneration (%)", regeneration, 0, 100],
  ]) {
    if (!Number.isFinite(value) || value < min || value > max) throw new RangeError(name + " out of range");
  }

  // Select the charge so the end of cold compression is at 100 kPa.
  const vMin = R * cold / 100, vMax = vMin * ratio;
  const capacity = cv * (hot - cold);
  const recovered = regeneration / 100 * capacity;
  const loss = capacity - recovered;
  // W = ∫ P dv = RT ln(v₂/v₁) on each isotherm. The two fixed-volume
  // transfers do no net piston work. Only unrecovered heat crosses the
  // external boundary of the gas and regenerator on each isochore.
  const expansion = R * hot * Math.log(ratio);
  const compression = R * cold * Math.log(ratio);
  const heat = expansion + loss, rejected = compression + loss;
  const W = expansion - compression;

  function state(T, v, work, stored, Q) {
    return { T, v, P: R * T / v, u: cv * T, h: (cv + R) * T,
      s: cv * Math.log(T / hot) + R * Math.log(v / vMin),
      W: work, stored, Q, phase: "Air", quality: null };
  }
  const states = [
    state(hot, vMin, 0, 0, 0),
    state(hot, vMax, expansion, 0, expansion),
    state(cold, vMax, expansion, recovered, expansion - loss),
    state(cold, vMin, W, recovered, W - loss),
    state(hot, vMin, W, 0, W),
  ];

  // Linear volume travel on each isotherm and linear temperature change
  // on each isochore. The teaching timeline has no physical time scale.
  function at(t) {
    if (!Number.isFinite(t) || t < 0 || t > 4) throw new RangeError("Position outside the cycle");
    if (Number.isInteger(t)) return states[t];
    const i = Math.floor(t), f = t - i;
    const a = states[i], b = states[i + 1];
    if (i % 2 === 0) {
      const v = a.v + (b.v - a.v) * f;
      const w = R * a.T * Math.log(v / a.v);
      return state(a.T, v, a.W + w, a.stored, a.Q + w);
    }
    return state(a.T + (b.T - a.T) * f, a.v, a.W,
      a.stored + (b.stored - a.stored) * f, a.Q + (b.Q - a.Q) * f);
  }
  return { cycle: "stirling", states, at, kinds: ["isothermal", "isochoric", "isothermal", "isochoric"],
    hot, cold, ratio, regeneration, vMin, vMax, capacity, recovered, heat, rejected,
    Q: W, W, efficiency: W / heat, carnot: 1 - cold / hot };
}

// One revolution drives two grooved face cams with a common belt.
// Each quarter-turn completes one leg. A half-cosine lift brings each
// follower to rest at the four changes of process.
export function camPosition(t) {
  const leg = Math.floor(t);
  return leg + (1 - Math.cos(Math.PI * (t - leg))) / 2;
}

export function stirlingDrive(params = {}) {
  const { drive = "wheels", inertia = .08 } = params;
  if (!["wheels", "pistons"].includes(drive) || !Number.isFinite(inertia) || inertia < .04 || inertia > .2) {
    throw new RangeError("Invalid Stirling drive");
  }
  const path = stirling(params);
  const rpm0 = 900, turn = 2 * Math.PI;
  // With 1 g of air the numerical work per kg in kJ/kg equals the work
  // in J. Use evacuated piston backs, massless followers and zero friction.
  const initial = inertia * (turn * rpm0 / 60) ** 2 / 2;
  const torque = path.W / turn;
  function at(t) {
    if (!Number.isFinite(t) || t < 0 || t > 4) throw new RangeError("Position outside the cycle");
    const progress = camPosition(t);
    const s = path.at(progress);
    const angle = turn * t / 4, loadWork = path.W * t / 4;
    const kinetic = initial + (s.W - loadWork);
    const rpm = rpm0 * Math.sqrt(kinetic / initial);
    return { ...s, progress, angle, loadWork, kinetic, rpm };
  }
  // The wheel slows throughout cooling, compression and heating.
  // On expansion dK/dθ = P dv/dθ − torque. There is one zero either
  // side of the midpoint because the pressure times lift rate is
  // unimodal, vanishes at both ends and exceeds the load at mid-stroke.
  function extremum(left, right, rising) {
    for (let i = 0; i < 40; i++) {
      const t = (left + right) / 2;
      const dv = (path.vMax - path.vMin) * Math.sin(Math.PI * t);
      if ((at(t).P * dv > torque) === rising) right = t;
      else left = t;
    }
    return at((left + right) / 2).rpm;
  }
  return { ...path, drive, inertia, torque, at, states: [0,1,2,3,4].map(at),
    minRpm: extremum(0, .5, true), maxRpm: extremum(.5, 1, false) };
}
