import { isoPath, isoRing } from "./iso.js";

// Air moves along −y. The section plane passes through the centreline
// and the two tangent points of every circular xz cross-section.
const ink = "var(--ink)", soft = "var(--soft)", side = "var(--trough)";
export const station = (s,r = 0) => [r/Math.SQRT2, -s, -r/Math.SQRT2];
export const sectionPath = points => isoPath(points.map(([s,r]) => station(s,r)));

// Project one half of a circular section, from the upper edge to the lower.
function rim(s,r,front = true) {
  return Array.from({length:17},(_,i) => {
    const a = Math.PI*i/16;
    const u = -r*Math.cos(a)/Math.SQRT2, v = (front ? 1 : -1)*r*Math.sin(a)/Math.SQRT2;
    return [u+v,-s,v-u];
  });
}

export function jetShell(profile, inside) {
  const [a,r] = profile[0], [b,R] = profile.at(-1);
  const wall = (sign, inset) => profile.map(([s,t]) => station(s,sign*(t-inset)));
  const casing = wall(-1,0).concat(rim(b,R),wall(1,0).reverse(),rim(a,r,false).reverse());
  const face = sign => isoPath(wall(sign,0).concat(wall(sign,7).reverse()),true);
  return `<g class="jet-shell" stroke-linejoin="round" stroke-width="1.8">
    <path d="${isoPath(casing,true)}" fill="var(--well)" stroke="${soft}"/>
    ${profile.slice(1,-1).map(([s,t]) => `<path d="${isoPath(rim(s,t-7,false))}" stroke="var(--line)" fill="none"/>`).join("")}
    <path d="${face(-1)}" fill="var(--edge)" stroke="${soft}"/>
    <path d="${face(1)}" fill="${side}" stroke="${soft}"/>
    <path d="${isoRing("xz",0,-a,0,r)}${isoRing("xz",0,-a,0,r-6)}"
      fill="${side}" stroke="${ink}" fill-rule="evenodd"/>
    <path d="${isoPath(rim(b,R).concat(rim(b,R-6).reverse()),true)}" fill="${side}" stroke="${ink}"/>
    ${inside}
  </g>`;
}

export function inletSpike() {
  const ring = rim(53,14,false);
  return `<g stroke="${ink}" stroke-width="1.6" stroke-linejoin="round">
    <path d="${isoPath([station(98), ...ring],true)}" fill="var(--edge)"/>
    <path d="${isoPath([station(-13), ...ring],true)}" fill="${side}"/>
  </g>`;
}
