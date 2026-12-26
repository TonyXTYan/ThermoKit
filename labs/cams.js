import { camPosition } from "../js/stirling.js";
import { wheelFace } from "./rim.js";

const ink = "var(--ink)", paper = "var(--paper)";
const colours = ["var(--accent)", "var(--blue)"];
const fmt = x => Number(x.toFixed(3));
export const stroke = 25;
const offsets = [-72, 13];
const grooves = new WeakMap();

// Two tracks on one face. The rollers lie on opposite sides of the
// horizontal diameter, drawn along the local y axis then rotated −90°.
// Invert each rotation to find the point machined into the face at rest.
function tracks(path) {
  if (grooves.has(path)) return grooves.get(path);
  const min = 1 / path.ratio;
  const svg = [[min,1,0,0,min],[0,0,1,min,0]].map((levels,side) => {
    const points = Array.from({ length: 240 }, (_,i) => {
      const a = i * Math.PI / 120, j = Math.floor(i/60), f = camPosition(i/60)-j;
      const y = offsets[side] + stroke*((1-f)*levels[j] + f*levels[j+1]);
      return fmt(y*Math.sin(a)) + " " + fmt(y*Math.cos(a));
    });
    const d = "M"+points.join("L")+"Z";
    return `<path d="${d}" stroke="${colours[side]}" stroke-width="6" fill="none"/>
      <path class="cam-groove" d="${d}" stroke="${paper}" stroke-width="2.3" fill="none"/>`;
  }).join("");
  grooves.set(path,svg);
  return svg;
}

export function camDrive({ gas, path, depth }, cam, hotTravel, coldTravel, yoke, rodStart, spacing) {
  const angle = fmt(gas.angle*180/Math.PI);
  // Both rigid offset arms run in front of the disc. At each end a pin
  // parallel to the shaft links the arm to its roller on the cam face.
  const arms = [hotTravel,coldTravel].map((height,side) => {
    const x = fmt(offsets[side]+height), z = side ? spacing : -spacing;
    const d = `M${cam.p(rodStart+height,yoke,z)}L${cam.p(x,yoke,z)}L${cam.p(x,yoke)}`;
    return `<g class="yoke">
      <path d="${d}" fill="none" stroke="${paper}" stroke-width="10"/>
      <path d="${d}" fill="none" stroke="${ink}" stroke-width="5"/>
      <path d="M${cam.p(x,yoke)}L${cam.p(x,0)}" stroke="var(--soft)" stroke-width="7"/>
      <g transform="${cam.plane(0,yoke)} rotate(-90)">
        <circle cx="${z}" cy="${x}" r="4" fill="${colours[side]}"/>
        <circle cy="${x}" r="4" fill="${colours[side]}"/>
      </g>
      <g transform="${cam.plane(0,0)} rotate(-90)">
        <circle class="follower" cy="${x}" r="4.8" stroke="${ink}" stroke-width="2" fill="${paper}"/>
        <circle cy="${x}" r="2.7" fill="${colours[side]}"/>
      </g>
    </g>`;
  }).join("");
  return `<g class="cam-drive">
    ${depth ? `<circle class="rim-depth" transform="${cam.plane(0,-10)}" r="82" fill="var(--trough)" stroke="var(--soft)" stroke-width="2"/>` : ""}
    <g transform="${cam.plane(0,0)} rotate(-90)">
      ${wheelFace(false,82,angle,tracks(path),path.inertia)}
    </g>
    ${arms}
  </g>`;
}
