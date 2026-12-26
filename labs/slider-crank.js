import { iso, isoPlane } from "./iso.js";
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
export function runningGear({ x, h, wrist }, degrees, depth, inertia) {
  const point = (x, y, h) => (depth ? iso(x, y, -h) : [x, h]).map(fmt).join(" ");
  const plane = (x, y, h) => depth ? isoPlane("xz", x, y, -h) + " scale(1 -1)" : "translate(" + point(x, y, h) + ")";
  const line = (x, y, h, y2, r, colour) => depth ? `<path d="M${point(x,y,h)}L${point(x,y2,h)}" stroke="${colour}" stroke-width="${2*r}" stroke-linecap="round"/>` : "";
  const hub = (x, y, h, r, fill, outline = ink) =>
    `<circle transform="${plane(x,y,h)}" r="${r}" fill="${fill}" stroke="${outline}" stroke-width="2"/>`;
  function bearingBlock(y) {
    return `<g class="bearing" transform="${plane(0,y,axis)}" stroke="${soft}" stroke-width="2" fill="${body}">
      <path d="M-12 ${bed-axis}H12L7 9H-7Z"/><circle r="12"/><circle r="7" fill="${paper}"/>
    </g>`;
  }
  function web(y, near) {
    const shape = `<path d="M0 0V${radius}" stroke-linecap="round" stroke-width="${2*webRadius}"/>`;
    return `<g class="crank-web">
      ${depth ? `<g transform="${plane(0,y-(webOuter-webInner),axis)} rotate(${degrees})" stroke="${soft}">${shape}</g>` : ""}
      <g transform="${plane(0,y,axis)} rotate(${degrees})" stroke="${near ? accent : edge}">
        ${shape}<path d="M0 0V${radius}" stroke="${body}" stroke-width="5"/>
      </g></g>`;
  }
  const heel = bearing + bush;
  const base = depth ? `M${point(-14,heel,bed)}L${point(-14,-heel,bed)}L${point(14,-heel,bed)}L${point(14,heel,bed)}Z`
    : `M-24 ${bed}h48v4h-48Z`;
  const rear = `<g class="shaft" transform="translate(0 ${axis})">
      <g transform="translate(${point(0,wheelY,0)})">${wheelFace(depth,wheelRadius,degrees,"",inertia)}</g>
    </g>
    <g class="frame" stroke="${soft}" stroke-width="2" fill="${body}">
      <path d="${base}"/>
      <path transform="${plane(0,-bearing,0)}" d="M-27 ${barrelEnd}L-6 ${axis}H6L27 ${barrelEnd}" stroke-width="5" fill="none"/>
    </g>
    ${bearingBlock(-bearing)}
    ${line(0,wheelY,axis,-webOuter,pinRadius,ink)}
    ${web(-webInner,false)}
    ${hub(0,-webInner,axis,pinRadius,body,soft)}`;
  // In the straight-on section the near bearing is removed alongside
  // the front of the cylinder. Keep the web visible at dead centre.
  // The forward strut meets the cut rim, then steps out along the shaft
  // direction above the swept crank before descending to the near bearing.
  const strut = depth ? `<path class="barrel-support" fill="none"
    d="M${point(-bore-wall/2,0,barrelEnd)}L${point(-30,bearing,barrelEnd+10)}L${point(-6,bearing,axis)}"
    stroke="${soft}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` : "";
  const front = `${web(webOuter,true)}
    ${hub(x,webOuter,h,pinRadius,paper,ink)}
    ${depth ? line(0,webOuter,axis,heel,pinRadius,ink) + strut + bearingBlock(bearing) : ""}
    ${hub(0,heel,axis,pinRadius,ink,soft)}`;
  const linkage = `<g class="connecting-rod" fill="none" stroke-linecap="round">
      <path d="M0 ${fmt(wrist)}L${point(x,0,h)}" stroke="${paper}" stroke-width="13"/>
      <path d="M0 ${fmt(wrist)}L${point(x,0,h)}" stroke="${soft}" stroke-width="8"/>
      <path transform="${plane(0,halfWidth,0)}" d="M0 ${fmt(wrist)}L${fmt(x)} ${fmt(h)}" stroke="${ink}" stroke-width="8"/>
      ${hub(0,halfWidth,wrist,smallEye,paper)}
      ${hub(0,halfWidth,wrist,3,soft)}
      ${hub(x,halfWidth,h,bigEye,paper)}
      <g class="crankpin">
        ${line(x,-webInner,h,webInner,pinRadius,accent)}
        ${hub(x,webInner,h,pinRadius,accent)}
      </g>
    </g>`;
  return { rear, linkage, front };
}

