// Two equal bores share the total swept gas volume. During a transfer their
// crowns move equal distances in opposite directions. Neglect pipe volume.
const hot = "var(--accent)", cold = "var(--blue)", soft = "var(--soft)", ink = "var(--ink)";
const fmt = x => Number(x.toFixed(3));
const label = (x, y, text, fill = soft, size = 18) =>
  `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}">${text}</text>`;

function cylinder(x, height, side, contact, direction) {
  const y = fmt(95 + height);
  const colour = side < 0 ? hot : cold;
  const arrows = [-19, 0, 19].map(d => `<path d="M-11 ${d}h22m-6 -6 6 6-6 6"/>`).join("");
  return `<g class="cylinder" transform="translate(${x} 0)">
    <path d="M-57 236V95H-49V236ZM49 236V95H57V236Z" fill="var(--trough)" stroke="${soft}" stroke-width="2"/>
    <path d="M-62 236h19m86 0h19" fill="none" stroke="${ink}" stroke-width="3"/>
    <rect class="air" x="-48" y="95" width="96" height="${fmt(height)}" fill="${colour}" opacity=".25"/>
    <path d="M-57 95v-9h47v9Zm67 0v-9h47v9Z" stroke="${colour}" stroke-width="2" fill="var(--trough)"/>
    <g transform="translate(0 ${y})">
      <path d="M-6 15V73H6V15M-27 73H27V79H-27Z" stroke="${ink}" fill="var(--trough)" stroke-width="2"/>
      <path d="M-47 0H47V24H25L18 17H-18L-25 24H-47Z" fill="var(--trough)" stroke="${ink}" stroke-width="2"/>
      <path d="M-46 6H46M-46 11H46" stroke="${soft}" stroke-width="2"/>
      <circle cy="12" r="6" fill="var(--paper)" stroke="${ink}" stroke-width="2"/>
      ${direction ? `<path transform="translate(27 48) scale(1 ${direction})" d="M0 -12v24m-6 -6 6 6 6-6" stroke="${ink}" stroke-width="2.5" fill="none"/>` : ""}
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
    <path d="${pipe}" stroke="${soft}" stroke-width="21"/>
    <path d="${pipe}" stroke="var(--well)" stroke-width="17"/>
    ${direction ? `<path d="${pipe}" class="flow" stroke="${ink}" stroke-width="4" stroke-dasharray="1 15" stroke-dashoffset="${dash}" stroke-linecap="round"/>` : ""}
  </g>`;
}

function store(level, direction) {
  const cells = Array.from({ length: 13 }, (_, i) => {
    const fill = Math.max(0, Math.min(1, 13 * level - i));
    return `<rect x="${-64 + 10 * i}" y="-18" width="8" height="36" rx="1" fill="var(--edge)"/>
      <rect x="${-64 + 10 * i}" y="-18" width="${fmt(8 * fill)}" height="36" rx="1" fill="${hot}"/>`;
  });
  return `<g class="regenerator" transform="translate(255 54)">
    <rect x="-70" y="-23" width="140" height="46" rx="5" stroke="${ink}" stroke-width="2" fill="var(--well)"/>
    ${cells.join("")}
    ${direction ? `<g transform="scale(${direction} 1)">
      <rect x="-35" y="-11" width="70" height="22" rx="5" fill="var(--paper)"/>
      <path d="M-24 0H24m-6 -6 6 6-6 6" stroke="${ink}" fill="none" stroke-width="3"/>
    </g>` : ""}
  </g>`;
}

export function stirlingStage({ path, gas, t, leg }) {
  const complete = t === 4;
  const fraction = t - leg;
  const right = complete ? 0 : [0, fraction, 1, 1 - fraction][leg];
  const total = 118 * gas.v / path.vMax;
  const shift = complete ? 0 : [0, 1, 0, -1][leg];
  const charge = gas.stored / path.capacity;
  const fromHot = !complete && (leg === 0 || (leg === 3 && path.regeneration < 100));
  const toCold = !complete && (leg === 2 || (leg === 1 && path.regeneration < 100));
  const title = complete ? "Net heat" : fromHot ? "Heat in" : toCold ? "Heat out" : "External heat";
  const colour = fromHot ? hot : toCold ? cold : ink;
  const heat = complete ? path.Q : Math.abs(gas.Q - path.states[leg].Q);
  const stored = gas.stored.toFixed(1) + " kJ/kg";
  const amount = heat.toFixed(1) + " kJ/kg";
  return `<g text-anchor="middle" stroke-linecap="round" stroke-linejoin="round">
    <desc id="heat-description">Air at ${gas.T.toFixed(1)} K. Regenerator stores ${stored}. ${title} ${amount}.</desc>
    ${label(90, 21, "Hot · " + path.hot + " K", hot)}
    ${label(255, 21, "Regenerator", ink)}
    ${label(420, 21, "Cold · " + path.cold + " K", cold)}
    ${conduit(shift, fraction)}
    ${store(charge, shift)}
    ${cylinder(90, total * (1 - right), -1, fromHot, complete ? 0 : [1, -1, 0, 1][leg])}
    ${cylinder(420, total * right, 1, toCold, complete ? 0 : [0, 1, -1, -1][leg])}
    ${label(255, 106, "Stored energy")}
    ${label(255, 132, stored, ink, 21)}
    ${label(255, 171, "Air temperature")}
    ${label(255, 197, gas.T.toFixed(1) + " K", ink, 21)}
    ${label(255, 236, title, colour)}
    ${label(255, 262, amount, colour, 21)}
  </g>`;
}
