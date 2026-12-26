import { units } from "./units.js";

export function guide(name, dim = 3, model = "ideal") {
  const { symbol: x, unit, name: measure } = units(dim);
  const size = measure.toLowerCase();
  const flat = dim === 2, ideal = model === "ideal";
  const pressure = flat ? "Force per unit length in N/m" : "Force per unit area in kPa";
  const kinetic = flat ? "nRT" : "3nRT/2";
  const equation = {
    ideal: `Ideal gas · P${x} = nRT`,
    vdw: "Van der Waals · P = RT/(v − b) − a/v²",
    virial: "Virial · P = RT/v + (RTb − a)/v² + RTb²/v³",
  }[model];
  const corrections = ideal ? "" : `
    <h3>Pressure corrections</h3>
    <p>For molar ${size} v = ${x}/n, <b>Corrections</b> compares pressure with RT/v at the same v and T. Excluded ${size} raises pressure and attraction lowers it. ${model === "virial" ? "The third term RTb²/v³ adds a smaller rise. This expansion works best when b/v is small." : "Each mole has only v − b available to move in."}</p>
    <p>These illustrative values describe a single gas phase, with a = 900 ${flat ? "(N/m)·m⁴" : "kPa·L²"}/mol² and b = 0.8 ${unit}/mol. The model omits condensation.</p>`;

  const gas = `<h3>What stays constant?</h3>
    <p>Each run starts at 16 ${unit}. The outlined point marks the start on the P–${x} diagram.</p>
    <p><b>Isothermal.</b> Temperature stays fixed. ${ideal ? `Halving ${x} doubles P. The gas does work W = nRT ln(${x}₂/${x}₁).` : "Expansion increases the potential energy as particles move apart. Some of the heat supplied goes into this change."}</p>
    <p><b>Isobaric.</b> Pressure stays fixed and W = P(${x}₂ − ${x}₁).</p>
    <p><b>Isochoric.</b> Lock the piston. Heating raises pressure at fixed ${size}. All heat goes into internal energy.</p>
    <p><b>Adiabatic.</b> Insulate the gas. Q = 0 and entropy stays constant along this reversible path. ${ideal ? `${flat ? "TA and PA²" : "TV<sup>2/3</sup> and PV<sup>5/3</sup>"} stay constant too.` : "Try halving the " + size + " and compare the final temperature with the ideal gas."}</p>`;

  const first = `<h3>One change of state, two paths</h3>
    <p>Start with 1 mol in 12 ${unit}. Choose pressure and ${size} ratios. Step to a corner and swap paths.</p>
    <p>At fixed ${size} the gas does no work. Raising pressure first gives W = P₂(${x}₂ − ${x}₁). Expanding first gives W = P₁(${x}₂ − ${x}₁). The difference equals the area of the rectangle between the paths.</p>
    <p>Both paths reach the same final state, so ΔU agrees. The gas needs more heat on the path where it does more work. Compare the complete paths in the table.</p>`;

  const engine = `<h3>Two reservoirs and four reversible legs</h3>
    <p>Start with 1 mol in 10 ${unit}. Set the expansion ratio on the hot isotherm. Follow an adiabat to the cold reservoir, compress isothermally, then return along the second adiabat.</p>
    <p>The adiabats join points of equal entropy. The cold stroke must undo the hot stroke’s entropy change. ${ideal ? "For a hot expansion ratio r the entropy gain is ΔS = nR ln r." : "The two isotherms can therefore have different " + size + " ratios."}</p>
    <p>Over a cycle, net work on P–${x} equals net heat on T–S. Each is the signed area inside its loop. Efficiency is 1 − T<sub>c</sub>/Tₕ for every model.</p>
    <p>Reverse the cycle to move heat uphill. Cooling gives COP = T<sub>c</sub>/(Tₕ − T<sub>c</sub>) and heating gives Tₕ/(Tₕ − T<sub>c</sub>). These are reversible limits. Playback speed cannot predict power.</p>`;

  return `<p><b>${dim}D ${equation}</b></p>
    <p>${pressure} times ${size} in ${unit} gives joules. The gauge uses the selected equation of state, with R ≈ 8.31446 J/(mol K). Each path is reversible and keeps the amount of monatomic gas fixed.</p>
    ${{ "ideal-gas": gas, "first-law": first, carnot: engine }[name]}
    ${corrections}
    <h3>Energy balance</h3>
    <p>Each direction of motion contributes nRT/2, so U = ${kinetic}${ideal ? "" : " − na/v"}. Heat into the gas and work by it count as positive. ΔU = Q − W, with W = ∫ P d${x}. The arrows show heat flow for the current leg.</p>
    <h3>Particle speeds</h3>
    <p>The bars show the speed density of the chamber dots${flat ? "" : ", including any hidden by the piston"}. The curve is the ${flat ? "2D Rayleigh" : "3D Maxwell–Boltzmann"} prediction. The mode is the peak, the mean is the average speed and RMS is the square root of the average squared speed.</p>
    <p>The RMS speed in m/s is √(${dim}RT/M) for molar mass M = 0.040 kg/mol. Quadruple T in kelvin to double it. All three models have the same speed law at fixed T. A thermal bath randomly redraws velocities during animation. The dots illustrate equilibrium sampling without simulating pair collisions.</p>`;
}

export const credits = `<h3>Physics</h3>
  <p><a href="https://www.bipm.org/en/measurement-units/si-defining-constants">BIPM defining constants</a> for R = N<sub>A</sub> k<sub>B</sub>. See also OpenStax, <a href="https://openstax.org/books/university-physics-volume-2/pages/3-3-first-law-of-thermodynamics">First Law of Thermodynamics</a> and <a href="https://openstax.org/books/university-physics-volume-2/pages/4-5-the-carnot-cycle">The Carnot Cycle</a>.</p>
  <h3>Design and teaching</h3>
  <p>Settings, playback and page themes adapted from <a href="https://github.com/TonyXTYan/QMKit">QMKit</a> by Tony Yan, with the offline file checks based on <a href="https://github.com/TonyXTYan/SRKit">SRKit</a>’s approach. The <a href="https://learncheme.github.io/demos/CarnotCycleIdealGas/">LearnChemE ideal-gas Carnot lab</a> inspired the switchable diagrams and heat pump. The apparatus, diagrams and gas calculations here are original.</p>`;
