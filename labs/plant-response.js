// The cycle fixes specific volumes, not absolute dimensions or RPM.
// Draw equivalent annuli at equal axial speed. Hold the wide end and hub
// fixed for each machine. Compress steam's very large area range visually.
export function throatRadius(wide, inlet, outlet, steam = false) {
  const fraction = Math.min(inlet.v,outlet.v) / Math.max(inlet.v,outlet.v);
  const hub = wide / 6;
  return Math.sqrt(hub**2 + (wide**2 - hub**2) * (steam ? Math.sqrt(fraction) : fraction));
}

export function burnerSignals(path) {
  const [,air,products] = path.states;
  // Fixed drawing scales across all pressure ratios and both fuels.
  // The air-standard mass basis is the same at both stations.
  return {
    intake: 2 + .51 / air.v,
    exhaust: 2 + .51 / products.v,
    fuelWidth: 1.5 + 210 * path.burn.fuelMass,
    flame: path.heat / 1420,
  };
}

export function heatSignal(path, leg, task) {
  const steam = path.cycle === "rankine";
  const duty = path.states[leg+1].Q - path.states[leg].Q;
  const fraction = Math.abs(duty) / (steam ? 3400 : 230);
  return {
    enters:duty > 0, width: 7 * fraction, length: 30 * fraction,
    useful: !steam && (task === "heating" ? leg === 1 : leg === 3),
  };
}

// At the turbine or throttle outlet, colour a sector by liquid mass.
// In the Rankine model an off-dome outlet is always superheated steam.
export const outletLiquid = path => 1 - (path.states[3].quality ?? 1);

export function outletDial(path, x, y) {
  const liquid = outletLiquid(path);
  return `<g class="outlet-dial" transform="translate(${x} ${y})" pointer-events="none">
    <title>Liquid at outlet · ${(liquid*100).toFixed(1)}% by mass</title>
    <circle r="14" fill="var(--paper)" stroke="var(--soft)" stroke-width="1.5"/>
    <circle r="7" fill="none" stroke="var(--trough)" stroke-width="11"/>
    <circle r="7" fill="none" stroke="var(--blue)" stroke-width="11"
      stroke-dasharray="${14*Math.PI*liquid} 44" stroke-linecap="butt" transform="rotate(-90)"/>
  </g>`;
}
