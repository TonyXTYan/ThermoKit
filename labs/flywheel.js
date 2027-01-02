import { smear } from "./blur.js";
import { stageBand } from "./focus.js";
import { room, rpmText } from "./space.js";
import { tabletop } from "../js/gamma.js";
const reference = path => path.light ?? 0.04; // kg m²
const left = 82, right = 484, top = 48, base = 254;
const text = (x, y, value, anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}">${value}</text>`;
const round = n => Number(n.toFixed(2));
const x = angle => round(left + (right - left) * angle / (2 * Math.PI));
const plots = new WeakMap();

function backdrop(path) {
  // At a given crank angle the gas and load have done the same work for
  // both wheels. Equate ΔK = I(ω² − ω₀²)/2. The rpm conversion cancels.
  const start = path.states[0].rpm, light = reference(path);
  const compare = rpm => Math.sqrt(start ** 2 + path.inertia / light * (rpm ** 2 - start ** 2));
  // Set the range from the light wheel so adjusting inertia leaves the axes fixed.
  const low = compare(path.minRpm), high = compare(path.maxRpm);
  const span = high - low;
  const step = [1, 2, 5, 10, 20, 25, 50, 75, 100, 150, 200, 250, 300, 400].find(s => 5 * s >= span);
  const bottom = start - step * Math.ceil((start - low + span * .04) / step);
  const ceiling = start + step * Math.ceil((high - start + span * .04) / step);
  const y = rpm => round(base - (base - top) * (rpm - bottom) / (ceiling - bottom));
  const grid = [];
  for (let rpm = bottom; rpm <= ceiling; rpm += step) {
    const ref = rpm === start ? 'stroke="var(--soft)" stroke-width="2" stroke-dasharray="2 5"' : 'stroke="var(--grid)"';
    grid.push(`<path d="M${left} ${y(rpm)}H${right}" ${ref}/>${text(left - 10, y(rpm) + 6, rpm, "end")}`);
  }
  for (const deg of [0, 90, 180, 270, 360]) {
    const X = x(deg * Math.PI / 180);
    grid.push(`<path d="M${X} ${top}V${base}" stroke="var(--grid)"/>${text(X, base + 22, deg)}`);
  }
  const states = [path.states[0]];
  for (let i = 0; i < path.kinds.length; i++) {
    // The Otto and Diesel cranks dwell on isochores. Stirling cams keep turning.
    if (path.states[i].angle === path.states[i + 1].angle) continue;
    const count = Math.ceil(120 * (path.states[i + 1].angle - path.states[i].angle) / Math.PI);
    for (let j = 1; j <= count; j++) states.push(path.at(i + j / count));
  }
  const line = f => states.map(s => `${x(s.angle)} ${y(f(s.rpm))}`).join("L");
  const svg = `<g font-size="17" fill="currentColor">
    ${grid.join("")}
    <g fill="var(--ink)" font-size="18">
      ${text((left + right) / 2, 305, path.cycle === "stirling" ? "Shaft angle (°)" : "Crank angle (°)")}
      <g transform="translate(18 151) rotate(-90)">${text(0, 0, "Speed (rpm)")}</g>
    </g></g>
    <path d="M${left} ${top}V${base}H${right}" fill="none" stroke="var(--edge)"/>
    <g fill="none" stroke-linejoin="round">
      ${path.inertia === light ? "" : `<path class="light-wheel" d="M${line(compare)}" stroke="var(--blue)" stroke-width="2.5" stroke-dasharray="7 5"><title>Light wheel · ${tabletop(path.drive) ? light*1e4+" kg cm²" : light+" kg m²"}</title></path>`}
      <path class="wheel-speed" d="M${line(rpm => rpm)}" stroke="var(--accent)" stroke-width="3"><title>Selected wheel · ${tabletop(path.drive) ? Number((path.inertia*1e4).toFixed(1))+" kg cm²" : path.inertia+" kg m²"}</title></path>
    </g>`;
  return { svg, y, compare };
}

export function flywheelChart({ path, gas, leg, t, during }) {
  if (!plots.has(path)) plots.set(path, backdrop(path));
  const { svg, y, compare } = plots.get(path);
  const band = at => {
    const i = at===t ? leg : Math.min(path.kinds.length-1,Math.floor(at));
    return i!=null && at!==4 ? stageBand(x(path.states[i].angle),x(path.states[i+1].angle),top,base) : "";
  };
  const marker = at => {
    const then = at===t ? gas : path.at(at), X = x(then.angle), Y = y(then.rpm), other = y(compare(then.rpm));
    return `<path d="M${X} ${top}V${base}" stroke="var(--accent)" stroke-dasharray="5 4" stroke-width="1.6"/>
    ${Math.abs(other - Y) < 14 ? "" : `<circle cx="${X}" cy="${other}" r="4.5" fill="var(--paper)" stroke="var(--blue)" stroke-width="2.5"/>`}
    <circle cx="${X}" cy="${Y}" r="13" fill="var(--accent)" opacity=".17"/>
    <circle class="wheel-marker" cx="${X}" cy="${Y}" r="6" fill="var(--accent)" stroke="var(--paper)" stroke-width="2"/>`;
  };
  const angle = Math.round(gas.angle * 180 / Math.PI);
  return `${smear(band,t,during)}<g fill="var(--ink)" font-size="19" font-weight="500">
    ${text(18, 25, `${room(angle,3)}° · ${rpmText(gas.rpm)}`, "start")}
    ${text(right, 25, `Swing ${Math.round(path.maxRpm - path.minRpm)} rpm`, "end")}
    </g>${svg}
    ${smear(marker,t,during)}`;
}
