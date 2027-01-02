import { eitherWay } from "./gamma.js";

// A small engine in the room, from its sizes in mm³. A little air leaks past
// the piston of a real one, until the mean pressure over a turn is that of the
// room. Find the charge in grams for which it is, then work out the cycle.
const room = 101.325, R = .287; // kPa behind the pistons, and kJ/(kg K)
export function openEngine(engine, volumes, {hot,cold,lead,inertia,regeneration}, limits) {
  for (const [value,[least,most]] of [[hot,limits.hot],[cold,limits.cold],[lead,[60,120]],[inertia,limits.inertia]]) {
    if (!Number.isFinite(value) || value<least || value>most) throw new RangeError("Setting of the engine out of range");
  }
  const { radius:r, powerRod, displacerRod, alpha } = engine;
  const { swept, powerSweep, hotDead, coldDead, powerHead, duct } = volumes;
  const phase = lead*Math.PI/180, lag = alpha ? phase/2 : 0, n = 360;
  const travel = (a, length) => (length+r-r*Math.cos(a)-Math.sqrt(length**2-(r*Math.sin(a))**2))/(2*r);
  // Two equal pistons are the same engine from both sides.
  const [first,second] = alpha ? [Math.max(hot,cold),Math.min(hot,cold)] : [hot,cold];
  let mean = 0;
  for (let i=0;i<n;++i) {
    const a = 2*Math.PI*i/n-lag, d = travel(a+phase,displacerRod);
    const warm = swept*d+hotDead, cool = (alpha ? 0 : swept*(1-d))+coldDead+powerSweep*travel(a,powerRod)+powerHead+duct;
    mean += R/(warm/first+cool/second)/n;
  }
  const charge = room/mean/1e6;
  const perKilogram = Object.fromEntries(Object.entries(volumes).map(([name,v]) => [name,v/1e6/charge]));
  const scale = ([lo,hi]) => [lo/1e4,hi/1e4]; // from kg·cm²
  return eitherWay({ ...engine, ...perKilogram, charge, outside:room, light:limits.inertia[0]/1e4 },
    { hot, cold, lead, inertia:inertia/1e4, regeneration }, { ...limits, inertia:scale(limits.inertia) });
}
export const disc = (radius, height, unit) => Math.PI*radius*radius*height*unit**3; // mm³
