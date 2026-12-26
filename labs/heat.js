// Q is cumulative along a path. An action adds (+1) or removes (−1) heat
// relative to the current state, even if the total Q has the opposite sign.
export function nextHeat(run, sign) {
  const { demo, params, t, frame, end } = run;
  const { kind, path, gas } = frame;
  if (kind === "adiabatic" || (sign !== 1 && sign !== -1)) return null;

  if (demo.name === "ideal-gas") {
    // Five slider steps give 25 K at fixed size or 0.5 L (0.5 m² in 2D)
    // at fixed pressure or temperature. The equation of state sets the heat.
    const key = kind === "isochoric" ? "finalT" : "volume";
    const { max, step } = demo.params[key];
    const min = key === "finalT" ? demo.params[key].limits(params)[0] : demo.params[key].min;
    const ticks = Math.round((params[key] - min) / step) + sign * 5;
    const value = Number(Math.min(max, Math.max(min, min + ticks * step)).toFixed(1));
    if (value === params[key]) return null;
    const preview = demo.simulate({ ...params, [key]: value });
    preview.seek(t);
    if (sign * (preview.frame().gas.Q - gas.Q) <= 0) return null;
    return { settings: { [key]: value } };
  }

  if (demo.name === "carnot" && t === end) return null;
  // In a cycle a forward stroke may reject heat. Check both neighbours,
  // stopping at corners and never entering an insulated leg from a corner.
  for (const direction of [1, -1]) {
    const leg = direction > 0 ? Math.floor(t) : Math.ceil(t) - 1;
    if (leg < 0 || leg >= end || path.kinds[leg] === "adiabatic") continue;
    const step = Number((t + direction * 0.05).toFixed(12));
    const next = Math.max(leg, Math.min(leg + 1, step));
    if (sign * (path.at(next).Q - gas.Q) > 0) return { t: next };
  }
  return null;
}
