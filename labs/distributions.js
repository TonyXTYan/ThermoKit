import { corrections } from "../js/thermo.js";
import { thermalScale, speeds } from "./particles.js";
import { units } from "./units.js";
import { noteTable } from "./stat-axes.js";

// Radial density of d independent N(0, σ²) components, with v in m/s.
export function speedDensity(v, sigma, dim) {
  if (v < 0) return 0;
  const x = v / sigma;
  return (dim === 2 ? x : Math.sqrt(2 / Math.PI) * x ** 2) * Math.exp(-x * x / 2) / sigma;
}

export function speedLaw({ dim, T }) {
  const sigma = thermalScale(T);
  const density = v => speedDensity(v, sigma, dim);
  return {
    density, sigma,
    mode: sigma * Math.sqrt(dim - 1),
    mean: sigma * (dim === 2 ? Math.sqrt(Math.PI / 2) : Math.sqrt(8 / Math.PI)),
    rms: sigma * Math.sqrt(dim),
  };
}

// Keep common scales over a temperature interval so broadening is visible.
// Never discard a particle in the tail. The histogram integrates to one.
export function histogram(values, sigma) {
  const bound = Math.max(5 * sigma, ...values);
  const scales = [100, 150, 250, 400, 650, 1000, 2500, 4000, 6500, 10000, 15000, 25000, 40000];
  const max = scales.find(limit => limit >= bound) ?? Math.ceil(bound / 5000) * 5000;
  const counts = Array(25).fill(0);
  const width = max / counts.length;
  for (const v of values) counts[Math.min(counts.length - 1, Math.floor(v / width))]++;
  const density = counts.map(n => n / (values.length * width));
  return { counts, width, max, density };
}

const ticks = n => Array.from({ length: n + 1 }, (_, i) => i / n);
const fmt = n => Number(n.toFixed(2));
const text = (x, y, str, anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}">${str}</text>`;

export function speedChart(gas) {
  const law = speedLaw(gas);
  const { counts, width, max, density } = histogram(speeds(gas), law.sigma);
  // The bars at the middle of each, then the curve.
  noteTable(() => ({ columns:["curve","Speed (m/s)","Density (s/m)","Particles"], rows:[...density.map((p,i) => ["particles",(i+.5)*width,p,counts[i]]),...ticks(140).map(t => ["law",max*t,law.density(max*t),""])] }));
  const top = 48, base = 255, left = 74, right = 484;
  const x = v => fmt(left + (right - left) * v / max);
  // Include the analytical peak even when this finite sample misses it.
  // Round the tick interval in the displayed units (10⁻³ s/m).
  const peak = 1000 * Math.max(...density, law.density(law.mode), 9 / max);
  const step = 4 * 10 ** Math.floor(Math.log10(peak / 8));
  const ymax = Math.ceil(peak / step) * step;
  const y = p => fmt(base - (base - top) * p * 1000 / ymax);
  const curve = ticks(140).map(t => [x(max * t), y(law.density(max * t))]);
  const markers = [
    ["Mode", law.mode, "ink", "4 3"],
    ["Mean", law.mean, "blue", "7 3"],
    ["RMS", law.rms, "accent", "2 2"],
  ];
  return `<g font-size="16" fill="currentColor">
    <g fill="var(--ink)" font-size="18" font-weight="600">${text(12, 25, Number(gas.T.toFixed(1)) + " K", "start")}</g>
    <g stroke="var(--grid)">
      ${ticks(4).map(t => `<path d="M${left} ${y(t * ymax / 1000)}H${right}"/>`).join("")}
    </g>
    ${ticks(4).map(t => text(left - 9, y(t * ymax / 1000) + 5, Number((t * ymax).toPrecision(3)), "end")).join("")}
    ${ticks(5).map(t => text(x(t * max), base + 21, Math.round(t * max))).join("")}
    <path d="M${left} ${top}V${base}H${right}" fill="none" stroke="var(--edge)"/>
    <g fill="var(--ink)" font-size="17">
      <g transform="translate(15 151) rotate(-90)">${text(0, 0, "Density (10⁻³ s/m)")}</g>
      ${text((left + right) / 2, 304, "Speed (m/s)")}
    </g>
    <g class="bins" fill="var(--blue)" fill-opacity=".4">
      ${density.map((p, i) => `<rect x="${x(width * i) + 1}" y="${y(p)}" width="${(right - left) / counts.length - 2}" height="${fmt(base - y(p))}"><title>${i * width}–${(i + 1) * width} m/s · ${counts[i]} particle${counts[i] === 1 ? "" : "s"}</title></rect>`).join("")}
    </g>
    <path class="density" d="M${curve.join("L")}" stroke="var(--accent)" stroke-width="3" fill="none"/>
    ${markers.map(([name, v, colour, dash], i) => `<g fill="var(--${colour})" font-size="18">
      <path d="M${x(v)} ${top}V${base}" stroke="var(--${colour})" stroke-width="1.6" stroke-dasharray="${dash}"/>
      ${text(176 + i * 134, 25, name + " " + Math.round(v))}
    </g>`).join("")}
  </g>`;
}

const signed = n => (n > 0 ? "+" : n < 0 ? "−" : "") + Number(Math.abs(n).toPrecision(4));

// Compare models at the same temperature, size and amount. The bars share
// a zero and a linear pressure scale, including the small third virial term.
export function correctionChart(gas) {
  const { ideal, excluded, attraction, third } = corrections(gas);
  const { pUnit, name } = units(gas.dim);
  const virial = gas.model === "virial";
  const rows = [
    [virial ? "Repulsion (B₂)" : "Excluded " + name.toLowerCase(), excluded],
    [virial ? "Attraction (B₂)" : "Attraction", attraction],
  ];
  if (virial) rows.push(["Third virial (B₃)", third]);
  rows.push(["Net change", gas.P - ideal]);
  noteTable(() => ({ columns:["part",`Pressure (${pUnit})`], rows:[["Ideal",ideal],...rows,["Model",gas.P]] }));
  // With a = b = 0 every bar has zero length.
  const max = Math.max(...rows.map(([, v]) => Math.abs(v))) || 1;
  const zero = 276;
  return `<g fill="var(--ink)" font-size="18">
    ${text(16, 25, "Pressure corrections (" + pUnit + ")", "start")}
    ${text(492, 25, "Z = " + (gas.P / ideal).toFixed(4), "end")}
    <g stroke="var(--line)"><path d="M16 45H494M16 251H494M${zero} 45V251"/></g>
    ${rows.map(([label, value], i) => {
      const y = 45 + (i + 0.5) * 206 / rows.length;
      const length = 112 * value / max;
      const colour = value < 0 ? "blue" : "accent";
      return `<g transform="translate(0 ${y})" font-size="17" font-weight="${i === rows.length - 1 ? 600 : 400}">
        ${text(16, 6, label, "start")}
        <rect x="${zero + Math.min(length, 0)}" y="-10" width="${Math.abs(length)}" height="20" fill="var(--${colour})" fill-opacity=".8"/>
        ${text(492, 6, signed(value), "end")}
      </g>`;
    }).join("")}
    ${text(16, 287, "Ideal  " + ideal.toFixed(2) + " " + pUnit, "start")}
    ${text(492, 287, "Model  " + gas.P.toFixed(2) + " " + pUnit, "end")}
  </g>`;
}
