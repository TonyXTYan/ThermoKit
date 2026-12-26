import { randomFrom } from "./kit/run.js";

// The face of the piston moves linearly with V. The apparatus and moving
// specks are illustrations, never inputs to the equation of state.
const bottom = 265;
const stroke = 185;
const centre = 247;
export const heightFor = (V, capacity) => bottom - stroke * V / capacity;

function dial(P, max) {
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
      <text y="38" fill="currentColor" font-size="13">kPa</text>
    </g>`;
}

function scale(capacity, V, y) {
  const step = capacity <= 50 ? 5 : capacity <= 100 ? 10 : 25;
  const marks = [];
  for (let v = 0; v <= capacity; v += step) {
    const yy = heightFor(v, capacity);
    if (Math.abs(yy - y) < 18) continue;
    marks.push(`<path d="M363 ${yy}h10" stroke="currentColor"/>
      <text x="381" y="${yy + 5}">${v}</text>`);
  }
  return `<g font-size="14" fill="currentColor">${marks.join("")}</g>
    <path d="M350 ${y}H386" stroke="var(--accent)" stroke-width="2"/>
    <text x="394" y="${y + 5}" font-size="16" fill="var(--accent)">${V.toFixed(1)} L</text>`;
}

function piston(y, movable) {
  return `<g id="piston" transform="translate(0 ${y})" fill="var(--ink)">
    <path d="M0 -6V-62M-36 -62H36" stroke="var(--ink)" stroke-width="6"/>
    <rect class="piston-face" x="-102" y="-10" width="204" height="10"/>
    ${movable ? `<rect x="-102" y="-72" width="204" height="80" fill="transparent"/>
      <circle cy="-35" r="17" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>
      <path d="M-5 -39l5 -5 5 5m-10 8l5 5 5 -5" stroke="var(--ink)" stroke-width="2" fill="none"/>` : ""}
  </g>`;
}

// A reproducible set of reflected tracks. No attempt to simulate collisions.
const random = randomFrom(217);
const tracks = Array.from({ length: 150 }, () => {
  const angle = 2 * Math.PI * random();
  return { x: random(), y: random(), dx: Math.cos(angle), dy: Math.sin(angle), r: 1.9 + 1.25 * random() };
});
const bounce = x => 1 - Math.abs(Math.abs(x % 2) - 1);

export function moveParticles(group, time, height) {
  const h = Math.max(1, height - 9);
  for (let i = 0; i < group.children.length; i++) {
    const p = tracks[i];
    const x = 187 * bounce(p.x + p.dx * time / 187) - 93.5;
    const y = bottom - 5 - h * bounce(p.y + p.dy * time / h);
    group.children[i].setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
  }
}

function contact({ gas: { T }, kind, leg, path, t }) {
  const delta = path.states[leg + 1].Q - path.states[leg].Q;
  const closed = path.kinds.length === 4 && t === 4;
  const colour = closed || !delta ? "currentColor" : delta > 0 ? "var(--accent)" : "var(--blue)";
  const text = closed ? "Full cycle" : kind === "adiabatic" ? "Insulated"
    : !delta ? "No change" : delta > 0 ? "Heat in" : "Heat out";
  // Show the heat direction for this stroke, not an instantaneous rate.
  return `<g text-anchor="middle">
    <text x="78" y="58" font-size="16" font-weight="600" fill="var(--ink)">${T.toFixed(1)} K</text>
    <text x="78" y="80" font-size="15" fill="${colour}">${text}</text>
    ${closed || !delta ? "" : `<g stroke="${colour}" stroke-width="2.3" stroke-linecap="round" fill="none" transform="translate(${centre} 287) scale(1 ${delta > 0 ? 1 : -1})">
      ${[-30, 0, 30].map(x => `<path d="M${x} 6v-12m-4 4 4-4 4 4"/>`).join("")}
    </g>`}
  </g>`;
}

export function chamber(frame, movable, maxP) {
  const { gas: { P, V, n }, capacity } = frame;
  const y = heightFor(V, capacity);
  return `${dial(P, 500 * Math.ceil(maxP / 500))}
    <g transform="translate(${centre} 0)">
      <rect class="gas-space" x="-102" y="${y}" width="204" height="${bottom - y}" fill="var(--well)"/>
      <g id="particles" fill="var(--accent)">${tracks.slice(0, Math.round(n * 68)).map(p =>
        `<circle r="${p.r}"/>`).join("")}</g>
      <path d="M-102 50V${bottom}H102V50" fill="none" stroke="var(--ink)" stroke-width="3"/>
      ${piston(y, movable)}
    </g>
    ${scale(capacity, V, y)}
    ${contact(frame)}`;
}
