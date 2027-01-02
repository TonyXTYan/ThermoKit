import { R, virialCoefficients } from "../js/thermo.js";
import { units } from "./units.js";

// Include the division in the linear text used for the accessible name.
const fraction = (top, bottom) => `<span class="frac"><span>${top}</span><span><i hidden> divided by (</i>${bottom}<i hidden>)</i></span></span>`;
const rounded = x => String(Number(x.toPrecision(5))).replace("-", "−");
// The readings keep two decimals, so that they don’t change width as they run.
const hundredths = x => x.toFixed(2);
const constant = R.toFixed(5);
const kelvin = T => T.toFixed(1);
const moles = n => n.toFixed(2);

export function equation(s) {
  const { symbol, unit } = units(s.dim);
  if (s.model === "ideal") return `<var>P${symbol}</var> = <var>nRT</var>`;
  const v = `<span class="molar"><var>v</var> = <var>${symbol}</var>/<var>n</var> ≈ <span class="digits">${hundredths(s.V / s.n)}</span> ${unit}/mol</span>`;
  const rhs = s.model === "vdw"
    ? `${fraction("<var>RT</var>", "<var>v</var> − <var>b</var>")} − ${fraction("<var>a</var>", "<var>v</var>²")}`
    : `${fraction("<var>RT</var>", "<var>v</var>")} (1 + ${fraction("<var>B₂</var>", "<var>v</var>")} + ${fraction("<var>B₃</var>", "<var>v</var>²")})`;
  return `<span><var>P</var> = ${rhs}</span> ${v}`;
}

// Only the displayed factors are rounded. Evaluate the result from the
// full-precision state, even at small pressures or near a zero of B₂.
export function substitution(s) {
  const { P, V, n, T, a, b, model } = s;
  const { pUnit } = units(s.dim);
  const rt = `${constant} × ${kelvin(T)}`;
  if (model === "ideal") {
    return `<span>${rounded(P)} × ${rounded(V)}</span> <span>≈ ${moles(n)} × ${rt}</span> <strong>≈ ${rounded(P * V)} J</strong>`;
  }
  const v = rounded(V / n);
  const { B2, B3 } = virialCoefficients(s);
  const rhs = model === "vdw"
    ? `${fraction(rt, v + " − " + rounded(b))} − ${fraction(a, v + "²")}`
    : `${fraction(rt, v)} (1 ${B2 < 0 ? "−" : "+"} ${fraction(rounded(Math.abs(B2)), v)} + ${fraction(rounded(B3), v + "²")})`;
  return `<span><var>P</var> ≈ ${rhs}</span> <strong>≈ ${rounded(P)} ${pUnit}</strong>`;
}

export function variables(s) {
  const { name, symbol, unit, pressure, pUnit } = units(s.dim);
  return [
    ["P", pressure, hundredths(s.P), pUnit],
    [symbol, name, hundredths(s.V), unit],
    ["n", "Amount", moles(s.n), "mol"],
    ["R", "Gas constant", constant, "J/(mol·K)"],
    ["T", "Temperature", kelvin(s.T), "K"],
  ];
}

export function coefficients(s) {
  const { B2, B3 } = virialCoefficients(s);
  return [
    ["B₂", "b − a/(RT)", rounded(B2), units(s.dim).unit + "/mol"],
    ["B₃", "b²", rounded(B3), s.dim === 2 ? "m⁴/mol²" : "L²/mol²"],
  ];
}

// The first law with its three amounts in the colours that they have on the cylinder.
const amounts = [["dU", "ΔU"], ["Q", "Q"], ["W", "W"]];
const energy = (key, text) => `<span class="of-${key}">${text}</span>`;
export const firstLaw = () => { const [u, q, w] = amounts.map(([key, name]) => energy(key, `<var>${name}</var>`)); return `${u} = ${q} − ${w}`; };
const inTenths = s => amounts.map(([key]) => Math.round(10 * s[key]));
// The three amounts as they stand in the line of numbers.
export const firstAmounts = s => inTenths(s).map((n, i) => {
  const size = (Math.abs(n) / 10).toFixed(1);
  return n < 0 ? (i === 2 ? `(−${size} J)` : `−${size} J`) : `${size} J`;
});
export function firstNumbers(s) {
  const tenths = inTenths(s), [u, q, w] = firstAmounts(s).map((text, i) => energy(amounts[i][0], text));
  // Each number is rounded by itself, so the last digits need not add up.
  return `${u} <i class="sign">${tenths[0] === tenths[1] - tenths[2] ? "=" : "≈"}</i> ${q} − ${w}`;
}
// Everything counts from the start of the path. The heat of the current leg says that it is that.
export function firstReadings({ gas, path, leg }) {
  const value = x => (Math.round(10 * x) / 10 + 0).toFixed(1).replace("-", "−");
  return [
    ["ΔU", "Energy gained", value(gas.dU), "J"],
    ["Q", "Heat in", value(gas.Q), "J"],
    ["W", "Work by the gas", value(gas.W), "J"],
    ["Q<sub>leg</sub>", `Heat on leg ${leg + 1}`, value(gas.Q - path.states[Math.min(leg, path.states.length - 1)].Q), "J"],
  ];
}
