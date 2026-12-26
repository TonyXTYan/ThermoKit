import { iso, isoPlane, isoRing } from "./iso.js";
import { position, particleCount } from "./particles.js";
import { units } from "./units.js";
import { pressureText } from "./chart.js";

// Orthographic projection. The depth of a circular rim is 17 units for a
// radius of 102. The scale reads the height at the side of the piston.
const bottom = 265;
const centre = 247;
export const heightFor = (V, capacity) => bottom - 185 * V / capacity;
// At the most compressed Carnot corner the projected gap can be only 4 px.
const inset = ({ gas, capacity }) => Math.min(4, (bottom - heightFor(gas.V, capacity)) / 3);
export const travelHeight = frame => bottom - heightFor(frame.gas.V, frame.capacity) - 2 * inset(frame);

function dial(P, unit) {
  // Fix the dial from 0.1 to 10⁶ in the indicated units. Each major mark
  // is a decade, so resizing the plot never sends the needle backwards.
  const angle = exponent => -105 + 30 * (exponent + 1);
  const ticks = Array.from({ length: 22 }, (_, i) =>
    `<path transform="rotate(${angle(i / 3 - 1)})" d="M0 -41v${i % 3 ? 4 : 8}"/>`);
  return `<path d="M78 206V260H145" fill="none" stroke="currentColor" stroke-width="2"/>
    <g transform="translate(78 158)" text-anchor="middle">
      <circle r="48" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>
      <g stroke="currentColor" stroke-width="1.5">${ticks.join("")}</g>
      <path transform="rotate(${angle(Math.log10(P))})" d="M0 0V-31" stroke="var(--accent)" stroke-width="3"/>
      <circle r="4" fill="var(--accent)"/>
      <text y="23" fill="var(--ink)" font-size="16">${pressureText(P)}</text>
      <text y="38" fill="currentColor" font-size="13">${unit} · log</text>
    </g>`;
}

function scale(capacity, V, y, unit, project = y => y) {
  const step = capacity <= 50 ? 5 : capacity <= 100 ? 10 : capacity <= 240 ? 25 : 50;
  const marks = [];
  for (let v = 0; v <= capacity; v += step) {
    const yy = project(heightFor(v, capacity));
    if (Math.abs(yy - y) < 18) continue;
    marks.push(`<path d="M363 ${yy}h10" stroke="currentColor"/>
      <text x="381" y="${yy + 5}">${v}</text>`);
  }
  return `<g font-size="14" fill="currentColor">${marks.join("")}</g>
    <path d="M350 ${y}H386" stroke="var(--accent)" stroke-width="2"/>
    <text x="394" y="${y + 5}" font-size="16" fill="var(--accent)">${V.toFixed(1)} ${unit}</text>`;
}

function piston(y, movable, round, locked) {
  const handle = locked ? "handle locked" : "handle";
  const grip = locked
    ? `<path d="M-5 -44v-4a5 5 0 0 1 10 0v4" fill="none" stroke="currentColor" stroke-width="2.5"/>
       <rect x="-8" y="-45" width="16" height="12" rx="2" fill="currentColor"/>`
    : `<path d="M-5 -47l5 -5 5 5m-10 8l5 5 5 -5" stroke="currentColor" stroke-width="2" fill="none"/>`;
  return `<g id="piston" transform="translate(0 ${y})" fill="var(--ink)">
    <rect class="piston-face" x="-102" y="-10" width="204" height="10"/>
    ${round ? `<ellipse rx="102" ry="17"/>
      <ellipse cy="-10" rx="101" ry="17" fill="var(--trough)" stroke="var(--ink)" stroke-width="2"/>
      <ellipse cy="-10" rx="10" ry="3"/>` : ""}
    <g class="${handle}" color="${locked ? "var(--mid)" : "var(--ink)"}">
      <path d="M0 -10V-65M-36 -65H36" stroke="currentColor" stroke-width="6"/>
      ${movable || locked ? `<circle cy="-43" r="16" fill="var(--paper)" stroke="currentColor" stroke-width="2"/>${grip}` : ""}
      ${movable && !locked ? `<rect x="-102" y="-76" width="204" height="94" fill="none" pointer-events="all"/>` : ""}
    </g>
  </g>`;
}

// In the isometric cutaway the gas disc has world radius 72. Its
// projected lower rim is at y ≈ 276. A planar gas stays in the xz plane.
const baseY = 225;
const isoHeight = y => baseY - (bottom-y)*.78;
export function particleProjection(i, frame, distance, traversals, front = false, isometric = false) {
  const { x, y, z } = position(i, frame.gas.dim, distance, traversals);
  const level = bottom - inset(frame) - travelHeight(frame)*y;
  const [u,v] = isometric ? iso(.7*x,.7*z, -isoHeight(level)) : [x,level + (front ? 0 : z/6)];
  const opacity = frame.gas.dim === 2 ? 1 : .75 + (isometric ? (x+z)/Math.SQRT2 : z)/400;
  return { transform: `translate(${u.toFixed(2)} ${v.toFixed(2)})`, opacity: opacity.toFixed(2) };
}

