# Osmosis and reverse osmosis (backend reference)

Refs [#37](https://github.com/TonyXTYan/ThermoKit/issues/37), related
[#36](https://github.com/TonyXTYan/ThermoKit/issues/36).
This first backend slice is a virtual educational model, not a water
treatment or biological membrane prediction. There is no live lab,
production UI, or Pages deployment. General nonideal activity, selective
solute leakage, solvent compressibility, phase changes, and stochastic
molecular motion are not included. It shares the equal-temperature
chemical-potential direction contract from [#46](https://github.com/TonyXTYan/ThermoKit/pull/46),
without an unmerged import or duplicate regular-solution derivation.

## Physical variables, signs and limits

The two columns hold incompressible liquid. Both have the same temperature T.
Solute cannot cross the membrane; each solute amount n_i and effective
van 't Hoff factor i_i is fixed. A signed transfer q in litres moves solvent
from left to right:

    V_L = V_L0 - q, V_R = V_R0 + q
    C_i = i_i n_i/V_i (effective osmoles per L)
    pi_i = R T C_i  (kPa)
    h_i = V_i/(1000 A_i) (m)
    P_i = P_i,external + rho g h_i/1000 (kPa)
    D = (P_L-P_R) - (pi_L-pi_R)
    mu_L - mu_R ≈ Vbar_w D (J/mol)
    dq/dt = permeability D (L/s)

Use R=8.31446261815324 kPa·L/(mol·K); 1 kPa·L=1 J. The pressure
values are nonnegative applied pressure relative to a common reference.
Area is in m², density in kg/m³, gravity in m/s², and solvent molar
volume is in L/mol. Permeability is an already area-integrated
hydraulic conductance L/(s·kPa), not a microscopic material constant.
Positive D drives solvent left→right (toward higher effective solute
concentration at equal applied/hydrostatic pressure); enough opposing
pressure reverses it. Equal concentration means equal osmolarity, not
necessarily equal molecular solute concentration. The fixed van 't Hoff
factor is an idealized independent-particle count; it does not solve
electrolyte activity or dissociation chemistry. Saturation and transport
coefficients for actual membranes are beyond this model.

Inputs: each initial volume 1e-6..1e6 L (a transferred compartment may
reach up to the conserved total 2e6 L), T 250..400 K, solute 0 or
1e-30..1e6 mol, factor 1..10, area 1e-6..1e6 m², density 100..2000,
gravity 0 or 1e-30..30, applied pressure 0 or 1e-30..1e6 kPa,
permeability 0 or 1e-30..1e3 L/(s·kPa), solvent molar volume .001.. .1
L/mol. Integration dt is 0 or 1e-30..1e6 s. Temperature/range
bounds are numerical and educational; they do not guarantee water is in
the liquid phase at every selected pressure and temperature. Each
compartment must remain at least 1e-6 L and effective solute concentration
must remain ≤1 osmole/L. The upper concentration limit is a model
guard, not a claim of quantitative accuracy for all real solutions.
For water (about 55.5 mol/L), 1 osmole/L is already a ~1.8% solute
particle fraction. This is a dilute approximation. Domain bounds are
moved a few ulps inward to avoid rounding a transfer outside the limit.
A state initialized at a limit may not move further outward.

## Runtime interface

JS `js/osmotic-membrane.js` and Rust `osmotic_membrane` expose these
renderer-independent functions (Rust translates names to snake_case):

- `diluteOsmoticPressure({concentration,temperature,vanTHoff})`;
  concentration is solute mol/L and factor defaults to 1.
- `osmoticState(config,transfer)`: both liquid volumes, conserved
  solute amounts, effective osmolarity, pressure components, height,
  driving pressure, solvent chemical-potential difference and volume flux.
  Transfer is measured from the original configuration; do not replace
  the initial volumes with the latest state when stepping.
- `osmoticEquilibrium(config)`: numerical sign bracket for the unique
  interior root if the driving law is strictly decreasing; neutral
  all-transfers equilibrium if no restoring force and no applied
  difference, or domain-limited/no interior root. `balance-tolerance`
  and `bracket-resolution` are numerical approximations, not a
  mathematical interval-certified exact balance.
- `advanceOsmosis(config,transfer,dt)`: one bounded implicit backward
  Euler step. A result with status `advanced` includes the new transfer,
  state, elapsed time, volume change, implicit residual and free-energy
  change. `domain-limit` or `step-unresolved` returns the unchanged
  state with **zero elapsed time**. A caller may reduce dt, or stop;
  do not silently clamp or advance through the validity limit.
  `no-transport` (zero dt/conductance) and `balanced-stored` preserve
  state and advance the declared time. `balance-unresolved` preserves
  state with zero elapsed time.
- `osmoticFreeEnergyChange(config,from,to)`: mechanical + dilute
  solute free energy, J, relative between transfers, or null/None when
  the sign/scale is not numerically reliable.

Config names: leftVolume/rightVolume are required JS initial litres;
leftSolute/rightSolute default 0 mol; leftVanTHoff/rightVanTHoff default 1;
temperature 298.15; leftArea/rightArea .01; density1000; gravity9.80665;
leftExternalPressure/rightExternalPressure101.325; permeability .001;
solventMolarVolume .01801528. Rust provides a matching typed default
configuration with 1 L in each compartment. All arguments validated
before stepping. No arbitrary object evaluation.

Stored-product error-free expansions retain exactly proportional
concentration differences, including solute factor residuals, and
reduce hydrostatic cancellation. Near pressure/osmotic cancellation,
the driving pressure, delta chemical potential and flux return null
(None) instead of claiming a reliable direction. `rawDrivingPressure`
and `drivingErrorScale` are diagnostic numeric estimate/guard, not
certified outward interval bounds. `balanced-stored` means the
computed resolved stored-input difference is zero; not experimental
proof of exact physical equilibrium. Tiny unresolved transfers fail
closed rather than silently changing only one chamber.

## Equilibrium, implicit integration and energy

For fixed coefficients let k_L=ρg/(10^6 A_L), k_R=ρg/(10^6 A_R).
The exact derivative for valid volumes is

    D'(q) = -(k_L+k_R+RT (i_L n_L/V_L² + i_R n_R/V_R²))

It is negative if any restoring term is positive; this gives at most
one interior balance. The implicit residual

    f(q1) = q1-q0-dt permeability D(q1)

is strictly increasing for positive dt/conductance. Bisection is
bounded to 128 iterations; the sign bracket stays inside the valid
domain. A rejected step reports no elapsed time, not a fabricated
boundary trajectory. An accepted step checks residual, approximate
representability, no resolved direction reversal, and nonpositive
resolved energy difference. The relative residual cutoff is 1e-8
of the step/flux scale, in addition to the numerical tolerance
(estimated arithmetic and transfer-coordinate precision). The actual
output volume sum agrees to floating-point precision; solute inventories
are unchanged. Near balance or beneath representable displacement the
algorithm may reject instead of inventing a flux. This is first-order
backward Euler, not a high-order or globally certified ODE solver.

The effective thermodynamic free energy at fixed T is (constants omitted)

    Phi(q) = -DeltaP_external q
           + (k_L V_L²+k_R V_R²)/2
           - RT (i_L n_L log V_L+i_R n_R log V_R)

Positive solvent molar volume scales the pressure imbalance into the
solvent chemical-potential difference. The ideal dilute solute's
volume-dependent partition weight is proportional to V^(i N_solute)
for independent effective particles at fixed T (the other factors are
held fixed), yielding the displayed -RT i n log(V) term. This is not
a microscopic partition function of water. dPhi/dq=-D is derived
symbolically and the transport law gives nonpositive dPhi/dt. The
hydrostatic energy and log-volume terms are evaluated relative to
the initial transfer (log1p for tiny changes); the implementation
preserves small changes even when rendered volumes round to the same
number. Cancellation may return null rather than a false sign. No
proof of finite precision rounding or physical material behavior is
claimed.

## Validation

- 97 independent 100-digit mpmath fixtures (72 states including 64
  deterministic varied cases, 5 equilibria, 20 implicit steps), three
  exact SymPy derivations, independent Julia 384-bit fixtures.
- JS and Rust tests include analytic hydro-only equilibrium and
  first-order backward-Euler convergence, no-gravity pure-solvent
  transport with a quadratic analytic implicit update, fixed solute,
  volume conservation, pressure reversal, invalid/dilute/domain limits,
  near-balance rejection, tiny signed energy changes and exactly
  proportional full-mantissa concentrations.
- Exact Lean algorithms and characteristics establish volume conservation,
  van 't Hoff factor scaling, swap symmetry, secant identity, physical
  nonnegative stiffness, monotone driving/strictly increasing implicit
  residual, exact flux dissipation, bisection sign preservation/nesting/
  halving, and linear hydro-only step/error identity. The pinned
  `physlib_StatisticalMechanics` chemical potential framework is
  complementary (not a membrane solver). No general liquid or numerical
  interval theorem is claimed.
- Wolfram symbolic source optional/unrun; actual symbolic evidence is
  SymPy. These few bounded scalar operations do not justify GPU/SIMD
  implementation or benchmark claims.

Run from repository root:

    node --test tests/osmotic-membrane.test.mjs
    cargo test --manifest-path rust/Cargo.toml --test osmotic_membrane
    python3 oracle/osmotic_membrane.py
    julia --startup-file=no oracle/osmotic_membrane.jl
    (cd lean && lake build && lake env lean Check.lean)
    wolframscript -file oracle/osmotic_membrane.wl # optional, unrun
