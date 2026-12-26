import { position, particleCount } from "./particles.js";
import { units } from "./units.js";

// Orthographic projection. The depth of a circular rim is 17 units for a
// radius of 102. The scale reads the height at the side of the piston.
const bottom = 265;
const centre = 247;
export const heightFor = (V, capacity) => bottom - 185 * V / capacity;
// At the most compressed Carnot corner the projected gap can be only 4 px.
const inset = ({ gas, capacity }) => Math.min(4, (bottom - heightFor(gas.V, capacity)) / 3);
export const travelHeight = frame => bottom - heightFor(frame.gas.V, frame.capacity) - 2 * inset(frame);

function dial(P, max, unit) {
  const angle = fraction => -120 + 240 * fraction;
  const ticks = Array.from({ length: 17 }, (_, i) =>
    `<path transform="rotate(${angle(i / 16)})" d="M0 -41v${i % 4 ? 4 : 8}"/>`);
  return `<path d="M78 206V260H145" fill="none" stroke="currentColor" stroke-width="2"/>
    <g transform="translate(78 158)" text-anchor="middle">
      <circle r="48" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>
      <g stroke="currentColor" stroke-width="1.5">${ticks.join("")}</g>
      <path transform="rotate(${angle(P / max)})" d="M0 0V-31" stroke="var(--accent)" stroke-width="3"/>
      <circle r="4" fill="var(--accent)"/>
      <text y="23" fill="var(--ink)" font-size="16">${P.toFixed(1)}</text>
      <text y="38" fill="currentColor" font-size="13">${unit}</text>
    </g>`;
}

function scale(capacity, V, y, unit) {
  const step = capacity <= 50 ? 5 : capacity <= 100 ? 10 : capacity <= 240 ? 25 : 50;
  const marks = [];
  for (let v = 0; v <= capacity; v += step) {
    const yy = heightFor(v, capacity);
    if (Math.abs(yy - y) < 18) continue;
    marks.push(`<path d="M363 ${yy}h10" stroke="currentColor"/>
      <text x="381" y="${yy + 5}">${v}</text>`);
  }
  return `<g font-size="14" fill="currentColor">${marks.join("")}</g>
    <path d="M350 ${y}H386" stroke="var(--accent)" stroke-width="2"/>
    <text x="394" y="${y + 5}" font-size="16" fill="var(--accent)">${V.toFixed(1)} ${unit}</text>`;
}

function piston(y, movable, round) {
  return `<g id="piston" transform="translate(0 ${y})" fill="var(--ink)">
    <rect class="piston-face" x="-102" y="-10" width="204" height="10"/>
    ${round ? `<ellipse rx="102" ry="17"/>
      <ellipse cy="-10" rx="101" ry="17" fill="var(--trough)" stroke="var(--ink)" stroke-width="2"/>
      <ellipse cy="-10" rx="10" ry="3"/>` : ""}
    <path d="M0 -10V-65M-36 -65H36" stroke="var(--ink)" stroke-width="6"/>
    ${movable ? `<rect x="-102" y="-76" width="204" height="94" fill="none" pointer-events="all"/>
      <circle cy="-43" r="16" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>
      <path d="M-5 -47l5 -5 5 5m-10 8l5 5 5 -5" stroke="var(--ink)" stroke-width="2" fill="none"/>` : ""}
  </g>`;
}

export function moveParticles(group, frame, distance, traversals) {
  const h = travelHeight(frame), margin = inset(frame);
  for (let i = 0; i < group.children.length; i++) {
    const { x, y, z } = position(i, frame.gas.dim, distance, traversals);
    const screenY = bottom - margin - h * y + z / 6;
    const dot = group.children[i];
    dot.setAttribute("transform", `translate(${x.toFixed(2)} ${screenY.toFixed(2)})`);
    if (frame.gas.dim === 3) dot.setAttribute("opacity", (0.75 + z / 400).toFixed(2));
  }
}

function contact({ gas: { T, dim }, kind, leg, path, t }) {
  const delta = path.states[leg + 1].Q - path.states[leg].Q;
  const closed = path.kinds.length === 4 && t === 4;
  const colour = closed || !delta ? "currentColor" : delta > 0 ? "var(--accent)" : "var(--blue)";
  const text = closed ? "Full cycle" : kind === "adiabatic" ? "Insulated"
    : !delta ? "No change" : delta > 0 ? "Heat in" : "Heat out";
  // Show the heat direction for this stroke, not an instantaneous rate.
  return `<g text-anchor="middle">
    <text x="78" y="58" font-size="16" font-weight="600" fill="var(--ink)">${T.toFixed(1)} K</text>
    <text x="78" y="80" font-size="15" fill="${colour}">${text}</text>
    ${closed || !delta ? "" : `<g stroke="${colour}" stroke-width="2.3" stroke-linecap="round" fill="none" transform="translate(${centre} ${dim === 3 ? 299 : 287}) scale(1 ${delta > 0 ? 1 : -1})">
      ${[-30, 0, 30].map(x => `<path d="M${x} 6v-12m-4 4 4-4 4 4"/>`).join("")}
    </g>`}
  </g>`;
}

export function chamber(frame, movable, maxP) {
  const { gas: { P, V, n, dim }, capacity } = frame;
  const { unit, pUnit } = units(dim);
  const y = heightFor(V, capacity);
  const round = dim === 3;
  return `${dial(P, 500 * Math.ceil(maxP / 500), pUnit)}
    <g transform="translate(${centre} 0)">
      <rect class="gas-space" x="-102" y="${y}" width="204" height="${bottom - y}" fill="var(--well)"/>
      ${round ? `<ellipse cy="50" rx="102" ry="17" fill="none" stroke="var(--soft)" stroke-width="1.6"/>
        <ellipse cy="${bottom}" rx="102" ry="17" fill="var(--well)" stroke="var(--edge)" stroke-width="1.5" stroke-dasharray="5 4"/>` : ""}
      <g id="particles" fill="var(--accent)">${`<circle r="${Math.min(2.9, inset(frame) * 0.8)}"/>`.repeat(particleCount(n))}</g>
      ${piston(y, movable, round)}
      <path d="M-102 50V${bottom}${round ? "a102 17 0 0 0 204 0" : "H102"}V50" fill="none" stroke="var(--ink)" stroke-width="2.5"/>
    </g>
    ${scale(capacity, V, y, unit)}
    ${contact(frame)}`;
}
