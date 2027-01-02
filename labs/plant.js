import { isoPlant } from "./plant-depth.js";
import { burnerSignals, heatSignal, outletDial, throatRadius } from "./plant-response.js";

// Schematics of steady flow. The four legs follow a fluid element. Arrows
// show flow direction, while rotor speed and flame size are illustrative.
const ink = "var(--ink)", soft = "var(--soft)", edge = "var(--edge)";
const paper = "var(--paper)", well = "var(--well)", metal = "var(--trough)";
const warm = "var(--accent)", cool = "var(--blue)";
const fmt = n => Number(n.toFixed(2));
const text = (x, y, label, colour = soft, size = 18) =>
  `<text x="${x}" y="${y}" fill="${colour}" font-size="${size}">${label}</text>`;
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join("");

function arrow(x, y, rotation, colour) {
  return `<path transform="translate(${x} ${y}) rotate(${rotation})" d="M-6 -6L3 0L-6 6"
    stroke="${colour}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="none"/>`;
}

function pipe(d, x, y, angle, colour, t, width = 3.5) {
  return `<g class="plant-flow" stroke="${colour}" fill="none" stroke-linecap="round">
    <path d="${d}" stroke-width="${width+5.5}" opacity=".22"/>
    <path d="${d}" stroke-width="${width}" stroke-dasharray="2 18" stroke-dashoffset="${fmt(-60 * t)}"/>
    ${arrow(x, y, angle, colour)}
  </g>`;
}

// A click target spans both the drawing and its label. The step buttons
// below the schematic offer the same operation by keyboard.
function unit(active, i, name, x, y, box, body, colour) {
  const [left, top, w, h] = box;
  const on = active === i;
  return `<g class="plant-unit${on ? " active" : ""}" data-leg="${i}" color="${on ? colour : soft}" style="cursor:pointer">
    <title>Inspect ${name.toLowerCase()}</title>
    ${on ? `<rect class="stage-band" x="${left+2}" y="${top+2}" width="${w-4}" height="${h-4}" rx="8" fill="${colour}" opacity=".1"/>` : ""}
    ${body}
    <g font-weight="${on ? 600 : 400}">${text(x, y, name, on ? colour : ink, 19)}</g>
    ${on ? `<path d="M${x - 14} ${y + 7}h28" class="note" stroke="${colour}" stroke-width="3" stroke-linecap="round"/>` : ""}
    <rect x="${left}" y="${top}" width="${w}" height="${h}" fill="transparent"/>
  </g>`;
}

function flame(t, colour) {
  const k = fmt(1 + .07 * Math.sin(t * Math.PI * 14));
  return `<g class="plant-flame" transform="scale(1 ${k})">
    <path d="M0 -32C0 -19 -16 -18 -12 -7C-7 5 10 3 13 -7C16 -16 9 -22 9 -22Q10 -15 6 -15Q7 -26 0 -32Z" fill="${colour}"/>
    <path d="M0 -17C-1 -9 -10 -8 -4 -2Q0 2 4 -2C11 -9 0 -17 0 -17" fill="${paper}" opacity=".88"/>
  </g>`;
}

// Tapered axial stages in side elevation. A rotating row appears shorter
// when its blades turn towards the observer. The shaft remains continuous.
function blades(t, reverse, throat) {
  const tip = fmt(throat), inner = fmt(throat * .78);
  return `<g class="plant-rotor" transform="scale(${reverse ? -1 : 1} 1)">
    <path d="M-51 -48L51 -${tip}V${tip}L-51 48Z" fill="${well}" stroke="currentColor" stroke-width="2.5"/>
    <path d="M-51 -39L51 -${inner}V${inner}L-51 39Z" fill="currentColor" opacity=".15"/>
    ${repeat(5, i => {
      // Leave clearance even at the narrow edge of each blade.
      const x = -42 + 21 * i, radius = 46 - (48-tip)*(x+57)/102;
      const phase = t * 2 * Math.PI + i * .2;
      return `<g transform="translate(${x} 0)" stroke="${ink}" stroke-width="1">
        ${repeat(4, j => {
          const h = fmt(radius * Math.sin(phase + j * Math.PI / 2));
          return `<path d="M-6 0L-1 ${h}h7V0Z" fill="${j % 2 ? edge : soft}"/>`;
        })}
      </g>`;
    })}
    <rect x="-51" y="-7" width="102" height="14" rx="6" stroke="${ink}" stroke-width="2" fill="${metal}"/>
  </g>`;
}

