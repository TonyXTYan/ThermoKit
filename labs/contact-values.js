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
