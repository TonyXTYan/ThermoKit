import { randomFrom } from "./kit/run.js";

// The face of the piston moves linearly with V. The apparatus and moving
// specks are illustrations, never inputs to the equation of state.
const bottom = 265;
const stroke = 185;
const centre = 247;
export const heightFor = (V, capacity) => bottom - stroke * V / capacity;

const gradient = (id, stops, vertical = false) =>
  `<linearGradient id="${id}" ${vertical ? 'x2="0" y2="1"' : ""}>` +
  stops.map(([at, colour, opacity = 1]) => `<stop offset="${at}%" stop-color="${colour}" stop-opacity="${opacity}"/>`).join("") +
  "</linearGradient>";

const steel = [[0,"#303945"],[6,"#78838d"],[14,"#dce1e2"],[23,"#9da7af"],[36,"#5b6470"],[51,"#88919a"],[73,"#49515b"],[90,"#252d36"],[97,"#68727e"],[100,"#373f48"]];
const glass = [[0,"#afd8ed",.28],[3,"#b1d8f2",.1],[7,"#c5eaff",.22],[12,"#cdeaff",.06],[24,"#bee6ff",0],[83,"#c5e7ff",0],[94,"#cbe8ff",.09],[98,"#d4f3ff",.24],[100,"#afc5d7",.08]];
const defs = `<defs>
  ${gradient("steel", steel)}
  ${gradient("glass", glass)}
  ${gradient("tube", [[0,"#29313a"],[22,"#b2bdc4"],[42,"#586470"],[90,"#262d37"],[100,"#52606b"]], true)}
  ${gradient("gas", [[0,"#ff9a37",.045],[100,"#fc7427",.19]], true)}
  ${gradient("grip", [[0,"#ffc58a"],[20,"#ff9c49"],[73,"#e86820"],[100,"#9d3e0e"]], true)}
  <radialGradient id="bead" cx=".35" cy=".24"><stop stop-color="#fff3bf"/><stop offset=".5" stop-color="#ffbd60"/><stop offset="1" stop-color="#ff7826"/></radialGradient>
  <radialGradient id="halo"><stop stop-color="#ff8729" stop-opacity=".48"/><stop offset="1" stop-color="#ff8729" stop-opacity="0"/></radialGradient>
  <radialGradient id="shadow"><stop stop-color="#030609" stop-opacity=".55"/><stop offset="1" stop-color="#020306" stop-opacity="0"/></radialGradient>
</defs>`;

function dial(P, max) {
  const theta = f => (-120 + 240 * f);
  const marks = Array.from({ length: 41 }, (_, i) => {
    const major = i % 5 === 0;
    return `<path transform="rotate(${theta(i / 40)})" d="M0 -40v${major ? 7 : 3}" stroke="${major ? "#e1e7ef" : "#8793a2"}" stroke-width="${major ? 1.6 : 1}"/>`;
  });
  return `<path d="M78 203v35h76" fill="none" stroke="#414b55" stroke-width="11" stroke-linejoin="round"/>
    <path d="M78 200v36h76" fill="none" stroke="#88939e" stroke-width="3" stroke-linejoin="round"/>
    <rect x="121" y="227" width="23" height="22" rx="3" fill="url(#tube)"/>
    <rect x="67" y="200" width="22" height="19" rx="3" fill="url(#steel)"/>
    <g transform="translate(78 158)">
      <circle r="52" fill="url(#steel)" stroke="#889198"/>
      <circle r="47" fill="#11171d" stroke="#2a3139" stroke-width="3"/>
      ${marks.join("")}
      <path transform="rotate(${theta(P / max)})" d="M0 -37L2 6H-2Z" fill="#ff873d"/>
      <circle r="5" fill="#c2c8cb" stroke="#606c75" stroke-width="2"/>
      <text y="20" text-anchor="middle" fill="#fff" font-size="13" font-weight="600">${P.toFixed(1)}</text>
      <text y="33" text-anchor="middle" fill="#b1bdca" font-size="10">kPa</text>
    </g>`;
}

function scale(capacity, V, y) {
  const step = capacity <= 50 ? 5 : capacity <= 100 ? 10 : 25;
  const marks = [];
  for (let i = 0; i * step / 5 <= capacity; i++) {
    const v = i * step / 5;
    const yy = heightFor(v, capacity);
    marks.push(`<path d="M370 ${yy}h${i % 5 ? 6 : 13}" stroke="currentColor" opacity=".68"/>`);
    if (!(i % 5) && Math.abs(yy - y) > 15) marks.push(`<text x="391" y="${yy + 4}">${v}</text>`);
  }
  return `<g font-size="12" fill="currentColor">${marks.join("")}</g>
    <path d="M348 ${y}H413" stroke="var(--accent)" stroke-dasharray="3 3"/>
    <path d="M362 ${y}l7 -4v8Z" fill="var(--accent)"/>
    <g transform="translate(412 ${y})">
      <rect x="-1" y="-13" width="71" height="26" rx="5" fill="var(--accent)"/>
      <text text-anchor="middle" x="34" y="4.5" font-size="13" fill="#201408" font-weight="700">${V.toFixed(1)} L</text>
    </g>`;
}

