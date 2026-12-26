import { iso } from "./iso.js";
import { wheelFace } from "./rim.js";

// Slider–crank in the xz plane. The crank turns clockwise from bottom
// dead centre. The connecting rod is 3.5 crank radii long, as in engine.js.
const radius = 35, rod = 3.5 * radius, axis = 236, pinDepth = 21;
const ink = "var(--ink)", soft = "var(--soft)", warm = "var(--accent)", cool = "var(--blue)";
const fmt = x => Number(x.toFixed(3));
const text = (x, y, label, colour = soft, size = 18) =>
  `<text x="${x}" y="${y}" fill="${colour}" font-size="${size}">${label}</text>`;

function wheel(degrees,depth) {
  return `<g class="shaft" transform="translate(0 ${axis})">
    ${wheelFace(depth,64,degrees,`<path d="M0 35V0" stroke="${warm}" stroke-width="7"/>`)}
  </g>`;
}

function heatSource(y, direction, colour, depth) {
  const strip = `${depth ? `<path d="M-54 ${y-9}a54 31.18 0 0 1 108 0" fill="var(--well)" stroke="${colour}" stroke-width="2"/>` : ""}
    <rect x="-54" y="${y - 9}" width="108" height="9" fill="var(--trough)" stroke="${colour}" stroke-width="2"/>`;
  if (!direction) return strip + `<g transform="translate(0 ${y})" stroke="${colour}" stroke-width="1.5">
    ${Array.from({ length: 9 }, (_, i) => `<path d="M${-53 + i * 12} -1l8 -7"/>`).join("")}</g>`;
  return `${strip}<g transform="translate(0 ${y - 22}) scale(1 ${direction})" stroke="${colour}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="none">
    ${[-29, 0, 29].map(x => `<path d="M${x} -8v15m-5 -5l5 5 5 -5"/>`).join("")}
  </g>`;
}

export function crank({ path, gas, t, leg, kind, depth }) {
  const degrees = fmt(gas.angle * 180 / Math.PI);
  const x = fmt(-radius * Math.sin(gas.angle)), y = fmt(axis + radius * Math.cos(gas.angle));
  const pin = fmt(y - Math.sqrt(rod ** 2 - x ** 2));
  const crown = pin - pinDepth;
  // With a constant bore, clearance height = stroke / (compression − 1).
  const roof = fmt(axis - radius - rod - pinDepth - 2 * radius / (path.compression - 1));
  const hot = Math.min(1, (gas.T - 300) / 1500);
  const complete = t === 4;
  const direction = complete ? 0 : leg === 1 ? 1 : leg === 3 ? -1 : 0;
  const colour = direction > 0 ? warm : direction < 0 ? cool : soft;
  const title = complete ? "Net heat" : direction > 0 ? "Heat in" : direction < 0 ? "Heat out" : "Insulated";
  const heat = complete ? path.Q : direction ? gas.Q - path.states[leg].Q : 0;
  const q = (heat > 0 ? "+" : heat < 0 ? "−" : "") + Math.abs(heat).toFixed(1) + " J";
  const fixed = kind === "isochoric";
  const exchange = complete ? path.W.toFixed(1) + " J" : fixed ? "0.0 J" : leg === 0 ? "Shaft → gas" : "Gas → shaft";
  const workColour = fixed || complete ? ink : leg === 0 ? cool : warm;
  const [pinX,pinY] = depth ? iso(x,0,-y).map(fmt) : [x,y];
  return `<g transform="translate(255 0)" text-anchor="middle">
    <desc id="heat-description">${title}, ${q}. Work ${exchange}. Flywheel at ${Math.round(gas.rpm)} rpm.</desc>
    <g stroke="var(--edge)" stroke-width="1.5" fill="none">
      <path d="M-123 54H-97L-78 ${roof - 5}H-54"/>
      <path d="M123 54H98L78 ${(roof + crown) / 2}H56"/>
      <path d="M-115 226H-74"/>
      <path d="M115 226H85L72 204"/>
    </g>
    ${wheel(degrees, depth)}
    <g class="cylinder">
      ${depth ? `<path d="M-63 ${roof}V162A63 36.37 0 0 0 63 162V${roof}Z" fill="var(--well)" stroke="${soft}" stroke-width="1.6"/>` : ""}
      <path d="M-63 162V${roof}H63V162H54V${roof}H-54V162Z" fill="var(--trough)" stroke="${soft}" stroke-width="2"/>
      <path d="M-68 162h20m96 0h20" stroke="${ink}" stroke-width="3"/>
      <g class="charge" transform="translate(0 ${roof})">
        <rect x="-53" width="106" height="${fmt(crown - roof)}" fill="${cool}" opacity="${fmt(.33 * (1 - hot))}"/>
        <rect x="-53" width="106" height="${fmt(crown - roof)}" fill="${warm}" opacity="${fmt(.92 * hot)}"/>
      </g>
      ${heatSource(roof, direction, colour, depth)}
      <g class="piston" transform="translate(0 ${pin})">
        <path d="M-52 -21H52V11H32L25 0H-25L-32 11H-52Z" fill="var(--trough)" stroke="${ink}" stroke-width="2"/>
        <path d="${depth ? "M-51 -21A51 29.44 0 0 0 51 -21" : "M-51 -14H51"}" stroke="${soft}" fill="none" stroke-width="2"/>
      </g>
    </g>
    <g class="connecting-rod" fill="none" stroke-linecap="round">
      <path d="M0 ${pin}L${pinX} ${pinY}" stroke="var(--paper)" stroke-width="10"/>
      <path d="M0 ${pin}L${pinX} ${pinY}" stroke="${ink}" stroke-width="6"/>
      <circle cy="${pin}" r="8" fill="var(--paper)" stroke="${ink}" stroke-width="3"/>
      <circle cy="${pin}" r="3" fill="${soft}"/>
      <circle cx="${pinX}" cy="${pinY}" r="10" fill="var(--paper)" stroke="${ink}" stroke-width="3"/>
      <circle cx="${pinX}" cy="${pinY}" r="5" fill="${warm}"/>
    </g>
    ${text(-177, 47, title, colour)}
    ${text(-177, 74, q, direction ? colour : ink, 22)}
    ${text(177, 47, "Air")}
    ${text(177, 74, Math.round(gas.T) + " K", ink, 22)}
    ${text(177, 132, complete ? "Net work" : "Piston work")}
    ${text(177, 159, exchange, workColour, 20)}
    ${text(-177, 218, "Flywheel")}
    ${text(-177, 246, Math.round(gas.rpm) + " rpm", ink, 22)}
    ${text(177, 218, "Crank")}
    ${text(177, 246, Math.round(degrees) + "°", ink, 22)}
  </g>`;
}
