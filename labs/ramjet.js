import { flightCharts } from "./ramjet-flight.js";

const ink = "var(--ink)", soft = "var(--soft)", line = "var(--line)";
const paper = "var(--paper)", metal = "var(--trough)";
const hot = "var(--accent)", cool = "var(--blue)";
const names = ["Flight", "Diffuser", "Burner", "Nozzle"];
const fmt = x => Number(x.toFixed(2));
const text = (x, y, label, colour = ink, size = 18, anchor = "middle") =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${colour}" font-size="${size}">${label}</text>`;

// Piecewise-linear coordinates in the plane of the cut. The marker runs
// along a streamline, away from the spike, through each selected station.
function interpolate(points, s) {
  const i = points.findIndex(([x], i) => i > 0 && x >= s);
  const [x0,y0] = points[i-1], [x1,y1] = points[i];
  return y0 + (y1-y0)*(s-x0)/(x1-x0);
}

export function tracer(t, path, edges, throat, track, project) {
  const travel = edges.map((s,i) => [i,s]);
  // In a divergent nozzle Mach 1 is attained at the throat. The path
  // interpolates Mach from the burner to the exit, not distance.
  const entry = path.states[3].mach, exit = path.states[4].mach;
  if (exit > 1) travel.splice(4,0,[3+(1-entry)/(exit-entry),throat]);
  const s = interpolate(travel,t);
  const [x,y] = project(s,-interpolate(track,s));
  return `<circle class="jet-tracer" cx="${fmt(x)}" cy="${fmt(y)}" r="6.5" fill="${ink}" stroke="${paper}" stroke-width="2.5"/>`;
}

const zoneColour = (i, path) => i < 2 || !path.heat ? cool : hot;

// Both views use the same two labels and the same axis maximum. Energy is
// additive, whereas the two pressure measurements have separate bars.
function readings(gas, pressure, y) {
  const first = pressure ? "Static " + Math.round(gas.P) : "Enthalpy " + Math.round(gas.h);
  const second = pressure ? "Total " + Math.round(gas.Pt) : "Kinetic " + Math.round(gas.ke);
  const unit = pressure ? " kPa" : " kJ/kg";
  return text(14,y,first+unit,hot,19,"start") + text(494,y,second+unit,cool,19,"end");
}

export function jetReadings(path,gas,plot) {
  const pressure = plot === "pressure";
  const maximum = scale(path,pressure).at(-1);
  const width = value => fmt((pressure ? 224 : 480)*value/maximum);
  const bar = (x,w,tone) => `<rect x="${x}" y="285" width="${w}" height="12" fill="${tone}"/>`;
  const a = width(pressure ? gas.P : gas.h), b = width(pressure ? gas.Pt : gas.ke);
  return `    <g class="jet-readings">
      ${readings(gas,pressure,269)}
      ${pressure ? bar(14,224,metal)+bar(270,224,metal) : bar(14,480,metal)}
      ${bar(14,a,hot)}${bar(pressure ? 270 : fmt(14+a),b,cool)}
    </g>
  `;
}

const diagrams = new WeakMap();
const left = 66, right = 490, top = 54, bottom = 256;
const x = t => left + t * (right - left) / 4;

function scale(path, pressure) {
  const s = path.states[pressure ? 0 : 3];
  const limit = pressure ? s.Pt : s.h + s.ke;
  const step = [25, 50, 100, 200, 250, 400, 500, 1000, 2000, 2500, 4000, 5000, 10000].find(n => limit / n <= 6);
  return Array.from({ length: Math.ceil(limit / step) + 1 }, (_, i) => i * step);
}

function diagram(path, pressure) {
  const lower = s => pressure ? s.P : s.h;
  const upper = s => pressure ? s.Pt : s.h + s.ke;
  const ticks = scale(path,pressure);
  const y = n => fmt(bottom - (bottom - top) * n / ticks.at(-1));
  const samples = Array.from({ length: 129 }, (_, i) => path.at(i / 32));
  const points = fn => samples.map((s, i) => `${fmt(x(i / 32))} ${y(fn(s))}`);
  const low = points(lower), high = points(upper);
  const backdrop = `<g stroke="${line}" fill="none">
    ${ticks.map(n => `<path d="M${left} ${y(n)}H${right}"/>`).join("")}
    ${path.states.map((_, i) => `<path d="M${x(i)} ${top}V${bottom}"/>`).join("")}
    </g>
    ${ticks.map(n => text(left - 9, y(n) + 5, n, soft, 16, "end")).join("")}
    ${pressure ? "" : `<path d="M${left} ${bottom}L${low.join("L")}V${bottom}Z" fill="${hot}" opacity=".25"/>
      <path d="M${high.join("L")}L${low.slice().reverse().join("L")}Z" fill="${cool}" opacity=".26"/>`}
    <path d="M${low.join("L")}" stroke="${hot}" stroke-width="3" stroke-linejoin="round" fill="none"/>
    <path d="M${high.join("L")}" stroke="${pressure ? cool : soft}" stroke-width="3" fill="none" ${pressure ? 'stroke-dasharray="6 4"' : ""}/>`;
  return { backdrop, lowY: s => y(lower(s)), highY: s => y(upper(s)) };
}

// How brightly the burner wall glows, from 0 to 1.
export const glowOf = it => it.burnt ? 1 : Math.max(0,Math.min(1,(it.liner-1000)/(it.params.liner-1000)));

export function ramjetChart(frame, plot) {
  const { path, gas, t, going } = frame;
  if (going && flightCharts[plot]) return flightCharts[plot](frame);
  const pressure = plot === "pressure";
  if (!diagrams.has(path)) diagrams.set(path, {});
  const cache = diagrams.get(path);
  const { backdrop, lowY, highY } = cache[plot] ??= diagram(path, pressure);
  const active = Math.floor(t);
  const tone = zoneColour(active,path);
  return `<g class="ramjet-chart" data-plot="${plot}">
    ${readings(gas,pressure,25)}
    ${active < 4 ? `<rect class="jet-zone" x="${x(active)}" y="${top}" height="${bottom-top}" width="${x(1)-left}" fill="${tone}" opacity=".09"/>` : ""}
    ${backdrop}
    ${names.map((name, i) => `<g font-weight="${i===active ? 600 : 400}">${text(x(i+.5),282,name,i===active ? tone : soft,17)}</g>`).join("")}
    ${pressure ? "" : text(278, 309, "Total " + Math.round(gas.h + gas.ke) + " kJ/kg", ink, 17)}
    <path d="M${x(t)} ${top}V${bottom}" stroke="${ink}" stroke-width="1.8" stroke-dasharray="4 4"/>
    <circle cx="${x(t)}" cy="${highY(gas)}" r="6.5" fill="${pressure ? cool : ink}" stroke="${paper}" stroke-width="2"/>
    <circle class="process-marker" cx="${x(t)}" cy="${lowY(gas)}" r="5" fill="${hot}" stroke="${paper}" stroke-width="1.5"/>
  </g>`;
}
