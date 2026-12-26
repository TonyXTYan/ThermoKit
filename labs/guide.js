const gas = `<h3>What stays constant?</h3>
<p>Begin with 16 litres of monatomic ideal gas. Each slider change defines a new experiment from this starting volume. The outlined point marks the initial state. The orange point is the final state.</p>
<p><b>Isothermal</b> holds temperature fixed. Halving V doubles P. Integrating nRT/V gives W = nRT ln(V₂/V₁). Heat replaces the work the gas does.</p>
<p><b>Isobaric</b> holds pressure fixed. Temperature scales with volume and W = P(V₂ − V₁).</p>
<p><b>Isochoric</b> locks the piston. Temperature changes the pressure at fixed volume. All heat goes into internal energy.</p>
<p><b>Adiabatic</b> insulates the gas. For a reversible change, 3nR dT/2 = −P dV, so TV<sup>2/3</sup> and PV<sup>5/3</sup> stay constant.</p>`;

const first = `<h3>One change of state, two paths</h3>
<p>Start with 1 mol in 12 L. Pick the final pressure and volume as multiples of their starting values. Play one path, switch paths at the same stage, or step between corners. A leg at constant volume does no work.</p>
<p>Raising pressure first gives W = P₂(V₂ − V₁). Expanding first gives W = P₁(V₂ − V₁). The difference is exactly the area of the rectangle between the paths.</p>
<p>Both end at T₂ = T₁(P₂/P₁)(V₂/V₁), so ΔU is the same. Supplying more work requires more heat input. The balance shows the path so far. The table compares complete paths.</p>`;

const engine = `<h3>Two reservoirs and four reversible legs</h3>
<p>Start with 1 mol in 10 L at the hot temperature. Expand isothermally by a ratio r, expand adiabatically to the cold temperature, compress isothermally by the same ratio, then compress adiabatically back to the start.</p>
<p>Across the first adiabat the volume multiplies by (Tₕ/T<sub>c</sub>)<sup>3/2</sup>. On the isotherms the entropy changes by ±nR ln r. The T–S diagram uses entropy relative to the initial state, ΔS = nR[1.5 ln(T/T₁) + ln(V/V₁)].</p>
<p>The enclosed P–V area gives net work. The T–S area gives net heat because δQ = T dS for reversible changes. They agree over a full cycle.</p>
<p>For the engine, Qₕ = nRTₕ ln r and Q<sub>c</sub> = −nRT<sub>c</sub> ln r. The efficiency is 1 − T<sub>c</sub>/Tₕ. Reversing the path needs work input. The coefficient of performance (COP) divides useful heat by that work. Cooling gives T<sub>c</sub>/(Tₕ − T<sub>c</sub>), heating gives Tₕ/(Tₕ − T<sub>c</sub>).</p>
<p>These are reversible limits. The playback speed says nothing about power.</p>`;

export function guide(name) {
  return `<p><b>PV = nRT.</b> Pressure is absolute, temperature is in kelvin, and R = N<sub>A</sub> k<sub>B</sub> ≈ 8.31446 J/(mol K). One kPa·L is one joule. Each path is quasistatic and reversible, with a fixed amount of monatomic ideal gas.</p>
    ${{ "ideal-gas": gas, "first-law": first, carnot: engine }[name]}
    <h3>Reading the instruments</h3>
    <p>Internal energy U = 3nRT/2 follows from three translational degrees of freedom. Heat into the gas adds energy. Work by the gas removes it. ΔU = Q − W, with W = ∫ P dV. Compression makes work negative.</p>
    <p>These are closed-form equilibrium calculations. The moving dots illustrate thermal motion. The gauge uses the gas law, not collision counts. The dial covers the plot’s pressure range in multiples of 500 kPa. Arrows at the base show heat flow for the indicated leg. At a corner the next leg is shown.</p>`;
}

export const credits = `<h3>Physics</h3>
  <p><a href="https://www.bipm.org/en/measurement-units/si-defining-constants">BIPM defining constants</a> for R = N<sub>A</sub> k<sub>B</sub>. See also OpenStax, <a href="https://openstax.org/books/university-physics-volume-2/pages/3-3-first-law-of-thermodynamics">First Law of Thermodynamics</a> and <a href="https://openstax.org/books/university-physics-volume-2/pages/4-5-the-carnot-cycle">The Carnot Cycle</a>.</p>
  <h3>Design and teaching</h3>
  <p>Settings, playback and page themes adapted from <a href="https://github.com/TonyXTYan/QMKit">QMKit</a> by Tony Yan, with the offline file checks based on <a href="https://github.com/TonyXTYan/SRKit">SRKit</a>’s approach. The <a href="https://learncheme.github.io/demos/CarnotCycleIdealGas/">LearnChemE ideal-gas Carnot lab</a> inspired the switchable diagrams and heat pump. The apparatus, diagrams and gas calculations here are original.</p>`;
