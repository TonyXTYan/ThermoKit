import { units } from "./units.js";
import { defaultInteractions } from "../js/thermo.js";

export function guide(name, dim = 3, model = "ideal", gas = {}) {
  const { symbol: x, unit, name: measure } = units(dim);
  const size = measure.toLowerCase();
  const flat = dim === 2, ideal = model === "ideal";
  const a = Number.isFinite(gas.a) ? gas.a : defaultInteractions.a;
  const b = Number.isFinite(gas.b) ? gas.b : defaultInteractions.b;
  const pressure = flat ? "Force per unit length in N/m" : "Force per unit area in kPa";
  const kinetic = flat ? "nRT" : "3nRT/2";
  const equation = {
    ideal: `Ideal gas · P${x} = nRT`,
    vdw: "Van der Waals · P = RT/(v − b) − a/v²",
    virial: "Virial · P = (RT/v)(1 + B₂/v + B₃/v²)",
  }[model];
  const corrections = ideal ? "" : `
    <h3>Pressure corrections</h3>
    <p>Attraction a = ${a} J·${unit}/mol². Excluded ${size} b = ${b} ${unit}/mol. <b>Corrections</b> compares pressure with RT/v at the same v and T.</p>
    ${model === "virial" ? `<p>Watch the coefficients as you move the sliders. B₂ = b − a/(RT) in ${unit}/mol can change sign. B₃ = b² in ${flat ? "m⁴" : "L²"}/mol² depends only on b. The expansion works best when b/v is small.</p>` : `<p>Each mole has ${size} v − b available. Attraction reduces pressure by a/v².</p>`}
    <p>In <b>Gas laws</b>, hold T and ${x} fixed. Set both sliders to zero to recover the ideal gas. Raise a to lower pressure, then raise b to increase it. These models assume a single gas phase and omit condensation.</p>`;

  const piston = `<h3>What stays constant?</h3>
    <p>Each run starts at 16 ${unit}. The outlined point marks the start on the P–${x} diagram.</p>
    <p><b>Isothermal.</b> Temperature stays fixed. ${ideal ? `Halving ${x} doubles P. The gas does work W = nRT ln(${x}₂/${x}₁).` : "With attraction, expansion increases potential energy as particles move apart. Some of the heat supplied goes into this change."}</p>
    <p><b>Isobaric.</b> Pressure stays fixed and W = P(${x}₂ − ${x}₁).</p>
    <p><b>Isochoric.</b> The grey handle and padlock show that ${size} is fixed. Heating raises pressure and cooling lowers it. The gas does no work, so ΔU = Q.</p>
    <p><b>Adiabatic.</b> Insulate the gas. Q = 0 and entropy stays constant along this reversible path. ${ideal ? `${flat ? "TA and PA²" : "TV<sup>2/3</sup> and PV<sup>5/3</sup>"} stay constant too.` : "Try halving the " + size + " and compare the final temperature with the ideal gas."}</p>`;

  const first = `<h3>Where the heat goes</h3>
    <p>Heat that enters the gas stays in it or leaves as work: ΔU = Q − W. The band at the base is Q and the band at the piston is W. The level beside the gas is ΔU. All three have one scale, which the small bar names, and count from the start of the path. They turn round when heat leaves, when work is done on the gas, or when U falls. The small arrows at the base show what the heat does now.</p>
    <h3>One change of state, many paths</h3>
    <p>Start with 1 mol in 12 ${unit}. Choose pressure and ${size} ratios. Below 1 the gas is cooled or compressed. Step to a corner and swap paths. Dashed outlines show what the other path comes to.</p>
    <p>At fixed ${size} the gas does no work. Raising pressure first gives W = P₂(${x}₂ − ${x}₁). Expanding first gives W = P₁(${x}₂ − ${x}₁). The difference equals the area of the rectangle between the paths.</p>
    <p>Both paths reach the same final state, so ΔU agrees. The gas needs more heat on the path where it does more work. Compare the complete paths in the table.</p>
    <p><b>By hand</b> gives you the piston and the heat. The piston is insulated while you move it, so it changes U by work alone. Heat enters with the piston locked, or free to move at constant pressure. The circle on the plot is the final state of the other two paths. Reach it in your own way and compare ΔU. Play repeats your steps, and <b>Share this view</b> keeps them in the link.</p>
    <p><b>Back to start.</b> Bring the gas back to where it began. U is then the same as before, so ΔU = 0 and Q = W: the area inside the loop. Heat it while it is small and cool it while it is large, and it is an engine. Go round the other way and it is a heat pump. The table compares the share of the heat that became work with Carnot’s limit, 1 − T<sub>c</sub>/Tₕ, for the coldest and hottest temperatures at which heat passed.</p>
    <p><b>Changing the load.</b> A free piston carries weights. Halve or double them. Grain by grain the gas follows the adiabat. All at once it pushes against the new load P′ from the start, so W = P′(${x}₂ − ${x}₁). When it expands it does less work, so it stays warmer and ends up larger. When it is compressed it takes more. In between, the gas has no single pressure. The temperature shown there is what its energy would give at rest.${ideal ? ` However large the load, it cannot press an ideal gas below ${flat ? "1/2" : "2/5"} of its ${size} at once.` : ""}</p>
    <p><b>Leaky walls.</b> The walls pass heat to a room at the first temperature, at a rate of G(T<sub>room</sub> − T). A quick stroke leaves no time for that and follows the adiabat. A slow one follows the isotherm of the room. The plot draws both. Left alone, the gas settles at the temperature of the room. Each stroke counts at its mean rate, and a rest of more than 0.6 s ends it. The walls store no heat, and the gas is in equilibrium inside. Molecules are far quicker than your hand, so for these strokes that is a good approximation.</p>
    <p>Open <b>Energy</b> to follow Q, W and ΔU along the path, and point at the plot to read them. The gas stays in equilibrium on every path here, except where you change the load all at once.</p>`;

  const engine = `<h3>Two reservoirs and four reversible legs</h3>
    <p>Start with 1 mol in 10 ${unit}. Set the expansion ratio on the hot isotherm. Follow an adiabat to the cold reservoir, compress isothermally, then return along the second adiabat.</p>
    <p>The Carnot cycle gives a limit on efficiency. Its equations require no specific mechanism. In a working piston engine, a flywheel can store energy as the gas expands and return it during compression. Open Otto &amp; Diesel to try it.</p>
    <p>The reservoirs stay at least 5 K apart. The hot reservoir can be up to six times as hot as the cold one to keep the piston stroke visible. Moving one beyond these limits also moves the other.</p>
    <p>The adiabats join points of equal entropy. The cold stroke must undo the hot stroke’s entropy change. ${ideal ? "For a hot expansion ratio r the entropy gain is ΔS = nR ln r." : "The two isotherms can therefore have different " + size + " ratios."}</p>
    <p>Over a cycle, net work on P–${x} equals net heat on T–S. Each is the signed area inside its loop. Efficiency is 1 − T<sub>c</sub>/Tₕ for every model.</p>
    <p>Reverse the cycle to move heat uphill. Cooling gives COP = T<sub>c</sub>/(Tₕ − T<sub>c</sub>) and heating gives Tₕ/(Tₕ − T<sub>c</sub>). These are reversible limits. Playback speed cannot predict power.</p>`;

  return `<p><b>${dim}D ${equation}</b></p>
    <p>The live equation substitutes the current temperature T in kelvin, amount n in moles and ${size} ${x} in ${unit}.${ideal ? " The ideal model ignores a and b." : ` Molar ${size} is v = ${x}/n.`} R ≈ 8.31446 J/(mol K).</p>
    <p>${pressure} times ${size} in ${unit} gives joules. Each path is reversible and keeps the amount of monatomic gas fixed.</p>
    <p>Each long tick on the pressure dial multiplies the reading by ten. Use the temperature sliders or type a value in kelvin. Values snap to 5 K steps. ${ideal ? "The controls span 10 to 40,000 K." : "Attraction raises the lower limit when needed to keep the gas mechanically stable."} The model keeps a classical gas at all temperatures, ignoring condensation and ionisation.</p>
    ${{ "ideal-gas": piston, "first-law": first, carnot: engine }[name]}
    ${corrections}
    <h3>Energy balance</h3>
    <p>Each direction of motion contributes nRT/2, so U = ${kinetic}${ideal ? "" : " − na/v"}. Heat into the gas and work by it count as positive. ΔU = Q − W, with W = ∫ P d${x}.</p>
    <p>Tap the burner to add heat or the ice to remove it. Hold to repeat. The arrows and the brief reading below the buttons show your transfer. You can remove heat while the net heat since the start is still positive. The striped layer means insulation, so Q = 0 even when the gas changes temperature.</p>
    <p>${name === "ideal-gas" ? `With the piston locked, each tap changes the temperature by up to 25 K. At constant pressure or temperature, each tap moves the piston by up to 0.5 ${unit}. The heat needed depends on the gas and the process.` : "The heat controls pause playback. Each tap moves up to 5% of a leg along the chosen path. The sign of the heat transfer determines whether you go forwards or backwards. Use the timeline to traverse insulated legs."}</p>
    <p>${name === "ideal-gas" ? "Heat is measured from the initial state. On an isotherm, expand past 16 " + unit + " and then compress below it. The heat changes sign even though the temperature stays constant." : name === "first-law" ? "The bands, the equation and the energy balance all count from the start of the path. Only the reading called Heat on leg starts again at each corner." : "The chamber shows the heat transferred so far on the current leg. The energy balance adds up all legs since the start. At the end the chamber shows the net heat for the whole path."}</p>
    <h3>Particle colour</h3>
    <p>Temperature belongs to the whole gas. The dots share one colour even though their speeds differ. Watch the colour change on an adiabat, even with no heat transfer.</p>
    <p>Drag the colour bar to change the gas temperature. Its ends show the temperatures you can reach at this point on the path. ${name === "ideal-gas" ? "It adjusts the final temperature with the piston locked and the initial temperature otherwise." : name === "first-law" ? "Dragging pauses playback and adjusts the initial temperature while keeping your position on the path. A path by hand has its own heat, so the bar is hidden there." : "Dragging pauses playback. The label tells you which reservoir you are adjusting. On an adiabat that is the reservoir at the nearer end of the leg."}</p>
    <p><b>${name === "first-law" ? "Glow" : "Blackbody (brightened)"}</b> shows the visible hue of an ideal radiator at the gas temperature. The gas itself need not glow. At 300 K the visible light is far too faint to see. Brightening this tiny visible tail gives red. The peak wavelength is about 2898 µm·K divided by T, so doubling T halves the wavelength.</p>
    <p><b>Spectrum</b> turns on blackbody colour. The presets choose the nearest available gas temperature at this point on the path. Both gas dimensions use an ordinary 3D radiator for comparison.</p>
    <p>The Planck curve shows radiance per unit wavelength Bλ divided by its peak. The wavelength axis is logarithmic. At 5800 K the peak falls near green, yet all the visible wavelengths together look almost white. At 40,000 K the peak is in the ultraviolet and the visible mix is blue-white.</p>
    <h3>Particle speeds</h3>
    <p>The bars show the speed density of the chamber dots${flat ? "" : ", including any hidden by the piston"}. The curve is the ${flat ? "2D Rayleigh" : "3D Maxwell–Boltzmann"} prediction. The mode is the peak, the mean is the average speed and RMS is the square root of the average squared speed.</p>
    <p>The RMS speed in m/s is √(${dim}RT/M) for molar mass M = 0.040 kg/mol. Quadruple T in kelvin to double it. All three models have the same speed law at fixed T. A thermal bath randomly redraws velocities during animation. The dots illustrate equilibrium sampling without simulating pair collisions.</p>`;
}

