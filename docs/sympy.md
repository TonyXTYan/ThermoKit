# SymPy references for ThermoKit

This page covers the gallery. For the separate batch calculations see
the [quantum and relativistic checks](quantum-gr.md#reproduce-the-checks)
and the [thermal field checks](thermal-fields.md#reproduction).

Run both checks from the repository root with Python, SymPy 1.14, mpmath
1.3 and Node.js available.

```sh
python3 oracle/symbolic.py
python3 oracle/models.py
```

[Symbolic checks](../oracle/symbolic.py) simplify 232 residuals to exact
zero. They load only the list of lab names from the JavaScript registry.
An unevaluated residual fails the check. Every registered lab must appear.

[Reference calculations](../oracle/sympy_models.py) evaluate 42 selections
of outputs across the same 26 labs. Stirling has seven calculations, temperature has three, and mixing and the first law have two. The
[fixture checker](../oracle/models.py) compares those results with the
[shared cases](../oracle/models.csv). Inputs are exact decimal strings.
Closed forms use SymPy expressions, rounded to 50 significant digits.
The four-stroke integral uses mpmath at 65 decimal digits. The engines that
run by themselves use 20, and their rows store 14 significant digits. For the
others the shared file stores 30 significant digits and suppresses residuals smaller than
10⁻⁴² in magnitude. These are calculation precisions. Input constants,
tabulated data and physical models have their own limits.

## What each check covers

Positive work leaves the gas or stream. Positive heat enters it.
Rejected heat in the engine summaries is a positive magnitude. Signed
Carnot heats retain their direction. Percentages in input rows are
divided by 100. Each row has seven input slots padded with zeros.

| ID | Model | Exact checks | Three reference outputs in order |
|---|---|---|---|
| 1 | Gas laws | 21 | Pressure, internal energy, compressibility factor |
| 2 | First law | 16 shared with 33 to 35 | Heat on each of the two ideal-gas routes, final change in internal energy |
| 3 | Carnot | 4 | Signed hot heat, signed cold heat, work |
| 4 | Otto and Diesel | 5 | Temperature after heat addition, work, efficiency |
| 5 | Four-stroke | 5 | Net work, rejected energy, residual gas temperature |
| 6 | Ideal Stirling | 37 shared with 14 and 28 to 32 | External heat input, work, efficiency |
| 7 | Brayton | 7 shared with 42 | Heat input, work, efficiency |
| 8 | Burner | 5 | Fuel mass, water mass, heat release |
| 9 | Ramjet | 7 shared with 41 | Exit Mach number, exit temperature, specific thrust |
| 10 | Staged combustion | 6 | Mass flow through turbines, preburner and main chamber heat release rates |
| 11 | Rankine | 5 | Boiler heat, net work, efficiency |
| 12 | Refrigeration | 5 | Evaporator heat, signed shaft work, cooling COP |
| 13 | Vortex tube | 6 | Cold and hot outlet temperatures, cooling per kilogram supplied |
| 14 | Gamma Stirling | Counted in 6 | Instantaneous pressure, specific volume, mass-weighted temperature |
| 15 | Temperature | 31 shared with 36 to 39 | Current temperatures of A and B, total entropy change (J/K) in 2D and 3D |
| 16 | Entropy and microstates | 3 | Split probability, combined entropy in kB, forward kBT/ε for A |
| 17 | Expansion and mixing | 24 shared with 27 | Equilibrium entropy gains in kB for vacuum, distinct gases and identical gases |
| 18 | Boltzmann distribution | 3 | Partition function, mean level index, heat capacity in kB |
| 19 | Brownian motion | 3 | Diffusivity (µm²/s), planar mean squared distance (µm²), RMS distance (µm) |
| 20 | Ising magnet | 3 | Flip cost in J units, Metropolis acceptance, bulk zero-field order |
| 21 | Quantum statistics | 6 | Bose–Einstein, Maxwell–Boltzmann and Fermi–Dirac mean occupancies |
| 22 | Blackbody radiation | 3 | Planck and Rayleigh–Jeans radiance in W/(m² sr µm), emitted flux (W/m²) |
| 23 | Liquid and vapour | 6 | Raw reduced pressures at a and b, integral of reduced pressure from a to b |
| 24 | Lattice gas | 10 | Conditional occupation, magnetic field h/J and bulk critical temperature kBTc/ε |
| 25 | Information and work | 2 | Excitation, information, work in kBT |
| 26 | Bose fluctuations | 2 | Thermal mean and variance of the ground count, fixed-energy variance |
| 27 | Discs and spheres in the mixing lab | Counted in 17 | Entropy added by disc volume in kB, second virial coefficient over squared or cubed diameter, bond energy per particle in kBT |
| 28 | Pancake Stirling | Counted in 6 | Pressure at one angle (kPa), work in a turn (mJ), efficiency |
| 29 | Two-syringe Stirling | Counted in 6 | Pressure at one angle (kPa), work in a turn (mJ), efficiency |
| 30 | Gamma Stirling that runs by itself | Counted in 6 | Energy of the wheel after two turns, work of the air, heat in (all mJ) |
| 31 | Pancake Stirling that runs by itself | Counted in 6 | The same |
| 32 | Two-syringe Stirling that runs by itself | Counted in 6 | The same |
| 33 | First law by hand | Counted in 2 | Heat, work and change in internal energy of a van der Waals gas whose insulated piston moves before heat enters at fixed size |
| 34 | First law, load at once | Counted in 2 | Last temperature, new load and work of an insulated van der Waals gas whose load changes at once |
| 35 | First law, leaking walls | Counted in 2 | Last temperature, heat and work of an ideal gas whose piston moves while its walls conduct to a room |
| 36 | Temperature in time | Counted in 15 | Temperatures of A and B after a time and the entropy made (J/K), for a link of given conductance |
| 37 | Bodies in contact | Counted in 15 | Energy (J/mol), heat capacity and entropy above 300 K (J/(mol K)) of a monatomic gas, nitrogen or copper |
| 38 | Two-state paramagnet | Counted in 15 | Energy (J/mol), heat capacity and entropy (J/(mol K)) from the partition function, above and below zero |
| 39 | Head-on hits | Counted in 15 | Mean heat (zJ), chance of backward heat and the factor for a packet of energy, from integrals over both Maxwell distributions |
| 40 | Same heat, every engine | 6 | Heat and work of a kilogram of air (kJ/kg) and efficiency of one engine of the race |
| 41 | Ramjet in flight | Counted in 9 | Thrust, drag and the share of the total pressure that the inlet keeps, with a nozzle that suits the flow |
| 42 | Running gas turbine | Counted in 7 | Pressure ratio of the compressor at any speed and flow, and the powers of compressor and turbine |

Model 25 computes information directly from the joint probabilities of state and
report. Model 26 enumerates sorted orbital indices with repetition. The
[finite models](stat-distributions.md#information-and-work) use dimensionless
energies and count particles individually in the plotted occupation numbers.

Model 24 uses energy units of ε. Temperatures in the gas and piston labs are in K. The gas and piston labs (1–5) use J and kPa·L,
or N/m times m² for two-dimensional gas. Air cycles use specific energies
in kJ/kg, pressure in kPa and specific volume in m³/kg. The burner uses
kg and kJ per kg of dry inlet air. Matched-pressure specific thrust has
units of m/s. Rocket flows are in kg/s and heat rates in MW. Vortex
pressure is the ratio of absolute supply pressure to the 1 bar outlet.
Crank angles are input in degrees. Efficiencies, COP and Mach number are
dimensionless.

## Assumptions and derivations

**Gas laws and the first law.** Use a fixed amount of single-phase gas,
a positive absolute temperature and size greater than the excluded size.
The internal energy and entropy generate Helmholtz free energy. Its
partial derivatives must recover the pressure and entropy. The script
checks this for ideal, van der Waals and truncated virial gases. It also
differentiates the isothermal work and checks the zero-heat adiabatic
equation for each gas. The route difference is the signed area of the
pressure–volume rectangle for any single-valued internal energy at the
corners. Only ideal-gas routes are in the shared numerical cases.

**Speeds and the spectrum.** Canonical particles have independent
Gaussian velocity components with variance $RT/M$ for molar mass
$M$. Integrating the radial density in two and three dimensions
checks normalisation, mean speed and equipartition. The logarithmic
derivative changes sign at $v=\sqrt{d-1}\sqrt{RT/M}$. The separate
blackbody check differentiates the Planck spectrum per unit wavelength.
It does not model the light emitted by the simulated gas or check the
illustrative colour mapping.

**Temperature by hand and by chance.** A torch or dry ice keeps its temperature, so its heat is the
limit of two bodies in contact when the heat capacity of one has no end. A packet of energy
multiplies the arrangements of a large gas by $(1+\varepsilon/U)^{3N/2}$, which tends to
$e^{\varepsilon/k_{\mathrm B}T}$. The motion of one atom in a plane has an exponential energy with the mean
$k_{\mathrm B}T$. The heat of a head-on hit is exponential both ways, with means $p$ and $q$ that satisfy
$1/q-1/p=1/k_{\mathrm B}T_B-1/k_{\mathrm B}T_A$. For spins, $1/T=\partial S/\partial U$ changes its sign when a share
$p$ of turned ones becomes $1-p$.

**Temperature.** Each rigid cell holds a fixed amount of monatomic
ideal gas with heat capacity $C=dnR/2$. Both gases share dimension
$d=2$ or $3$. At fixed area or volume and fixed amount,
$S-S_0=C\log(U/U_0)$ gives $\partial S/\partial U=1/T$.
If heat $Q$ passes from A to B, the total entropy has slope
$1/T_B-1/T_A$ with respect to $Q$. Its second derivative is
$-1/(C_A T_A^2)-1/(C_B T_B^2)$, so equal temperatures give the unique
maximum. The exact checks factor the entropy gain per unit of progress
into a non-negative expression containing the squared initial temperature
gap. Changing from 3D to 2D at the same fraction of equilibration leaves
the temperatures unchanged and multiplies the heat transferred and entropy
gain by $2/3$. The reference calculation solves for both temperatures using energy
conservation and the remaining fraction of the gap, then integrates
$C\,dT/T$ for each cell between its initial and current states.

**Reservoirs.** For fixed bath temperatures $H>C>0$, the entropy balance
of a cyclic engine gives
$W=Q_{\mathrm{in}}(1-C/H)-C S_{\mathrm{gen}}$.
The second-law bound assumes non-negative entropy production. SymPy
checks the algebra of the work deficit, reversibility and reversed-cycle
COPs. It does not prove the second law. The numerical Carnot cases use
ideal-gas corner volumes and both directions of travel.

**Piston engines.** Constant heat capacities and an isentropic compression
temperature ratio give the air-standard Otto and Diesel rejection
fractions. A separate identity checks the flywheel torque balance at
non-zero angular speed. In the four-stroke model, a prescribed sinusoidal
burn profile drives the closed-cylinder equation with integrating factor
$(V/V_{\mathrm{BDC}})^{\gamma-1}$. Quadrature in crank radians weights
each heat increment by that factor. It splits at top dead centre when
the burn straddles it. The adiabatic blowdown relation fixes the periodic
residual after mixing with fresh gas. Combustion chemistry and measured
ignition timing lie outside this model.

**Stirling.** The ideal regenerative model uses two isotherms and two
isochores. Unrecovered heat raises entropy production by
$(1-\epsilon)c_v(H-C)^2/(HC)$. For the gamma mechanism, two
isothermal spaces share pressure $P$. With specific volumes $v_h$
and $v_c$, $P(v_h/H+v_c/C)=R$. Differentiation gives
$P\,d(v_h+v_c)=(1-C/H)P\,dv_h-RC\,d\log P$. The last term
integrates to zero around a closed path. This checks the perfect
regeneration limit without requiring sinusoidal volume changes.
The numerical gamma cases check the two slider positions through their
effect on pressure, volume and temperature at a given angle. They do
not integrate a whole gamma cycle.

The pancake and two-syringe cases do integrate a whole turn. They rebuild
the hot and cold volumes from the dimensions of each drawing and set the
charge so that the mean pressure is 101.325 kPa. Equal steps in angle
integrate these smooth periodic functions at 70 decimal digits, and
doubling the steps must change nothing at 10⁻⁴⁵. Root finding locates the
two angles where the air turns back through the regenerator. With full
recovery the efficiency comes out as $1-C/H$. The symbolic checks show that
a displacer leaves the total volume alone, that the volume of two equal
cranks is symmetrical about the angle midway between them, and that the steady
pressure of the room does no net work in a turn.

**Stirling engines that run by themselves.** The four cases in which the first wall is the colder one check that the lab exchanges both spaces correctly, as the reference gives nothing another name. Each space has one temperature and
trades heat with its wall at $hA(T_{\mathrm{wall}}-T)$. It holds the energy
$PV/(\gamma-1)$, so its first law gives $P'$. Both spaces have the same $P'$, and
this fixes the flow between them. The checks put that flow back into both first
laws. They integrate the heat equation of a regenerator with a straight profile
against $1$ and $2x-1$, for both directions of the flow, and add up the energy of
the air and the regenerator. Without heat the pressure follows
$PV^{\gamma}$, and with perfect heat transfer the flow is that of the ideal engine.
The generator gives a share $s(1-s)$ of its grip, at most a quarter.

[The reference](../oracle/driven_engine.py) follows the energies and masses of both
spaces, the two ends of the regenerator and the speed for two turns. Where the
flow or the leak turns back, the rates are continuous but have a kink. The solver
keeps to one branch of the equations, which is smooth, until it finds that angle,
and starts again on the other branch. Seven rounds of midpoint steps, extrapolated
to order 14, take each step. The change in the last round estimates the error,
and the sum of these must stay below $10^{-11}$ of the result. Halving the steps
changes these rows by at most $10^{-15}$. The engine has to stay above
1.2 rad/s, where the lab counts it as stopped.

**Turbine and propulsion.** The Brayton checks cover net shaft work,
the ideal efficiency limit and the temperature ratios inside the entropy
changes of adiabatic machines. With efficiencies between zero and one
and a compression ratio above one, these ratios are at least one.
The burner assumes complete lean or stoichiometric combustion and water
vapour at exhaust. Its molar masses and formation enthalpies follow
[the burner model](../js/brayton.js). The gas turbine uses constant
specific heat air. The ramjet has matched outlet pressure and negligible
fuel mass. Its reference derives exit speed from stagnation enthalpy.
The rocket uses rounded stoichiometric masses for methane and oxygen.
Each preburner consumes a matched fraction of feed when crossfeed is
below one half. Mass and chemical heat balances exclude turbopump losses
and nozzle performance.

**Lost work.** A step that makes entropy loses that entropy times the
temperature outside. In each account the losses and what comes out must add up
to what goes in. The checks leave every enthalpy and entropy free, so they hold
for air, water and R134a alike.

**Real fluids.** Saturated phases have equal specific Gibbs energy.
This gives the wet-mixture identities from latent enthalpy and entropy.
The pump correction integrates a linearised liquid specific volume at
constant entropy. Rankine and refrigeration references take corner
enthalpies as inputs. They cover heat, work and efficiency or COP, with
an isenthalpic throttle. Precision of an enthalpy balance does not
establish property accuracy. See [the direct fluid comparisons](../tests/fluids.test.mjs)
and [the table generator](../oracle/fluids.py).

**Vortex tube.** The steady, adiabatic separator assumes a prescribed
temperature gap. Its two outlet enthalpy streams balance and the
cooling is maximal at an equal mass split for a fixed positive gap.
With $0\le\epsilon,f\le1$ and pressure ratio at least one, both
outlet temperatures are at least the isentropic reference temperature
$T_s$. Entropy generation is then the weighted mean of
$c_p\log(T_{\mathrm{outlet}}/T_s)$, which is non-negative. The checks
establish the factorisation and the lower-bound expression. They do
not predict a turbulent flow field or an empirical separation.

## Statistical mechanics

**Sharing energy.** Two identical Einstein solids with $n$ oscillators each
share $q$ quanta in the microcanonical ensemble. In
$(1-yx)^{-n}(1-x)^{-n}$, the coefficient of $x^q y^a$ counts the states
where A holds $a$ quanta. Differentiating twice in $y$ at $y=1$ gives the
sum of $a(a-1)$ over these states. Dividing by the total multiplicity and
using $\langle a\rangle=q/2$ gives
$\mathrm{Var}(a)=q(q+2n)/[4(2n+1)]$ for $q\ge2$.

**Mixing and diffusion.** If a fraction $y$ of one species occupies
volume fraction $x$, the entropy deficit per particle in units of $k_B$
is $y\ln(y/x)+(1-y)\ln[(1-y)/(1-x)]$. For $0<x,y<1$ its slope in $y$
vanishes at $y=x$, with curvature $1/[x(1-x)]$. For a diffusing tracer
observed in two dimensions, integrating the radial Gaussian gives
$\langle r^2\rangle=4Dt$ and $\mathrm{Var}(r^2)=(4Dt)^2$ at time $t>0$.

**Hard discs and a square well.** For discs at area fraction $\eta$ the
checks differentiate $f=\tfrac98\eta/(1-\eta)-\tfrac78\ln(1-\eta)$ to recover
$(Z-1)/\eta$ with $Z=(1+\eta^2/8)/(1-\eta)^2$. They integrate the Mayer
function of the well over the plane for $B_2$, compare $f/\eta$ at zero density
with $nB_2/\eta$, and differentiate $B_2$ for the bond energy. Disc volume cancels when
two gases mix at one density. The reference values come from separate
integrals of the pressure and the Mayer function. For spheres the same checks use $f=\eta(4-3\eta)/(1-\eta)^2$ and
$Z=(1+\eta+\eta^2-\eta^3)/(1-\eta)^3$. $Z$ itself is an accurate
approximation in both, and the bond energy is the leading term at low density.

**Level and orbital populations.** The canonical six-level calculation
uses the probability of each individual state in the Gibbs entropy.
The $g$ states of the first excited level share that level's probability
equally. For a single grand-canonical orbital at $z=\exp[(\mu-E)/(k_BT)]$
with $0<z<1$, the probability generating function is $G(y)=Z(zy)/Z(z)$.
Its first two derivatives at one give the mean $m$ and the second
factorial moment. The number variances are $m(1+m)$ for bosons, $m$
for classical particles and $m(1-m)$ for fermions.

**Thermal radiation.** With $x=hc/(\lambda k_BT)$, the wavelength
integral contains $x^3/(\exp x-1)$. Expanding the denominator's reciprocal
as a sum of positive exponentials permits integration term by term.
The resulting sum $\sum_{n\ge1}6/n^4=\pi^4/15$ fixes the dimensionless
factor in the Stefan–Boltzmann law.

**Liquid and vapour.** In the [Maxwell construction](matter.md), write
$3v_l-1=r/y$ and $3v_g-1=ry$ with $r>0$ and $y=\exp u>1$. Solving the
common-pressure equation recovers the reduced temperature and saturation
pressure. Substitution into the area integral leaves
$u(1+r\cosh u)=(r+\cosh u)\sinh u$. This checks the algebra of the
parametrisation. The JavaScript tests check the numerical root finder.

**Spin and density fluctuations.** With four fixed neighbours, the two
spin weights give $t\,\partial\langle s\rangle/\partial H=1-\langle s\rangle^2$
where $t=k_BT/J$ and $H=h/J$. For the
[lattice gas](lattice.md) use $\tau=k_BT/\varepsilon$ and
$\nu=\mu/\varepsilon$. The script counts all 65,536 configurations
on a periodic $4\times4$ square, smaller than the interactive grids.
At $\tau=1/\ln 4$ a configuration with $N$ particles and $B$ occupied
bonds has weight $4^{B-2N}z^N$, where $z=\exp[(\nu+2)/\tau]$.
The exact density moments satisfy
$z\,d\langle\rho\rangle/dz=16\,\mathrm{Var}(\rho)$ for $\rho=N/16$.
At $z=1$ the mean is $1/2$ and the variance is $2947402817/24001207553$.
A separate [row transfer matrix](../wolfram/README.md#batch-checks)
gives the same pair of values.

For a vertical slab filling half the columns of an even square of side
$L$, the horizontal and vertical pair counts at $0\le r\le L/2$ are
$L(L/2-r)$ and $L^2/2$. The normalised axial correlation is $1-2r/L$,
so linear interpolation gives the first $1/e$ crossing at
$L(1-e^{-1})/2$ sites. This describes a prepared snapshot. The density
spread in a short run also depends on relaxation and correlations between
sweeps, even when the equilibrium variance is known exactly.
