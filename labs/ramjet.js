import { iso } from "./iso.js";
import { jetShell, inletSpike, station, sectionPath } from "./jet-shell.js";

// Schematic, in the engine frame. The flow streaks indicate direction.
// The position marker follows the fluid element used in both charts.
const ink = "var(--ink)", soft = "var(--soft)", line = "var(--line)";
const paper = "var(--paper)", metal = "var(--trough)";
const hot = "var(--accent)", cool = "var(--blue)";
const names = ["Flight", "Diffuser", "Burner", "Nozzle"];
const fmt = x => Number(x.toFixed(2));
const text = (x, y, label, colour = ink, size = 18, anchor = "middle") =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${colour}" font-size="${size}">${label}</text>`;
const streak = (d, colour, offset) =>
  `<path d="${d}" stroke="${colour}" opacity=".35" stroke-width="3.5"/>
   <path d="${d}" stroke="${colour}" stroke-width="3.5" stroke-dasharray="9 21" stroke-dashoffset="${fmt(-offset)}"/>`;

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

function section(path, t, leg, active, colour) {
  const mach = path.states[4].mach;
  const radius = 22 + 4*Math.max(0,mach-1);
  const throat = mach > 1 ? [[249,22]] : [];
  const profile = [[0,26],[98,42],[196,42],...throat,[296,radius]];
  const flow = [-1,1].map(k => {
    const inlet = [[-43,10],[0,10],[53,20],[105,27],[152,27]];
    const outlet = [[159,27],[192,27],...(mach > 1 ? [[249,10]] : []),[296,.49*radius],[345,.49*radius]];
    const track = points => sectionPath(points.map(([s,r]) => [s,k*r]));
    return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
      ${streak(track(inlet),cool,90*t)}
      ${streak(track(outlet),colour,90*t)}
      <path d="${track([[-30,6],[-23,10],[-30,14]])}" stroke="${cool}" stroke-width="3"/>
      <path d="${track([[337,.49*radius-4],[345,.49*radius],[337,.49*radius+4]])}" stroke="${colour}" stroke-width="3"/>
    </g>`;
  }).join("");
  const edges = [-43,0,106,196,345];
  const s = edges[leg] + (t-leg)*(edges[leg+1]-edges[leg]);
  const mark = iso(...station(s));
  const core = `${flow}${inletSpike()}
    <path d="${sectionPath([[119,-13],[107,0],[119,13]])}" stroke="${ink}" stroke-width="4" fill="none"/>
    <g transform="translate(${iso(...station(114)).join(" ")}) rotate(-30) scale(.72 .63) translate(-221 0)">
      ${flame(t,path.heat)}
    </g>
    <path d="${sectionPath([[215,0],[345,0],[336,-5]])}" stroke="${colour}" stroke-width="3" fill="none"/>
    <path d="${sectionPath([[345,0],[336,5]])}" stroke="${colour}" stroke-width="3"/>
    <circle cx="${mark[0]}" cy="${mark[1]}" r="5.5" fill="${ink}" stroke="${paper}" stroke-width="2"/>`;
  // Labels stay horizontal, with touch targets covering the inclined duct.
  const targets = [
    [48,137,98,185,5,112,105,150],
    [152,69,158,117,110,44,90,193],
    [264,31,249,71,200,4,100,205],
    [429,170,364,108,300,8,185,183],
  ];
  return `<g transform="translate(106 214)" data-nozzle="${throat.length ? "divergent" : "convergent"}">
    ${jetShell(profile,core)}
  </g>` + targets.map(([x,y,u,v,left,top,width,height],i) => {
    const on = i === active, tone = on ? (i < 2 ? cool : colour) : ink;
    return `<g class="plant-unit${on ? " active" : ""}" data-leg="${i}" style="cursor:pointer">
      <title>Inspect ${names[i].toLowerCase()}</title>
      <path d="M${x} ${y+(i===3?-22:10)}L${u} ${v}" fill="none" stroke="${on ? tone : soft}" stroke-width="1.5"/>
      <g font-weight="${on ? 600 : 400}">${text(x,y,names[i],tone,20)}</g>
      <rect x="${left}" y="${top}" width="${width}" height="${height}" fill="transparent"/>
    </g>`;
  }).join("");
}

export function ramjetStage({ path, gas, t, leg, depth }) {
  const active = t === 4 ? 4 : leg;
  const exhaust = path.states[4], colour = path.heat ? hot : cool;
  // For a subsonic exit the passage tapers to its end. With supersonic
  // exhaust it widens again after a throat. Dimensions are illustrative.
  const lip = 24 + 9 * Math.max(0, exhaust.mach - 1);
  const throat = exhaust.mach > 1 ? 395 : 450;
  const edges = [8, 89, 208, 340, 500];
  const x = fmt(edges[leg] + (t - leg) * (edges[leg + 1] - edges[leg]));
  const walls = depth ? "" : [-1, 1].map(sign => `<g transform="scale(1 ${sign})">
    <path d="M99 35L201 62H334L${throat} 24L450 ${fmt(lip)}v8L${throat} 32L334 72H201Z"
      fill="${metal}" stroke="${soft}" stroke-width="2.5" stroke-linejoin="round"/>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      ${streak("M7 17H79L136 34H173L204 43H266", cool, 90 * t)}
      ${streak(`M282 43H327L${throat} 14L450 ${fmt(lip * .57)}H496`, colour, 90 * t)}
      <path d="M48 10L57 17L48 24M165 27L174 34L165 41" stroke="${cool}" stroke-width="3"/>
      <path d="M464 ${fmt(lip * .57)}h35m-8 -7l8 7l-8 7" stroke="${colour}" stroke-width="3"/>
    </g>
  </g>`).join("");
  const targets = depth ? "" : names.map((name, i) => {
    const centre = (edges[i] + edges[i + 1]) / 2;
    const on = i === active, tone = i < 2 ? cool : colour;
    return `<g class="plant-unit${on ? " active" : ""}" data-leg="${i}" style="cursor:pointer">
      <title>Inspect ${name.toLowerCase()}</title>
      <g font-weight="${on ? 600 : 400}">${text(centre, 26, name, on ? tone : ink, 19)}</g>
      ${on ? `<path d="M${centre - 14} 34h28" stroke="${tone}" stroke-width="3" stroke-linecap="round"/>` : ""}
      <path d="M${centre} 43V${[92,75,60,92][i]}" stroke="${on ? tone : soft}" stroke-width="1.5"/>
      <rect x="${edges[i]}" width="${edges[i+1]-edges[i]}" height="240" fill="transparent"/>
    </g>`;
  }).join("");
  return `<g class="plant ramjet" data-cycle="ramjet">
    <desc id="heat-description">${names[active] ?? "Exhaust"}. ${gas.T.toFixed(1)} K, ${Number(gas.P.toPrecision(4))} kPa, ${gas.speed.toFixed(1)} m/s.</desc>
    ${depth ? section(path,t,leg,active,colour) : `<g transform="translate(0 143)">
      <path d="M99 -35L201 -62H334L${throat} -24L450 -${fmt(lip)}V${fmt(lip)}L${throat} 24L334 62H201L99 35Z"
        fill="var(--well)"/>
      ${walls}
      <path d="M70 0L136 -22L194 0L136 22Z" stroke="${soft}" stroke-width="2.5" fill="${metal}"/>
      <path d="M70 0H194" stroke="${soft}" stroke-width="1.5"/>
      <path d="M230 -17L211 0L230 17" stroke="${ink}" stroke-width="5" stroke-linejoin="round" fill="none"/>
      ${flame(t, path.heat)}
      <path d="M364 0H496m-10 -7l10 7l-10 7" stroke="${colour}" stroke-width="3" fill="none" stroke-linejoin="round"/>
    </g>
    <path d="M8 238H500" stroke="${line}" stroke-width="2"/>
    <path d="M${x} 230V247" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
    ${targets}`}
    ${text(88, 272, "Mach", soft)}${text(255, 272, "Speed", soft)}${text(422, 272, "Temperature", soft)}
    ${text(88, 302, gas.mach.toFixed(2), ink, 23)}
    ${text(255, 302, Math.round(gas.speed) + " m/s", ink, 23)}
    ${text(422, 302, Math.round(gas.T) + " K", ink, 23)}
  </g>`;
}

const diagrams = new WeakMap();
const left = 66, right = 490, top = 54, bottom = 256;
const x = t => left + t * (right - left) / 4;

function diagram(path, pressure) {
  const lower = s => pressure ? s.P : s.h;
  const upper = s => pressure ? s.Pt : s.h + s.ke;
  const limit = upper(path.states[pressure ? 0 : 3]);
  const step = [25, 50, 100, 200, 250, 400, 500, 1000, 2000, 2500, 4000].find(n => limit / n <= 6);
  const ticks = Array.from({ length: Math.ceil(limit / step) + 1 }, (_, i) => i * step);
  const y = n => fmt(bottom - (bottom - top) * n / ticks.at(-1));
  const samples = Array.from({ length: 129 }, (_, i) => path.at(i / 32));
  const points = fn => samples.map((s, i) => `${fmt(x(i / 32))} ${y(fn(s))}`);
  const low = points(lower), high = points(upper);
  const backdrop = `<g stroke="${line}" fill="none">
    ${ticks.map(n => `<path d="M${left} ${y(n)}H${right}"/>`).join("")}
    ${path.states.map((_, i) => `<path d="M${x(i)} ${top}V${bottom}"/>`).join("")}
    </g>
    ${ticks.map(n => text(left - 9, y(n) + 5, n, soft, 16, "end")).join("")}
    ${names.map((name, i) => text(x(i + .5), 282, name, soft, 17)).join("")}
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
  const first = pressure ? "Static " + Math.round(gas.P) : "Enthalpy " + Math.round(gas.h);
  const second = pressure ? "Total " + Math.round(gas.Pt) : "Kinetic " + Math.round(gas.ke);
  const unit = pressure ? " kPa" : " kJ/kg";
  return `<g class="ramjet-chart" data-plot="${plot}">
    ${text(12, 25, first + unit, hot, 19, "start")}
    ${text(494, 25, second + unit, cool, 19, "end")}
    ${backdrop}
    ${pressure ? "" : text(278, 309, "Total " + Math.round(gas.h + gas.ke) + unit, ink, 17)}
    <path d="M${x(t)} ${top}V${bottom}" stroke="${ink}" stroke-width="1.8" stroke-dasharray="4 4"/>
    <circle cx="${x(t)}" cy="${highY(gas)}" r="6.5" fill="${pressure ? cool : ink}" stroke="${paper}" stroke-width="2"/>
    <circle class="process-marker" cx="${x(t)}" cy="${lowY(gas)}" r="5" fill="${hot}" stroke="${paper}" stroke-width="1.5"/>
  </g>`;
}
