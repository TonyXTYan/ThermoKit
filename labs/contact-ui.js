import { equations } from "./contact-tex.js";
import { pair, small, signedEntropy } from "./contact-values.js";

const fixed = (x,digits=1) => (+x.toFixed(digits)).toFixed(digits).replace("-","−");
const row = (name,value) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;
const entropy = ds => small(ds)+" J/K";

export const scenarios = [
  ["Equal energy", {ta:600,tb:300,na:1,nb:2}],
  ["Equal temperature", {ta:400,tb:400,na:1,nb:2}],
  ["Hotter argon", {ta:300,tb:750,na:3,nb:1}],
];

const inverse = T => `<span class="frac"><span>1</span><span><i hidden> divided by </i>${T}</span></span>`;

export function contactMath(s,plot="slope") {
  const equation = equations[plot+s.dim];
  const [ta,tb] = pair(s.ta,s.tb);
  const [sa,sb] = pair(1000/s.ta,1000/s.tb,2);
  const readings = [
    ["T<sub>A</sub>", "Helium", ta, "K"],
    ["T<sub>B</sub>", "Argon", tb, "K"],
    ["T<sub>eq</sub>", "Final", fixed(s.eq), "K"],
    ["Q", "A → B", small(s.q/1000), "kJ"],
    ["ΔS", "Total", small(s.ds), "J/K"],
  ];
  if (plot==="atoms") return {
    readings, equation,
    substitution:`<span>Mean energy per atom</span><strong>A ${fixed(s.ka,2)} zJ · B ${fixed(s.kb,2)} zJ</strong>`,
  };
  if (plot==="equilibrium") return {
    readings, equation,
    substitution:`<span>${inverse(tb)} − ${inverse(ta)}</span><strong>≈ ${small(1/s.tb-1/s.ta,6)} K⁻¹</strong>`,
  };
  return {
    readings, equation,
    substitution:`<span>Entropy gain per joule</span><strong>A ${sa} · B ${sb} mJ/K</strong>`,
  };
}

export function contactBalance(s) {
  return {
    detail:row("Total energy",fixed((s.ua+s.ub)/1000,3)+" kJ"),
    heading:"Entropy change", law:"ΔS = ΔS<sub>A</sub> + ΔS<sub>B</sub>",
    rows:row("Helium",signedEntropy(s.dsa,s.ds))+row("Argon",signedEntropy(s.dsb,s.ds))+row("Both gases",entropy(s.ds)),
    note:`Q is positive from A to B. Each cell shows its heat and entropy change (ΔS) since contact. A plus means a gain and a minus means a loss. Both ${s.dim===2 ? "areas" : "volumes"} and the total energy stay fixed.`,
  };
}

export function contactSummary({states:[start,end]}) {
  const same = !start.qEq;
  return `<h2>At equilibrium</h2>
    <p>${same ? "Both gases already have the same temperature. No net heat flows." :
      "Net heat flow stops when the entropy slopes match."}
      Both gases have the same mean kinetic energy per atom. The lighter helium atoms move faster on average.</p>
    <dl>${row("Common temperature",fixed(end.eq)+" K")}
    ${row("Heat transferred",fixed(Math.abs(end.q)/1000,3)+" kJ")}
    ${row("Entropy generated",entropy(end.ds))}</dl>`;
}

export const prompts = {
  slope:"Choose Equal energy. Which gas has the steeper tangent? Connect the gases and watch their slopes meet.",
  equilibrium:"Choose Hotter argon. Watch B lose energy as total entropy rises. Why does the peak move when you change the amounts?",
  atoms:"Choose Equal temperature. The atoms have the same mean kinetic energy. Why are the speed distributions so different?",
};

