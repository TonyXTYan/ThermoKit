import { R } from "../js/thermo.js";

export const hottest = 40000;
export const temperatureKeys = ["startT", "finalT", "hot", "cold"];

// Both interacting equations have positive isothermal stiffness if RTv > 2a.
// Keep the next 5 K setting strictly above the bound for the whole path.
const floorAbove = bound => Math.max(10, 5 * (1 + Math.floor(bound / 5)));
const attraction = p => p.model === "ideal" ? 0 : p.a;

export function gasFloor(p, fixed = p.kind === "isochoric") {
  // At v₀ = 16/n, the isobar can reach v₀/2. P₀ > 4a/v₀² is sufficient
  // there, hence RT₀v₀ > 5a. A locked piston needs only the local bound.
  return floorAbove((fixed ? 2 : 5) * attraction(p) * p.amount / (16 * R));
}

export const firstFloor = p => floorAbove(2 * attraction(p) / (12 * R));
// Along a Carnot adiabat Tv ≥ Th (10 − b) with b ≤ 1.2. Limit the
// temperature ratio to six so the piston stroke remains visible.
export const hotFloor = p => Math.max(15, floorAbove(2 * attraction(p) / (8.8 * R)));
export const coldLimits = p => [Math.max(10, 5 * Math.ceil(p.hot / 30)), p.hot - 5];

// Move the other reservoir only when needed to keep the pair admissible.
export function temperatureChange(p, key, value) {
  if (key === "cold") {
    const hot = Math.min(value * 6, Math.max(hotFloor(p), value + 5, p.hot));
    return { hot, cold: value };
  }
  if (key === "hot") {
    const [low, high] = coldLimits({ hot: value });
    return { hot: value, cold: Math.min(high, Math.max(low, p.cold)) };
  }
  return { [key]: value };
}

export function temperatureRange(run, key) {
  const spec = run.demo.params[key];
  const min = key === "cold" ? 10 : spec.limits(run.params)[0];
  return { min, max: spec.max, step: spec.step };
}

// A shifted log leaves room both for bench experiments and stellar colours.
// Use the same mapping on the temperature controls and the colour swatch.
const offset = 180;
export const travel = 100000;
export function temperatureAt(x, { min, max, step }) {
  const T = (min + offset) * ((max + offset) / (min + offset)) ** (x / travel) - offset;
  return Math.max(min, Math.min(max, step * Math.round(T / step)));
}
export function positionAt(T, { min, max }) {
  return Math.round(travel * Math.log((T + offset) / (min + offset)) / Math.log((max + offset) / (min + offset)));
}
