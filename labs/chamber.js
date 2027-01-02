import { iso, isoPlane, isoRing } from "./iso.js";
import { position, particleCount } from "./particles.js";
import { units } from "./units.js";
import { pressureText } from "./chart.js";
import { energyBands } from "./energy-bands.js";

// Orthographic projection. The depth of a circular rim is 17 units for a
// radius of 102. The scale reads the height at the side of the piston.
const bottom = 265;
const centre = 247;
export const heightFor = (V, capacity) => bottom - 185 * V / capacity;
// Full scale and major tick interval, with four to six divisions even
// when the adiabatic expansion spans several hundred litres.
const carnotScales = new Map([
  [40, 10], [50, 10], [60, 10], [80, 20], [100, 20], [125, 25],
  [150, 25], [200, 50], [250, 50], [300, 50], [400, 100], [500, 100],
]);

export function carnotCapacity(maximum) {
  // Leave the upper tenth of the ruler clear of the moving reading.
  for (const capacity of carnotScales.keys()) {
    if (maximum <= 0.9 * capacity) return capacity;
  }
  throw new RangeError("Carnot stroke exceeds the chamber scale");
}

// At the most compressed Carnot corner the projected gap can be only 4 px.
const inset = ({ gas, capacity }) => Math.min(4, (bottom - heightFor(gas.V, capacity)) / 3);
export const travelHeight = frame => bottom - heightFor(frame.gas.V, frame.capacity) - 2 * inset(frame);

export function dial(P, unit, port = "M78 206V260H145", at = "78 158") {
  // Fix the dial from 0.1 to 10⁶ in the indicated units. Each major mark
  // is a decade, so resizing the plot never sends the needle backwards.
  const angle = exponent => -105 + 30 * (exponent + 1);
  const ticks = Array.from({ length: 22 }, (_, i) =>
    `<path transform="rotate(${angle(i / 3 - 1)})" d="M0 -41v${i % 3 ? 4 : 8}"/>`);
  return `<path d="${port}" fill="none" stroke="currentColor" stroke-width="2"/>
    <g transform="translate(${at})" text-anchor="middle">
      <circle r="48" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>
      <g stroke="currentColor" stroke-width="1.5">${ticks.join("")}</g>
      <path transform="rotate(${angle(Math.log10(P))})" d="M0 0V-31" stroke="var(--accent)" stroke-width="3"/>
      <circle r="4" fill="var(--accent)"/>
      <text y="23" fill="var(--ink)" font-size="16">${pressureText(P)}</text>
      <text y="38" fill="currentColor" font-size="13">${unit} · log</text>
    </g>`;
}

export function scale(capacity, V, y, unit, project = y => y, edge = 350) {
  const step = carnotScales.get(capacity) ?? 5;
  const range = carnotScales.has(capacity)
    ? `<text class="chamber-range" x="363" y="31" font-size="16" fill="currentColor">Scale 0–${capacity} ${unit}</text>`
    : "";
  const marks = [];
  for (let v = 0; v <= capacity; v += step) {
    const yy = project(heightFor(v, capacity));
    if (Math.abs(yy - y) < 18) continue;
    marks.push(`<path d="M363 ${yy}h10" stroke="currentColor"/>
      <text x="381" y="${yy + 5}">${v}</text>`);
  }
  return `${range}<g font-size="14" fill="currentColor">${marks.join("")}</g>
    <path d="M${edge} ${y}H386" stroke="var(--accent)" stroke-width="2"/>
    <text x="394" y="${y + 5}" font-size="16" fill="var(--accent)">${V.toFixed(1)} ${unit}</text>`;
}

function handle(movable, locked, depth = false) {
  const grip = locked
    ? `<path d="M-5 -44v-4a5 5 0 0 1 10 0v4" fill="none" stroke="currentColor" stroke-width="2.5"/>
       <rect x="-8" y="-45" width="16" height="12" rx="2" fill="currentColor"/>`
    : `<path d="M-5 -47l5 -5 5 5m-10 8l5 5 5 -5" stroke="currentColor" stroke-width="2" fill="none"/>`;
  const rod = depth ? "M0 -8V-64M-18 -74L18 -54" : "M0 -10V-65M-36 -65H36";
  return `<g class="${locked ? "handle locked" : "handle"}" color="${locked ? "var(--mid)" : "var(--ink)"}">
    <path d="${rod}" stroke="currentColor" stroke-width="6"/>
    ${movable || locked ? `<circle cy="-43" r="16" fill="var(--paper)" stroke="currentColor" stroke-width="2"/>${grip}` : ""}
    ${movable && !locked ? `<rect x="-88" y="-76" width="176" height="94" fill="none" pointer-events="all"/>` : ""}
  </g>`;
}

