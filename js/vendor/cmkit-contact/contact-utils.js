// Shared checks and vector operations for 2D and 3D contacts.
export function finite(n) {
  if (!Number.isFinite(n)) throw new RangeError('Expected a finite number');
  return n;
}

export function vector(x, d = x?.length) {
  if (!Array.isArray(x) || (d !== 2 && d !== 3) || x.length !== d) {
    throw new RangeError('Expected matching two- or three-dimensional vectors');
  }
  for (const component of x) finite(component);
  return d;
}

export function ball(a, moving = false, d) {
  d = vector(a?.x, d);
  if (finite(a.r) <= 0) throw new RangeError('Radius must be positive');
  if (moving) vector(a.v, d);
  return d;
}

export function bounds(box, d) {
  d = vector(box?.min, d);
  vector(box.max, d);
  if (box.min.some((lo, i) => lo >= box.max[i])) {
    throw new RangeError('Each minimum must be less than its maximum');
  }
}

export function duration(dt) {
  if (finite(dt) < 0) throw new RangeError('Time interval must be non-negative');
  return dt;
}

export const dot = (a, b) => finite(a.reduce((sum, x, i) => sum + x * b[i], 0));
export const sub = (a, b) => a.map((x, i) => finite(x - b[i]));
export const addScaled = (x, v, t) => x.map((p, i) => finite(p + t * v[i]));

export function unit(v) {
  const scale = Math.max(...v.map(Math.abs));
  if (scale === 0) throw new RangeError('Direction cannot be zero');
  const scaled = v.map(x => x / scale);
  const length = Math.hypot(...scaled);
  return scaled.map(x => finite(x / length));
}

// Allow for round-off in the projections at a tangent or the end of a step.
// Use a relative band so changing length or time units does not change it.
export const snap = (a, b) => Math.abs(a - b) <= 16 * Number.EPSILON * b ? b : a;
export function inStep(t, dt) {
  if (t <= dt) return t;
  return snap(t, dt) === dt ? dt : null;
}
