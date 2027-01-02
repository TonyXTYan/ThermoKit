// Drawing coordinates are x across the bore, y along the crankshaft and
// h down from the cylinder head end of the page (world z = −h).
export const mechanism = {
  radius: 35, rod: 122.5, axis: 230, crownDepth: 18, skirt: 10,
  bore: 35, wall: 6, barrelEnd: 164, pistonRadius: 34, skirtOpening: 26, crownThickness: 8,
  smallEye: 7, bigEye: 10, halfWidth: 4, pinRadius: 5, webRadius: 8,
  webInner: 6, webOuter: 12, bearing: 27, bush: 5,
  wheelY: -50, wheelRadius: 55, bed: 288,
};
const { radius, rod, axis, crownDepth } = mechanism;
export const topCrown = axis - radius - rod - crownDepth;

// The place on the path at which the crank is at an angle, in radians. Where the crank
// waits for the heat, a hand that turns the wheel goes straight past.
export function timeOfAngle(path, angle) {
  const first = path.at(0).angle, turn = 2*Math.PI, wanted = first+((angle-first)%turn+turn)%turn;
  let lo = 0, hi = path.kinds.length;
  for (let i=0;i<40;i++) { const mid = (lo+hi)/2; if (path.at(mid).angle<wanted) lo = mid; else hi = mid; }
  return hi;
}

export function sliderCrank(angle, compression) {
  const x = -radius * Math.sin(angle), h = axis + radius * Math.cos(angle);
  const wrist = h - Math.sqrt(rod ** 2 - x ** 2);
  const crown = wrist - crownDepth;
  const roof = topCrown - 2 * radius / (compression - 1);
  return { x, h, wrist, crown, roof };
}
