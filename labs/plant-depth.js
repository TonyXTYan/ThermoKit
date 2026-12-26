import { iso, isoPath, isoPlane, isoPoint, isoRing } from "./iso.js";
import { burnerSignals, heatSignal, outletDial, throatRadius } from "./plant-response.js";

// World-space x and y are the two horizontal pipe runs. The z axis is
// vertical. Text and hit areas stay in screen coordinates.
const ink = "var(--ink)", soft = "var(--soft)", well = "var(--well)";
const warm = "var(--accent)", cool = "var(--blue)";
const repeat = (n, draw) => Array.from({length:n}, (_,i) => draw(i)).join("");
const at = (p, body) => `<g transform="translate(${isoPoint(...p)})">${body}</g>`;
const line = (points, colour, width) =>
  `<path d="${isoPath(points)}" stroke="${colour}" stroke-width="${width}" fill="none" stroke-linecap="round"/>`;

// Revolve each shell about local x. The silhouette of a tapered surface
// is tangent where its normal (−slope, cos a, sin a) is perpendicular
// to the viewing direction (1,1,1). Local y-axis machines swap x and y.
function shell(half, r0, r1, contents, yAxis = false) {
  const slope = (r1 - r0) / (2 * half);
  const angle = Math.acos(slope / Math.SQRT2);
  function arc(x, r, start, end) {
    return Array.from({length:17}, (_,i) => {
      const a = Math.PI/4 + start + (end-start)*i/16;
      return [x, r*Math.cos(a), r*Math.sin(a)];
    });
  }
  const outline = isoPath([...arc(-half,r0,-angle,angle), ...arc(half,r1,angle,2*Math.PI-angle)], true);
  return `<g transform="scale(${yAxis ? -1 : 1} 1)" stroke-linejoin="round">
    <path d="${outline}" stroke="currentColor" stroke-width="2.4" fill="${well}"/>
    ${contents}
    <path d="${isoRing("yz",half,0,0,r1)}" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity=".13"/>
  </g>`;
}

// Project the rotating vanes in the planes perpendicular to the shaft.
function rotor(t, r0, r1, yAxis = false) {
  const half = yAxis ? 34 : 44;
  const blades = repeat(3, i => {
    const x = (i-1) * half * .65;
    const r = r0 + (r1-r0)*(x+half)/(2*half) - 4;
    return `<g transform="${isoPlane("yz",x,0,0)}">
      <g transform="rotate(${360*t+18*i})" fill="${i===2 ? ink : soft}">
        ${repeat(4,j => `<path transform="rotate(${90*j})" d="M-3 0L-6 ${r}H2L4 0Z"/>`)}
      </g>
    </g>`;
  });
  return `<g class="plant-rotor">
    ${shell(half,r0,r1,`<g class="axial-blades">${blades}</g>` + line([[-half,0,0],[half,0,0]],ink,4),yAxis)}
  </g>`;
}

function pump(t) {
  return `<g class="plant-rotor">
    ${shell(12,29,29,"",true)}
    <g transform="${isoPlane("xz",0,12,0)}">
      <g transform="rotate(${360*t})" fill="${ink}">
        ${repeat(5,i => `<path transform="rotate(${72*i})" d="M-4 1Q-5 16 7 24L4 1Z"/>`)}
      </g>
      <circle r="5" fill="currentColor"/>
    </g>
  </g>`;
}

function valve() {
  return `<g class="throttle">
    ${at([0,-15,0],shell(15,20,2,"",true))}
    ${at([0,15,0],shell(15,2,20,"",true))}
    ${line([[0,0,0],[0,0,36]],soft,4)}
    <path d="${isoRing("xy",0,0,36,13)}" stroke="${ink}" stroke-width="3" fill="${well}"/>
  </g>`;
}

function boiler(t) {
  return `<g class="boiler-drum">
    <path d="${isoPath([[-47,0,0],[47,0,0],[47,0,-17],[-47,0,-17]],true)}" fill="${cool}" opacity=".38"/>
    ${repeat(7,i => {
      const p = (t+i*.37)%1;
      return at([i*12-36,0,14*p-14],`<circle r="${1.4+p}" fill="none" stroke="${ink}" stroke-width="1.3"/>`);
    })}
    ${repeat(3,i => at([i*18-18,0,3],`<path d="M0 0q4 -4 0 -7t0 -7" fill="none" stroke="${warm}" stroke-width="2"/>`))}
  </g>`;
}

