import { wheelFace } from "./rim.js";
import { chargeTint } from "./piston-response.js";

// Drawing coordinates are x across the bore, y along the crankshaft and
// h down from the cylinder head end of the page (world z = −h).
export const mechanism = {
  radius: 35, rod: 122.5, axis: 230, crownDepth: 18, skirt: 10,
  bore: 35, wall: 6, barrelEnd: 164, pistonRadius: 34, skirtOpening: 26, crownThickness: 8,
  smallEye: 7, bigEye: 10, halfWidth: 4, pinRadius: 5, webRadius: 8,
  webInner: 6, webOuter: 12, bearing: 27, bush: 5,
  wheelY: -50, wheelRadius: 55, bed: 288,
};
const { radius, rod, axis, crownDepth, bore, wall, barrelEnd, pistonRadius, skirt, skirtOpening, crownThickness,
  smallEye, bigEye, halfWidth, pinRadius, webRadius, webInner, webOuter, bearing, bush,
  wheelY, wheelRadius, bed } = mechanism;
const ink = "var(--ink)", soft = "var(--soft)", accent = "var(--accent)";
const body = "var(--trough)", paper = "var(--paper)", edge = "var(--edge)";
const fmt = x => Number(x.toFixed(3));
export const topCrown = axis - radius - rod - crownDepth;

export function sliderCrank(angle, compression) {
  const x = -radius * Math.sin(angle), h = axis + radius * Math.cos(angle);
  const wrist = h - Math.sqrt(rod ** 2 - x ** 2);
  const crown = wrist - crownDepth;
  const roof = topCrown - 2 * radius / (compression - 1);
  return { x, h, wrist, crown, roof };
}

// Two main journals stop at the outer webs. Only the offset crankpin joins
// them. At bottom dead centre the connecting rod passes through the gap.
export function runningGear({ x, h, wrist }, degrees, inertia) {
  const point = (x, h) => [x, h].map(fmt).join(" ");
  const plane = (x, h) => "translate(" + point(x, h) + ")";
  const hub = (x, h, r, fill, outline = ink) =>
    `<circle transform="${plane(x,h)}" r="${r}" fill="${fill}" stroke="${outline}" stroke-width="2"/>`;
  function bearingBlock() {
    return `<g class="bearing" transform="${plane(0,axis)}" stroke="${soft}" stroke-width="2" fill="${body}">
      <path d="M-12 ${bed-axis}H12L7 9H-7Z"/><circle r="12"/><circle r="7" fill="${paper}"/>
    </g>`;
  }
  function web(near) {
    const shape = `<path d="M0 0V${radius}" stroke-linecap="round" stroke-width="${2*webRadius}"/>`;
    return `<g class="crank-web">
      <g transform="${plane(0,axis)} rotate(${degrees})" stroke="${near ? accent : edge}">
        ${shape}<path d="M0 0V${radius}" stroke="${body}" stroke-width="5"/>
      </g></g>`;
  }
  const base = `M-24 ${bed}h48v4h-48Z`;
  const rear = `<g class="shaft" transform="translate(0 ${axis})">
      <g transform="translate(${point(0,0)})">${wheelFace(false,wheelRadius,degrees,"",inertia)}</g>
    </g>
    <g class="frame" stroke="${soft}" stroke-width="2" fill="${body}">
      <path d="${base}"/>
      <path transform="${plane(0,0)}" d="M-27 ${barrelEnd}L-6 ${axis}H6L27 ${barrelEnd}" stroke-width="5" fill="none"/>
    </g>
    ${bearingBlock()}
    ${web(false)}
    ${hub(0,axis,pinRadius,body,soft)}`;
  // In the straight-on section the near bearing is removed alongside
  // the front of the cylinder. Keep the web visible at dead centre.
  const front = `${web(true)}
    ${hub(x,h,pinRadius,paper,ink)}
    ${hub(0,axis,pinRadius,ink,soft)}`;
  const linkage = `<g class="connecting-rod" fill="none" stroke-linecap="round">
      <path d="M0 ${fmt(wrist)}L${point(x,h)}" stroke="${paper}" stroke-width="13"/>
      <path d="M0 ${fmt(wrist)}L${point(x,h)}" stroke="${soft}" stroke-width="8"/>
      <path transform="${plane(0,0)}" d="M0 ${fmt(wrist)}L${fmt(x)} ${fmt(h)}" stroke="${ink}" stroke-width="8"/>
      ${hub(0,wrist,smallEye,paper)}
      ${hub(0,wrist,3,soft)}
      ${hub(x,h,bigEye,paper)}
      <g class="crankpin">
        ${hub(x,h,pinRadius,accent)}
      </g>
    </g>`;
  return { rear, linkage, front };
}