export const credits = `<h3>Physics</h3>
  <p><a href="https://www.bipm.org/en/measurement-units/si-defining-constants">BIPM defining constants</a> for R = N<sub>A</sub> k<sub>B</sub>. See also OpenStax, <a href="https://openstax.org/books/university-physics-volume-2/pages/3-3-first-law-of-thermodynamics">First Law of Thermodynamics</a> and <a href="https://openstax.org/books/university-physics-volume-2/pages/4-5-the-carnot-cycle">The Carnot Cycle</a>.</p>
  <p>The blackbody display uses Planck’s law, the <a href="https://research.nvidia.com/labs/rtr/publication/wyman2013simple/">Wyman, Sloan and Shirley colour matching approximation</a> and the <a href="https://physics.nist.gov/cgi-bin/cuu/Value?bwien">Wien wavelength displacement constant</a>.</p>
  <p>The combustion model uses gas formation enthalpies from the NIST Chemistry WebBook for <a href="https://webbook.nist.gov/cgi/cbook.cgi?ID=C74828&amp;Mask=1">methane</a>, <a href="https://webbook.nist.gov/cgi/cbook.cgi?ID=C124389&amp;Mask=1">carbon dioxide</a> and <a href="https://webbook.nist.gov/cgi/cbook.cgi?ID=C7732185&amp;Mask=1">water vapour</a>.</p>
  <p>The steam and refrigeration labs use water and R134a property tables generated with <a href="https://coolprop.org/">CoolProp 7.2.0</a>. The tables travel with the lab and work offline.</p>
  <p>For the engine layouts, see <a href="https://en.wikipedia.org/wiki/Staged_combustion_cycle">Staged combustion cycle</a> and NASA Glenn’s <a href="https://www.grc.nasa.gov/www/k-12/airplane/ramth.html">ramjet thrust equations</a>. The diagrams are drawn for this lab.</p>
  <p>See the <a href="https://en.wikipedia.org/wiki/Vortex_tube">Ranque–Hilsch vortex tube</a> for background on counterflow separation. The lab combines a first-law balance with an adjustable temperature gap.</p>
  <h3>Design and teaching</h3>
  <p>Tony Yan proposed the temperature lab. OpenAI Codex designed and implemented that experiment, the eight statistical mechanics labs and their checks. Tony also credits ChatGPT 6.3 Astra for ThermoKit.</p>
  <p>Settings, playback and page themes adapted from <a href="https://github.com/TonyXTYan/QMKit">QMKit</a> by Tony Yan, with the offline file checks based on <a href="https://github.com/TonyXTYan/SRKit">SRKit</a>’s approach. The <a href="https://learncheme.github.io/demos/CarnotCycleIdealGas/">LearnChemE ideal-gas Carnot lab</a> inspired the switchable diagrams and heat pump. The apparatus, diagrams and gas calculations here are original.</p>`;
