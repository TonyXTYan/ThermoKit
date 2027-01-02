import { smear } from "./blur.js";
import { stageBand } from "./focus.js";
const left = 82, right = 484, top = 48, base = 254;
const round = n => Number(n.toFixed(2));
const x = angle => round(left + (right - left) * angle / (2 * Math.PI));
const y = travel => round(base - (base - top) * travel);
const text = (x, y, label, anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}">${label}</text>`;
const plots = new WeakMap();

function backdrop(path) {
  const grid = [];
  for (let i = 0; i <= 4; i++) {
    const X = x(i * Math.PI / 2), Y = y(i / 4);
    grid.push(`<path d="M${X} ${top}V${base}M${left} ${Y}H${right}" stroke="var(--grid)"/>
      ${text(X, base + 22, i * 90)}${text(left - 10, Y + 6, i * 25, "end")}`);
  }
  // Plot the same linkage motion that drives the diagram, including both
  // ends of the revolution. Each part travels through its own full stroke.
  const states = Array.from({ length: 181 }, (_, i) => path.at(i / 45));
  const curve = key => states.map(s => `${x(s.angle)} ${y(s[key])}`).join("L");
  return `<g font-size="17" fill="currentColor">${grid.join("")}</g>
    <g font-size="18" fill="var(--ink)">
      ${text((left + right) / 2, 305, "Shaft angle (°)")}
      <g transform="translate(18 151) rotate(-90)">${text(0, 0, "Travel (% of stroke)")}</g>
    </g>
    <path d="M${left} ${top}V${base}H${right}" fill="none" stroke="var(--edge)"/>
    <g fill="none" stroke-width="3" stroke-linejoin="round">
      <path class="displacer-travel" d="M${curve("displacer")}" stroke="var(--accent)"><title>${path.drive==="syringes" ? "Hot piston" : "Hot displacer"}</title></path>
      <path class="power-travel" d="M${curve("power")}" stroke="var(--blue)" stroke-dasharray="9 5"><title>${path.drive==="syringes" ? "Cold piston" : "Cold power piston"}</title></path>
    </g>`;
}

export function strokeChart({ path, gas:now, t, during }) {
  if (!plots.has(path)) plots.set(path, backdrop(path));
  const band = at => {
    const gas = at===t ? now : path.at(at), leg = path.states.findIndex(s=>s.angle>gas.angle);
    return leg>0 ? stageBand(x(path.states[leg-1].angle),x(path.states[leg].angle),top,base) : "";
  };
  // The diamond's tips remain visible when the two markers coincide.
  return `${smear(band,t,during)}<g fill="var(--ink)" font-size="19" font-weight="500">
      ${text(18, 25, `Shaft ${Math.round(now.angle * 180 / Math.PI)}°`, "start")}
      ${text(right, 25, `${path.drive==="syringes" ? "Hot piston" : "Displacer"} lead ${path.lead}°`, "end")}
    </g>${plots.get(path)}
    ${smear(at => { const gas = at===t ? now : path.at(at), X = x(gas.angle); return `<path d="M${X} ${top}V${base}" stroke="var(--soft)" stroke-dasharray="5 4" stroke-width="1.6"/>
    <g stroke="var(--paper)" stroke-width="2" stroke-linejoin="round">
      <path class="power-marker" transform="translate(${X} ${y(gas.power)})" d="M0 -11L11 0L0 11L-11 0Z" fill="var(--blue)"/>
      <circle class="displacer-marker" cx="${X}" cy="${y(gas.displacer)}" r="6" fill="var(--accent)"/>
    </g>`; },t,during)}`;
}