function piston(y, movable, round, locked) {
  return `<g id="piston" transform="translate(0 ${y})" fill="var(--ink)">
    <rect class="piston-face" x="-102" y="-10" width="204" height="10"/>
    ${round ? `<ellipse rx="102" ry="17"/>
      <ellipse cy="-10" rx="101" ry="17" fill="var(--trough)" stroke="var(--ink)" stroke-width="2"/>
      <ellipse cy="-10" rx="10" ry="3"/>` : ""}
    ${handle(movable, locked)}
  </g>`;
}

// In the isometric cutaway the gas disc has world radius 72. Its
// projected lower rim is at y ≈ 276. A planar gas stays in the xz plane.
const baseY = 225;
export const isoHeight = y => baseY - (bottom-y)*.78;
export function particleProjection(i, frame, distance, traversals, front = false, isometric = false) {
  const { x, y, z } = position(i, frame.gas.dim, distance, traversals);
  const level = bottom - inset(frame) - travelHeight(frame)*y;
  const [u,v] = isometric ? iso(.7*x,.7*z, -isoHeight(level)) : [x,level + (front ? 0 : z/6)];
  const opacity = frame.gas.dim === 2 ? 1 : .75 + (isometric ? (x+z)/Math.SQRT2 : z)/400;
  return { transform: `translate(${u.toFixed(2)} ${v.toFixed(2)})`, opacity: opacity.toFixed(2) };
}

export function moveParticles(group, frame, distance, traversals, front = false, isometric = false, scene) {
  for (let i = 0; i < group.children.length; i++) {
    const { transform, opacity } = scene ? scene.particle(i,distance,traversals) : particleProjection(i, frame, distance, traversals, front, isometric);
    const dot = group.children[i];
    dot.setAttribute("transform", transform);
    if (frame.gas.dim === 3) dot.setAttribute("opacity", opacity);
  }
}

function isoChamber(y, round, particles, movable, locked) {
  const h = isoHeight(y);
  const ring = (level, r = 72) => isoRing("xy",0,0,-level,r);
  const space = round ? `<path d="${ring(60)}" fill="none" stroke="var(--edge)" stroke-width="1.6"/>
    <path d="${ring(baseY)}" fill="var(--well)" stroke="var(--soft)" stroke-width="1.5" stroke-dasharray="5 4"/>
    <rect class="gas-space" x="-88" y="${h}" width="176" height="${baseY-h}" fill="var(--well)" fill-opacity=".65"/>
    <path d="M-88.18 60V225A88.18 50.91 0 0 0 88.18 225V60" fill="none" stroke="var(--ink)" stroke-width="2.3"/>`
    : `<g transform="${isoPlane("xz")}">
        <rect class="gas-space" x="-71" y="-${baseY}" width="142" height="${baseY-h}" fill="var(--well)"/>
        <path d="M-72 -43V-${baseY}H72V-43" stroke="var(--ink)" fill="none" stroke-width="2"/>
      </g>`;
  // The transparent disc keeps particles visible near maximum compression.
  // Draw the grip last, in screen coordinates, for an undistorted touch target.
  const face = round ? `<ellipse cy="-8" rx="86.96" ry="50.2" stroke="var(--ink)" stroke-width="2" fill="var(--paper)" fill-opacity=".13"/>
      <path d="M-86.96 -8a86.96 50.2 0 0 0 173.92 0v8a86.96 50.2 0 0 1 -173.92 0Z"/>
      <rect class="piston-face" x="-9" y="-11" width="18" height="6" rx="3"/>`
    : `<rect class="piston-face" transform="${isoPlane("xz")}" x="-71" width="142" height="8"/>`;
  return `${space}${particles}
    <g id="piston" transform="translate(0 ${h})" fill="var(--ink)">
      ${face}
      ${handle(movable, locked, true)}
    </g>`;
}

