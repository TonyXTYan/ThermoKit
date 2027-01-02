# ThermoKit in Lean

The [Lake package](../lean/) contains 163 machine-checked theorems. It uses
Lean 4.36.0 and its standard library. It has no external packages or
submodules. The experiments still run entirely offline without Lean.

This package covers the gallery. The [quantum and relativistic](quantum-gr.md#what-each-comparison-covers)
and [thermal field](thermal-fields.md#what-is-proved-and-what-is-computed)
calculations use separate Lean libraries. Each guide gives the tested
revisions and the hypotheses of the results it uses.

## Reproduce the checks

From the project root, with Lean available through elan or the matching
toolchain on PATH, run the following commands. The last step also uses
Node.js 22.7 or newer to inspect the JavaScript registry.

```sh
cd lean
lake build
lake env lean Check.lean
```

The [audit](../lean/Check.lean) compares the lab keys, the [Joule Box](joule-box.md) included, with the theorem
namespaces, requires a theorem in each and inspects the dependencies of
every public ThermoKit theorem. It rejects extra axioms, including any
admitted proof. The allowed Lean foundations are propositional
extensionality, classical choice and quotient soundness.

## Scope

Each result is an implication from stated assumptions in exact arithmetic.
The proofs use natural numbers for lattice indices and integer thresholds,
and abstract fields for thermodynamic quantities. The field proofs assume
characteristic zero where needed for division by positive integers and an
ordered field for inequalities. Exact rationals are one instance. No
floating-point tolerance enters the proofs.

The [common foundations](../lean/ThermoKit/Core.lean) cover composition
of energy balances, a closed cycle and the relation of useful work to
Helmholtz and Gibbs energy at fixed temperature and pressure. Heat enters
the system, work leaves it and net transported enthalpy is positive on
inflow. A closed charge uses zero transport. All energies in an equation
have the same units and basis.

The second law enters as an assumption about the entropy of two reservoirs.
For an engine receiving heat $Q_h>0$ and discharging $Q_c$, the
hypothesis $Q_c/T_c-Q_h/T_h\ge0$ and the cyclic energy balance imply
$W/Q_h\le1-T_c/T_h$. The formal bound only needs positive temperatures and positive heat input.
For the heat engine $T_h>T_c>0$ and both heats denote magnitudes. The reversible result uses equal and opposite entropy transfers.

| Lab | Theorem namespace | Count | Selected conclusions |
|---|---|---:|---|
| Gas laws | [Gas](../lean/ThermoKit/Gas.lean) | 9 | Pressure times volume or area, van der Waals form, exact virial remainder, internal energy differences, adiabatic entropy cancellation |
| Temperature | Temperature in [Gas](../lean/ThermoKit/Gas.lean) and [Contact](../lean/ThermoKit/Contact.lean) | 16 | Equilibrium temperature and signed heat, dimensional scaling, mean kinetic energy, remaining temperature gap, stationary point and non-negative entropy slope along the transfer. In time: the rate at which the gap closes, the entropy that a link makes, the temperature shared with a thermometer, the zeroth law for a flow, what a head-on collision passes on, why heat in one hit is rarer backwards, that dry ice never cools a body below itself, and that heat to or from spins only makes entropy |
| First law | [FirstLaw](../lean/ThermoKit/Gas.lean) | 8 | For any internal energy state function the difference in heat between the two routes is the signed area between them. Any two routes with the same ends differ as much in heat as in work. An insulated push and then heat at fixed size give ΔU = Q − W. Back at the first state the net heat is the net work. The last temperature when the load changes at once, and a colder gas when the same change takes two steps. The energy balance of a stroke between leaking walls, and how the gap to the room shrinks at rest |
| Carnot | [Carnot](../lean/ThermoKit/Core.lean) | 4 | Reversible efficiency, work, reversed coefficients of performance and the two-reservoir bound |
| Otto and Diesel | [AirStandard](../lean/ThermoKit/Pistons.lean) | 3 | Otto efficiency, Diesel heat rejection and recovery of wheel energy over one revolution |
| Same heat, every engine | [Race](../lean/ThermoKit/Thermal.lean) | 2 | Entropy made as the distance between the work and the Carnot limit, and the limit as the point where compression alone reaches the hot temperature |
| Four-stroke | [FourStroke](../lean/ThermoKit/Pistons.lean) | 4 | Integrating factor cancellation, periodic residual mixing, intake work and cycle energy |
| Stirling | [Stirling](../lean/ThermoKit/Pistons.lean) | 28 | The energy of a kick, the approach of a pad or a bulb to a temperature in any steps, the rates of enthalpy, Helmholtz and Gibbs energy, where the heat of a turn goes and the entropy that friction makes, the scale of the glare, and the engine turned backwards. Rod length, gamma mass and temperature, storage inventory, ideal work and entropy production, total volume with a displacer or with two equal cranks, charge and work against the room, and the Carnot share of the hot expansion with perfect recovery. For an engine that runs by itself, the flow and its direction from one pressure rate, the energy of air and regenerator, the steady wheel and the generator's largest share |
| Brayton | [Brayton](../lean/ThermoKit/Propulsion.lean) | 4 | Net shaft work, ideal efficiency, lost work and the best flow of a running compressor |
| Burner | [Burner](../lean/ThermoKit/Propulsion.lean) | 2 | Complete combustion of a generic hydrocarbon or hydrogen with excess air, product mass per kg of air |
| Ramjet | [Ramjet](../lean/ThermoKit/Propulsion.lean) | 5 | Stagnation energy, heat transfer, the pressure that heating costs, the exhaust speed of level flight and equal squared speeds in a matched lossless cold engine |
| Staged combustion | [Rocket](../lean/ThermoKit/Propulsion.lean) | 2 | Mass conservation and main chamber power for all three model routing choices |
| Rankine | [Rankine](../lean/ThermoKit/Thermal.lean) | 3 | Linear-volume pump work, energy balance and efficiency with turbine losses |
| Refrigeration | [Refrigeration](../lean/ThermoKit/Thermal.lean) | 4 | Isenthalpic valve balance, heating and cooling performance, compressor efficiency scaling, lost work |
| Vortex tube | [Vortex](../lean/ThermoKit/Thermal.lean) | 3 | Enthalpy balance, outlet transfers and maximum cooling at a 50% split for a fixed temperature gap |
| Entropy and microstates | [Entropy](../lean/ThermoKit/Statistics.lean) | 2 | Multiplicity and neighbouring energy splits |
| Expansion and mixing | Mixing in [Statistics](../lean/ThermoKit/Statistics.lean), [Discs](../lean/ThermoKit/Discs.lean) and [Motion](../lean/ThermoKit/Motion.lean) | 18 | Species contributions, identical-gas cancellation, momentum and energy when two discs or spheres meet, energy at the edge of a well, the pressure integrand of hard discs and spheres and its cancellation between two gases, the variance of the number on the left, contact values behind the collision rate, the walls’ limit of the mean square distance and the rates and times of returns |
| Boltzmann distribution | [Boltzmann](../lean/ThermoKit/Statistics.lean) | 2 | Six-level normalisation and variance of a mixture |
| Brownian motion | [Brownian](../lean/ThermoKit/Statistics.lean) | 3 | Projected mean square increment, spread after any number of steps and Stokes scaling |
| Ising magnet | [Ising](../lean/ThermoKit/Statistics.lean) | 2 | Local spin reversal and detailed balance |
| Lattice gas | [Lattice](../lean/ThermoKit/Statistics.lean) | 9 | Ising mapping, particle–hole transformation, local detailed balance, threshold rounding, checkerboard updates and spatial correlations |
| Information and work | [Feedback](../lean/ThermoKit/Finite.lean) | 2 | Work from the noisy swap and its balance given the Gibbs identities |
| Bose fluctuations | [Bosons](../lean/ThermoKit/Finite.lean) | 2 | Weight cancellation within one shell and the variance of a mixture |
| Quantum statistics | [Quantum](../lean/ThermoKit/Statistics.lean) | 3 | Classical corrections, Bose tail probability and the first moment omitted at any cut-off |
| Blackbody radiation | [Radiation](../lean/ThermoKit/Statistics.lean) | 2 | Planck factor, peak wavelength and total flux scaling |
| Liquid and vapour | [Phases](../lean/ThermoKit/Statistics.lean) | 4 | Critical isotherm, equivalence of equal areas and equal Gibbs energies, coexistence pressures and the lever rule |
| Joule Box | [JouleBox](../lean/ThermoKit/JouleBox.lean) | 11 | Heat between two squares keeps the energy, never passes equal temperatures and never lowers the entropy; transport keeps the mass and leaves nothing negative; one energy has one temperature; atoms balance in all fires |

Three further [Fluid](../lean/ThermoKit/Thermal.lean) theorems shared by
the water and refrigerant cycles establish exact reproduction of a cubic
by the uniform-grid Lagrange interpolator, the saturation entropy jump and constant
specific Gibbs energy across a wet mixture. Together with the three common
foundations, these account for the six shared theorems outside the table.

### Thermal contact

Two sealed, rigid samples exchange heat only with each other. For constant
positive heat capacities $C_A,C_B$, the two energy balances give a common
temperature weighted by those capacities. The heat $Q_{\mathrm{eq}}$ from A to B at
equilibrium has the sign of the initial temperature difference. Transferring
a fraction $f$ leaves the fraction $1-f$ of that difference.

For a monatomic ideal gas with $d$ translational degrees of freedom,
$C_i=d n_i R/2$. The proof cancels the common molar factor $dR/2$ in
the equilibrium temperature. At the same starting temperatures and
amounts the signed heat is proportional to that factor. In 2D it is
two thirds of the heat in 3D. Assuming the mean-square speed law
$\langle v^2\rangle=d k_B T/m$ and $N k_B=nR$, the kinetic energy
proof recovers $d k_B T/2$ per atom and $d n R T/2$ for the sample.

Each entropy slope is $1/T$ at fixed particle count and fixed area (2D)
or volume (3D). The total slope per joule transferred from A to B
is $1/T_B-1/T_A$. It vanishes
exactly when the temperatures agree. The proof shows that the slope per
unit progress $Q_{\mathrm{eq}}(1/T_B-1/T_A)$ is non-negative for $0\le f\le1$ and
positive absolute temperatures, in either direction of heat flow. This
last result is algebraic. The [Wolfram check](../wolfram/Check.wls)
differentiates the logarithmic entropy function separately.

In time, a link with conductance $G$ carries $G(T_A-T_B)$. The energy balances give
$\frac{d}{dt}(T_A-T_B)=-G\frac{C_A+C_B}{C_AC_B}(T_A-T_B)$ for constant heat capacities, and the
entropy made in a second, $G(T_A-T_B)(1/T_B-1/T_A)$, is never negative. Lean takes the two
rates as given by the balances. That their solution is an exponential is checked in SymPy and
the Wolfram Language, not here.

For atoms, a head-on collision between masses $m$ and $w$ passes on
$\frac{4mw}{(m+w)^2}(K_1-K_2)$ plus a term in the product of the two velocities. Where that
product averages to zero, no energy passes on average exactly when the mean kinetic energies
are equal. The theorem takes that average as a hypothesis. It says nothing about the wall of
atoms in the lab, whose two gases are compared in [a test](../tests/heat-flow.test.mjs).

### Lattice gas

An even periodic square has opposite checkerboard colours at both ends
of every nearest-neighbour bond, including bonds across the boundary.
This is the reason a pass can update one colour in place.

For a site with fixed neighbours, let $a,b$ be its empty and occupied
weights. An ideal heat bath fills the site with probability $p=b/(a+b)$.
The two local probability currents then agree. The
[simulation](../js/lattice.js) rounds the fill probability to a threshold
for a [31-bit draw](../js/lattice-kernel.js). For non-negative integer
weights with $a+b>0$ and $M=2^{31}$, the exact rounding rule gives

$$
c=\lfloor Mp+1/2\rfloor,\qquad
-2^{-32}<\frac{c}{M}-p
=\frac{a c-b(M-c)}{(a+b)M}\le 2^{-32}.
$$

The middle expression is the difference between the two normalised
currents for a uniform draw. This bound isolates rounding of a rational
input. It excludes the error in evaluating the exponential, any bias in
the random draws and the effects of many sweeps.

The Range plot uses the occupied fraction $\rho$ and the mean product
$A$ of pairs of occupations at a given separation. For $0<\rho<1$,
the non-negative pair frequencies imply
$-1\le (A-\rho^2)/(\rho(1-\rho))\le 1$. Mapping occupations to spins
leaves that ratio unchanged. If two consecutive samples bracket $1/e$
on a downward crossing, the linearly interpolated estimate lies between
the two separations and attains the target on the line segment.

## What remains outside the proofs

The inputs include physical laws, state equations and component models.
For example, the four-stroke proof assumes the derivative of the compression
factor, and the Stirling proof assumes the axial rod projection. The results for an
engine that runs by itself assume the first law of each space and a straight
temperature profile in the regenerator. The proofs
do not derive those assumptions from molecular dynamics or analyse the
numerical quadrature. The vortex optimum depends on a prescribed temperature
gap independent of the split. The interpolation proof gives no error bound
on actual fluid properties and does not cover the nonuniform superheat grid.

These statements establish exact relations between model quantities.
They do not verify executable source, property data, browser behaviour,
mechanical clearances or real engine performance. See the
[verification inventory](verification.md) for separate implementation tests.
