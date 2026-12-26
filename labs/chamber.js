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

// The burner and ice are symbols for thermal contact, with no implied
// reservoir temperature. The arrows point in the direction of heat transfer.
const burner = `<g class="burner" stroke-linejoin="round">
  <path d="M0 0C2 13 14 15 11 26A11 11 0 0 1-11 24C-12 18-8 16-7 12L-5 17Q0 11 0 0Z" fill="var(--accent)"/>
  <path d="M0 15C0 20-7 23-4 29Q0 36 5 29Q7 24 0 15Z" fill="var(--paper)" opacity=".86"/>
  <g stroke="var(--ink)" stroke-width="2" fill="var(--trough)">
    <path d="M-6 35H6V58H-6Z"/>
    <path d="M-11 61L-8 51H8L11 61M-9 54L-24 49" stroke-linecap="round"/>
    <path d="M-19 60H19L23 66H-23Z"/>
  </g>
  <path d="M-2 38V48" stroke="var(--soft)" stroke-width="2"/>
</g>`;

const ice = `<g class="ice" transform="translate(0 7)" stroke="var(--blue)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="var(--blue)">
  <path d="M-24 10L-2 0L24 8L2 19Z" fill-opacity=".12"/>
  <path d="M-24 10L2 19V47L-24 37Z" fill-opacity=".28"/>
  <path d="M2 19L24 8V36L2 47Z" fill-opacity=".5"/>
  <path d="M-18 25L-12 19M-17 32L-6 21M10 25L17 21" fill="none"/>
  <path d="M-32 41L-27 43M19 44L29 40" opacity=".65"/>
</g>`;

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
  const apparatus = mode === "in" || mode === "out" ? `
    ${mode === "in" ? burner : ice}
    <g stroke="${colour}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none" transform="translate(0 20) scale(1 ${mode === "in" ? 1 : -1})">
      ${[-49, 49].map(x => `<path d="M${x} 13v-26m-6 6 6-6 6 6"/>`).join("")}
    </g>` : mode === "insulated" ? `
    <g stroke="currentColor" stroke-width="2" fill="none">
      <path d="M-84 5H84V21H-84Z"/>
      <path d="${Array.from({ length: 13 }, (_, i) => `M${-82 + i * 12} 21l16-16`).join("")}"/>
    </g>` : "";
  return `<g data-heat="${mode}" text-anchor="middle">
    <desc id="heat-description">${locked}${label}${legLabel}, ${amount}.</desc>
    <text x="78" y="35" font-size="18" font-weight="600" fill="var(--ink)">${gas.T.toFixed(1)} K</text>
    <g fill="${colour}" font-size="17">
      <text x="78" y="63" font-weight="500">${label}<tspan font-size="14">${legLabel}</tspan></text>
      <text x="78" y="84">${amount}</text>
    </g>
    <g transform="translate(${centre} ${base})">${apparatus}</g>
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
      <g id="particles" fill="var(--particle)">${`<circle r="${Math.min(2.9, inset(frame) * 0.8)}"/>`.repeat(particleCount(n))}</g>
      ${piston(y, movable, round, frame.kind === "isochoric")}
      <path d="M-102 50V${bottom}${round ? "a102 17 0 0 0 204 0" : "H102"}V50" fill="none" stroke="var(--ink)" stroke-width="2.5"/>
    </g>
    ${scale(capacity, V, y, unit)}
    ${contact(frame)}`;
}
