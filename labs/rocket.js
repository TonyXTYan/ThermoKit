import { rocketSection } from "./rocket-section.js";
import { rocketSignals } from "./flow-signals.js";

// Schematic flow paths. Colours follow the fuel and oxidiser, then the
// dominant reactant in each rich stream. Motion illustrates direction only.
const fuel = "var(--accent)", oxidiser = "var(--blue)";
const ink = "var(--ink)", soft = "var(--soft)", paper = "var(--paper)", well = "var(--well)";
const fmt = n => Number(n.toFixed(2));
const text = (x, y, word, colour = ink, size = 19) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${colour}">${word}</text>`;

function flow(d, t, colour, width, x, y, angle) {
  return `<g class="plant-flow" fill="none" stroke="${colour}" stroke-linecap="round" stroke-linejoin="round">
    <path d="${d}" stroke-width="${fmt(width+3)}" opacity=".25"/>
    <path d="${d}" stroke-width="${width}" stroke-dasharray="1 15" stroke-dashoffset="${fmt(-64*t)}"/>
    ${x === undefined ? "" : `<path d="M-5 -5L2 0L-5 5" transform="translate(${x} ${y}) rotate(${angle})" stroke-width="3"/>`}
  </g>`;
}

function shaft(x, side) {
  const end = x + side * 75;
  return `<g class="drive">
    <path d="M${x} 169H${end}V34H${x}" fill="none" stroke="${soft}" stroke-width="3" stroke-dasharray="8 4"/>
    <path d="M${end-6} 75l6 -10l6 10" stroke="${soft}" fill="none" stroke-width="3"/>
    <rect x="${end-30}" y="93" width="60" height="25" fill="${paper}"/>
    ${text(end,112,"Shaft",soft,18)}
  </g>`;
}

function pump(x, t, colour) {
  return `<g transform="translate(${x} 34)" class="pump plant-rotor">
    <circle r="20" stroke="currentColor" stroke-width="2.5" fill="${well}"/>
    <g transform="rotate(${fmt(t*360)})" fill="${colour}">
      ${Array.from({length:6},(_,i) => `<path transform="rotate(${i*60})" d="M-3 3Q-4 10 7 15Q3 10 3 3Z"/>`).join("")}
    </g>
    <circle r="4" fill="${ink}"/>
  </g>`;
}

function preburner(x, t, colour, size) {
  return `<g class="preburner" transform="translate(${x} 105)">
    <path d="M-34 0H34V20L14 31H-14L-34 20Z" stroke="currentColor" fill="${well}" stroke-width="2.5"/>
    <path d="M-28 5H28" stroke="${soft}" stroke-width="3" stroke-dasharray="5 3"/>
    <path class="plant-flame" d="M-18 8Q-17 15 -7 20L-9 14Q-6 21 0 26Q6 21 9 14L7 20Q17 15 18 8Z"
      fill="${colour}" transform="translate(0 8) scale(${fmt(size)} ${fmt(size*(1+.08*Math.sin(12*Math.PI*t)))}) translate(0 -8)"/>
  </g>`;
}

function turbine(x, t) {
  return `<g class="turbine" transform="translate(${x} 169)">
    <path d="M-18 -18H18L32 18H-32Z" stroke="currentColor" fill="${well}" stroke-width="2.5"/>
    <g fill="${soft}" stroke="${ink}" stroke-width="1" class="plant-rotor">
      ${[-11,0,11].map((y,i) => {
        const r = fmt((15+5*i)*(.75+.25*Math.cos(6*Math.PI*t-i)));
        return `<path d="M-${r} ${y-4}L${r} ${y-3}v7L-${r} ${y+3}Z"/>`;
      }).join("")}
    </g>
    <path d="M0 -15V15" stroke="var(--edge)" stroke-width="8" stroke-linecap="round"/>
  </g>`;
}

function chamber(t, {main,plume}) {
  const exhaust = fmt(289+plume*(19+2*Math.sin(t*10*Math.PI)));
  const side = fmt(289+9*plume);
  return `<g class="main-chamber">
    <path d="M218 218H292V244Q292 250 270 256Q270 275 298 289H212Q240 275 240 256Q218 250 218 244Z"
      stroke="currentColor" stroke-width="2.5" fill="${well}"/>
    <path d="M222 224H288" stroke="${soft}" stroke-width="4" stroke-dasharray="5 3"/>
    <path class="rocket-plume" d="M224 228H286V243Q286 247 266 254Q265 270 283 285L266 ${side}L262 289L255 ${exhaust}L247 289L244 ${side}L227 285Q245 270 244 254Q224 247 224 243Z"
      fill="${fuel}" opacity=".9"/>
    <path class="plant-flame" d="M236 228H274L264 240L264 236L255 252L246 236L246 240Z" fill="${paper}" opacity=".83"
      transform="translate(255 228) scale(${fmt(main)}) translate(-255 -228)"/>
    <path d="M180 237H212M287 278H335" stroke="${soft}" stroke-width="1.5"/>
    ${text(380,284,"Nozzle",ink)}
  </g>`;
}

export function rocketNames(variant) {
  const full = variant === "full";
  return ["Pumps",full ? "Preburners" : "Preburner",full ? "Turbines" : "Turbine","Main chamber"];
}

