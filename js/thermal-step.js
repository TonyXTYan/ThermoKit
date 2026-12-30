// One additive-noise step of dX = -X ds + sqrt(2) dW, with s in damping times.
// The return values describe the recurrence X' = a X + b ξ for independent ξ of
// mean zero and variance one. Stability means strict contraction in exact arithmetic.
export function thermalStep(method, s) {
  if (!Number.isFinite(s) || s <= 0) throw new RangeError("Expected a positive finite step");
  let a, noiseVariance, variance;
  const half = 1 - s / 2;
  switch (method) {
    case "euler":
      a = 1 - s;
      noiseVariance = 2 * s;
      variance = s < 2 ? 1 / half : null;
      break;
    case "heun":
      // Both stages see the same noise increment.
      a = 1 - s * half;
      noiseVariance = 2 * s * half * half;
      variance = s < 2 ? 4 * half / (4 * half + s * s) : null;
      break;
    case "midpoint": {
      // Divide through by s/2 for long steps so neither square overflows.
      const u = s > 2 ? 2 / s : s / 2;
      a = (s > 2 ? u - 1 : 1 - u) / (1 + u);
      noiseVariance = (s > 2 ? 4 * u : 2 * s) / (1 + u) ** 2;
      variance = 1;
      break;
    }
    case "exact":
      a = Math.exp(-s);
      noiseVariance = -Math.expm1(-2 * s);
      variance = 1;
      break;
    default:
      throw new RangeError("Unknown thermal step");
  }
  if (!Number.isFinite(a) || !Number.isFinite(noiseVariance))
    throw new RangeError("Step coefficient overflows");
  return {a, noiseVariance, stable: variance !== null, variance};
}
