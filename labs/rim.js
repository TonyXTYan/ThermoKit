import { isoPlane, isoRing } from "./iso.js";

// Both crank-driven engines use the same six-spoke rim. A single index
// shows rotation even at small angular increments.
export function spokedWheel(radius,angle) {
  const ink = "var(--ink)", rim = "var(--trough)", hot = "var(--accent)";
  return `<g class="flywheel" transform="rotate(${angle})">
    <g transform="scale(${radius/77})">
      ${Array.from({length:6},(_,i)=>`<path transform="rotate(${60*i})" d="M-6 -9L-3 -69H3L6 -9Z" fill="${rim}" stroke="var(--soft)" stroke-width="1.8"/>`).join("")}
      <circle r="71" fill="none" stroke="${ink}" stroke-width="12"/>
      <circle r="71" fill="none" stroke="${rim}" stroke-width="8"/>
      <path d="M-8 -71H8" stroke="${hot}" stroke-width="8" stroke-linecap="round"/>
      <circle r="13" fill="${rim}" stroke="${ink}" stroke-width="2"/>
      <circle r="7" fill="var(--paper)" stroke="${ink}" stroke-width="2"/>
    </g>
  </g>`;
}

// The shaft points along y. The near face lies in the xz plane,
// so rotate the circular drawing in that plane before projecting it.
export function wheelFace(depth, radius, angle, details) {
  const back = depth ? `<path class="rim-depth" d="${isoRing("xz",0,-11,0,radius)}" fill="var(--trough)" stroke="var(--soft)" stroke-width="2"/>` : "";
  const plane = depth ? isoPlane("xz")+" scale(1 -1)" : "scale(1)";
  if (!details) {
    const offset = depth ? `<circle class="rim-depth" transform="${isoPlane("xz",0,-9,0)}" r="${radius*71/77}" fill="none" stroke="var(--soft)" stroke-width="7"/>` : "";
    return `${offset}<g transform="${plane}">${spokedWheel(radius,angle)}</g>`;
  }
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
