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
  const v = `<span class="molar"><var>v</var> = <var>${symbol}</var>/<var>n</var> ≈ ${rounded(s.V / s.n)} ${unit}/mol</span>`;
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
