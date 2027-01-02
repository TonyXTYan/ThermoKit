import { openEngine, disc } from "./open-engine.js";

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
const size = (r,height) => disc(r,height,unit);
export const pancakeVolumes = {
  swept: size(chamber, 2*radius), powerSweep: size(bore, 2*radius),
  hotDead: size(chamber, gap),
  // The gas beside the displacer counts as cold.
  coldDead: size(chamber, gap) + size(chamber, thickness) - size(displacer, thickness),
  powerHead: size(bore, powerGap), duct: size(hole, plate),
};
// Plate temperatures in kelvin, and the inertia of the wheel in kg·cm².
export const pancakeLimits = { hot: [265,400], cold: [265,400], inertia: [2,8] };
export function pancakeStirling({ warm=360, cool=293, lead=90, disc:wheel=4, regeneration=80 } = {}) {
  return openEngine({ drive:"pancake", radius, powerRod, displacerRod, rpm:300 }, pancakeVolumes,
    { hot:warm, cold:cool, lead, inertia:wheel, regeneration }, pancakeLimits);
}
