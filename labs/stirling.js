import { camDrive } from "./cams.js";
// Two equal bores share the total swept gas volume. During a transfer their
// crowns move equal distances in opposite directions. Neglect pipe volume.
const hot = "var(--accent)", cold = "var(--blue)", soft = "var(--soft)", ink = "var(--ink)";
const fmt = x => Number(x.toFixed(3));
const label = (x, y, text, fill = soft, size = 18) =>
  `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}">${text}</text>`;

function cylinder(x, height, side, contact, direction, driven, depth) {
  const y = fmt(95 + height);
  const end = driven ? 151 : 236;
  const colour = side < 0 ? hot : cold;
  const arrows = [-19, 0, 19].map(d => `<path d="M-11 ${d}h22m-6 -6 6 6-6 6"/>`).join("");
  return `<g class="cylinder" transform="translate(${x} 0)">
    <path d="M-57 ${end}V95H-49V${end}ZM49 ${end}V95H57V${end}Z" fill="var(--trough)" stroke="${soft}" stroke-width="2"/>
    ${depth ? `<path d="M-57 91a57 9 0 0 1 114 0" stroke="${colour}" stroke-width="2" fill="none"/>
      <path d="M-57 ${end}q57 16 114 0" fill="none" stroke="${soft}" stroke-width="1.7"/>` : ""}
    <path d="M-62 ${end}h19m86 0h19" fill="none" stroke="${ink}" stroke-width="3"/>
    <rect class="air" x="-48" y="95" width="96" height="${fmt(height)}" fill="${colour}" opacity=".25"/>
    <path d="M-57 95v-9h47v9Zm67 0v-9h47v9Z" stroke="${colour}" stroke-width="2" fill="var(--trough)"/>
    <g transform="translate(0 ${y})">
      ${driven ? "" : `<path d="M-6 15V73H6V15M-27 73H27V79H-27Z" stroke="${ink}" fill="var(--trough)" stroke-width="2"/>`}
      <path d="M-47 0H47V24H25L18 17H-18L-25 24H-47Z" fill="var(--trough)" stroke="${ink}" stroke-width="2"/>
      <path d="${depth ? "M-46 3q46 10 92 0" : "M-46 6H46"}" stroke="${soft}" stroke-width="2" fill="none"/>
      <circle cy="12" r="6" fill="var(--paper)" stroke="${ink}" stroke-width="2"/>
      ${direction && !driven ? `<path transform="translate(27 48) scale(1 ${direction})" d="M0 -12v24m-6 -6 6 6 6-6" stroke="${ink}" stroke-width="2.5" fill="none"/>` : ""}
    </g>
    ${contact ? `<g class="contact" transform="translate(${73 * side} 118)" stroke="${colour}" stroke-width="3" fill="none">${arrows}</g>` : ""}
  </g>`;
}

function conduit(direction, fraction) {
  // Air enters the store from the hot side during cooling and flows
  // back towards the hot side during reheating.
  const pipe = "M90 95V69Q90 54 105 54H405Q420 54 420 69V95";
  const dash = fmt(-direction * fraction * 96);
  return `<g fill="none" stroke-linecap="butt">
    <path d="${pipe}" stroke="${soft}" stroke-width="16"/>
    <path d="${pipe}" stroke="var(--well)" stroke-width="12"/>
    ${direction ? `<path d="${pipe}" class="flow" stroke="${ink}" stroke-width="4" stroke-dasharray="1 15" stroke-dashoffset="${dash}" stroke-linecap="round"/>` : ""}
  </g>`;
}

function store(level, direction, depth) {
  const cells = Array.from({ length: 13 }, (_, i) => {
    const fill = Math.max(0, Math.min(1, 13 * level - i));
    return `<rect x="${-64 + 10 * i}" y="-18" width="8" height="36" rx="1" fill="var(--edge)"/>
      <rect x="${-64 + 10 * i}" y="-18" width="${fmt(8 * fill)}" height="36" rx="1" fill="${hot}"/>`;
  });
  return `<g class="regenerator" transform="translate(255 54)">
    ${depth ? `<path d="M-70 -20l9 -8H77V14L68 23Z" fill="var(--trough)" stroke="${soft}"/>` : ""}
    <rect x="-70" y="-23" width="140" height="46" rx="5" stroke="${ink}" stroke-width="2" fill="var(--well)"/>
    ${cells.join("")}
    ${direction ? `<g transform="scale(${direction} 1)">
      <rect x="-35" y="-11" width="70" height="22" rx="5" fill="var(--paper)"/>
      <path d="M-24 0H24m-6 -6 6 6-6 6" stroke="${ink}" fill="none" stroke-width="3"/>
    </g>` : ""}
  </g>`;
}

export function stirlingStage(frame) {
  const { path, gas, t, leg, depth } = frame;
  const driven = path.drive === "wheels";
  const complete = t === 4;
  const fraction = (gas.progress ?? t) - leg;
  const right = complete ? 0 : [0, fraction, 1, 1 - fraction][leg];
  const total = (driven ? 36 : 118) * gas.v / path.vMax;
  const shift = complete ? 0 : [0, 1, 0, -1][leg];
  const charge = gas.stored / path.capacity;
  const fromHot = !complete && (leg === 0 || (leg === 3 && path.regeneration < 100));
  const toCold = !complete && (leg === 2 || (leg === 1 && path.regeneration < 100));
  const title = complete ? "Net heat" : fromHot ? "Heat in" : toCold ? "Heat out" : "External heat";
  const colour = fromHot ? hot : toCold ? cold : ink;
  const heat = complete ? path.Q : Math.abs(gas.Q - path.states[leg].Q);
  const stored = gas.stored.toFixed(1) + " kJ/kg";
  const amount = heat.toFixed(1) + " kJ/kg";
  const leftH = total * (1 - right), rightH = total * right;
  return `<g text-anchor="middle" stroke-linecap="round" stroke-linejoin="round">
    <desc id="heat-description">Air at ${gas.T.toFixed(1)} K. Regenerator stores ${stored}. ${title} ${amount}.${driven ? " Paired flywheels at "+Math.round(gas.rpm)+" rpm." : ""}</desc>
    ${label(90, 21, "Hot · " + path.hot + " K", hot)}
    ${label(255, 21, "Regenerator", ink)}
    ${label(420, 21, "Cold · " + path.cold + " K", cold)}
    ${conduit(shift, fraction)}
    ${store(charge, shift, depth)}
    ${driven ? camDrive(frame, leftH, rightH) : ""}
    ${cylinder(90, leftH, -1, fromHot, complete ? 0 : [1, -1, 0, 1][leg], driven, depth)}
    ${cylinder(420, rightH, 1, toCold, complete ? 0 : [0, 1, -1, -1][leg], driven, depth)}
    ${label(255, 106, "Stored energy")}
    ${label(255, 132, stored, ink, 21)}
    ${driven ? `
    ${label(255, 165, title, colour)}
    ${label(255, 190, amount, colour, 20)}
    ${label(255, 243, Math.round(gas.rpm)+" rpm", ink, 22)}
    ${label(255, 293, Math.round(gas.angle*180/Math.PI)+"° · "+gas.kinetic.toFixed(1)+" J", ink, 19)}
    ` : `
    ${label(255, 171, "Air temperature")}
    ${label(255, 197, gas.T.toFixed(1) + " K", ink, 21)}
    ${label(255, 236, title, colour)}
    ${label(255, 262, amount, colour, 21)}`}
  </g>`;
}
