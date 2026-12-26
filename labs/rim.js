import { isoPlane, isoRing } from "./iso.js";

// Illustrate the selected inertia as a uniform annulus. At constant
// thickness along the shaft and density, I ∝ R⁴ − r⁴. Choose r = 0.7R
// for 0.20 kg m². The spokes and the cam tracks carry no modelled mass.
// The four-stroke sketch has no inertia control, so retain its fixed rim.
export function innerRadius(radius,inertia) {
  return inertia == null ? radius*65/77 : radius*(1-(1-.7**4)*inertia/.2)**.25;
}

// Both crank-driven engines use the same six-spoke rim. A single index
// shows rotation even at small angular increments.
export function spokedWheel(radius,angle,inertia) {
  const ink = "var(--ink)", rim = "var(--trough)", hot = "var(--accent)";
  const inner = innerRadius(77,inertia), width = 77-inner, mid = 77-width/2;
  return `<g class="flywheel" transform="rotate(${angle})">
    <g transform="scale(${radius/77})">
      ${Array.from({length:6},(_,i)=>`<path transform="rotate(${60*i})" d="M-6 -9L-3 -${inner}H3L6 -9Z" fill="${rim}" stroke="var(--soft)" stroke-width="1.8"/>`).join("")}
      <circle class="wheel-rim" r="${mid}" fill="none" stroke="var(--soft)" stroke-width="${width}"/>
      <circle r="77" fill="none" stroke="${ink}" stroke-width="1.6"/>
      <path d="M0 -${inner}V-77" stroke="${hot}" stroke-width="13" stroke-linecap="butt"/>
      <circle r="13" fill="${rim}" stroke="${ink}" stroke-width="2"/>
      <circle r="7" fill="var(--paper)" stroke="${ink}" stroke-width="2"/>
    </g>
  </g>`;
}

// The shaft points along y. The near face lies in the xz plane,
// so rotate the circular drawing in that plane before projecting it.
export function wheelFace(depth, radius, angle, details, inertia) {
  const back = depth ? `<path class="rim-depth" d="${isoRing("xz",0,-11,0,radius)}" fill="var(--trough)" stroke="var(--soft)" stroke-width="2"/>` : "";
  const plane = depth ? isoPlane("xz")+" scale(1 -1)" : "scale(1)";
  if (!details) {
    const width = radius-innerRadius(radius,inertia);
    const offset = depth ? `<circle class="rim-depth" transform="${isoPlane("xz",0,-9,0)}" r="${radius-width/2}" fill="none" stroke="var(--edge)" stroke-width="${width}"/>` : "";
    return `${offset}<g transform="${plane}">${spokedWheel(radius,angle,inertia)}</g>`;
  }
  const inner = innerRadius(radius,inertia);
  return `${back}<g transform="${plane}">
    <circle r="${radius}" fill="var(--soft)" stroke="var(--ink)" stroke-width="2.4"/>
    <circle class="wheel-rim" r="${inner}" fill="var(--paper)"/>
    <g class="flywheel" transform="rotate(${angle})">
      ${Array.from({length:6},(_,i)=>`<path transform="rotate(${60*i})" d="M0 6V${inner}" stroke="var(--edge)" stroke-width="3"/>`).join("")}
      <path d="M0 -${inner}V-${radius}" stroke="var(--accent)" stroke-width="13" stroke-linecap="butt"/>
      ${details}
      <circle r="7" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>
      <circle r="3" fill="var(--soft)"/>
    </g>
  </g>`;
}
