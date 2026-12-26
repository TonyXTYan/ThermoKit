import { iso } from "./iso.js";
import { jetShell, inletSpike, station, sectionPath } from "./jet-shell.js";
import { jetSignals } from "./flow-signals.js";

// Streak weights compare flight and exit speed in the engine frame.
// The position marker follows the fluid element used in both charts.
const ink = "var(--ink)", soft = "var(--soft)", line = "var(--line)";
const paper = "var(--paper)", metal = "var(--trough)";
const hot = "var(--accent)", cool = "var(--blue)";
const names = ["Flight", "Diffuser", "Burner", "Nozzle"];
const fmt = x => Number(x.toFixed(2));
const text = (x, y, label, colour = ink, size = 18, anchor = "middle") =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${colour}" font-size="${size}">${label}</text>`;
const streak = (d, colour, offset, width) =>
  `<path d="${d}" stroke="${colour}" opacity=".35" stroke-width="${width}"/>
   <path d="${d}" stroke="${colour}" stroke-width="${width}" stroke-dasharray="9 21" stroke-dashoffset="${fmt(-offset)}"/>`;

function flame(t, heat) {
  if (!heat) return "";
  const scale = .25 + .75 * heat / 1200;
  const flicker = .05 * Math.sin(16 * Math.PI * t);
  return `<g class="plant-flame" transform="translate(221 0) scale(${fmt(scale + flicker)} ${fmt(.6 + scale / 3 - flicker)})">
    <path d="M0 0Q18 -40 58 -34L44 -25Q86 -28 117 -6L91 -7L129 3Q92 26 65 20L77 35Q24 40 0 0Z"
      fill="${hot}" opacity=".86"/>
    <path d="M0 0Q12 -18 40 -17L29 -8L84 -1L42 6L50 15Q17 13 0 0" fill="${paper}" opacity=".85"/>
  </g>`;
}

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

function shade(profile, active, edges, tone, draw) {
  if (active === 4) return "";
  const [a,b] = [edges[active], edges[active+1]];
  const upper = profile.filter(([x]) => a <= x && x <= b);
  const lower = upper.map(([x,y]) => [x,-y]);
  return `<g class="jet-zone" fill="${tone}">
    <path d="${draw(upper.concat([...lower].reverse()))}Z" opacity=".15"/>
    <path d="${draw(upper)}${draw(lower)}" fill="none" stroke="${tone}" stroke-width="3" stroke-linejoin="round" ${active ? "" : 'stroke-dasharray="6 5"'}/>
  </g>`;
}

const zoneColour = (i, path) => i < 2 || !path.heat ? cool : hot;

