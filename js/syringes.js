import { openEngine, disc } from "./open-engine.js";

// The engine that students build from two glass syringes. It is an alpha
// engine: a hot and a cold cylinder, each with a sealed piston, joined by a
// tube with steel wool in it. Both plungers turn one flywheel, and the hot one
// is ahead. Lengths are in drawing units of 0.5 mm, measured from the shaft.
export const syringes = {
  unit: .5, radius: 20, rod: 90, bore: 15, plunger: 100, gap: 4, barrel: 92,
  // The tip, the tube and the air left in the steel wool.
  tip: 14, tube: 3, tubeLength: 70, wool: 6, woolLength: 26, pores: .9,
};
const { unit, radius, rod, bore, gap, tip, tube, tubeLength, wool, woolLength, pores } = syringes;
const size = (r, height) => disc(r,height,unit);
export const syringeVolumes = {
  swept: size(bore,2*radius), powerSweep: size(bore,2*radius),
  hotDead: size(bore,gap)+size(tube,tip), coldDead: size(bore,gap)+size(tube,tip),
  powerHead: size(wool,woolLength)*pores, duct: size(tube,tubeLength),
};
// Temperatures of the two syringes in kelvin, and the wheel in kg·cm².
export const syringeLimits = { hot: [150,1100], cold: [150,1100], inertia: [4,12] };
// `flame` is the syringe in front and `shade` the one behind. The engine is the same from
// both sides. When the one behind is hotter they swap roles, and the wheel turns the other
// way: `swapped` says so, and every angle of the model then counts backwards.
export function syringeStirling({ flame=550, shade=305, lead=90, lid=6, regeneration=80 } = {}) {
  const swapped = shade>flame;
  return { ...openEngine({ drive:"syringes", alpha:true, radius, powerRod:rod, displacerRod:rod, rpm:400 }, syringeVolumes,
    { hot:Math.max(flame,shade), cold:Math.min(flame,shade), lead, inertia:lid, regeneration }, syringeLimits), swapped };
}
