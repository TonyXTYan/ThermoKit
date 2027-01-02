import { mechanism, sliderCrank, runningGear, cylinder } from "./slider-crank.js";
import { room, rpmText } from "./space.js";
import { heatInput, heatWidth } from "./piston-response.js";

const ink = "var(--ink)", soft = "var(--soft)", warm = "var(--accent)", cool = "var(--blue)";
const fmt = x => Number(x.toFixed(3));
const text = (x, y, label, colour = soft, size = 18) =>
  `<text x="${x}" y="${y}" fill="${colour}" font-size="${size}">${label}</text>`;

export function crank({ path, gas, t, leg, kind, depth, light, report }) {
  const degrees = fmt(gas.angle * 180 / Math.PI);
  const position = sliderCrank(gas.angle, path.compression);
  const { rear, linkage, front } = runningGear(position, degrees, depth, path.inertia);
  const { roof, crown } = position;
  const r = mechanism.bore + mechanism.wall;
  const head = fmt(roof - 4 - (depth ? r/2 : 0));
  const charge = fmt((roof+crown)/2 + (depth ? mechanism.bore/2 : 0));
  const air = (roof+crown)/2;
  report?.({ gas:[255,air], source:[255,roof], sink:[255+mechanism.bore,air], work:[255,mechanism.axis] });
  const complete = t === 4;
  const direction = complete ? 0 : leg === 1 ? 1 : leg === 3 ? -1 : 0;
  const colour = direction > 0 ? warm : direction < 0 ? cool : soft;
  const title = complete ? "Net heat" : direction > 0 ? "Heat in" : direction < 0 ? "Heat out" : "Insulated";
  const heat = complete ? path.Q : direction ? gas.Q - path.states[leg].Q : 0;
  const q = (heat > 0 ? "+" : heat < 0 ? "−" : "") + Math.abs(heat).toFixed(1) + " J";
  const fixed = kind === "isochoric";
  const exchange = complete ? path.W.toFixed(1) + " J" : fixed ? "0.0 J" : leg === 0 ? "Shaft → gas" : "Gas → shaft";
  const workColour = fixed || complete ? ink : leg === 0 ? cool : warm;
  return `<g transform="translate(255 0)" text-anchor="middle">
    <desc id="heat-description">${title}, ${q}. Work ${exchange}. Flywheel at ${Math.round(gas.rpm)} rpm.</desc>
    <g class="note" stroke="var(--edge)" stroke-width="1.5" fill="none">
      <path d="M-123 54H-88L-65 ${head}H${depth ? -36 : -41}"/>
      <path d="M123 54H87L66 ${charge}H${depth ? 51 : 41}"/>
      <path d="M-115 226H-82L-53 241"/>
      <path d="M115 226H104L${depth ? '93 205' : '63 215'}"/>
    </g>
    ${rear}
    ${cylinder(position, gas.T, direction, colour, depth, light, heatWidth(path,leg))}
    ${linkage}
    ${front}
    ${text(-177, 47, title, colour)}
    ${text(-177, 74, q, direction ? colour : ink, 22)}
    ${heatInput(-177,132,path,gas,leg)}
    ${text(177, 47, "Air")}
    ${text(177, 74, Math.round(gas.T) + " K", ink, 22)}
    ${text(177, 132, complete ? "Net work" : "Piston work")}
    ${text(177, 159, exchange, workColour, 20)}
    ${text(177, 218, "Flywheel")}
    ${text(177, 246, rpmText(gas.rpm), ink, 22)}
    ${text(-177, 218, "Crank")}
    ${text(-177, 246, room(Math.round(degrees),3) + "°", ink, 22)}
  </g>`;
}