function section(path, t, active) {
  const mach = path.states[4].mach;
  const jet = jetSignals(path), end = 296 + jet.reach;
  const colour = zoneColour(3,path);
  const radius = 22 + 4*Math.max(0,mach-1);
  const throat = mach > 1 ? [[249,22]] : [];
  const profile = [[0,26],[98,42],[196,42],...throat,[296,radius]];
  const edges = [-43,0,98,196,296];
  const inlet = [[-43,10],[0,10],[53,22],[98,27],[147,27]];
  const outlet = [[147,27],[196,27],...(mach > 1 ? [[249,10]] : []),[296,.49*radius],[end,.49*radius]];
  const flow = [-1,1].map(k => {
    const track = points => sectionPath(points.map(([s,r]) => [s,k*r]));
    return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
      ${streak(track(inlet),cool,90*t,jet.intake)}
      ${streak(track(outlet),colour,90*t,jet.exhaust)}
      <path d="${track([[-30,6],[-23,10],[-30,14]])}" stroke="${cool}" stroke-width="3"/>
      <path d="${track([[end-8,.49*radius-4],[end,.49*radius],[end-8,.49*radius+4]])}" stroke="${colour}" stroke-width="3"/>
    </g>`;
  }).join("");
  const core = `${shade([[-43,18],...profile], active, edges, zoneColour(active,path), sectionPath)}
    ${flow}${inletSpike()}
    <path d="${sectionPath([[119,-13],[107,0],[119,13]])}" stroke="${ink}" stroke-width="4" fill="none"/>
    <g transform="translate(${iso(...station(114)).join(" ")}) rotate(-30) scale(.72 .63) translate(-221 0)">
      ${flame(t,path.heat)}
    </g>
    <path d="${sectionPath([[215,0],[end,0],[end-9,-5]])}" stroke="${colour}" stroke-width="3" fill="none"/>
    <path d="${sectionPath([[end,0],[end-9,5]])}" stroke="${colour}" stroke-width="3"/>
    ${tracer(t,path,edges,249,inlet.concat(outlet.slice(1)),(s,r) => iso(...station(s,r)))}`;
  // Hit areas share the oblique section boundaries. A vertical strip would
  // put the two sides of a single component in different stages.
  const limits = [[-54,20],[0,34],[98,48],[196,48],[345,33]];
  const targets = [[44,151,74,197],[121,98,125,143],[226,46,206,89],[395,166,343,120]];
  return `<g transform="translate(106 214)" data-nozzle="${throat.length ? "divergent" : "convergent"}">
    ${jetShell(profile,core)}
  </g>` + targets.map(([x,y,u,v],i) => {
    const on = i === active, tone = on ? zoneColour(i,path) : ink;
    const [a,r] = limits[i], [b,R] = limits[i+1];
    const leader = `M${x} ${y+(i===3?-22:10)}L${u} ${v}`;
    return `<g class="plant-unit${on ? " active" : ""}" data-leg="${i}" style="cursor:pointer">
      <title>Inspect ${names[i].toLowerCase()}</title>
      <path d="${leader}" fill="none" stroke="${on ? tone : soft}" stroke-width="1.5"/>
      <path d="${leader}" stroke="transparent" stroke-linecap="round" stroke-width="32"/>
      <g font-weight="${on ? 600 : 400}">${text(x,y,names[i],tone,20)}</g>
      <rect x="${x-42}" y="${y-26}" width="84" height="42" fill="transparent"/>
      <path transform="translate(106 214)" d="${sectionPath([[a,-r],[b,-R],[b,R],[a,r]])}Z" fill="transparent"/>
    </g>`;
  }).join("");
}

function flat(path,t,active) {
  const exhaust = path.states[4], colour = zoneColour(3,path);
  const jet = jetSignals(path), end = fmt(450 + jet.reach);
  const lip = 24 + 9 * Math.max(0, exhaust.mach - 1);
  const throat = exhaust.mach > 1 ? 395 : 450;
  const edges = [15,99,201,334,450];
  const profile = [[15,24],[99,35],[201,62],[334,62],...(throat===395 ? [[395,24]] : []),[450,lip]];
  const trace = points => "M"+points.map(([s,r]) => `${s} ${fmt(r)}`).join("L");
  const inlet = [[7,17],[79,17],[136,34],[173,34],[204,43],[266,43]];
  const outlet = [[266,43],[327,43],...(throat===395 ? [[395,14]] : []),[450,lip*.57],[end,lip*.57]];
  const walls = [-1, 1].map(sign => `<g transform="scale(1 ${sign})">
    <path d="M99 35L201 62H334L${throat} 24L450 ${fmt(lip)}v8L${throat} 32L334 72H201Z"
      fill="${metal}" stroke="${soft}" stroke-width="2.5" stroke-linejoin="round"/>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      ${streak(trace(inlet), cool, 90 * t, jet.intake)}
      ${streak(trace(outlet), colour, 90 * t, jet.exhaust)}
      <path d="M48 10L57 17L48 24M165 27L174 34L165 41" stroke="${cool}" stroke-width="3"/>
      <path d="M450 ${fmt(lip * .57)}H${end}m-8 -7l8 7l-8 7" stroke="${colour}" stroke-width="3"/>
    </g>
  </g>`).join("");
  const targets = names.map((name, i) => {
    const centre = (edges[i] + edges[i + 1]) / 2;
    const on = i === active, tone = zoneColour(i,path);
    const start = i ? edges[i] : 0, end = i===3 ? 510 : edges[i+1];
    return `<g class="plant-unit${on ? " active" : ""}" data-leg="${i}" style="cursor:pointer">
      <title>Inspect ${name.toLowerCase()}</title>
      <g font-weight="${on ? 600 : 400}">${text(centre, 26, name, on ? tone : ink, 19)}</g>
      ${on ? `<path d="M${centre - 14} 34h28" stroke="${tone}" stroke-width="3" stroke-linecap="round"/>` : ""}
      <path d="M${centre} 43V${[92,75,60,92][i]}" stroke="${on ? tone : soft}" stroke-width="1.5"/>
      <rect x="${start}" width="${end-start}" height="240" fill="transparent"/>
    </g>`;
  }).join("");
  return `<g transform="translate(0 143)">
    <path d="M99 -35L201 -62H334L${throat} -24L450 -${fmt(lip)}V${fmt(lip)}L${throat} 24L334 62H201L99 35Z" fill="var(--well)"/>
    ${walls}
    ${shade(profile,active,edges,zoneColour(active,path),trace)}
    <path d="M70 0L136 -22L194 0L136 22Z" stroke="${soft}" stroke-width="2.5" fill="${metal}"/>
    <path d="M70 0H194" stroke="${soft}" stroke-width="1.5"/>
    <path d="M230 -17L211 0L230 17" stroke="${ink}" stroke-width="5" stroke-linejoin="round" fill="none"/>
    ${flame(t, path.heat)}
    <path d="M364 0H${end}m-10 -7l10 7l-10 7" stroke="${colour}" stroke-width="3" fill="none" stroke-linejoin="round"/>
    ${tracer(t,path,edges,throat,inlet.concat(outlet.slice(1)),(s,r)=>[s,r])}
  </g>${targets}`;
}

// Both views use the same two labels and the same axis maximum. Energy is
// additive, whereas the two pressure measurements have separate bars.
function readings(gas, pressure, y) {
  const first = pressure ? "Static " + Math.round(gas.P) : "Enthalpy " + Math.round(gas.h);
  const second = pressure ? "Total " + Math.round(gas.Pt) : "Kinetic " + Math.round(gas.ke);
  const unit = pressure ? " kPa" : " kJ/kg";
  return text(14,y,first+unit,hot,19,"start") + text(494,y,second+unit,cool,19,"end");
}

export function ramjetStage({path, gas, t, leg, depth, plot = "energy"}) {
  const active = t === 4 ? 4 : leg;
  return `<g class="plant ramjet" data-cycle="ramjet" data-plot="${plot}">
    <desc id="heat-description">${names[active] ?? "Exhaust"}. ${gas.T.toFixed(1)} K, ${Number(gas.P.toPrecision(4))} kPa, ${gas.speed.toFixed(1)} m/s.</desc>
    ${depth ? section(path,t,active) : flat(path,t,active)}
    ${jetReadings(path,gas,plot)}
  </g>`;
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
  const step = [25, 50, 100, 200, 250, 400, 500, 1000, 2000, 2500, 4000].find(n => limit / n <= 6);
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

export function ramjetChart({ path, gas, t }, plot) {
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
