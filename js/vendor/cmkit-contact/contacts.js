// Use one inertial frame and consistent units. Normals point out of the obstacle
// (the second ball for a pair). A sweep includes both ends of [0, dt].
import { addScaled, ball, dot, duration, finite, inStep, snap, sub, unit, vector } from './contact-utils.js';

const length = x => finite(Math.hypot(...x));
const firstAxis = x => x.map((_, i) => i === 0 ? 1 : 0);
const initial = (hit, moving) => moving ? { ...hit, time: 0 } : hit;

// Remove the component parallel to a unit vector. Expanding the double cross
// product avoids subtracting two large, almost equal vectors for long sweeps.
function transverse(x, axis) {
  return x.map((xi, i) =>
    finite(axis.reduce((sum, u, j) => sum + (xi * u - x[j] * axis[i]) * u, 0)));
}

// First entry into a ball at the origin from outside. In the frame moving
// along the ray, the closest approach and half-chord form a right triangle.
function entry(x, v, radius, dt) {
  const speed = length(v);
  const distance = length(x);
  if (distance <= radius || speed === 0) return null;
  const direction = unit(v);
  const along = -dot(x, direction);
  if (along <= 0) return null;
  const closest = transverse(x, direction);
  const miss = snap(length(closest), radius);
  if (miss > radius) return null;
  const half = radius * Math.sqrt(((radius - miss) / radius) * (1 + miss / radius));
  // Rationalise along - half near initial contact, using
  // (along - half)(along + half) = (distance - radius)(distance + radius).
  const travel = half <= along / 2 ? along - half
    : (distance - radius) * ((1 + radius / distance) / (along / distance + half / distance));
  const time = inStep(travel / speed, dt);
  if (time === null) return null;
  return { time, normal: unit(addScaled(closest, direction, -half)), depth: 0 };
}

function pair(a, b, dt) {
  const moving = dt !== undefined;
  ball(b, moving, ball(a, moving));
  const x = sub(a.x, b.x);
  const radius = finite(a.r + b.r);
  const distance = snap(length(x), radius);
  if (distance <= radius) {
    const normal = distance === 0 ? firstAxis(x) : unit(x);
    return initial({ point: addScaled(b.x, normal, b.r), normal, depth: radius - distance }, moving);
  }
  if (!moving) return null;
  const hit = entry(x, sub(a.v, b.v), radius, dt);
  return hit && { ...hit, point: addScaled(addScaled(b.x, b.v, hit.time), hit.normal, b.r) };
}

/** The point is on b. Coincident centres use the positive first coordinate axis. */
export const ballContact = (a, b) => pair(a, b);
export const sweepBalls = (a, b, dt) => pair(a, b, duration(dt));

function againstPlane(a, plane, dt) {
  const moving = dt !== undefined;
  const d = ball(a, moving);
  vector(plane?.point, d);
  vector(plane.normal, d);
  const normal = unit(plane.normal);
  const distance = dot(sub(a.x, plane.point), normal);
  const gap = finite(snap(distance, a.r) - a.r);
  if (gap <= 0) {
    return initial({ point: addScaled(a.x, normal, -distance), normal, depth: Math.abs(gap) }, moving);
  }
  if (!moving) return null;
  const speed = -dot(a.v, normal);
  if (speed <= 0) return null;
  const time = inStep(gap / speed, dt);
  if (time === null) return null;
  return { point: addScaled(addScaled(a.x, a.v, time), normal, -a.r), normal, depth: 0, time };
}

/** The fixed plane's normal points into the permitted half-space. */
export const planeContact = (a, plane) => againstPlane(a, plane);
export const sweepPlane = (a, plane, dt) => againstPlane(a, plane, duration(dt));

// Deterministic perpendicular when the centre lies exactly on a segment.
function perpendicular([x, y, z]) {
  if (z === undefined) return [-y, x];
  return unit(Math.abs(x) > Math.abs(z) ? [-y, x, 0] : [0, -z, y]);
}

function againstSegment(a, segment, dt) {
  const moving = dt !== undefined;
  const d = ball(a, moving);
  vector(segment?.start, d);
  vector(segment.end, d);
  const { start, end } = segment;
  const edge = sub(end, start);
  const size = length(edge);
  const axis = size === 0 ? null : unit(edge);
  const x = sub(a.x, start);
  const along = axis ? dot(x, axis) : 0;
  const interior = along > 0 && along < size;
  const point = interior ? addScaled(start, axis, along) : [...(along <= 0 ? start : end)];
  const offset = interior ? transverse(x, axis) : sub(a.x, point);
  const distance = snap(length(offset), a.r);
  if (distance <= a.r) {
    const normal = distance > 0 ? unit(offset) : axis ? perpendicular(axis) : firstAxis(x);
    return initial({ point, normal, depth: a.r - distance }, moving);
  }
  if (!moving) return null;

  // The swept target for the centre is a capsule. Check each end and
  // the infinite cylinder, keeping side hits only between the two ends.
  let first = null;
  for (const tip of [start, end]) {
    const hit = entry(sub(a.x, tip), a.v, a.r, dt);
    if (hit && (!first || hit.time < first.time)) first = { ...hit, point: [...tip] };
  }
  if (!axis) return first;
  const side = entry(transverse(x, axis), transverse(a.v, axis), a.r, dt);
  if (side && (!first || side.time < first.time)) {
    const at = finite(along + dot(a.v, axis) * side.time);
    if (at >= 0 && at <= size) return { ...side, point: addScaled(start, axis, at) };
  }
  return first;
}

/** Both sides and endpoints are solid. A zero-length segment is a point. */
export const segmentContact = (a, segment) => againstSegment(a, segment);
export const sweepSegment = (a, segment, dt) => againstSegment(a, segment, duration(dt));