// Cut through the crank plane (y = 0), leaving y ≤ 0 in view. The
// cylinder axis stays vertical. The cut diameters project at 30°.
// Valves and other fittings can use the same local x and h coordinates.
const [dx, dy] = iso(1,0,0);
export function sectionPlane(depth) {
  return depth ? `matrix(${dx} ${dy} 0 1 0 0)` : "scale(1)";
}

// Every horizontal rim projects to an ellipse. Its cut edges at ±r
// project to (±dx r, h ± dy r), and the surviving outer tangent is at
// x = √(3/2) r. Splitting the half ellipse there keeps all arcs short.
function barrel(roof, colour) {
  const r = bore + wall, cap = roof - 7, tangent = Math.sqrt(1.5)*r;
  const arc = radius => `A${fmt(Math.sqrt(1.5)*radius)} ${fmt(radius/Math.SQRT2)} 0 0 1 `;
  const end = (x,h) => `${fmt(dx*x)} ${fmt(h+dy*x)}`;
  const side = h => `${fmt(tangent)} ${fmt(h)}`;
  // The visible rear edge ends where (0,−bore) projects onto the right wall.
  const far = iso(0,-bore,-barrelEnd).map(fmt).join(" ");
  return `<g class="half-barrel" stroke="${soft}" stroke-width="1.6" stroke-linejoin="round">
    <path class="bore" d="M${end(-bore,cap)}V${fmt(barrelEnd-bore/2)}${arc(bore)}${far}V${fmt(cap+bore/2)}Z" fill="var(--well)"/>
    <path class="shell" d="M${side(cap)}V${barrelEnd}${arc(r)}${end(r,barrelEnd)}V${fmt(cap+r/2)}Z" fill="var(--panel)"/>
    <path class="cap" d="M${end(-r,cap)}${arc(r)}${side(cap)}${arc(r)}${end(r,cap)}Z" fill="var(--well)" stroke="${colour}"/>
    <path d="M${side(roof)}${arc(r)}${end(r,roof)}" fill="none"/>
  </g>`;
}

function heatMark(roof, direction, colour, depth, width) {
  if (direction === null) return "";
  if (!direction) {
    const lines = Array.from({length:9},(_,i) => `M${-35+i*8} ${fmt(roof-1)}l5 -5`);
    return `<path transform="${sectionPlane(depth)}" d="${lines.join("")}" stroke="${colour}" stroke-width="1.3"/>`;
  }
  // Anchor each arrow to the cut edge, keeping its head upright.
  const arrows = [-17,0,17].map(x => {
    const u = depth ? dx*x : x, v = roof-17+(depth ? dy*x : 0);
    return `<path transform="translate(${fmt(u)} ${fmt(v)}) scale(1 ${direction})" d="M0 -6v12m-5 -5l5 5 5 -5"/>`;
  });
  return `<g class="heat-arrows" stroke="${colour}" stroke-width="${width}" stroke-linejoin="round" fill="none">${arrows.join("")}</g>`;
}

// Passing null for direction leaves the head free for ports and valves.
export function cylinder(mechanism, T, direction, colour, depth, light, width=3) {
  const {roof,crown,wrist} = mechanism;
  const {tone,opacity} = chargeTint(T,light);
  const r = bore + wall, top = fmt(roof - 7);
  const height = fmt(crown - roof);
  const underside = crownThickness - crownDepth;
  const back = depth ? barrel(roof,colour)
    : `<rect x="-${bore}" y="${top}" width="${2*bore}" height="${fmt(barrelEnd-top)}" fill="var(--well)" stroke="${edge}" stroke-width="1.5"/>`;
  return `<g class="cylinder">${back}
    <g class="section" transform="${sectionPlane(depth)}">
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
    </g>${heatMark(roof,direction,colour,depth,width)}</g>`;
}