function piston(y, movable) {
  const top = y - 27;
  return `<g id="piston">
    <rect x="-15" y="18" width="30" height="${top - 17}" fill="url(#steel)" stroke="#414e5b"/>
    <rect x="-50" y="6" width="100" height="16" rx="5" fill="url(${movable ? "#grip" : "#tube"})" stroke="#46494c"/>
    <path d="M-33 10v8m5 -8v8m5 -8v8m46 -8v8m5 -8v8m5 -8v8" stroke="#2b3039" opacity=".55"/>
    <g transform="translate(0 ${y})">
      <path d="M-102 -25h204V0Q0 18 -102 0Z" fill="url(#steel)" stroke="#485560"/>
      <ellipse cy="-25" rx="102" ry="9" fill="#7b858e" stroke="#c4cbd0"/>
      <ellipse cy="-26" rx="96" ry="7" fill="url(#steel)"/>
      <rect x="-28" y="-35" width="56" height="10" rx="4" fill="url(#steel)"/>
      <path d="M-101 -16Q0 2 101 -16M-101 -8Q0 10 101 -8" fill="none" stroke="#171e25" stroke-width="4"/>
      <path d="M-101 -14Q0 4 101 -14M-101 -6Q0 12 101 -6" fill="none" stroke="#d5dee4" opacity=".5"/>
      ${movable ? `<rect x="-103" y="-35" width="206" height="50" fill="transparent"/>
        <circle cy="-11" r="17" fill="#222931" stroke="#ff984c" stroke-width="1.5"/>
        <path d="M-5 -15l5 -5 5 5m-10 8l5 5 5 -5" stroke="#ff984c" stroke-width="2.3" fill="none" stroke-linecap="round"/>` : ""}
    </g>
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
  const h = Math.max(1, height - 18);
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
    <text x="78" y="80" font-size="13" fill="${colour}">${text}</text>
    ${closed || !delta ? "" : `<g stroke="${colour}" stroke-width="2.3" stroke-linecap="round" fill="none" transform="translate(247 304) scale(1 ${delta > 0 ? 1 : -1})">
      ${[-30, 0, 30].map(x => `<path d="M${x} 6v-12m-4 4 4-4 4 4"/>`).join("")}
    </g>`}
  </g>`;
}

export function chamber(frame, movable, maxP) {
  const { gas: { P, V, n }, capacity } = frame;
  const y = heightFor(V, capacity);
  return `${defs}
    <ellipse cx="247" cy="289" rx="194" ry="18" fill="url(#shadow)"/>
    ${dial(P, 500 * Math.ceil(maxP / 500))}
    <g transform="translate(${centre} 0)">
      <rect x="-109" y="46" width="218" height="224" rx="3" fill="var(--window)" stroke="#80909e" stroke-width="1.2"/>
      <rect x="-102" y="${y}" width="204" height="${bottom - y}" fill="url(#gas)"/>
      <ellipse cy="265" rx="101" ry="8" fill="#a46538" opacity=".35"/>
      <g id="particles">${tracks.slice(0, Math.round(n * 68)).map(p =>
        `<g><circle r="${p.r * 3}" fill="url(#halo)"/><circle r="${p.r}" fill="url(#bead)"/></g>`).join("")}</g>
      <rect x="-109" y="46" width="218" height="223" fill="url(#glass)"/>
      <path d="M-103 47v218M103 47v218" stroke="#8f9eac" opacity=".5"/>
      <rect x="-114" y="38" width="228" height="11" rx="4" fill="url(#steel)" stroke="#7e8991"/>
      <path d="M-110 41h220" stroke="white" opacity=".55"/>
      ${piston(y, movable)}
      <path d="M-115 262Q0 280 115 262v16Q0 296 -115 278Z" fill="url(#steel)" stroke="#485560"/>
      <rect x="-138" y="280" width="276" height="13" rx="5" fill="url(#tube)"/>
      <path d="M-117 293h31m172 0h31" stroke="#171b20" stroke-width="5"/>
    </g>
    ${scale(capacity, V, y)}
    ${contact(frame)}`;
}
