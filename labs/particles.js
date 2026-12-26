import { randomFrom } from "./kit/run.js";
import { R } from "../js/thermo.js";

// Each canonical velocity component has variance k_B T/m = RT/M. Use a
// model molar mass of 0.040 kg/mol for the scale in m/s. Animation distances
// are in drawing units and the sample does not set the equilibrium pressure.
export const thermalScale = T => Math.sqrt(R * T / 0.040);
export const particleCount = n => Math.round(n * 68);

let random, tracks;
const angle = () => random() * 2 * Math.PI;
const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(angle());
const radius = 97;

function track(point, distance = 0, traversals = 0) {
  const vx = normal(), vz = normal();
  const direction = Math.atan2(vz, vx);
  // In the circular cross-section each reflection rotates the same chord.
  // Start uniformly in the disc, or project the current point onto the new
  // velocity and its normal when a particle changes direction.
  const r = point ? Math.hypot(point.x, point.z) : radius * Math.sqrt(random());
  const a = point ? Math.atan2(point.z, point.x) - direction : angle();
  const offset = r * Math.sin(a);
  const half = Math.sqrt(Math.max(Number.EPSILON, radius ** 2 - offset ** 2));
  return {
    x: point ? (point.x / radius + 1) / 2 : random(), y: point ? point.y : random(),
    distance, traversals, vx, vy: normal(), direction, speed: Math.hypot(vx, vz),
    offset, half, along: half + r * Math.cos(a), turn: 2 * Math.atan2(offset, half) - Math.PI,
  };
}

export function resetParticles() {
  random = randomFrom(217);
  tracks = Array.from({ length: particleCount(2) }, () => track());
}
resetParticles();

export function speeds({ n, T, dim }) {
  const scale = thermalScale(T);
  return tracks.slice(0, particleCount(n)).map(p => scale * Math.hypot(dim === 2 ? p.vx : p.speed, p.vy));
}

// A Poisson thermal bath redraws velocities at an illustrative rate of 1.25
// per playback second per particle. It does not model pairwise collisions.
export function refresh({ n, dim }, distance, traversals, elapsed) {
  if (elapsed <= 0) return false;
  const probability = -Math.expm1(-1.25 * elapsed);
  let changed = false;
  for (let i = 0; i < particleCount(n); i++) {
    if (random() >= probability) continue;
    tracks[i] = track(position(i, dim, distance, traversals), distance, traversals);
    changed = true;
  }
  return changed;
}

const reflect = x => 1 - Math.abs(Math.abs(x % 2) - 1);

// At a fixed height the motion is specular. Count vertical traversals
// separately so that moving the piston never rewinds the particle clock.
export function position(i, dim, distance, traversals) {
  const p = tracks[i];
  distance -= p.distance;
  const y = reflect(p.y + p.vy * (traversals - p.traversals));
  if (dim === 2) return { x: radius * (2 * reflect(p.x + p.vx * distance / (2 * radius)) - 1), y, z: 0 };
  const travel = p.along + p.speed * distance;
  const chord = 2 * p.half;
  const theta = p.direction + Math.floor(travel / chord) * p.turn;
  const along = travel % chord - p.half;
  const c = Math.cos(theta), s = Math.sin(theta);
  return { x: along * c - p.offset * s, y, z: along * s + p.offset * c };
}