function contact({ gas, kind, leg, path, t, depth, front }) {
  const count = path.kinds.length;
  const complete = count > 1 && t === count;
  const start = path.states[leg].Q;
  // Use the leg endpoints for direction, even at its start. At cycle closure
  // rounding the net Q to W can leave a tiny residual on the last adiabat.
  const delta = kind === "adiabatic" ? 0 : path.states[leg + 1].Q - start;
  const mode = complete ? "complete" : kind === "adiabatic" ? "insulated"
    : !delta ? "none" : delta > 0 ? "in" : "out";
  const label = { complete: "Net heat", insulated: "Insulated", none: "No heat", in: "Heat in", out: "Heat out" }[mode];
  const colour = mode === "in" ? "var(--accent)" : mode === "out" ? "var(--blue)" : "currentColor";
  const q = complete ? gas.Q : delta ? gas.Q - start : 0;
  const amount = (q > 0 ? "+" : q < 0 ? "−" : "") + Math.abs(q).toFixed(1) + " J";
  const legLabel = count > 1 && !complete ? ` · leg ${leg + 1}` : "";
  const locked = kind === "isochoric" ? "Piston locked. " : "";
  const base = gas.dim === 3 && !front ? depth ? 277 : 285 : 268;
  // Keep the arrows vertical along the sloping edge of the plane or
  // the elliptical front of the cylinder's base.
  const planar = depth && gas.dim === 2;
  const seat = planar ? `matrix(.7423 .4286 0 1 ${centre} ${baseY})`
    : `translate(${centre} ${base})`;
  function arrows(sign) {
    return [34,69].map(r => {
      const x = sign*r;
      const [u, v] = planar ? iso(x*72/84,0,-baseY)
        : [x, depth ? baseY + Math.sqrt(72**2/2 - x*x/3) : base];
      return `M${centre+u} ${v+4}` + (sign > 0 ? "v17m-5-12 5-5 5 5" : "v17m-5-5 5 5 5-5");
    }).join("");
  }
  const apparatus = mode === "insulated" ? `
    <g transform="${seat}" stroke="currentColor" stroke-width="2" fill="none">
      <path d="M-84 5H84V21H-84Z"/>
      <path d="${Array.from({ length: 13 }, (_, i) => `M${-82 + i * 12} 21l16-16`).join("")}"/>
    </g>` : complete ? "" : `
    <g stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path class="flow-in" stroke="var(--accent)" d="${arrows(1)}"/>
      <path class="flow-out" stroke="var(--blue)" d="${arrows(-1)}"/>
    </g>`;
  return `<g data-heat="${mode}" text-anchor="middle">
    <desc id="heat-description">${locked}${label}${legLabel}, ${amount}.</desc>
    <text x="78" y="35" font-size="18" font-weight="600" fill="var(--ink)">${gas.T.toFixed(1)} K</text>
    <g fill="${colour}" font-size="17">
      <text class="direction" x="78" y="63" font-weight="500">${label}<tspan font-size="14">${legLabel}</tspan></text>
      <text class="reference" x="78" y="63">${count === 1 ? "Net heat" : "Leg " + (leg + 1) + " heat"}</text>
      <text x="78" y="84">${amount}</text>
    </g>
    ${apparatus}
  </g>`;
}

// The first-law lab writes its own energies, and has its dial further up for them.
export const ownDial = "54 110";
export const ownPort = end => "M22 146V258H"+end;
export const gasHeat = T => `<text x="54" y="35" text-anchor="middle" font-size="18" font-weight="600" fill="var(--ink)">${T.toFixed(1)} K</text>`;

export function chamber(frame, movable) {
  const { gas: { P, V, n, T, dim }, capacity, both, labels } = frame;
  const { unit, pUnit } = units(dim);
  const y = heightFor(V, capacity);
  const round = dim === 3 && !frame.front, locked = frame.kind === "isochoric" && !movable;
  const gauges = !labels || labels.includes("gauges");
  const particles = `<g id="particles" fill="var(--particle)">${`<circle r="${Math.min(2.9, inset(frame) * 0.8)}"/>`.repeat(particleCount(n))}</g>`;
  if (frame.depth) {
    // Read the lower face at the right rim of a disc or end of a line.
    const [edge, offset] = round ? [88.18, 0] : iso(72,0,0);
    const project = level => isoHeight(level) + offset;
    const port = both ? round ? ownPort(centre-67) : `M22 146V258H150V${baseY-offset-1}H${centre-edge}` : `M126 158H142V${baseY-offset-1}H${centre-edge}`;
    return `${gauges ? dial(P,pUnit,port,both ? ownDial : undefined) : ""}
      <g transform="translate(${centre} 0)">${isoChamber(y,round,particles,movable,locked)}</g>
      ${gauges ? scale(capacity,V,project(y),unit,project,centre+edge) : ""}${both ? (gauges ? gasHeat(T) : "") + energyBands(frame,{ lid:[centre,isoHeight(y)-10], reach:round ? 74 : 62, labels }) : contact(frame)}`;
  }
  return `${gauges ? dial(P, pUnit, both ? ownPort(145) : undefined, both ? ownDial : undefined) : ""}
    <g transform="translate(${centre} 0)">
      <rect class="gas-space" x="-102" y="${y}" width="204" height="${bottom - y}" fill="var(--well)"/>
      ${round ? `<ellipse cy="50" rx="102" ry="17" fill="none" stroke="var(--soft)" stroke-width="1.6"/>
        <ellipse cy="${bottom}" rx="102" ry="17" fill="var(--well)" stroke="var(--edge)" stroke-width="1.5" stroke-dasharray="5 4"/>` : ""}
      ${particles}
      ${piston(y, movable, round, locked)}
      <path d="M-102 50V${bottom}${round ? "a102 17 0 0 0 204 0" : "H102"}V50" fill="none" stroke="var(--ink)" stroke-width="2.5"/>
    </g>
    ${gauges ? scale(capacity, V, y, unit) : ""}
    ${both ? (gauges ? gasHeat(T) : "") + energyBands(frame, { lid: [centre, y - 12], labels, card: frame.card }) : contact(frame)}`;
}
