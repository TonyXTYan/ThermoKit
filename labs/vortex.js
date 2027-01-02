// The small parts of the vortex tube's picture that face the reader in every view.
const warm = "var(--accent)", cool = "var(--blue)", ink = "var(--ink)";
const wall = "var(--trough)", bore = "var(--well)", soft = "var(--soft)";
const fmt = x => Number(x.toFixed(2));

// Match the 120–540 K range of the outlet curves. The solid tick is the
// shared inlet temperature. Each bead can move to either side of it.
export function outletThermometer(x,y,inlet,temperature,tone) {
  const position = T => fmt(112*(T-120)/(540-120));
  const start = position(inlet), end = position(temperature);
  return `<g class="outlet-temperature" transform="translate(${x-56} ${y})" pointer-events="none">
    <title>Inlet tick and outlet temperature · 120–540 K</title>
    <path d="M0 0H112" stroke="${wall}" stroke-width="4"/>
    <path d="M${start} 0H${end}" stroke="${tone}" stroke-width="5"/>
    <path d="M${start} -6V6" stroke="${ink}" stroke-width="2"/>
    <circle cx="${end}" cy="0" r="4" fill="${tone}"/>
  </g>`;
}

// The end view makes the inlet's tangential orientation visible.
export function endView(t,x = 45,y = 53) {
  return `<g transform="translate(${x} ${y})">
    <circle r="29" fill="${wall}" stroke="${soft}" stroke-width="2"/>
    <path d="M16 -42V-15A22 22 0 1 0 22 0V-42" fill="${bore}"/>
    <path d="M19 -42V0A19 19 0 1 1 -5 -18" fill="none" stroke="${ink}" stroke-width="2.5"/>
    <path d="M-12 -21L-4 -19L-8 -12M13 -22L19 -16L25 -22" stroke="${ink}" stroke-width="2.5" fill="none"/>
    <circle r="8" fill="${cool}" opacity=".75"/>
    <circle transform="rotate(${fmt(360*t)})" cx="19" r="3.5" fill="${warm}"/>
  </g>`;
}
