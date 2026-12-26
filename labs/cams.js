import { camPosition } from "../js/stirling.js";
import { wheelFace } from "./rim.js";

const ink = "var(--ink)", paper = "var(--paper)";
const colours = ["var(--accent)", "var(--blue)"];
const fmt = x => Number(x.toFixed(3));
const centre = 210;
export const stroke = 25;
const offsets = [-72, 13];
const grooves = new WeakMap();

// Two concentric tracks on ONE face. The hot roller travels above
// the shaft, the cold roller below it. For each shaft angle invert
// the rotation to find the point machined into the face at rest.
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

export function camDrive({ gas, path, depth }, left, right) {
  const angle = fmt(gas.angle*180/Math.PI);
  // The rigid offset arms translate vertically with the pistons. Both
  // rollers are on the vertical diameter, unchanged by the projection.
  const arms = [left,right].map((height,side) => {
    const x = side ? 165 : -165, y = fmt(offsets[side]+height);
    const d = `M${x} ${fmt(100+height-centre)}V${y}H0`;
    return `<g class="yoke">
      <path d="${d}" fill="none" stroke="${paper}" stroke-width="9"/>
      <path d="${d}" fill="none" stroke="${ink}" stroke-width="4.5"/>
      <circle cx="${x}" cy="${y}" r="4" fill="${colours[side]}"/>
      <circle class="follower" cy="${y}" r="6.3" stroke="${ink}" stroke-width="2" fill="${paper}"/>
      <circle cy="${y}" r="3.5" fill="${colours[side]}"/>
    </g>`;
  }).join("");
  return `<g class="cam-drive" transform="translate(255 ${centre})">
    ${wheelFace(depth,82,angle,tracks(path))}
    ${arms}
  </g>`;
}
