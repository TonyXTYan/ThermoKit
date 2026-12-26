import { jetShell, inletSpike } from "./jet-shell.js";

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

function section(t, heat, lip, throat, colour) {
  const radius = Math.round(lip + 9);
  const profile = [[93,40],[203,72],[332,72],...(throat < 450 ? [[throat,33]] : []),[441,radius]];
  const outlet = `M282 43H324${throat < 450 ? "L395 14" : ""}L${fmt(441-.27*radius)} ${fmt(lip*.54)}`;
  const flow = [-1, 1].map(sign => `<g transform="scale(1 ${sign})" fill="none" stroke-linecap="round" stroke-linejoin="round">
      ${streak("M9 16H74L132 32H176L208 43H266", cool, 90*t)}
      ${streak(outlet, colour, 90*t)}
      <path d="M40 9L49 16L40 23M158 25L167 32L158 39" stroke="${cool}" stroke-width="3"/>
    </g>`).join("");
  const core = `${flow}${inletSpike()}
    <path d="M232 -20L210 0L232 20L238 18L221 0L238 -18Z" fill="${metal}" stroke="${ink}" stroke-width="1.4"/>
    ${flame(t,heat)}
    <path d="M357 0H${fmt(441-.32*radius)}" stroke="${colour}" stroke-width="3"/>`;
  return `
    <g transform="rotate(-3 255 0)">
      ${jetShell(profile,core)}
      <g stroke="${colour}" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        ${[-1,0,1].map(sign => `<path d="M454 ${fmt(sign*lip*.57)}h39m-8 -6l8 6-8 6"/>`).join("")}
      </g>
    </g>`;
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
  const targets = names.map((name, i) => {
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
    <g transform="translate(0 143)">
      ${depth ? section(t,path.heat,lip,throat,colour) : `
      <path d="M99 -35L201 -62H334L${throat} -24L450 -${fmt(lip)}V${fmt(lip)}L${throat} 24L334 62H201L99 35Z"
        fill="var(--well)"/>
      ${walls}
      <path d="M70 0L136 -22L194 0L136 22Z" stroke="${soft}" stroke-width="2.5" fill="${metal}"/>
      <path d="M70 0H194" stroke="${soft}" stroke-width="1.5"/>
      <path d="M230 -17L211 0L230 17" stroke="${ink}" stroke-width="5" stroke-linejoin="round" fill="none"/>
      ${flame(t, path.heat)}
      <path d="M364 0H496m-10 -7l10 7l-10 7" stroke="${colour}" stroke-width="3" fill="none" stroke-linejoin="round"/>
      `}
    </g>
    <path d="M8 238H500" stroke="${line}" stroke-width="2"/>
    <path d="M${x} 230V247" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
    ${targets}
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