function brayton(active, t, gas, path) {
  const {burn, states:[a,b,c,d]}=path;
  const signal=burnerSignals(path);
  const fuel = burn?.fuel === "hydrogen" ? cool : warm;
  const size = fmt(2.32 * signal.flame);
  return `<g class="gas-turbine">
    ${pipe("M10 136H64", 46, 136, 0, cool, t)}
    ${pipe("M10 179H64", 46, 179, 0, cool, t)}
    ${pipe("M166 147H180Q191 147 191 136V76", 191, 101, -90, cool, t,signal.intake)}
    ${pipe("M319 76V136Q319 147 330 147H344", 319, 114, 90, warm, t,signal.exhaust)}
    <path d="M65 158H489" stroke="${metal}" stroke-width="12"/>
    <path d="M65 158H489" stroke="${ink}" stroke-width="2"/>
    <g transform="translate(490 158) scale(${.65+path.W/path.gross})">${arrow(0,0,0,ink)}</g>
    <g transform="translate(200 158) scale(${.65+path.drive/path.gross})">${arrow(0,0,180,ink)}</g>
    ${text(476, 190, "Work", ink)}
    ${unit(active, 0, "Compressor", 115, 235, [7, 88, 191, 162], `
      ${text(33, 113, "Air", cool)}
      <g transform="translate(115 158)">${blades(t, false, throatRadius(48,a,b))}</g>`, cool)}
    ${unit(active, 1, "Combustor", 255, 20, [112, 0, 238, 90], `
      <path d="M184 69V51L204 40H306L326 51V75L306 83H204L184 75Z" fill="${well}" stroke="currentColor" stroke-width="2.5"/>
      <path d="M192 62H311" stroke="${warm}" stroke-width="22" opacity=".15"/>
      <path d="M132 62H216" stroke="${fuel}" stroke-width="${signal.fuelWidth}"/>
      ${text(137, 49, burn?.symbol ?? "Fuel", fuel)}
      ${arrow(166, 62, 0, ink)}
      <path d="M209 55L223 52V72L209 69Z" fill="${metal}" stroke="${ink}" stroke-width="2"/>
      <g transform="translate(226 62) rotate(90) scale(1.1 ${size})">${flame(t, fuel)}</g>
      ${arrow(308, 62, 0, warm)}`, warm)}
    ${unit(active, 2, "Turbine", 395, 235, [327, 105, 120, 145], `
      <g transform="translate(395 158)">${blades(t, true, throatRadius(48,c,d))}</g>`, warm)}
    ${unit(active, 3, "Exhaust", 460, 80, [447, 48, 62, 94], `
      ${pipe("M446 128H454Q467 128 467 115V94", 467, 103, -90, warm, t)}`, warm)}
    ${text(255, 187, "Shaft")}
    <path d="M40 263H470" stroke="var(--line)"/>
    ${text(115, 295, Math.round(gas.T) + " K", ink, 22)}
    ${text(255, 295, Math.round(gas.P) + " kPa", ink, 22)}
    ${text(395, 295, ["Work in", "Heat in", "Work out", "Heat out", "Cycle end"][active], active === 0 ? cool : warm, 20)}
  </g>`;
}

function drum(t) {
  return `<g class="boiler-drum">
    <path d="M-67 0q8 -4 17 0t17 0t17 0t17 0t17 0t17 0t17 0t15 0v15q0 9 -9 9h-116q-9 0 -9 -9Z"
      fill="${cool}" fill-opacity=".38"/>
    ${repeat(10, i => {
      const progress = (i * .37 + t) % 1;
      return `<circle cx="${i * 12 - 54}" cy="${fmt(19 - 19 * progress)}" r="${fmt(1.2 + 2.2 * progress)}"
        fill="none" stroke="${ink}" stroke-width="1.3"/>`;
    })}
    ${[-26, 0, 26].map(x => `<path d="M${x} -4q5 -4 0 -8t0 -9" fill="none" stroke="${warm}" stroke-width="2.6" stroke-linecap="round"/>`).join("")}
  </g>`;
}

// Water circulates clockwise through the steam plant. In the refrigerator
// the top coil rejects heat and the bottom coil absorbs it.
function coil(y, t, top, steam, signal) {
  const colour = top ? warm : cool;
  const heat = signal.enters ? "Heat in" : "Heat out";
  const half = fmt(signal.length / 2);
  const direction = top ? 1 : -1;
  return `<g transform="translate(255 ${y})">
    <rect x="-69" y="-26" width="138" height="52" rx="10" fill="${well}" stroke="currentColor" stroke-width="2.5"/>
    <rect x="-68" y="-25" width="136" height="50" rx="9" fill="${colour}" opacity="${signal.useful?.35:.1}"/>
    ${top && steam ? drum(t) : `<g transform="scale(${direction} 1)">
      ${pipe("M-69 0H-59V-15H38Q48 -15 48 -7Q48 0 38 0H-38Q-48 0 -48 7Q-48 15 -38 15H59V0H69", 5, 0, 180, colour, t)}
    </g>`}
    ${text(-151, -direction * 35 + 5, heat, colour)}
    ${[-91, 91].map(x => `<g transform="translate(${x} ${-direction * 32})">
      <path d="M0 -${half}V${half}" stroke="${colour}" stroke-width="${signal.width}"/>
      ${arrow(0, steam ? half : -half, steam ? 90 : -90, colour)}
    </g>`).join("")}
  </g>`;
}

