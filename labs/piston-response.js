import { thermalRGB } from "./colour.js";

const clamp = x => Math.max(0, Math.min(1,x));
const fmt = x => Number(x.toFixed(3));

// Match the temperature scale in the gas lab, including during
// compression with the fuel off. Opacity strengthens from 300 to 3600 K.
export function chargeTint(T,light) {
  return { tone:`rgb(${thermalRGB(T,light)})`, opacity:fmt(.27+.58*clamp((T-300)/3300)) };
}

// The arrow describes the whole transfer on this leg. The teaching
// timeline is not a clock, so its width must not imply a heat rate.
export function heatWidth(path,leg) {
  const amount = Math.abs(path.states[leg+1].Q-path.states[leg].Q);
  return fmt(1.6+4*clamp(amount/900));
}

// Both combustion labs supply up to 900 J. Burning can extend into the
// power stroke. Only on the final leg do both inputs stay at their peak
// while the closed cycle's net Q falls during rejection.
export function heatInput(x,y,path,gas,leg) {
  const delivered = leg===3 ? path.heat : gas.Q;
  return `<g class="heat-input" transform="translate(${x} ${y})" text-anchor="middle">
    <text fill="var(--soft)" font-size="18">Input ${path.heat} J</text>
    <rect x="-54" y="7" width="108" height="7" fill="var(--edge)"/>
    <rect x="-54" y="7" width="${fmt(.12*path.heat)}" height="7" fill="var(--accent)" opacity=".4"/>
    <rect x="-54" y="7" width="${fmt(.12*delivered)}" height="7" fill="var(--accent)"/>
  </g>`;
}

// Each Stirling reservoir uses its own slider range. The two colours
// identify the reservoirs even during a fixed-volume transfer.
export function reservoirTint({hot,cold}) {
  const heat = (hot-500)/1000;
  return { warm:fmt(.16+.55*heat), cool:fmt(.16+.55*(450-cold)/200), flame:fmt(.5+.75*heat) };
}

// A dark cell can recover heat. Colour in the part currently charged.
// Use the full transfer capacity as the denominator even at zero recovery.
export function matrixCell(path,gas,count,i) {
  const portion = f => fmt(clamp(count*f-i));
  return { active:portion(path.regeneration/100), full:portion((gas.inventory ?? gas.stored)/(path.capacity || 1)) };
}
