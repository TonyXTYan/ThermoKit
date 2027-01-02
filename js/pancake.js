import { gammaCycle } from "./gamma.js";

// A pancake Stirling engine, which runs on a small difference in temperature.
// It is a gamma engine like the horizontal one: a wide, flat displacer lifts
// and drops between a hot plate below and a cold plate above, and a small
// power cylinder stands on the cold plate, right under the shaft, and is
// open to the cold air below. Both rods turn one crankshaft.
// Lengths are in drawing units of 0.6 mm, measured from the shaft.
export const pancake = {
  unit: .6, radius: 12, displacerRod: 34, powerRod: 43,
  chamber: 95, displacer: 90, thickness: 10, gap: 3, plate: 6, top: -64,
  bore: 14, powerGap: 4, hole: 8,
};
const { unit, radius, displacerRod, powerRod, chamber, displacer, thickness, gap, bore, powerGap, plate, hole } = pancake;
const disc = (r, height) => Math.PI*r*r*height*unit**3; // mm³, or 10⁻⁶ L
const volumes = {
  swept: disc(chamber, 2*radius), powerSweep: disc(bore, 2*radius),
  hotDead: disc(chamber, gap),
  // The gas beside the displacer counts as cold.
  coldDead: disc(chamber, gap) + disc(chamber, thickness) - disc(displacer, thickness),
  powerHead: disc(bore, powerGap), duct: disc(hole, plate),
};
const room = 101.325; // kPa, behind the power piston

// A little air leaks past the piston of a real engine, until the mean pressure
// over a turn is that of the room. Find the charge in grams for which it is.
function charged(hot, cold, lead) {
  const { swept, powerSweep, hotDead, coldDead, powerHead, duct } = volumes, n = 360;
  const travel = (a, length) => (length+radius-radius*Math.cos(a)-Math.sqrt(length**2-(radius*Math.sin(a))**2))/(2*radius);
  let mean = 0;
  for (let i=0;i<n;++i) {
    const a = 2*Math.PI*i/n, d = travel(a+lead*Math.PI/180,displacerRod);
    const warm = swept*d+hotDead, cool = swept*(1-d)+coldDead+powerSweep*travel(a,powerRod)+powerHead+duct;
    mean += .287/(warm/hot+cool/cold)/n;
  }
  return room/mean/1e6;
}

// Plate temperatures in kelvin, and the inertia of the wheel in kg·cm².
export const pancakeLimits = { hot: [305,400], cold: [265,300], inertia: [2,8] };
export function pancakeStirling({ warm=360, cool=293, lead=90, disc=4, regeneration=80 } = {}) {
  const [lo,hi] = pancakeLimits.inertia;
  if (!Number.isFinite(disc) || disc<lo || disc>hi) throw new RangeError("Inertia out of range");
  for (const [value,[least,most]] of [[warm,pancakeLimits.hot],[cool,pancakeLimits.cold],[lead,[60,120]]]) {
    if (!Number.isFinite(value) || value<least || value>most) throw new RangeError("Pancake setting out of range");
  }
  const charge = charged(warm,cool,lead);
  const perKilogram = Object.fromEntries(Object.entries(volumes).map(([name,v]) => [name,v/1e6/charge]));
  return gammaCycle({ drive:"pancake", radius, powerRod, displacerRod, ...perKilogram, charge, rpm:300, outside:room, light:2e-4 }, { hot:warm, cold:cool, lead, inertia:disc/1e4, regeneration },
    { ...pancakeLimits, inertia: [lo/1e4,hi/1e4] });
}
