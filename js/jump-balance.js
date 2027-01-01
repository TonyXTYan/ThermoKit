// One trial per step. A failed or rejected trial leaves the state unchanged.
function probability(x) {
  if (!(Number.isFinite(x) && x >= 0 && x <= 1))
    throw new RangeError("Expected a finite probability in [0,1]");
  return x;
}

function transition({target, proposal, acceptance}) {
  const capacity = probability(proposal) * probability(acceptance);
  if (probability(target) > 0 && capacity === 0 && proposal > 0 && acceptance > 0)
    throw new RangeError("Transition capacity underflows");
  return Math.min(target, capacity);
}

/** p is the probability of state 0. Positive current carries weight to state 1.
 * The stationary probability of state 0 is unique unless both jumps vanish.
 */
export function jumpBalance({p, forward, reverse}) {
  probability(p);
  const f = transition(forward), r = transition(reverse);
  // Subtract before rounding either tiny probability flux to a subnormal.
  const scale = 2**54;
  return {
    forward: f, reverse: r,
    missedForward: forward.target - f, missedReverse: reverse.target - r,
    current: (p*(f*scale) - (1-p)*(r*scale))/scale,
    stationary: f+r === 0 ? null : r/(f+r),
  };
}
