import { R, entropyChange, process } from "../js/thermo.js";
import { handRoom } from "./by-hand.js";
import { units } from "./units.js";

const line = (x1, y1, x2, y2, extra = "") => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${extra}/>`;
const label = (x, y, s, anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}">${s}</text>`;
const sample = (f, a, b, n = 60) => Array.from({ length: n + 1 }, (_, i) => f(a + (b - a) * (i / n)));
const path = (pts, attr) => `<path d="M${pts.join("L")}" ${attr}/>`;
const tick = n => Number(n.toPrecision(4));
function axis(max, count) {
  const factor = 10 ** Math.floor(Math.log10(max / count));
  const step = factor * [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(s => s * factor >= max / count);
  const ticks = Array.from({ length: 1 + Math.ceil(max / step) }, (_, i) => tick(i * step));
  return { ticks, max: ticks.at(-1) };
}

function pressureAxis({ path, locus, limits, hand, both, kept }) {
  // Dragging the piston should not rescale the diagram. For an isochore,
  // the temperature controls span several decades, so fit the actual stroke.
  const moving = locus && path.kinds[0] !== "isochoric";
  // By hand there is no telling how far the path goes, but its goal is known.
  // A loop has only its start, so leave as much room above it again.
  const states = moving ? limits.map(locus) : hand ? [...path.states, ...(both[0]?.states ?? [{ P: 1.9 * hand.start.P }]), ...(hand.otherWay?.path.states ?? [])] : path.states;
  return axis(Math.max(...states.map(s => s.P), ...(kept?.states ?? []).map(s => s.P)) * 1.04, 6);
}

export const pressureMax = frame => pressureAxis(frame).max;
export const pressureText = p => p < 1 ? p.toPrecision(2) : p.toFixed(p < 10 ? 2 : p < 10000 ? 1 : 0);

// Keep a small reservoir difference visible. Moving the T origin leaves
// the signed area of a closed T–S loop unchanged because ∮ dS = 0.
function temperatureAxis({ states }, kept) {
  if (kept) states = states.concat(kept.states);
  const hot = Math.max(...states.map(s => s.T));
  const cold = Math.min(...states.map(s => s.T));
  const gap = hot - cold;
  if (gap === 0 || gap >= hot / 4) return axis(hot * 1.06, 6);
  const step = Math.ceil(axis(gap, 4).ticks[1]);
  const min = Math.floor((cold - 0.1 * gap) / step) * step;
  const count = Math.ceil((hot + 0.1 * gap - min) / step);
  const ticks = Array.from({ length: count + 1 }, (_, i) => min + i * step);
  return { ticks, max: ticks.at(-1) };
}

// The same function draws the live diagram and the exported vector image.
export function chart(frame, ts = false) {
  const { path: route, other, gas, locus, limits, t, hand, both, kept } = frame;
  const a = route.states[0];
  const { name, unit, pressure, pUnit } = units(a.dim);
  // A path by hand can have four steps too, and it does not close.
  const cycle = !hand && route.kinds.length === 4;
  // The air-standard engine has five degrees of freedom. The other
  // experiments use a monatomic gas in two or three dimensions.
  const entropy = route.cycle ? s => Math.max(0, a.n * R *
    (Math.log(s.T / a.T) / (route.gamma - 1) + Math.log(s.V / a.V))) : s => entropyChange(a, s);
  const u = ts ? entropy : route.cycle ? s => 1000 * s.V : s => s.V;
  const v = ts ? s => s.T : s => s.P;
  const ghost = kept ? kept.kinds.flatMap((_, i) => sample(kept.at, i, i + 1)) : [];
  // A gas with another equation of state has its own start for the entropy.
  const since = ts && !route.cycle ? s => entropyChange(kept.states[0], s) : u;
  const bound = locus ? 36 : Math.max(...route.states.map(u), ...ghost.map(since), ...(hand ? both[0]?.states.map(u) ?? [handRoom[1]] : []), ...(hand?.leaky ? [handRoom[1]] : []));
  const horizontal = axis(bound * 1.06, 7);
  const vertical = ts ? temperatureAxis(route, kept) : pressureAxis(frame);
  const left = vertical.max >= 10000 ? 91 : 74, right = 489, top = 17, base = 262;
  const x = w => left + (right - left) * w / horizontal.max;
  const bottom = vertical.ticks[0];
  const y = h => base - (base - top) * (h - bottom) / (vertical.max - bottom);
  const point = s => [x(u(s)).toFixed(2), y(v(s)).toFixed(2)];
  const curve = (states, colour, style = "") => path(states.map(point), `fill="none" stroke="${colour}" ${style}`);
  const shaded = states => path([[x(u(states[0])), base], ...states.map(point), [x(u(states.at(-1))), base]], 'fill="url(#work)"');
  const dot = s => `<circle cx="${x(u(s))}" cy="${y(v(s))}" r="4" fill="var(--paper)" stroke="var(--soft)" stroke-width="2"/>`;
  // A leg of the path from its start to `to`. A load that changes at once has no states
  // between: the piston is pushed by the new load all the way.
  const stretch = (route, i, to) => {
    if (route.kinds[i] !== "sudden") return sample(route.at, i, to);
    const from = route.at(i), last = route.at(to), { P } = route.states[i + 1];
    return [from, { ...from, P }, { ...last, P }];
  };
  // The two extremes of a stroke between leaking walls. No time at all gives the adiabat
  // from where it began, and all the time in the world the isotherm of the room.
  const between = (from, room) => {
    const lines = [["adiabatic", from], ["isothermal", { ...from, T: room }]].map(([kind, s]) => sample(V => process(s, kind, V), handRoom[0], handRoom[1], 80).filter(s => y(s.P) >= top));
    if (ts || lines.some(line => line.length < 2)) return "";
    const [quick, slow] = lines, high = quick[0], low = slow.at(-1);
    const name = (X, Y, text, anchor) => `<text x="${X.toFixed(1)}" y="${Y.toFixed(1)}" text-anchor="${anchor}" font-size="14" fill="var(--soft)" stroke="var(--paper)" stroke-width="4" stroke-linejoin="round" paint-order="stroke">${text}</text>`;
    return `<g class="between">${curve(quick, "var(--soft)", 'stroke-width="1.5"')}${curve(slow, "var(--soft)", 'stroke-width="1.5"')}
      ${name(x(high.V) + 8, Math.max(top + 12, y(high.P) + 6), "Adiabat", "start")}${name(x(low.V), y(low.P) - 10, `Isotherm, ${Number(room.toFixed(1))} K`, "end")}</g>`;
  };
  const X = x(u(gas)), Y = y(v(gas));
  const ink = "var(--accent)";
  // Work has one colour on the cylinder, in the equation and here.
  const filling = frame.both ? "var(--work)" : ink;
  let picture = `<defs><linearGradient id="work" x2="0" y2="1">
    <stop stop-color="${filling}" stop-opacity="${frame.both ? ".5" : ".32"}"/><stop offset="1" stop-color="${filling}" stop-opacity="${frame.both ? ".12" : ".045"}"/>
    </linearGradient></defs>
    <g fill="currentColor" font-size="15" stroke="var(--grid)" stroke-width="1">
    ${horizontal.ticks.map(w => line(x(w), top, x(w), base)).join("")}
    ${vertical.ticks.map(h => line(left, y(h), right, y(h))).join("")}
    <g stroke="none">
    ${horizontal.ticks.map(w => label(x(w), base + 20, w)).join("")}
    ${vertical.ticks.map(h => label(left - 11, y(h) + 4, h, "end")).join("")}
    <g font-size="16" font-weight="500" fill="var(--ink)">
      ${label((left + right) / 2, 306, ts ? "Entropy change (J/K)" : `${name} (${route.cycle ? "mL" : unit})`)}
      <g transform="translate(14 140) rotate(-90)">${label(0, 0, ts ? "Temperature (K)" : `${pressure} (${pUnit})`)}</g>
    </g></g></g>
    <path d="M${left} ${top}V${base}H${right}" stroke="var(--edge)" fill="none"/>`;

  if (locus) {
    if (route.kinds[0] === "isochoric") {
      picture += curve(route.states, ink, 'stroke-width="2.5"');
    } else {
      const [lo, hi] = limits;
      picture += shaded(sample(route.at, 0, t));
      picture += curve(sample(locus, lo, hi, 120), ink, 'stroke-width="2.5"');
    }
    picture += dot(a);
  } else {
    // A cycle encloses net work (net heat on reversible T–S axes).
    // The rectangular paths share endpoints and traverse different isobars.
    const legs = route.kinds.map((_, i) => stretch(route, i, i + 1));
    if (cycle) picture += path(legs.flat().map(point), 'fill="url(#work)"');
    else {
      // Where a path by hand turns back, its area is taken off again: the region keeps its direction.
      picture += shaded(hand ? legs.slice(0, Math.ceil(t)).flatMap((_, i) => stretch(route, i, Math.min(t, i + 1))).concat(t ? [] : [a]) : t < 1 ? [a, gas] : [a, route.states[1], gas]);
      for (const path of hand ? both : [other]) picture += curve(path.states, "var(--blue)", 'stroke-width="2" stroke-dasharray="6 5"');
      if (hand?.stroke) picture += between(hand.stroke, hand.start.T);
      const spared = hand && t === route.kinds.length && hand.otherWay;
      if (spared) picture += `<g class="spared">${curve(stretch(spared.path, 0, 1), "var(--soft)", 'stroke-width="2" stroke-dasharray="2 4" stroke-linecap="round"')}</g>`;
      if (hand) picture += `<g class="goal"><circle cx="${x(hand.goal.V)}" cy="${y(hand.goal.P)}" r="11" fill="none" stroke="var(--ink)" stroke-width="2" stroke-dasharray="${hand.there ? "none" : "5 4"}"/></g>`;
    }
    if (kept) picture += `<g class="kept-curve">${path(ghost.map(s => [x(since(s)).toFixed(2), y(v(s)).toFixed(2)]), 'fill="none" stroke="var(--ink)" stroke-width="2.2" stroke-dasharray="8 6" opacity=".6"')}</g>`;
    for (const [i, leg] of legs.entries()) {
      const colour = cycle && route.kinds[i] === "adiabatic" ? "var(--soft)"
        : cycle && (route.cycle ? i === 3 : leg[0].T < a.T) ? "var(--blue)" : ink;
      // Dashed where the gas is not in equilibrium on the way.
      const jump = route.kinds[i] === "sudden", dash = jump ? ' stroke-dasharray="9 5"' : "";
      picture += curve(leg, colour, 'stroke-width="2.4"' + dash);
      if (t > i) picture += curve(stretch(route, i, Math.min(t, i + 1)), colour, 'stroke-width="4"' + dash);
      const [before, middle, after] = jump ? [leg[1], { ...leg[2], V: (leg[1].V + leg[2].V) / 2 }, leg[2]] : leg.slice(29, 32);
      const [x0, y0] = point(before);
      const [x1, y1] = point(after);
      const angle = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI;
      if (Math.hypot(x1 - x0, y1 - y0) > 1) {
        picture += `<path transform="translate(${point(middle)}) rotate(${angle})" d="M-4 -5L6 0L-4 5Z" fill="${colour}"/>`;
      }
    }
    picture += route.states.map(dot).join("");
  }

  picture += `<path d="M${left} ${Y}H${X}V${base}" fill="none" stroke="${ink}" stroke-width="1.4" stroke-dasharray="4 4" opacity=".75"/>
    <circle cx="${X}" cy="${Y}" r="13" fill="${ink}" opacity=".17"/>
    <circle cx="${X}" cy="${Y}" r="5.5" fill="${ink}" stroke="var(--paper)" stroke-width="2"/>`;
  if (locus) {
    const tagX = X > right - 117 ? X - 116 : X + 12;
    const tagY = Y < top + 30 ? Y + 10 : Y - 34;
    picture += `<g transform="translate(${tagX} ${tagY})"><rect width="104" height="27" rx="5" fill="var(--paper)" stroke="${ink}"/>
      <g font-size="15" font-weight="600" fill="${ink}">${label(52, 19, pressureText(gas.P) + " " + pUnit)}</g></g>`;
  }
  return picture;
}
