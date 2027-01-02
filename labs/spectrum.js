import { blackbodyRGB, peakMicrons, relativeRadiance } from "../js/blackbody.js";
import { noteTable } from "./stat-axes.js";

const text = (x, y, str, anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}">${str}</text>`;
const fmt = n => Number(n.toFixed(2));

// The band is a schematic key to wavelengths. The swatch in the header
// integrates the whole visible spectrum, including light away from the peak.
const visible = [
  [380, "#8e5cff"], [450, "#426cff"], [490, "#29cae6"], [535, "#56df84"],
  [580, "#ffe45a"], [625, "#ff903c"], [700, "#ff4c48"], [780, "#bd2648"],
].map(([nm, colour]) =>
  `<stop offset="${Math.log(nm / 380) / Math.log(780 / 380)}" stop-color="${colour}"/>`).join("");

export function spectrumChart({ T }) {
  const peak = peakMicrons(T);
  const region = peak < 0.38 ? "UV" : peak > 0.78 ? "IR" : "visible";
  // Keep the scale fixed for typical experiments. At either extreme extend
  // just one end so both the peak and the visible band remain in view.
  const lo = Math.min(0.02, peak / 3.5), hi = Math.max(60, peak * 6);
  const span = Math.log10(hi / lo);
  const left = 72, right = 484, top = 68, base = 251;
  const x = wavelength => fmt(left + (right - left) * Math.log10(wavelength / lo) / span);
  const y = fraction => fmt(base - (base - top) * fraction);
  const blue = x(0.38), red = x(0.78), width = fmt(red - blue);
  const ticks = [];
  for (let d = Math.floor(Math.log10(lo)); d <= Math.floor(Math.log10(hi)); d++) {
    for (const m of span < 4.5 ? [1, 3] : [1]) {
      const wavelength = Number(`${m}e${d}`);
      if (lo <= wavelength && wavelength <= hi) ticks.push(wavelength);
    }
  }

  // Include Wien's peak exactly, even between samples on the log scale.
  const curve = Array.from({ length: 211 }, (_, i) => lo * 10 ** (span * i / 210));
  curve.splice(Math.ceil(210 * Math.log10(peak / lo) / span), 0, peak);
  noteTable(() => ({ columns:["Wavelength (µm)","Normalised B"], rows:curve.map(w => [w,relativeRadiance(T,w)]) }));
  const points = curve.map(w => `${x(w)} ${y(relativeRadiance(T, w))}`);
  return `<defs><linearGradient id="visible-band">${visible}</linearGradient></defs>
    <g font-size="16" fill="currentColor">
      <g font-size="18" fill="var(--ink)" font-weight="500">
        <circle cx="24" cy="18" r="10" fill="rgb(${blackbodyRGB(T)})" stroke="var(--edge)"/>
        ${text(43, 24, Number(T.toFixed(1)) + " K", "start")}
        ${text(right, 24, `Peak ${peak.toPrecision(3)} µm · ${region}`, "end")}
      </g>
      ${text((left + blue) / 2, 50, "UV")}
      ${text((blue + red) / 2, 50, "Visible")}
      ${text((red + right) / 2, 50, "IR")}
      ${ticks.map(w => `<path d="M${x(w)} ${top}V${base}" stroke="var(--grid)"/>${text(x(w), base + 21, w)}`).join("")}
      ${[0, .25, .5, .75, 1].map(v => `<path d="M${left} ${y(v)}H${right}" stroke="var(--grid)"/>${text(left - 9, y(v) + 5, v, "end")}`).join("")}
      <g fill="url(#visible-band)">
        <rect class="visible-band" x="${blue}" width="${width}" y="56" height="5"/>
        <rect x="${blue}" y="${top}" width="${width}" height="${base - top}" opacity=".2"/>
      </g>
      <g fill="var(--ink)" font-size="17">
        <g transform="translate(16 160) rotate(-90)">${text(0, 0, "Normalised Bλ")}</g>
        ${text((left + right) / 2, 303, "Wavelength (µm, log scale)")}
      </g>
      <path d="M${left} ${top}V${base}H${right}" fill="none" stroke="var(--edge)"/>
      <path d="M${x(peak)} ${top}V${base}" stroke="var(--soft)" stroke-dasharray="4 4" stroke-width="1.5"/>
      <path class="planck" d="M${points.join("L")}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round"/>
      <circle class="wien-peak" cx="${x(peak)}" cy="${top}" r="5.5" stroke="var(--paper)" stroke-width="2" fill="var(--accent)"/>
    </g>`;
}
