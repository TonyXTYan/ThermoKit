import { randomFrom } from "./kit/run.js";

// Illustrative trajectories with independent Gaussian components. Distances
// are in drawing units. The gas law and the energy balance do not use them.
const random = randomFrom(217);
const angle = () => random() * 2 * Math.PI;
const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(angle());
const radius = 97;

const tracks = Array.from({ length: 136 }, () => {
  const vx = normal(), vz = normal();
  // Uniform point in the circular cross-section, in a basis aligned with
  // the horizontal velocity. Each reflection rotates the same chord.
  const r = radius * Math.sqrt(random()), a = angle();
  const offset = r * Math.sin(a);
  const half = Math.sqrt(radius ** 2 - offset ** 2);
  return {
    x: random(), y: random(), vx, vy: normal(),
    direction: Math.atan2(vz, vx), speed: Math.hypot(vx, vz),
    offset, half, along: half + r * Math.cos(a), turn: 2 * Math.atan2(offset, half) - Math.PI,
  };
});

const reflect = x => 1 - Math.abs(Math.abs(x % 2) - 1);

// At a fixed height the motion is specular. Count vertical traversals
// separately so that moving the piston never rewinds the particle clock.
export function position(i, dim, distance, traversals) {
  const p = tracks[i];
  const y = reflect(p.y + p.vy * traversals);
  if (dim === 2) return { x: radius * (2 * reflect(p.x + p.vx * distance / (2 * radius)) - 1), y, z: 0 };
  const travel = p.along + p.speed * distance;
  const chord = 2 * p.half;
  const theta = p.direction + Math.floor(travel / chord) * p.turn;
  const along = travel % chord - p.half;
  const c = Math.cos(theta), s = Math.sin(theta);
  return { x: along * c - p.offset * s, y, z: along * s + p.offset * c };
}