export function contactGuide(dim) {
  const planar = dim===2;
  return `<h3>What can a thermometer tell us?</h3>
  <p>Put two bodies in thermal contact. If there is no net heat flow, they are in thermal equilibrium. Two bodies in thermal equilibrium with the same thermometer are in equilibrium with one another. This is the zeroth law.</p>
  <p>The SI fixes the size of the kelvin by setting the Boltzmann constant k<sub>B</sub> to exactly 1.380649 × 10⁻²³ J/K. The definition of temperature below explains what the kelvin measures.</p>
  <p>Choose <b>Equal energy</b>. One mole of helium at 600 K and two moles of argon at 300 K hold the same energy in this model. Predict which gas will warm up, then press <b>Connect</b>. Try <b>Equal temperature</b> next.</p>
  <h3>What changes in ${dim}D?</h3>
  <p>${planar ? "In the plane, each atom has two independent velocity components. Each cell has fixed area A and heat capacity C = nR." : "In each isometric cube, an atom has three independent velocity components. Each cell has fixed volume V and heat capacity C = 3nR/2."} Here n is the amount in moles and R is the gas constant.</p>
  <p>Pause halfway and switch dimensions. Both heat capacities scale together, so the temperatures stay the same at the same fraction of the transfer. In 3D it takes 50% more heat to produce the same temperature change.</p>
  <h3>Temperature is the reciprocal of a slope</h3>
  ${equations["slope"+dim]}
  <p>Hold the ${planar ? "area A" : "volume V"} and particle number N fixed. The slope tells us how much entropy S increases per joule of internal energy U added. At 300 K the slope is twice as steep as at 600 K. Transferring a little heat to the cooler gas therefore increases total entropy.</p>
  <p><b>Slope</b> plots energy and entropy change per mole. For each gas the reference is its own state at 300 K and the same ${planar ? "area" : "volume"} and amount. Both ideal monatomic gases follow Δs = ${planar ? "R" : "(3R/2)"} ln(T/300 K). The tangents coincide at equal T. The gases can still have different absolute entropies.</p>
  <h3>Why heat flow stops</h3>
  ${equations["equilibrium"+dim]}
  <p>The two rigid cells form an isolated pair. Each stays internally equilibrated. Only heat crosses the link. For signed heat Q from A to B, the cells show −Q and +Q. The arrow shows the current direction of heat flow.</p>
  <p>Compare the two ΔS readings. Each gas changes entropy by C ln(T/T<sub>initial</sub>). The cooler gas gains more entropy than the hotter gas loses, even though they exchange the same amount of heat. The readings remain visible when flow stops. The total uses the unrounded values.</p>
  <p><b>Equilibrium</b> shows possible energy splits. The vertical axis is the difference from maximum total entropy divided by the total amount in moles. Heat flows in whichever direction raises total entropy until its slope reaches zero. At the peak, B holds the fraction n<sub>B</sub>/(n<sub>A</sub> + n<sub>B</sub>) of the energy.</p>
  <p>The final temperature is the average of the starting temperatures weighted by the heat capacities. The slider shows the fraction of the heat needed to reach equilibrium. Rewinding or repeating prepares an earlier state again. Changing an initial temperature or amount prepares a new pair.</p>
  <h3>Equal temperature, different speeds</h3>
  ${equations["atoms"+dim]}
  <p><b>Atoms</b> compares ${planar ? "Rayleigh" : "Maxwell–Boltzmann"} speed densities for helium and argon. The markers show root mean square speeds. Here m is one atom’s mass and M is molar mass, 4.002602 g/mol for helium and 39.948 g/mol for argon. The tails extend beyond the axis.</p>
  <p>Mean translational kinetic energy depends on the number of velocity components. A zeptojoule (zJ) is 10⁻²¹ J. The entropy definition also works for systems with other ways to store energy.</p>
  <p>Orange labels identify helium and blue labels identify argon. The dots sample thermal velocities and reflect at walls. Their number represents the amount of gas and their colour represents temperature. They illustrate each state without simulating collisions or a rate of heat conduction.</p>
  <h3>Further reading</h3>
  <p>Daniel V. Schroeder, <i>An Introduction to Thermal Physics</i>, §3.1 on temperature. See also OpenStax on the <a href="https://openstax.org/books/university-physics-volume-2/pages/1-1-temperature-and-thermal-equilibrium">zeroth law</a> and <a href="https://openstax.org/books/university-physics-volume-2/pages/2-4-distribution-of-molecular-speeds">molecular speeds</a>. Molar masses follow the NIST Chemistry WebBook entries for <a href="https://webbook.nist.gov/cgi/cbook.cgi?ID=C7440597">helium</a> and <a href="https://webbook.nist.gov/cgi/cbook.cgi?ID=C7440371">argon</a>.</p>`;
}
