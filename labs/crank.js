// Side elevation of the slider–crank. The crank turns clockwise from bottom
// dead centre. The connecting rod is 3.5 crank radii long, as in engine.js.
const radius = 35, rod = 3.5 * radius, axis = 225, pinDepth = 21;
const ink = "var(--ink)", soft = "var(--soft)", warm = "var(--accent)", cool = "var(--blue)";
const fmt = x => Number(x.toFixed(3));
const text = (x, y, label, colour = soft, size = 18) =>
  `<text x="${x}" y="${y}" fill="${colour}" font-size="${size}">${label}</text>`;

// Keep the rim, crank web, counterweight and crank pin on the same shaft.
// The bright index on the rim makes a full turn easy to follow.
const spokes = Array.from({ length: 6 }, (_, i) =>
  `<path transform="rotate(${60 * i})" d="M-8 10H8L4 60H-4Z"/>`).join("");
function wheel(degrees) {
  return `<g class="flywheel" transform="translate(0 ${axis}) rotate(${degrees})">
    <circle r="73" fill="var(--trough)" stroke="${ink}" stroke-width="2"/>
    <circle r="59" fill="var(--well)" stroke="${soft}" stroke-width="1.5"/>
    <g fill="var(--edge)">${spokes}</g>
    <circle r="66" fill="none" stroke="var(--edge)" stroke-width="1.5"/>
    <path d="M-6 66H6" stroke="${warm}" stroke-width="8" stroke-linecap="round"/>
    <circle r="18" fill="var(--trough)" stroke="${soft}" stroke-width="2"/>
    <path d="M-9 35L-13 -4L-25 -17Q0 -38 25 -17L13 -4L9 35Z" fill="${soft}" stroke="var(--paper)" stroke-width="2"/>
    <circle r="10" fill="var(--paper)" stroke="${ink}" stroke-width="2"/>
    <circle r="3" fill="${soft}"/>
  </g>`;
}

function heatSource(y, direction, colour) {
  const strip = `<rect x="-54" y="${y - 9}" width="108" height="9" fill="var(--trough)" stroke="${colour}" stroke-width="2"/>`;
  if (!direction) return strip + `<g transform="translate(0 ${y})" stroke="${colour}" stroke-width="1.5">
    ${Array.from({ length: 9 }, (_, i) => `<path d="M${-53 + i * 12} -1l8 -7"/>`).join("")}</g>`;
  return `${strip}<g transform="translate(0 ${y - 22}) scale(1 ${direction})" stroke="${colour}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="none">
    ${[-29, 0, 29].map(x => `<path d="M${x} -8v15m-5 -5l5 5 5 -5"/>`).join("")}
  </g>`;
}

export function crank({ path, gas, t, leg, kind }) {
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
  return `<g transform="translate(255 0)" text-anchor="middle">
    <desc id="heat-description">${title}, ${q}. Work ${exchange}. Flywheel at ${Math.round(gas.rpm)} rpm.</desc>
    <g stroke="var(--edge)" stroke-width="1.5" fill="none">
      <path d="M-123 54H-97L-78 ${roof - 5}H-54"/>
      <path d="M123 54H98L78 ${(roof + crown) / 2}H56"/>
      <path d="M-115 226H-74"/>
      <path d="M115 226H85L72 204"/>
    </g>
    ${wheel(degrees)}
    <g class="cylinder">
      <path d="M-63 152V${roof}H63V152H54V${roof}H-54V152Z" fill="var(--trough)" stroke="${soft}" stroke-width="2"/>
      <path d="M-68 152h20m96 0h20" stroke="${ink}" stroke-width="3"/>
      <g class="charge" transform="translate(0 ${roof})">
        <rect x="-53" width="106" height="${fmt(crown - roof)}" fill="${cool}" opacity="${fmt(.33 * (1 - hot))}"/>
        <rect x="-53" width="106" height="${fmt(crown - roof)}" fill="${warm}" opacity="${fmt(.92 * hot)}"/>
      </g>
      ${heatSource(roof, direction, colour)}
      <g class="piston" transform="translate(0 ${pin})">
        <path d="M-52 -21H52V11H32L25 0H-25L-32 11H-52Z" fill="var(--trough)" stroke="${ink}" stroke-width="2"/>
        <path d="M-51 -14H51M-51 -8H51" stroke="${soft}" stroke-width="2"/>
      </g>
    </g>
    <g class="connecting-rod" fill="none" stroke-linecap="round">
      <path d="M0 ${pin}L${x} ${y}" stroke="var(--paper)" stroke-width="16"/>
      <path d="M0 ${pin}L${x} ${y}" stroke="${ink}" stroke-width="11"/>
      <path d="M0 ${pin}L${x} ${y}" stroke="var(--edge)" stroke-width="4"/>
      <circle cy="${pin}" r="8" fill="var(--paper)" stroke="${ink}" stroke-width="3"/>
      <circle cy="${pin}" r="3" fill="${soft}"/>
      <circle cx="${x}" cy="${y}" r="10" fill="var(--paper)" stroke="${ink}" stroke-width="3"/>
      <circle cx="${x}" cy="${y}" r="5" fill="${warm}"/>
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
