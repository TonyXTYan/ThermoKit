import { units } from "./units.js";

export function guide(name, dim = 3) {
  const flat = dim === 2;
  const { symbol: x, unit, name: measure } = units(dim);
  const size = measure.toLowerCase();
  const model = flat
    ? "In the plane, pressure is force per unit length along a wall. One N/m times one m² gives one joule."
    : "In the cylinder, pressure is force per unit area. One kPa·L gives one joule.";
  const energy = flat ? "nRT" : "3nRT/2";
  const gas = `<h3>What stays constant?</h3>
    <p>Each run starts at 16 ${unit}. The outlined point marks the start and the orange point marks the end.</p>
    <p><b>Isothermal.</b> At constant temperature, halving ${x} doubles P. Integrating pressure gives W = nRT ln(${x}₂/${x}₁). Heat replaces the work the gas does.</p>
    <p><b>Isobaric.</b> At constant pressure, temperature scales with ${size} and W = P(${x}₂ − ${x}₁).</p>
    <p><b>Isochoric.</b> Lock the piston. Heating raises pressure at fixed ${size}. All heat goes into internal energy.</p>
    <p><b>Adiabatic.</b> Insulate the gas. With Q = 0, dU = −P d${x}, so ${flat ? "TA and PA²" : "TV<sup>2/3</sup> and PV<sup>5/3</sup>"} stay constant.</p>
    <p><b>Compare.</b> Start at 300 K and compress adiabatically from 16 to 8. In 2D the temperature doubles to 600 K. In 3D it rises to 300 × 2<sup>2/3</sup> ≈ 476 K. A third direction of motion lets the gas store more energy per kelvin.</p>`;

  const first = `<h3>One change of state, two paths</h3>
    <p>Start with 1 mol in 12 ${unit}. Choose pressure and ${size} ratios. Play one path, switch at the same stage or step between corners.</p>
    <p>At fixed ${size} the piston does no work. Raising pressure first gives W = P₂(${x}₂ − ${x}₁). Expanding first gives W = P₁(${x}₂ − ${x}₁). The difference equals the area of the rectangle on the diagram.</p>
    <p>Both paths end at T₂ = T₁(P₂/P₁)(${x}₂/${x}₁). They share the same ΔU, so the gas needs more heat on the path where it does more work. The balance shows the path so far. The table compares complete paths.</p>
    <p><b>Compare.</b> Keep both ratios and the starting temperature fixed, then switch dimensions. The work on each path stays the same because P₁${x}₁ = nRT₁. The rise in internal energy is larger in 3D.</p>`;

  const engine = `<h3>Two reservoirs and four reversible legs</h3>
    <p>Start with 1 mol in 10 ${unit} at the hot temperature. Expand isothermally by a ratio r, expand adiabatically to the cold temperature, compress isothermally by the same ratio, then compress adiabatically back to the start.</p>
    <p>The first adiabat multiplies the ${size} by ${flat ? "Tₕ/T<sub>c</sub>" : "(Tₕ/T<sub>c</sub>)<sup>3/2</sup>"}. The T–S diagram measures entropy from the start, ΔS = nR[${flat ? "" : "1.5 "}ln(T/T₁) + ln(${x}/${x}₁)]. The isotherms change entropy by ±nR ln r.</p>
    <p>The signed area inside the P–${x} loop gives net work. The T–S loop gives net heat because δQ = T dS on reversible paths. They agree over a full cycle.</p>
    <p>For the engine, Qₕ = nRTₕ ln r and Q<sub>c</sub> = −nRT<sub>c</sub> ln r. Efficiency is 1 − T<sub>c</sub>/Tₕ. Reversing the path needs work input. Divide useful heat by that work to get the coefficient of performance (COP). Cooling gives T<sub>c</sub>/(Tₕ − T<sub>c</sub>), heating gives Tₕ/(Tₕ − T<sub>c</sub>).</p>
    <p><b>Compare.</b> Switch dimensions at the same reservoir temperatures and ratio r. The P–${x} loop changes shape. The T–S rectangle and efficiency stay the same. These are reversible limits. Playback speed tells us nothing about power.</p>`;

  return `<p><b>${dim}D gas · P${x} = nRT.</b> ${model} Use absolute pressure, temperature in kelvin and R = N<sub>A</sub> k<sub>B</sub> ≈ 8.31446 J/(mol K). Each path is reversible and quasistatic, with a fixed amount of monatomic ideal gas.</p>
    ${{ "ideal-gas": gas, "first-law": first, carnot: engine }[name]}
    <h3>Reading the instruments</h3>
    <p>Each direction of motion contributes nRT/2 to internal energy, so U = ${energy}. Heat into the gas adds energy. Work by the gas removes it. ΔU = Q − W, with W = ∫ P d${x}. Compression makes work negative.</p>
    <p>${flat ? "The dots move in a flat rectangular chamber." : "The dots move in three dimensions. As the piston descends it hides some of the dots at the back of the cylinder. The amount of gas stays fixed."} The gauge uses the equilibrium gas law. Arrows show heat flow for the current leg. At a corner they show the next leg.</p>`;
}

export const credits = `<h3>Physics</h3>
  <p><a href="https://www.bipm.org/en/measurement-units/si-defining-constants">BIPM defining constants</a> for R = N<sub>A</sub> k<sub>B</sub>. See also OpenStax, <a href="https://openstax.org/books/university-physics-volume-2/pages/3-3-first-law-of-thermodynamics">First Law of Thermodynamics</a> and <a href="https://openstax.org/books/university-physics-volume-2/pages/4-5-the-carnot-cycle">The Carnot Cycle</a>.</p>
  <h3>Design and teaching</h3>
  <p>Settings, playback and page themes adapted from <a href="https://github.com/TonyXTYan/QMKit">QMKit</a> by Tony Yan, with the offline file checks based on <a href="https://github.com/TonyXTYan/SRKit">SRKit</a>’s approach. The <a href="https://learncheme.github.io/demos/CarnotCycleIdealGas/">LearnChemE ideal-gas Carnot lab</a> inspired the switchable diagrams and heat pump. The apparatus, diagrams and gas calculations here are original.</p>`;
