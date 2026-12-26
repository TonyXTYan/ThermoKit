// Project the circular sections of the duct as ellipses. Join the
// stations along two generators to show the section through the wall.
const ink = "var(--ink)", soft = "var(--soft)", edge = "var(--edge)";
const well = "var(--well)", side = "var(--trough)";
const round = n => Number(n.toFixed(2));
const rx = r => round(.32*r);
const axial = (sign, profile) => profile.map(([x,r]) => `${x} ${sign*r}`).join("L");
function outline(profile, radius) {
  const lip = `a${rx(radius)} ${radius} 0 0 0 0 ${round(2*profile.at(-1)[1])}`;
  return `M${axial(-1,profile)}${lip}L${axial(1,profile.slice(0,-1).reverse())}Z`;
}

export function jetShell(profile, inside) {
  const [a,r] = profile[0], [b,R] = profile.at(-1);
  const cut = profile.map(([x,y],i) => [round(x - .18*y + (!i ? 20 : 0)), round(.8*y-4)]);
  return `<g class="jet-shell" stroke-linejoin="round">
    <path d="${outline(profile,R)}" fill="${side}" stroke="${soft}" stroke-width="2"/>
    <path d="${outline(cut,R)}" fill="${well}" stroke="${ink}" stroke-width="1.7"/>
    <ellipse cx="${a}" rx="${rx(r)}" ry="${r}" fill="${side}" stroke="${ink}" stroke-width="2"/>
    <ellipse cx="${a}" rx="${rx(r-6)}" ry="${r-6}" fill="${well}" stroke="${edge}" stroke-width="1.5"/>
    ${inside}
    <path d="M${b} ${-R}a${rx(R)} ${R} 0 0 0 0 ${2*R}h10a${rx(R)} ${R} 0 0 1 0 ${-2*R}Z"
      fill="${edge}" stroke="${soft}" stroke-width="1.5"/>
  </g>`;
}

export function inletSpike() {
  return `<g stroke="${soft}" stroke-width="1.8" stroke-linejoin="round">
    <path d="M57 0L136 -23L190 0L136 23Z" fill="${edge}"/>
    <path d="M57 0L136 -23a${rx(23)} 23 0 0 0 0 46Z" fill="${side}"/>
  </g>`;
}