export function rocketStage({ path, leg, t, depth, plot = "routing" }) {
  const { variant, split } = path;
  const signals = rocketSignals(path);
  const pipe = (d, colour, width, ...arrow) => flow(d, t, colour, width, ...arrow);
  const full = variant === "full", left = variant !== "oxidiser", right = variant !== "fuel";
  const rich = full ? "Full flow" : left ? "Fuel-rich" : "Oxygen-rich";
  const crossed = full ? "each propellant crosses to the other preburner"
    : (left ? "oxygen" : "fuel") + " enters the preburner";
  const active = t === 4 ? 4 : leg;
  const fraction = Math.round(split*100);
  const names = rocketNames(variant);
  const heat = plot === "release";
  const preburn = heat ? oxidiser : fuel;
  const parts = [[0,56],[56,87],[143,56],[199,113]];
  function row(i, x, y, body) {
    const on = active === i, colour = heat && i===1 ? oxidiser : heat && i===3 ? fuel : ink;
    const branch = i===1 || i===2;
    const start = branch && !left ? 176 : 0, end = branch && !right ? 334 : 510;
    return `<g class="plant-unit${on ? " active" : ""}" data-leg="${i}" color="${on ? colour : soft}" style="cursor:pointer">
      <title>Inspect ${names[i].toLowerCase()}</title>
      <rect x="${start}" y="${parts[i][0]}" width="${end-start}" height="${parts[i][1]}" fill="${colour}" opacity="${on ? .08 : 0}"/>
      ${body}
      <g font-weight="${on ? 600 : 400}">${text(x,y,names[i],on ? colour : ink,19)}</g>
      ${on ? `<path d="M${x-13} ${y+7}h26" stroke="${colour}" stroke-width="3" stroke-linecap="round"/>` : ""}
    </g>`;
  }

  // Each branch takes a fraction of its own pump's output. At a full-flow
  // crossing a break in the line behind distinguishes it from a junction.
  const takeoff = fromFuel => full ? (fromFuel ? 64 : 86) : 77;
  function branch(fromFuel) {
    const colour = fromFuel ? fuel : oxidiser;
    const y = takeoff(fromFuel);
    const width = (fromFuel ? signals.fuel : signals.oxygen).cross;
    const d = `M110 ${y}H366Q376 ${y} 376 ${y+10}V105`;
    return `<g class="crossfeed">
      <g transform="${fromFuel ? "translate(0)" : "translate(510 0) scale(-1 1)"}">
        ${pipe(d,colour,width,309,y,0)}
        <circle cx="110" cy="${y}" r="4.5" fill="${colour}"/>
      </g>
      <rect x="229" y="${y-10}" width="52" height="20" fill="${paper}"/>
      ${text(255,y+6,fraction+"%",colour,18)}
    </g>`;
  }
  function feed(x, colour, burns) {
    const a = x === 110 ? 1 : -1;
    const stream = x === 110 ? signals.fuel : signals.oxygen;
    const start = stream.cross ? takeoff(x === 110) : 54;
    const join = x + 122*a;
    const d = `M${x} ${burns ? 187 : start}V190Q${x} 203 ${x+13*a} 203H${join-10*a}Q${join} 203 ${join} 213V218`;
    return `${stream.cross ? pipe(`M${x} 54V${start}`,colour,stream.inlet) : ""}
      ${pipe(d,colour,stream.outlet,x+66*a,203,a === 1 ? 0 : 180)}
      ${burns ? pipe(`M${x} ${start}V105`,colour,stream.local,x,97,90) + pipe(`M${x} 136V151`,colour,stream.outlet,x,146,90)
        : `<g class="bypass">${text(x-54*a,121,(100-fraction)+"%",colour,18)}${text(x-54*a,143,"Bypass",soft,18)}</g>`}`;
  }

  return `<g class="plant rocket" data-cycle="staged-combustion" data-plot="${plot}" text-anchor="middle">
    <desc id="heat-description">${rich} staged combustion.
      ${fraction}% of ${crossed}.
      All turbine gas enters the main chamber.</desc>
    ${depth ? rocketSection({full,left,right,t,frac:fraction,pipe,row,text,fuel,oxidiser,preburn,signals}) : `
    ${left ? shaft(110,-1) : ""}${right ? shaft(400,1) : ""}
    ${full ? "" : `<path d="M110 34H400" stroke="${soft}" stroke-width="3" stroke-dasharray="8 4"/>`}
    ${feed(110,fuel,left)}${feed(400,oxidiser,right)}
    ${left ? branch(false) : ""}
    ${full ? `<path d="M376 79V94" stroke="${paper}" stroke-width="12"/>` : ""}
    ${right ? branch(true) : ""}
    ${row(0,255,full ? 40 : 19,`
      ${text(51,22,"Fuel",fuel)}${text(456,22,"Oxygen",oxidiser)}
      ${pipe("M110 5V14",fuel,signals.fuel.inlet,110,10,90)}${pipe("M400 5V14",oxidiser,signals.oxygen.inlet,400,10,90)}
      ${pump(110,t,fuel)}${pump(400,t,oxidiser)}`)}
    ${row(1,255,122,`${left ? preburner(110,t,preburn,signals.fuel.flame) : ""}${right ? preburner(400,t,oxidiser,signals.oxygen.flame) : ""}`)}
    ${row(2,255,175,`${left ? turbine(110,t) : ""}${right ? turbine(400,t) : ""}`)}
    ${row(3,108,243,chamber(t,signals))}`}
  </g>`;
}