function pump(t) {
  return `<g class="plant-rotor">
    <circle r="34" stroke="currentColor" stroke-width="3" fill="${well}"/>
    <circle r="28" fill="${metal}" stroke="${edge}"/>
    <g transform="rotate(${fmt(t * 360)})" fill="${soft}" stroke="${ink}" stroke-width="1.5">
      ${repeat(6, i => `<path transform="rotate(${60 * i})" d="M-4 5Q-3 15 12 23Q5 16 4 5Z"/>`)}
    </g>
    <circle r="7" fill="${paper}" stroke="${ink}" stroke-width="3"/>
  </g>`;
}

const valve = `<g class="throttle" fill="${metal}" stroke="currentColor" stroke-width="3">
  <path d="M0 -34V-25M0 25V34" stroke-width="6"/>
  <path d="M-23 -25H23L-23 25H23Z"/>
  <path d="M0 0H37M37 -14V14" stroke-width="4"/>
  <circle r="5" fill="${well}"/>
</g>`;

function circuit(active, t, gas, path, task) {
  const steam = path.cycle === "rankine";
  const [a,b,c,d] = path.states;
  const temp = gas.T.toFixed(1) + " K";
  const pressure = Number(gas.P.toPrecision(4)) + " kPa";
  const phase = gas.quality > 0 && gas.quality < 1 ? Number((100 * gas.quality).toFixed(1)) + "% vapour" : gas.phase;
  const shaft = x => `<path d="M${x - 23} 156h46" stroke="${ink}" stroke-width="3"/>
    ${arrow(x + 23, 156, 0, ink)}`;
  return `<g class="${steam ? "steam-plant" : "cold-loop"}">
    ${pipe("M122 122V83Q122 68 137 68H186", 163, 68, 0, steam ? cool : warm, t)}
    ${pipe("M324 68H373Q388 68 388 83V122", 352, 68, 0, warm, t)}
    ${pipe("M388 190V229Q388 244 373 244H324", 347, 244, 180, cool, t)}
    ${pipe("M186 244H137Q122 244 122 229V190", 158, 244, 180, cool, t)}
    ${unit(active, 0, steam ? "Pump" : "Compressor", 61, 101, [1, 74, 174, 139], `
      ${shaft(45)}
      ${text(45, 214, "Work in")}
      <g transform="translate(122 156)">${steam ? pump(t) : `<g transform="rotate(-90) scale(.73)">${blades(t, false, throatRadius(48,a,b))}</g>`}</g>`, cool)}
    ${unit(active, 1, steam ? "Boiler" : "Condenser", 255, 22, [56, 0, 304, 74], coil(68, t, true, steam,heatSignal(path,1,task)), warm)}
    ${unit(active, 2, steam ? "Turbine" : "Valve", 451, 101, [335, 74, 174, 139], `
      ${steam ? shaft(466) : ""}
      ${text(461, 214, steam ? "Work out" : "Throttle")}
      <g transform="translate(388 156)">${steam ? `<g transform="rotate(90) scale(.73)">${blades(t, true, throatRadius(48,c,d,true))}</g>` : valve}</g>`, warm)}
    ${unit(active, 3, steam ? "Condenser" : "Evaporator", 255, 301, [56, 236, 304, 76], coil(244, t, false, steam,heatSignal(path,3,task)), cool)}
    ${outletDial(path,384,240)}
    ${text(255, 134, temp, ink, 24)}
    ${text(255, 165, pressure, ink, 21)}
    ${text(255, 194, phase, soft, 18)}
  </g>`;
}

export function plant({ path, gas, t, leg, params, depth = false }) {
  const cycle = path.cycle, active = t === 4 ? 4 : leg;
  const names = {
    brayton: ["Air compressor", "Combustor", "Gas turbine", "Exhaust"],
    rankine: ["Water pump", "Boiler", "Steam turbine", "Condenser"],
    refrigeration: ["Compressor", "Condenser", "Throttle valve", "Evaporator"],
  };
  const exchanges = cycle === "refrigeration"
    ? ["Work in", "Heat out", "No shaft work or heat transfer", "Heat in"]
    : ["Work in", "Heat in", "Work out", "Heat out"];
  const label = active === 4 ? "Cycle complete" : names[cycle][active] + ". " + exchanges[active];
  return `<g class="plant" data-cycle="${cycle}" text-anchor="middle">
    <desc id="heat-description">${label}. ${gas.T.toFixed(1)} K, ${Number(gas.P.toPrecision(4))} kPa.</desc>
    ${depth ? isoPlant({ cycle, active, t, gas, burn: path.burn, path, task:params?.task }, { unit, arrow, pipe, text, flame })
      : cycle === "brayton" ? brayton(active, t, gas, path) : circuit(active, t, gas, path, params?.task)}
  </g>`;
}
