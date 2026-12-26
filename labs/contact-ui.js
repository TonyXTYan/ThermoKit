import { pair, small } from "./contact-values.js";

const fixed = (x,digits=1) => (+x.toFixed(digits)).toFixed(digits).replace("-","−");
const row = (name,value) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;
const entropy = ds => small(ds)+" J/K";

export const scenarios = [
  ["Equal energy", {ta:600,tb:300,na:1,nb:2}],
  ["Equal temperature", {ta:400,tb:400,na:1,nb:2}],
  ["Hotter argon", {ta:300,tb:750,na:3,nb:1}],
];

export function contactMath(s,plot) {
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
    readings,
    equation:'<span>⟨<var>K</var>⟩ = ½ <var>m</var>⟨<var>v</var>²⟩ = ³⁄₂ <var>k</var><sub>B</sub><var>T</var></span>',
    substitution:`<span>Mean energy per atom</span><strong>A ${fixed(s.ka,2)} zJ · B ${fixed(s.kb,2)} zJ</strong>`,
  };
  if (plot==="equilibrium") return {
    readings,
    equation:'<span>d<var>S</var><sub>total</sub>/d<var>Q</var> = 1/<var>T</var><sub>B</sub> − 1/<var>T</var><sub>A</sub></span>',
    substitution:`<span>1/${tb} − 1/${ta}</span><strong>≈ ${small(1/s.tb-1/s.ta,6)} K⁻¹</strong>`,
  };
  return {
    readings,
    equation:'<span>1/<var>T</var> = (∂<var>S</var>/∂<var>U</var>)<sub><var>V,N</var></sub></span>',
    substitution:`<span>Entropy gain per joule</span><strong>A ${sa} · B ${sb} mJ/K</strong>`,
  };
}

export function contactBalance(s) {
  return {
    detail:row("Total energy",fixed((s.ua+s.ub)/1000,3)+" kJ"),
    heading:"Entropy change", law:"ΔS = ΔSₐ + ΔSᵦ",
    rows:row("Helium",entropy(s.dsa))+row("Argon",entropy(s.dsb))+row("Both gases",entropy(s.ds)),
    note:"Only heat crosses the link. Q is positive from A to B. The two volumes and the total energy stay fixed.",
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

export const contactGuide = `<h3>What can a thermometer tell us?</h3>
  <p>Put two bodies in thermal contact. If there is no net heat flow, they are in thermal equilibrium. Two bodies in thermal equilibrium with the same thermometer are in equilibrium with one another. This is the zeroth law.</p>
  <p>The SI fixes the size of the kelvin by setting the Boltzmann constant k<sub>B</sub> to exactly 1.380649 × 10⁻²³ J/K. The definition of temperature below explains what the kelvin measures.</p>
  <p>Choose <b>Equal energy</b>. One mole of helium at 600 K and two moles of argon at 300 K hold the same energy in this model. Predict which gas will warm up, then press <b>Connect</b>. Try <b>Equal temperature</b> next.</p>
  <h3>Temperature is the reciprocal of a slope</h3>
  <p>At fixed volume V and particle number N, 1/T = (∂S/∂U)<sub>V,N</sub>. This tells us the increase in entropy S per small addition of internal energy U. At 300 K the slope is twice as steep as at 600 K. Transferring a little heat to the cooler gas therefore increases total entropy.</p>
  <p><b>Slope</b> plots the energy and entropy change per mole. For each gas the reference is its own state at 300 K and the same volume and amount. Both ideal monatomic gases follow Δs = (3R/2) ln(T/300 K) and u = 3RT/2. The tangents coincide at equal T. The gases can still have different absolute entropies.</p>
  <h3>Why heat flow stops</h3>
  <p>Tap the open switch or press <b>Connect</b> to link the cells. The two rigid cells form an isolated pair. Each stays internally equilibrated. No particles cross. For signed heat Q from A to B, Uₐ falls by Q and Uᵦ rises by Q. The total entropy slope is 1/Tᵦ − 1/Tₐ. Heat flows in whichever direction raises total entropy, until this slope reaches zero.</p>
  <p><b>Equilibrium</b> shows possible energy splits. The vertical axis is the difference from maximum total entropy divided by the total amount in moles. The orange trace follows the actual transfer. At the peak, B holds the fraction nᵦ/(nₐ + nᵦ) of the energy.</p>
  <p>With C = 3nR/2 for each gas, T<sub>eq</sub> = (CₐTₐ₀ + CᵦTᵦ₀)/(Cₐ + Cᵦ). The slider shows the fraction of Q<sub>eq</sub> = Cₐ(Tₐ₀ − T<sub>eq</sub>) transferred. It measures progress, not seconds. Rewinding or repeating prepares the earlier state again. Changing a setting prepares a new pair.</p>
  <h3>Equal temperature, different speeds</h3>
  <p><b>Atoms</b> compares Maxwell–Boltzmann speed densities for helium and argon. The markers show root mean square speeds √(3RT/M) with molar masses 4.002602 and 39.948 g/mol. The plot shows the main part of each distribution. The tails extend beyond the axis.</p>
  <p>For these classical three-dimensional gases, mean translational kinetic energy is 3k<sub>B</sub>T/2 per atom. A zeptojoule (zJ) is 10⁻²¹ J. This kinetic relation depends on the model. The entropy definition also works for systems with other ways to store energy.</p>
  <p>Orange labels identify helium and blue labels identify argon. The dots sample thermal velocities and reflect at walls. Their number represents the amount of gas and their colour represents temperature. They illustrate each state without simulating collisions or a rate of heat conduction.</p>
  <h3>Further reading</h3>
  <p>Daniel V. Schroeder, <i>An Introduction to Thermal Physics</i>, §3.1 on temperature. See also OpenStax on the <a href="https://openstax.org/books/university-physics-volume-2/pages/1-1-temperature-and-thermal-equilibrium">zeroth law</a> and <a href="https://openstax.org/books/university-physics-volume-2/pages/2-4-distribution-of-molecular-speeds">molecular speeds</a>. Molar masses follow the NIST Chemistry WebBook entries for <a href="https://webbook.nist.gov/cgi/cbook.cgi?ID=C7440597">helium</a> and <a href="https://webbook.nist.gov/cgi/cbook.cgi?ID=C7440371">argon</a>.</p>`;
