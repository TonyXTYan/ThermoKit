// Temperature–entropy, pressure–volume and pressure–enthalpy paths are
// drawn from the model states. An irreversible path need not satisfy δq = T ds.
import { cranked } from "../js/gamma.js";
import { textbook } from "../js/potentials.js";
import { smear, quarters } from "./blur.js";
const plots = new WeakMap();
const left = 84, right = 484, top = 41, base = 258;
const round = x => Number(x.toFixed(2));
const fmt = (x, figures = 4) => String(Number(x.toPrecision(figures))).replace("-", "−");
const text = (x, y, label, anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}">${label}</text>`;

export const fading = 2.5; // seconds

export function axis(values, start, end, log = false) {
  let first = Math.min(...values), last = Math.max(...values);
  // What is constant but for rounding still needs an axis with some length.
  const least = Math.max(1e-9,1e-3*Math.abs(first),1e-3*Math.abs(last));
  if (last - first < least) [first, last] = [(first + last - least) / 2, (first + last + least) / 2];
  const pad = (last - first) * .055;
  const min = first >= 0 ? Math.max(0, first - pad) : first - pad;
  const max = last + pad;
  const position = n => round(start + (n - min) / (max - min) * (end - start));
  const ticks = [];
  if (log) {
    const factors = max - min < 2.5 ? [1, 2, 5] : [1, 3];
    for (let i = Math.floor(min); i <= Math.floor(max); i++) {
      for (const factor of factors) {
        const n = Math.log10(factor) + i;
        if (n >= min && n <= max) ticks.push([position(n), factor * 10 ** i]);
      }
    }
  } else {
    const target = (max - min) / 6;
    const power = 10 ** Math.floor(Math.log10(target));
    const step = power * [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(n => power * n >= target);
    for (let i = Math.ceil(min / step); i * step <= max; i++) {
      ticks.push([position(i * step), fmt(i * step, 5)]);
    }
  }
  return { ticks, position };
}

export function arrow(points) {
  // Follow the curve to its middle in screen space. A liquid pump can
  // have a temperature rise of less than one pixel on a T–s diagram.
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i], [a, b] = points[i - 1];
    lengths.push(lengths[i - 1] + Math.hypot(x - a, y - b));
  }
  if (lengths.at(-1) < 28) return "";
  const i = lengths.findIndex(n => n >= lengths.at(-1) / 2);
  const [x, y] = points[i], [a, b] = points[i - 1];
  const angle = round(Math.atan2(y - b, x - a) * 180 / Math.PI);
  return `<path transform="translate(${x} ${y}) rotate(${angle})" d="M-6 -6L7 0L-6 6Z" fill="currentColor"/>`;
}

function diagram(path, plot, last, overlay, kept) {
  const whole = last ? Array.from({length:73}, (_, i) => last.at(i/18)) : [];
  const ts = plot === "ts", ph = plot === "ph";
  const horizontal = ts ? s => s.s : ph ? s => s.h : s => s.v;
  const vertical = ts ? s => s.T : ph ? s => Math.log10(s.P) : s => s.P;
  const symbol = ts ? (path.dome ? "s" : "Δs") : ph ? "h" : "v";
  const name = ts ? (path.dome ? "Specific entropy" : "Entropy change") : ph ? "Specific enthalpy" : "Specific volume";
  const unit = ts ? "kJ/(kg·K)" : ph ? "kJ/kg" : "m³/kg";
  const side = ts ? (cranked(path.drive) ? "Mean temperature (K)" : "Temperature (K)") : ph ? "Pressure (kPa, log scale)" : "Pressure (kPa)";
  const legs = path.kinds.map((_, i) => Array.from({ length: 97 }, (_, j) => path.at(i + j / 96)));
  // A real turn is drawn against the ideal loop, which also holds the axes still.
  const ideal = path.ideal ? Array.from({length:145}, (_, i) => path.ideal.at(i/36)) : [];
  // The cycle of the textbook between the same walls and the same volumes.
  const book = overlay ? textbook(path.ideal ? {...path, vMin:path.ideal.vMin, vMax:path.ideal.vMax} : path) : null;
  const way = Array.from({length:49}, (_, i) => path.vMin+(path.vMax-path.vMin)*i/48), perfect = book ? [...way.map(v => ({ v, P:book.P(path.hot,v) })),...way.toReversed().map(v => ({ v, P:book.P(path.cold,v) }))] : [];
  const ghost = kept ? Array.from({length:kept.kinds.length*64+1}, (_, i) => kept.at(i/64)) : [];
  const all = legs.flat().concat(path.dome ?? [],ideal,path.ideal ? whole : [],perfect,ghost,path.reach ?? []);
  const x = axis(all.map(horizontal), left, right);
  const y = axis(all.map(vertical), base, top, ph);
  const point = state => [x.position(horizontal(state)), y.position(vertical(state))];
  const grid = `<g stroke="var(--grid)" fill="none">
      ${x.ticks.map(([px]) => `<path d="M${px} ${top}V${base}"/>`).join("")}
      ${y.ticks.map(([py]) => `<path d="M${left} ${py}H${right}"/>`).join("")}
    </g>
    <g font-size="16" fill="currentColor">
      ${x.ticks.map(([px, n]) => text(px, base + 21, n)).join("")}
      ${y.ticks.map(([py, n]) => text(left - 10, py + 5, n, "end")).join("")}
    </g>
    <g font-size="18" fill="var(--ink)">
      ${text((left + right) / 2, 306, `${name} (${unit})`)}
      <g transform="translate(17 149) rotate(-90)">${text(0, 0, side)}</g>
    </g>
    <path d="M${left} ${top}V${base}H${right}" stroke="var(--edge)" fill="none"/>
    ${path.dome ? `<path class="saturation" d="M${path.dome.map(point).join("L")}" stroke="var(--soft)" opacity=".8" stroke-dasharray="5 4" stroke-width="2" fill="none"/>` : ""}
    ${book ? `<path class="perfect-cycle" d="M${perfect.map(point).join("L")}Z" stroke="var(--trace-electric)" stroke-width="2" stroke-linejoin="round" fill="var(--trace-electric)" fill-opacity=".1"/>` : ""}
    ${path.ideal ? `<path class="ideal-loop" d="M${ideal.map(point).join("L")}Z" stroke="var(--soft)" opacity=".75" stroke-dasharray="3 5" stroke-width="1.8" fill="none"/>` : ""}
    ${kept ? `<path class="kept-curve" d="M${ghost.map(point).join("L")}" stroke="var(--ink)" opacity=".6" stroke-dasharray="8 6" stroke-width="2.2" stroke-linejoin="round" fill="none"/>` : ""}`;
  const strokes = legs.map(leg => {
    const q = cranked(path.drive) ? leg.at(-1).v - leg[0].v : leg.at(-1).Q - leg[0].Q;
    const colour = Math.abs(q) < 1e-9 ? "var(--soft)" : q > 0 ? "var(--accent)" : "var(--blue)";
    const points = leg.map(point);
    return `<g class="process-leg" color="${colour}">
      <path d="M${points.join("L")}" stroke="currentColor" stroke-linejoin="round" fill="none"/>${arrow(points)}</g>`;
  });
  const corners = path.states.slice(0, 4).map(state => {
    const [px, py] = point(state);
    return `<circle cx="${px}" cy="${py}" r="4.2" fill="var(--paper)" stroke="var(--soft)" stroke-width="2"/>`;
  }).join("");
  const reading = state => `${symbol} = ${fmt(horizontal(state))} ${unit}`;
  return { grid, point, strokes, corners, reading, ts, kept };
}

