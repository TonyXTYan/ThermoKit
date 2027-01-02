// Selected equations, indexed independently of layout and model controls.
// Each link points to the exact Lean source used to check the statement.
// Only results already published on Pages get a separate reference link.
const kit = "8147a926106cb1f310cbef637a4bd9d0f12a1c1c";
const finite = "c440f9ecea642a027a2a0fc9f9bbb0b07c780f8a";
const stat = "59797c1f292a12566f84f9a18bdd12f1c62e5444";
const discs = "07e3cd328d3d5575d251f7809c199419fec078a9";
const motion = "058f9baff22fd8cbd9da79a5ad867dbf5dbeab1a";
const flight = "db07f5e943c8988e00b9f1b31f6baea8dafdac81";
const race = "e3fcd6cf70dc83a34e1180ebe4d47762db90d576";
const heat = "1c97adc9392ad602b2631e9455e28d1a08768bd9";
const library = "PhyslibStatisticalMechanics";
const repository = "physlib_StatisticalMechanics";

function source(repo, revision, path, line, theorem) {
  return Object.freeze({theorem, path, line, revision,
    url:"https://github.com/TonyXTYan/" + repo + "/blob/" + revision + "/" + path + "#L" + line});
}
function local(file, line, name, revision = kit) {
  return source("ThermoKit", revision, "lean/ThermoKit/" + file + ".lean", line, "ThermoKit." + name);
}
function external(file, line, name, published = false) {
  const path = library + "/" + file, theorem = library + "." + name;
  const proof = source(repository, stat, path + ".lean", line, theorem);
  if (!published) return proof;
  return Object.freeze({...proof, reference:"https://tonyxtyan.github.io/" + repository + "/" +
    path + ".html#" + theorem});
}

