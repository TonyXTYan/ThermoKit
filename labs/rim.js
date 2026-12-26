import { isoPlane, isoRing } from "./iso.js";

// The shaft points along y. The near face lies in the xz plane,
// so rotate the circular drawing in that plane before projecting it.
export function wheelFace(depth, radius, angle, details) {
  const back = depth ? `<path class="rim-depth" d="${isoRing("xz",0,-11,0,radius)}" fill="var(--trough)" stroke="var(--soft)" stroke-width="2"/>` : "";
  const plane = depth ? isoPlane("xz")+" scale(1 -1)" : "scale(1)";
  return `${back}<g transform="${plane}">
    <circle r="${radius}" fill="var(--trough)" stroke="var(--ink)" stroke-width="2.4"/>
    <circle r="${radius - 9}" fill="var(--paper)" stroke="var(--soft)" stroke-width="1.8"/>
    <g class="flywheel" transform="rotate(${angle})">
      ${Array.from({length:6},(_,i)=>`<path transform="rotate(${60*i})" d="M0 6V${radius-10}" stroke="var(--edge)" stroke-width="3"/>`).join("")}
      <path d="M-7 -${radius-5}h14" stroke="var(--accent)" stroke-width="7" stroke-linecap="round"/>
      ${details}
      <circle r="7" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>
      <circle r="3" fill="var(--soft)"/>
    </g>
  </g>`;
}