export function moveParticles(group, frame, distance, traversals, front = false, isometric = false) {
  for (let i = 0; i < group.children.length; i++) {
    const { transform, opacity } = particleProjection(i, frame, distance, traversals, front, isometric);
    const dot = group.children[i];
    dot.setAttribute("transform", transform);
    if (frame.gas.dim === 3) dot.setAttribute("opacity", opacity);
  }
}

function isoChamber(y, round, particles) {
  const h = isoHeight(y);
  const ring = (level, r = 72) => isoRing("xy",0,0,-level,r);
  const handle = `<path d="M0 ${h-6}v-53m-19 -11 38 22" stroke="var(--ink)" stroke-width="5"/>`;
  if (!round) return `<g transform="${isoPlane("xz")}">
      <path d="M-72 -43V-${baseY}H72V-43" stroke="var(--ink)" fill="none" stroke-width="2"/>
      <rect class="gas-space" x="-71" y="-${baseY}" width="142" height="${baseY-h}" fill="var(--well)"/>
      <rect id="piston" x="-71" y="-${h}" width="142" height="8" fill="var(--ink)"/>
    </g>${particles}${handle}`;
  return `<path d="${ring(60)}" fill="none" stroke="var(--edge)" stroke-width="1.6"/>
    <path d="${ring(baseY)}" fill="var(--well)" stroke="var(--soft)" stroke-width="1.5" stroke-dasharray="5 4"/>
    <rect class="gas-space" x="-88" y="${h}" width="176" height="${baseY-h}" fill="var(--well)" fill-opacity=".65"/>
    <g id="piston">
      <path d="${ring(h,71)}" stroke="var(--ink)" fill="var(--trough)" stroke-width="2"/>
      <path d="${ring(h-8,71)}" stroke="var(--ink)" fill="var(--paper)" fill-opacity=".5" stroke-width="2"/>
      ${handle}
    </g>
    ${particles}
    <path d="M-88.18 60V225A88.18 50.91 0 0 0 88.18 225V60" fill="none" stroke="var(--ink)" stroke-width="2.3"/>`;
}

function contact({ gas, kind, leg, path, t }) {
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
  const base = gas.dim === 3 ? 285 : 268;
  const apparatus = mode === "insulated" ? `
    <g stroke="currentColor" stroke-width="2" fill="none">
      <path d="M-84 5H84V21H-84Z"/>
      <path d="${Array.from({ length: 13 }, (_, i) => `M${-82 + i * 12} 21l16-16`).join("")}"/>
    </g>` : complete ? "" : `
    <g stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path class="flow-in" stroke="var(--accent)" d="M34 21V4m-5 5 5-5 5 5M69 21V4m-5 5 5-5 5 5"/>
      <path class="flow-out" stroke="var(--blue)" d="M-34 4V21m-5-5 5 5 5-5M-69 4V21m-5-5 5 5 5-5"/>
    </g>`;
  return `<g data-heat="${mode}" text-anchor="middle">
    <desc id="heat-description">${locked}${label}${legLabel}, ${amount}.</desc>
    <text x="78" y="35" font-size="18" font-weight="600" fill="var(--ink)">${gas.T.toFixed(1)} K</text>
    <g fill="${colour}" font-size="17">
      <text class="direction" x="78" y="63" font-weight="500">${label}<tspan font-size="14">${legLabel}</tspan></text>
      <text class="reference" x="78" y="63">${count === 1 ? "Net heat" : "Leg " + (leg + 1) + " heat"}</text>
      <text x="78" y="84">${amount}</text>
    </g>
    <g transform="translate(${centre} ${base})">${apparatus}</g>
  </g>`;
}

export function chamber(frame, movable) {
  const { gas: { P, V, n, dim }, capacity } = frame;
  const { unit, pUnit } = units(dim);
  const y = heightFor(V, capacity);
  const round = dim === 3 && !frame.front;
  const particles = `<g id="particles" fill="var(--particle)">${`<circle r="${Math.min(2.9, inset(frame) * 0.8)}"/>`.repeat(particleCount(n))}</g>`;
  if (frame.depth) return `${dial(P,pUnit)}
    <g transform="translate(${centre} 0)">${isoChamber(y,round,particles)}</g>
    ${scale(capacity,V,isoHeight(y),unit,isoHeight)}${contact(frame)}`;
  return `${dial(P, pUnit)}
    <g transform="translate(${centre} 0)">
      <rect class="gas-space" x="-102" y="${y}" width="204" height="${bottom - y}" fill="var(--well)"/>
      ${round ? `<ellipse cy="50" rx="102" ry="17" fill="none" stroke="var(--soft)" stroke-width="1.6"/>
        <ellipse cy="${bottom}" rx="102" ry="17" fill="var(--well)" stroke="var(--edge)" stroke-width="1.5" stroke-dasharray="5 4"/>` : ""}
      ${particles}
      ${piston(y, movable, round, frame.kind === "isochoric")}
      <path d="M-102 50V${bottom}${round ? "a102 17 0 0 0 204 0" : "H102"}V50" fill="none" stroke="var(--ink)" stroke-width="2.5"/>
    </g>
    ${scale(capacity, V, y, unit)}
    ${contact(frame)}`;
}