function entry(lab, key, latex, assumptions, ...proofs) {
  return Object.freeze({lab, key, latex, assumptions, proofs:Object.freeze(proofs)});
}
const tex = String.raw;
export const equations = Object.freeze([
  entry("ideal-gas","ideal",tex`PV=nRT`,
    "Ideal gas with positive volume, or area in two dimensions. The microscopic derivation is for three dimensions.",
    local("Gas",22,"Gas.pressure_size"),
    external("Ensembles/IdealGas",76,"IdealGas.pressure_mul_volume",true)),
  entry("ideal-gas","vdw",tex`(P+a(n/V)^2)(V-nb)=nRT`,
    "Molar equation of state with V > nb and positive volume.",
    local("Gas",30,"Gas.vdw_equation")),
  entry("ideal-gas","virial",tex`P=\rho RT[1+(b-a/(RT))\rho+b^2\rho^2]`,
    "Expansion of the van der Waals model through third order in molar density, with RT positive.",
    local("Gas",38,"Gas.virial_coefficients")),
  entry("temperature","equilibrium",tex`T_f=\frac{C_A T_A+C_B T_B}{C_A+C_B}`,
    "Isolated pair at fixed volumes, constant positive heat capacities and a common final temperature.",
    local("Gas",84,"Temperature.equilibrium")),
  entry("temperature","flow",tex`\frac{d}{dt}(T_A-T_B)=-G\frac{C_A+C_B}{C_AC_B}(T_A-T_B)`,
    "A link that carries G times the difference, constant heat capacities and no loss to the room.",
    local("Contact",19,"Temperature.gap_rate",heat)),
  entry("temperature","made",tex`G(T_A-T_B)(1/T_B-1/T_A)\ge0`,
    "Positive absolute temperatures and a positive conductance.",
    local("Contact",59,"Temperature.entropy_made",heat)),
  entry("temperature","kinetic",tex`m\langle v^2\rangle/2=d k_B T/2`,
    "Classical translation in d dimensions with Maxwell velocities, positive mass and temperature.",
    local("Gas",110,"Temperature.kinetic_energy"),
    external("Ensembles/Maxwell",138,"Maxwell.velocity_equipartition",true)),
  entry("first-law","paths",tex`Q_A-Q_B=(P_1-P_0)(V_1-V_0)`,
    "Two rectangular routes with the same endpoints. A changes pressure first. Heat enters and work leaves the gas.",
    local("Gas",158,"FirstLaw.path_difference")),
  entry("carnot","efficiency",tex`\eta=1-T_c/T_h`,
    "Reversible cycle with nonzero heat input between reservoirs at positive absolute temperatures.",
    local("Core",55,"Carnot.efficiency")),
  entry("carnot","bound",tex`W/Q_h\leq 1-T_c/T_h`,
    "Closed cycle with 0 < Tc < Th, positive heat into the gas from the hot bath, work positive out and non-negative total entropy production.",
    local("Core",66,"Carnot.second_law_bound"),
    external("Thermodynamics/SecondLaw",94,"SecondLaw.carnot",true)),
  entry("engines","otto",tex`\eta=1-1/k`,
    "Ideal Otto cycle with constant heat capacities, nonzero heat input and compression temperature ratio k.",
    local("Pistons",20,"AirStandard.otto_efficiency")),
  entry("engines","diesel",tex`Q_{out}/Q_{in}=\frac{c^\gamma-1}{\gamma k(c-1)}`,
    "Ideal Diesel cycle. Heat magnitudes, cut-off ratio c > 1, k = T₂/T₁ and constant heat capacity ratio γ. Substitute s = c^(γ−1).",
    local("Pistons",26,"AirStandard.diesel_rejection")),
  entry("four-stroke","cycle",tex`W=Q-H_{rejected}`,
    "Periodic charge with net enthalpy leaving through gas exchange counted as positive rejection.",
    local("Pistons",65,"FourStroke.cycle_work")),
  entry("stirling","work",tex`W=(T_h-T_c)\Delta S`,
    "ΔS is the hot isothermal entropy gain. The ideal Stirling cycle has the same unrecovered heat on both sides. The crank model has different kinematics.",
    local("Pistons",94,"Stirling.regenerator_work")),
  entry("brayton","ideal",tex`\eta=1-1/k`,
    "Unit compressor and turbine efficiencies, nonzero heating and equal isentropic temperature ratios k.",
    local("Propulsion",24,"Brayton.ideal_efficiency")),
  entry("combustion","products",tex`m_{products}/m_{air}=1+m_{fuel}/m_{air}`,
    "Complete combustion with enough oxygen, dry air and no mass loss.",
    local("Propulsion",45,"Burner.products_per_air")),
  entry("ramjet","heat",tex`q=c_p(T_1-T_0)+(u_1^2-u_0^2)/2000`,
    "No shaft work, negligible fuel mass and constant heat capacity. Speeds in m/s, heat in kJ/kg.",
    local("Propulsion",60,"Ramjet.heat_balance")),
  entry("staged-combustion","flow",tex`\dot m_1+\dot m_2=\dot m_f+\dot m_o`,
    "Two complementary feed branches without storage or bleed. Each propellant is split once.",
    local("Propulsion",96,"Rocket.mass_balance",flight)),
  entry("rankine","balance",tex`(h_3-h_2)-(h_4-h_1)=(h_3-h_4)-(h_2-h_1)`,
    "One circulating mass flow. Boiler and condenser heats balance turbine work less pump work.",
    local("Thermal",50,"Rankine.cycle_energy")),
  entry("refrigeration","cop",tex`\mathrm{COP}_{heat}=1+\mathrm{COP}_{cool}`,
    "Isenthalpic throttling with positive compressor work on a common mass basis.",
    local("Thermal",70,"Refrigeration.cop")),
  entry("race","limit",tex`W=Q\left(1-\frac{T_c}{T_h}\right)-T_cS_{made}`,
    "Any engine between two fixed temperatures. The entropy it makes is what the cold side gains less what the hot side gives.",
    local("Thermal",129,"Race.missed_work",race)),
  entry("vortex","balance",tex`f c_p T_c+(1-f)c_p T_h=c_p T_{in}`,
    "Steady adiabatic flow, no shaft work, common heat capacity, stagnation temperatures and cold mass fraction f.",
    local("Thermal",87,"Vortex.separation")),
  entry("entropy","multiplicity",tex`\Omega(n,q)=\binom{n+q-1}{q}`,
    "n positive, distinguishable equal-frequency modes and q indistinguishable quanta. Lean indexes the mode count from n−1.",
    external("Ensembles/Counting",36,"Einstein.multiplicity_eq",true)),
  entry("mixing","entropy",tex`\Delta S/k_B=-N[x\log x+(1-x)\log(1-x)]`,
    "Distinct ideal species initially at equal temperature and density with positive fractions x and 1−x. The logarithmic gains are inputs.",
    local("Statistics",42,"Mixing.separate_species")),
  entry("mixing","collision",tex`w^2=v^2+4\varepsilon`,
    "Two discs of unit mass meet with relative speed v along the line of centres. ε is the energy gained on entering the well, negative on leaving and zero at a core. The speed law is an input to the energy balance.",
    local("Discs",20,"Mixing.pair_event",discs),
    local("Discs",33,"Mixing.well_energy",discs)),
  entry("mixing","discs",tex`(Z-1)/\eta=\tfrac98(1-\eta)^{-2}+\tfrac78(1-\eta)^{-1}`,
    "Hard discs at area fraction 0 < η < 1 with Z = (1+η²/8)/(1−η)², an approximate equation of state. Two gases of equal discs at one density gain nothing extra by mixing.",
    local("Discs",38,"Mixing.disc_pressure",discs),
    local("Discs",43,"Mixing.equal_discs",discs)),
  entry("mixing","fluctuations",tex`\langle(\Delta N_{\rm left})^2\rangle=Nx(1-x)`,
    "Independent particles, each on the left with chance x. Lean adds them one at a time from the laws for the mean and the mean square.",
    local("Motion",22,"Mixing.count_variance",motion)),
  entry("mixing","return",tex`\tau_{N+1}/\tau_N=N/[(N+1)x]`,
    "Points that start together in a share x of the box. The chance x per particle and the rate at which each crosses back are inputs, and the distribution itself is not derived.",
    local("Motion",60,"Mixing.vacuum_return",motion),
    local("Motion",64,"Mixing.longer_wait",motion)),
  entry("boltzmann","normalisation",tex`(1+gz+z^2+z^3+z^4+z^5)/Z=1`,
    "Six equally spaced levels with first excited degeneracy g. Z is the sum of the positive weights.",
    local("Statistics",57,"Boltzmann.normalisation")),
  entry("brownian","spread",tex`\Delta\langle x^2+y^2\rangle=4D\Delta t`,
    "Two projected axes. Each increment has second moment 2DΔt and zero cross moment with its previous position.",
    local("Statistics",79,"Brownian.projected_step")),
  entry("ising","flip",tex`\Delta E=2s(q+h)`,
    "One spin with neighbour sum q in the square model. Energy and field use J as unit.",
    local("Statistics",113,"Ising.single_flip")),
  entry("ising","ring",tex`Z_N=\lambda_+^N+\lambda_-^N`,
    "Periodic one-dimensional chain with N ≥ 1, one successor bond per site, uniform field and coupling. Lean takes n = N−1.",
    external("Ensembles/Ising",184,"Ising.ringPartition_eq",true)),
  entry("ising","samplers",tex`p_0 K^n\longrightarrow p_{\mathrm{Gibbs}}`,
    "Nonempty finite product, finite reduced energies, initial probability law and uniformly random site. Heat bath or Metropolis with uniform redraw including the current spin. No finite mixing time is supplied.",
    external("Dynamics/LocalUpdates",225,"Transition.tendsto_heatBath_gibbs",true),
    external("Dynamics/LocalUpdates",253,"Transition.tendsto_site_metropolis_gibbs",true)),
  entry("ising","response",tex`\chi(0)=\beta\langle M^2\rangle/N`,
    "Per-spin susceptibility in finite-volume equilibrium at zero field. M is total signed magnetisation and N is positive.",
    external("Ensembles/Ising",76,"Ising.mean_zero_field"),
    external("Ensembles/Ising",93,"Ising.susceptibility_zero_field")),
  entry("ising","sampling",tex`\mathrm{Var}(\bar X)=\frac{n C_0+2\sum_{k=1}^{n-1}(n-k)C_k}{n^2}`,
    "Positive window length on a finite trajectory space. True covariances depend only on lag. Empirical error bars require estimation.",
    external("Dynamics/Sampling",71,"Sampling.variance_average")),
  entry("lattice","half",tex`\langle N\rangle=|V|/2\iff\mu=-d\epsilon/2`,
    "Finite nonempty regular lattice gas of degree d at positive inverse temperature with pair energy −ε.",
    external("Ensembles/LatticeGas",147,"LatticeGas.meanNumber_half_iff",true)),
  entry("feedback","swap",tex`W_{\mathrm{out}}=\Delta(p-e)`,
    "Swap on every excited report. Thermal excitation probability p, symmetric bit error e. The lab disables the swap when e ≥ p.",
    local("Finite",18,"Feedback.swap_work",finite)),
  entry("bosons","shell",tex`P(n_0=n\mid E)=\Omega(E,n)/\Omega(E)`,
    "Nonempty energy shell with the same nonzero Gibbs weight for each configuration.",
    local("Finite",35,"Bosons.shell_conditioning",finite)),
  entry("quantum","bose",tex`m=(e^x-1)^{-1},\quad\mathrm{Var}(n)=m(1+m)`,
    "One unrestricted boson mode with additive energy. x = (ε−μ)/(kBT) must be positive.",
    external("Ensembles/QuantumModes",95,"QuantumModes.bose_mean"),
    external("Ensembles/QuantumModes",107,"QuantumModes.bose_variance")),
  entry("quantum","fermi",tex`m=(e^x+1)^{-1},\quad\mathrm{Var}(n)=m(1-m)`,
    "One spin-resolved orbital occupied by zero or one fermion. x = (ε−μ)/(kBT) can be any real number.",
    external("Ensembles/QuantumModes",131,"QuantumModes.fermi_mean"),
    external("Ensembles/QuantumModes",137,"QuantumModes.fermi_variance")),
  entry("radiation","frequency",tex`u_\nu=\frac{8\pi h\nu^3}{c^3(e^{h\nu/(k_BT)}-1)}`,
    "Positive frequency and temperature, zero chemical potential, vacuum energy omitted. Assumes two-polarisation continuum mode density per volume per Hz.",
    external("Ensembles/Photon",148,"Photon.planck_spectrum",true),
    external("Ensembles/QuantumModes",170,"QuantumModes.photon_energy")),
  entry("radiation","wavelength",tex`B_\lambda/B_{\lambda,\mathrm{RJ}}=x e^{-x}/(1-e^{-x})`,
    "Positive x = hc/(λkBT). Algebraic spectral factor given the common prefactor and Boltzmann weight.",
    local("Statistics",163,"Radiation.spectral_factor")),
  entry("phases","maxwell",tex`\int_l^g(P(v)-p)\,dv=0\iff F(l)+pl=F(g)+pg`,
    "Isothermal van der Waals fluid with b > 0 and g > l > b. Free energy and volume are per particle.",
    external("Thermodynamics/VanDerWaals",131,"VanDerWaals.maxwell_iff",true)),
  entry("phases","ratio",tex`\frac{l-b}{b}=\frac{r^2-1-2r\log r}{r[(r+1)\log r-2(r-1)]}`,
    "Positive a and b. The ratio r = (g−b)/(l−b) exceeds one on the coexistence curve. l and g denote liquid and vapour volumes per particle.",
    external("Thermodynamics/Coexistence",212,"VanDerWaals.coexist_iff_ratio")),
  entry("phases","coexistence",tex`\exists!\,(p,l,g)\ \mathrm{coexisting}\iff T<8a/(27b)`,
    "Positive attraction a and excluded volume b. T denotes positive thermal energy with k_B = 1. Distinct stable homogeneous volumes l < g with equal positive pressure and equal chemical potential.",
    external("Thermodynamics/Coexistence",329,"VanDerWaals.coexistence_iff_subcritical"),
    external("Thermodynamics/Coexistence",467,"VanDerWaals.coexistence_unique")),
]);

export function equationsFor(lab) {
  return equations.filter(e => e.lab === lab);
}