function heatMark(roof, direction, colour, width) {
  if (direction === null) return "";
  if (!direction) {
    const lines = Array.from({length:9},(_,i) => `M${-35+i*8} ${fmt(roof-1)}l5 -5`);
    return `<path d="${lines.join("")}" stroke="${colour}" stroke-width="1.3"/>`;
  }
  // Anchor each arrow to the cut edge, keeping its head upright.
  const arrows = [-17,0,17].map(x => {
    return `<path transform="translate(${fmt(x)} ${fmt(roof-17)}) scale(1 ${direction})" d="M0 -6v12m-5 -5l5 5 5 -5"/>`;
  });
  return `<g class="heat-arrows" stroke="${colour}" stroke-width="${width}" stroke-linejoin="round" fill="none">${arrows.join("")}</g>`;
}

// Passing null for direction leaves the head free for ports and valves.
export function cylinder(mechanism, T, direction, colour, light, width=3) {
  const {roof,crown,wrist} = mechanism;
  const {tone,opacity} = chargeTint(T,light);
  const r = bore + wall, top = fmt(roof - 7);
  const height = fmt(crown - roof);
  const underside = crownThickness - crownDepth;
  const back = `<rect x="-${bore}" y="${top}" width="${2*bore}" height="${fmt(barrelEnd-top)}" fill="var(--well)" stroke="${edge}" stroke-width="1.5"/>`;
  return `<g class="cylinder">${back}
    <g class="section">
      <path d="M-${r} ${barrelEnd}V${top}H${r}V${barrelEnd}H${bore}V${fmt(roof)}H-${bore}V${barrelEnd}Z"
        stroke="${soft}" fill="${body}" stroke-width="1.6"/>
      <g class="charge" transform="translate(0 ${fmt(roof)})">
        <rect x="-${bore}" width="${2*bore}" height="${height}" fill="var(--well)"/>
        <rect x="-${bore}" width="${2*bore}" height="${height}" fill="${tone}" opacity="${opacity}"/>
      </g>
      <path class="clearance" d="M${r+3} ${fmt(roof)}h9m-4.5 0V${topCrown}m-4.5 0h9" fill="none" stroke="${ink}" stroke-width="1.6"/>
      <rect x="-${r}" y="${top}" width="${2*r}" height="7" fill="${body}" stroke="${colour}" stroke-width="1.7"/>
      <path d="M-${r+3} ${barrelEnd}h11M${r+3} ${barrelEnd}h-11" stroke="${ink}" stroke-width="3"/>
      <g class="piston" transform="translate(0 ${fmt(wrist)})" stroke="${ink}" stroke-width="1.8" fill="${body}">
        <path d="M-${pistonRadius} -${crownDepth}H${pistonRadius}V${skirt}H${skirtOpening}V${underside}H12L8 4H-8L-12 ${underside}H-${skirtOpening}V${skirt}H-${pistonRadius}Z"/>
        <path d="M-33 -13H33" stroke="${soft}" stroke-width="1.4"/>
      </g>
    </g>${heatMark(roof,direction,colour,width)}</g>`;
}
