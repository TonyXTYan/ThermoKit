import { addScaled, dot, finite, sub, unit, vector } from './contact-utils.js';

function body(p, d) {
  if (finite(p?.m) <= 0) throw new RangeError('Mass must be positive');
  const size = vector(p.x, d);
  vector(p.v, size);
  return size;
}

// Change of relative velocity. The impulse divided by reduced mass has the same
// normal-to-tangential ratio as the impulse itself, so the Coulomb cap applies here.
function velocityChange(relative, n, restitution, friction) {
  const speed = dot(relative, n);
  if (speed >= 0) return n.map(() => 0);
  const change = finite(-(1 + restitution) * speed);
  const normal = n.map(x => x * change);
  if (friction === 0) return normal;

  const tangent = addScaled(relative, n, -speed);
  const slip = finite(Math.hypot(...tangent));
  if (slip === 0) return normal;
  return addScaled(normal, tangent, -Math.min(1, friction * change / slip));
}

/**
 * Resolve one instantaneous contact at the supplied positions in one inertial frame.
 * The unit normal points from b towards a. A null b is a fixed wall. Use consistent
 * mass, length and time units. Restitution and Coulomb friction are dimensionless.
 * Translation only, with no torque, rolling or persistent contact forces.
 */
export function resolveContact(a, b, contact, options = {}) {
  const d = body(a);
  if (b !== null) body(b, d);
  const { normal, depth } = contact ?? {};
  vector(normal, d);
  if (Math.abs(Math.hypot(...normal) - 1) > 1e-12) throw new RangeError('Expected a unit normal');
  if (finite(depth) < 0) throw new RangeError('Invalid penetration depth');
  if (!options || typeof options !== 'object' || Array.isArray(options)) throw new RangeError('Invalid options');
  const { restitution = 1, friction = 0 } = options;
  if (finite(restitution) < 0 || restitution > 1) {
    throw new RangeError('Restitution must be between zero and one');
  }
  if (finite(friction) < 0) throw new RangeError('Invalid friction coefficient');

  const n = unit(normal);
  const delta = velocityChange(b === null ? a.v : sub(a.v, b.v), n, restitution, friction);
  const apply = (p, share) => ({
    ...p,
    x: addScaled(p.x, n, share * depth),
    v: addScaled(p.v, delta, share),
  });
  if (b === null) return { a: apply(a, 1), b: null };

  // Inverse-mass shares are m_b / (m_a + m_b) and m_a / (m_a + m_b).
  // Scale first so even two very large masses have a finite sum.
  const scale = Math.max(a.m, b.m);
  const ma = a.m / scale;
  const mb = b.m / scale;
  if (ma === 0 || mb === 0) throw new RangeError('Mass ratio underflow');
  return { a: apply(a, mb / (ma + mb)), b: apply(b, -ma / (ma + mb)) };
}