function circuit({ cycle, active, t, gas, path, task }, {unit, arrow, pipe, text}) {
  const steam = cycle === "rankine";
  const [a,b,c,d] = path.states;
  const phase = gas.quality > 0 && gas.quality < 1 ? Number((100 * gas.quality).toFixed(1)) + "% vapour" : gas.phase;
  const flow = (points, p, angle, colour) => pipe(isoPath(points), ...iso(...p), angle, colour, t);
  // Top and bottom exchangers along x, pump and expander along y.
  function exchanger(top) {
    const colour = top ? warm : cool;
    const coil = [[-48,0,0],[-40,0,0],[-40,0,13],[33,0,13],[33,0,0],[-33,0,0],[-33,0,-13],[40,0,-13],[40,0,0],[48,0,0]];
    const body = top && steam ? boiler(t) : flow(top ? coil : coil.reverse(), [0,0,0], top ? 210 : 30, colour);
    const focus = heatSignal(path,top?1:3,task).useful;
    const vessel = shell(48,21,21,body);
    return `<g class="plant-vessel">${at([0,top ? -112 : 112,0],focus ? `<g color="${colour}">${vessel}</g>` : vessel)}</g>`;
  }
  function transfer(x,y,label,colour,angle) {
    const signal = label.startsWith("Heat") ? heatSignal(path,y<0?1:3,task) : null;
    return `<g transform="translate(${x} ${y})">
      ${text(0,-19,label,colour)}
      <g transform="rotate(${angle})">
        <path d="M-16 0H16" stroke="${colour}" stroke-width="${signal?.width ?? 2.5}"/>
        ${arrow(16,0,0,colour)}
      </g>
    </g>`;
  }
  return `<g class="${steam ? "steam-plant" : "cold-loop"}" transform="translate(255 156)">
    ${flow([[-112,0,0],[-112,-112,0],[-48,-112,0]],[-112,-62,0],-30,steam ? cool : warm)}
    ${flow([[48,-112,0],[112,-112,0],[112,0,0]],[112,-74,0],150,warm)}
    ${flow([[112,0,0],[112,112,0],[48,112,0]],[112,67,0],150,cool)}
    ${flow([[-48,112,0],[-112,112,0],[-112,0,0]],[-112,70,0],-30,cool)}
    ${unit(active,0,steam?"Pump":"Compressor",-162,-116,[-224,-142,176,127],
      at([-112,0,0],steam ? pump(t) : rotor(t,throatRadius(29,a,b),29,true)) + transfer(-201,-51,"Work in",soft,0),cool)}
    ${unit(active,1,steam?"Boiler":"Condenser",141,-124,[36,-142,196,126],
      exchanger(true) + transfer(194,-66,steam?"Heat in":"Heat out",warm,steam?150:-30),warm)}
    ${unit(active,2,steam?"Turbine":"Valve",167,135,[49,9,182,140],
      at([112,0,0],steam ? rotor(t,throatRadius(29,c,d,true),29,true) : valve()) +
      (steam ? transfer(198,91,"Work out",soft,0) : text(192,83,"Throttle")),warm)}
    ${unit(active,3,steam?"Condenser":"Evaporator",-121,135,[-237,13,201,139],
      exchanger(false) + transfer(-195,91,steam?"Heat out":"Heat in",cool,steam?150:-30),cool)}
    ${outletDial(path,...iso(112,112,0))}
    ${text(0,-21,gas.T.toFixed(1) + " K",ink,22)}
    ${text(0,7,Number(gas.P.toPrecision(4)) + " kPa",ink,20)}
    ${text(0,34,phase,soft,18)}
  </g>`;
}

function brayton({ active, t, gas, burn, path }, {unit, arrow, pipe, text, flame}) {
  const [a,b,c,d] = path.states;
  const signal=burnerSignals(path);
  const fuel = burn.fuel === "hydrogen" ? cool : warm;
  const length = 2.15*signal.flame;
  const flow = (points, p, angle, colour) => pipe(isoPath(points),...iso(...p),angle,colour,t);
  return `<g class="gas-turbine" transform="translate(230 150)">
    ${flow([[-206,0,0],[-140,0,0]],[-174,0,0],30,cool)}
    ${flow([[-56,0,0],[-56,-105,0],[-56,-105,12],[-48,-105,12]],[-56,-57,0],-30,cool)}
    ${flow([[48,-105,12],[56,-105,12],[56,-105,0],[56,0,0]],[56,-58,0],150,warm)}
    <g class="plant-shaft">${line([[-100,0,0],[201,0,0]],ink,4)}</g>
    ${arrow(...iso(201,0,0),30,ink)}
    ${text(210,106,"Work",ink)}
    ${unit(active,0,"Compressor",-132,20,[-209,-125,182,164],
      text(-186,-119,"Air",cool) + at([-100,0,0],rotor(t,33,throatRadius(33,a,b))),cool)}
    ${unit(active,1,"Combustor",146,-121,[-72,-145,252,117],
      `<g class="plant-vessel">
        ${at([0,-105,12],shell(48,21,21,`<g transform="translate(${isoPoint(-43,0,0)}) rotate(120) scale(1 ${length})">${flame(t,fuel)}</g>`))}
        ${line([[-108,-105,12],[-42,-105,12]],fuel,signal.fuelWidth)}
        ${text(-34,-112,burn.symbol,fuel)}
        ${arrow(...iso(-67,-105,12),30,ink)}
      </g>`,warm)}
    ${unit(active,2,"Turbine",40,100,[2,0,174,120],at([100,0,0],rotor(t,throatRadius(33,c,d),33)),warm)}
    ${unit(active,3,"Exhaust",227,-84,[138,-106,126,159],
      flow([[145,0,0],[145,-113,0],[145,-113,79]],[145,-113,51],-90,warm),warm)}
    ${text(-26,33,"Shaft")}
    <path d="M-190 124H240" stroke="var(--line)"/>
    ${text(-115,148,Math.round(gas.T) + " K",ink,22)}
    ${text(25,148,Math.round(gas.P) + " kPa",ink,22)}
    ${text(165,148,["Work in","Heat in","Work out","Heat out","Cycle end"][active],active===0?cool:warm,20)}
  </g>`;
}

export function isoPlant(frame, drawing) {
  return frame.cycle === "brayton" ? brayton(frame, drawing) : circuit(frame, drawing);
}
