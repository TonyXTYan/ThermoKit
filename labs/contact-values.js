// Resolve close approaches to equilibrium without labelling a small positive
// entropy gain as zero. Keep the same precision on both sides of a comparison.
export function pair(a,b,digits=1) {
  while (a!==b && digits<9 && a.toFixed(digits)===b.toFixed(digits)) digits++;
  return [a.toFixed(digits),b.toFixed(digits)];
}

export function small(value,digits=3) {
  const rounded = value.toFixed(digits);
  return (value && +rounded===0 ? value.toPrecision(2) : rounded).replace("-","−");
}

// Show enough places on both cells to resolve a small net entropy gain.
// The balance itself always uses the unrounded values.
export function signedEntropy(change,total) {
  const digits = total>0 ? Math.min(9,Math.max(3,-Math.floor(Math.log10(total)))) : 3;
  return (change>0 ? "+" : "") + small(change,digits) + " J/K";
}

/** A temperature as text. That of magnets passes through infinity to negative values. */
export const kelvins = (T, digits=1) => (Math.abs(T)>=1e5 ? "∞" : Math.abs(T)>=1e4 ? T.toFixed(0) : T.toFixed(digits)).replace("-","−");