export function processPlot({ path, gas, leg, t, whole, trace, stood, overlay, during, kept }, plot) {
  if (!plots.has(path)) plots.set(path, new Map());
  const cache = plots.get(path);
  const key = plot === "pv" && overlay ? "pv+" : plot;
  if (!cache.has(key) || cache.get(key).kept !== kept) cache.set(key, diagram(path, plot, whole, key !== plot, kept));
  const { grid, point, strokes, corners, reading, ts } = cache.get(key);
  // Once the engine stands, its old curves fade and the marker stays where it stopped.
  // `stood` says for how many seconds. The picture may be drawn anew in the meantime.
  const gone = stood!==undefined, fade = gone ? `<g class="fading" opacity="${round(Math.max(0,1-stood/fading))}" style="animation-delay:${round(-stood)}s">` : "<g>";
  const last = whole && whole !== path ? `<path class="last-turn" d="M${Array.from({length:145}, (_, i) => point(whole.at(i/36))).join("L")}Z" fill="none" stroke="var(--accent)" stroke-width="2.4" opacity=".55"/>` : "";
  const marker = state => {
    const [x, y] = point(state);
    // Over a long exposure the lines to the axes would only make a texture.
    return `${during?.length > 12 ? "" : `<path d="M${left} ${y}H${x}V${base}" fill="none" stroke="var(--ink)" stroke-dasharray="4 4" stroke-width="1.5" opacity=".6"/>`}
    <circle cx="${x}" cy="${y}" r="13" fill="var(--accent)" opacity=".15"/>
    <circle class="process-marker" cx="${x}" cy="${y}" r="6" fill="var(--accent)" stroke="var(--paper)" stroke-width="2"/>`;
  };
  const share = during?.length ? quarters(during) : [0,1,2,3].map(i => Number(i === leg && t < 4));
  const measure = ts ? `${cranked(path.drive) ? "T̄" : "T"} = ${fmt(gas.T)} K` : `P = ${fmt(gas.P, 5)} kPa`;
  return `<g fill="var(--ink)" font-size="18" font-weight="500">
      ${text(12, 23, measure, "start")}${text(right, 23, reading(gas), "end")}
    </g>${grid}${fade}${gone ? last : ""}
    ${trace ? trace.flatMap(({path:p, from, to}) => [0,1,2,3].map(i => {
      // The part of each quarter that the piston has been through since the change.
      const a = Math.max(i,from), b = Math.min(i+1,to), count = Math.max(1,Math.ceil((b-a)*48));
      return b > a ? `<path class="trace" d="M${Array.from({length:count+1}, (_, j) => point(p.at(a+(b-a)*j/count))).join("L")}" fill="none" stroke="var(--${i<2 ? "accent" : "blue"})" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/>` : "";
    })).join("") : path.loose ? "" : strokes.map((svg, i) => `<g stroke-width="${round(2.4+2.6*(share[i] ?? Number(i === leg)))}">${svg}</g>`).join("")}
    ${trace || path.loose ? "" : corners}</g>
    ${smear(at => marker(at === t ? gas : path.at(at)),t,during)}`;
}
