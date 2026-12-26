import { iso, isoPlane } from "./iso.js";
import { wheelFace } from "./rim.js";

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

export function sliderCrank(angle, compression) {
  const x = -radius * Math.sin(angle), h = axis + radius * Math.cos(angle);
  const wrist = h - Math.sqrt(rod ** 2 - x ** 2);
  const crown = wrist - crownDepth;
  const roof = axis - radius - rod - crownDepth - 2 * radius / (compression - 1);
  return { x, h, wrist, crown, roof };
}

// Two main journals stop at the outer webs. Only the offset crankpin joins
// them. At bottom dead centre the connecting rod passes through the gap.
export function runningGear({ x, h, wrist }, degrees, depth) {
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
      <g transform="translate(${point(0,wheelY,0)})">${wheelFace(depth,wheelRadius,degrees,"")}</g>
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
  // Keep the left strut of the near frame. The right side is cut away
  // to expose the rod. Both feet meet the annular lip at the barrel end.
  const strut = depth ? `<path class="barrel-support" transform="${plane(0,bearing,0)}"
    d="M-27 ${barrelEnd}L-6 ${axis}" stroke="${soft}" stroke-width="5" stroke-linecap="round"/>` : "";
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

// Axial section through the cylinder. Its cut is perpendicular to the
// horizontal sightline, along (1,−1,0), so both edges of the bore have
// the same projected height. Only the rear half of the head remains.
export function cylinder({ roof, crown, wrist }, hot, direction, colour, depth) {
  const scale = depth ? Math.sqrt(1.5) : 1;
  const r = bore + wall, width = fmt(r * scale), top = fmt(roof - 7);
  const head = depth ? `<path d="M-${width} ${top}a${width} ${fmt(r / Math.SQRT2)} 0 0 1 ${2*width} 0Z"
    stroke="${colour}" stroke-width="1.6" fill="var(--well)"/>` : "";
  const back = depth ? `a${bore} ${fmt(bore / Math.SQRT2)} 0 0 1 ${2*bore} 0` : `h${2*bore}`;
  const height = fmt(crown - roof);
  const underside = crownThickness - crownDepth;
  const source = direction
    ? `<g transform="translate(0 ${fmt(roof-20)}) scale(1 ${direction})" stroke="${colour}" stroke-width="3" stroke-linejoin="round" fill="none">
      ${[-20,0,20].map(x => `<path d="M${x} -7v14m-5 -5l5 5 5 -5"/>`).join("")}</g>`
    : `<path d="${Array.from({length:9},(_,i) => `M${-35+i*8} ${fmt(roof-1)}l5 -5`).join("")}" stroke="${colour}" stroke-width="1.3"/>`;
  return `<g class="cylinder">${head}
    <g transform="scale(${fmt(scale)} 1)">
      <path d="M-${bore} ${top}V${barrelEnd}${back}V${top}Z" fill="var(--well)" stroke="${edge}" stroke-width="1.5"/>
      <path d="M-${r} ${barrelEnd}V${top}H${r}V${barrelEnd}H${bore}V${fmt(roof)}H-${bore}V${barrelEnd}Z"
        stroke="${soft}" fill="${body}" stroke-width="1.6"/>
      <g class="charge" transform="translate(0 ${fmt(roof)})">
        <rect x="-${bore}" width="${2*bore}" height="${height}" fill="var(--well)"/>
        <rect x="-${bore}" width="${2*bore}" height="${height}" fill="var(--blue)" opacity="${fmt(.33*(1-hot))}"/>
        <rect x="-${bore}" width="${2*bore}" height="${height}" fill="${accent}" opacity="${fmt(.92*hot)}"/>
      </g>
      <rect x="-${r}" y="${top}" width="${2*r}" height="7" fill="${body}" stroke="${colour}" stroke-width="1.7"/>
      <path d="M-${r+3} ${barrelEnd}h11M${r+3} ${barrelEnd}h-11" stroke="${ink}" stroke-width="3"/>
      <g class="piston" transform="translate(0 ${fmt(wrist)})" stroke="${ink}" stroke-width="1.8" fill="${body}">
        <path d="M-${pistonRadius} -${crownDepth}H${pistonRadius}V${skirt}H${skirtOpening}V${underside}H12L8 4H-8L-12 ${underside}H-${skirtOpening}V${skirt}H-${pistonRadius}Z"/>
        <path d="M-33 -13H33" stroke="${soft}" stroke-width="1.4"/>
      </g>
    </g>${source}</g>`;
}
