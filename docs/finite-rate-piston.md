# Finite-rate prescribed ideal piston (backend reference)

Refs [#26](https://github.com/TonyXTYan/ThermoKit/issues/26). This first
backend slice is reusable groundwork for future piston/Stirling experiments,
not an engine cycle, a rendered lab or a production release. The existing
ideal gas/first-law presets are not modified. No unmerged source dependencies.
Finite wall heat capacity, linear-displacement or force-driven piston,
internal acoustic/flow dynamics, friction, real-gas effects and non-equilibrium
compression remain distinct model extensions.

## Model and units

A fixed internally equilibrated monatomic ideal gas has amount n (mol),
temperature T (K), size V (L in 3D, area in m² in 2D), and
constant heat capacity C = (d/2)nR, d=2 or 3.
Pressure is kPa in 3D (force per length in N/m in 2D). The product PV is
joules in either convention. The user prescribes a continuously changing
size, not a mass/force-controlled piston trajectory:

    V(t) = V0 exp(lambda t), lambda = log(V1/V0)/duration
    U = C T, P V = n R T
    dU/dt = K_wall (T_ambient-T) - P dV/dt

K_wall is effective wall thermal conductance in W/K, not conductivity
alone (it incorporates area, thickness and other heat-transfer
resistances). K_wall=0 means perfect insulation. Surroundings are an
infinite fixed-temperature bath; internal equilibrium is assumed, and
there is no separate wall temperature or wall heat capacity yet.
Positive Q is heat into gas and positive W is work done by gas.
The pressure/work model is valid only with spatially uniform internally
equilibrated gas. Do not infer physical validity at high piston speed
merely from finite numerical temperature.

Define dimensionless a=lambda duration/(d/2), b=K_wall duration/C,
z=a+b, phi1(z)=(1-exp(-z))/z, phi2(z)=(1-phi1(z))/z.
Their removable limits at z=0 are 1 and 1/2. For normalized time
u=t/duration, replace a,b,z by a u,b u,z u to evaluate cumulative
temperature and energy from the original start:

    T1 = T0 exp(-z) + b T_ambient phi1
    mean T = T0 phi1 + b T_ambient phi2
    delta T = [b(T_ambient-T0)-a T0] phi1
    delta U = C delta T
    W = C a mean T
    Q = C b [(T_ambient-T0) phi1 + a T_ambient phi2]

These solve the linear energy ODE exactly for this prescribed exponential
leg. The rearrangements retain small temperature/heat changes and avoid
subtracting nearly equal mean and ambient temperature at high conductance.
The instantaneous heat rate uses the equivalent gap
(T_ambient-T0) exp(-z) + a T_ambient phi1, scaling the coefficient before
underflow when needed. Even if displayed T equals ambient, a representable
small heat rate or energy change may remain. Near cancelling signed
terms can be null/None rather than a spurious sign or false zero.
At b=0, Q=0 and W=-delta U, reversible ideal adiabatic limit. At a=0,
T relaxes exponentially to ambient and W=0, Q=delta U. Very slow
change/high conductance approaches an isotherm if initially at ambient.
The fit exponent 1-log(T1/T0)/log(V1/V0) is an endpoint diagnostic, not a
polytropic trajectory imposed on the dynamics.

## Entropy and applicability

Gas entropy change is C log(T1/T0)+nR log(V1/V0); for small b the
rearranged log1p of exp(a) times the temperature ratio avoids
subtracting nearly equal adiabatic terms. Bath entropy change is
-Q/T_ambient. In the ideal internally reversible pressure-work model,
Newton heat transfer is irreversible except at equal temperature. The
combined production rate is

    K_wall (T_ambient-T)^2 / (T T_ambient) ≥ 0

For an insulated leg total entropy change is exactly zero. Isochoric
thermal relaxation has a stable analytic entropy expression. Otherwise
at |z|≤50 the positive integrand is integrated with fixed 16/32-point
Gauss–Legendre rules on normalized time and a relative discrepancy/
arithmetic-cancellation check. For large |z| or an inadequately
resolved quadrature, use the separate gas+bath ledger only when its
combined entropy is well resolved (positive and >1e-8 of the absolute
term scale); otherwise return null. The result reports `entropyMethod`
(`adiabatic-exact`, `isochoric-analytic`, `positive-gauss16-32`,
`resolved-ledger` or `unresolved`). The paired quadrature discrepancy
is a numerical accuracy check, not a rigorous outward-rounded error
bound. Positive quadrature prevents a false tiny entropy sign caused
by subtracting the gas and bath terms.

The heat capacity, thermal relaxation time C/K_wall (null if insulated),
size-change time 1/|lambda| (null if fixed size), thermal-to-drive
ratio b/|log(V1/V0)| and log-volume rate are exposed. In 3D only, optional
cylinder area (m²) and gas molar mass (kg/mol) give a conservative
upper piston Mach estimate from maximum cylinder height/speed
and minimum ideal sound speed over the monotone temperature leg.
Mach≥0.1 flags rapid-piston/compression warning; lower Mach is
only an acoustic estimate, NOT a sufficient real-apparatus condition.
No mean-free-path, turbulence, actual heat-transfer calibration or
collision simulation is implied. Geometry absent means unassessed.
No pressure propagation is solved.

## API and numerical domain

JavaScript `js/finite-rate-piston.js`; Rust `finite_rate_piston`.
`finiteRatePistonStep({initial:{n,T,V,dim},endVolume,duration,
conductance,ambientTemperature,geometry})` returns start/endpoint,
mean temperature, cumulative Q/W/delta U and entropy, instantaneous
heat/work/size rates, first-law residual and diagnostics. Defaults
dim3, conductance0, ambient300 and geometry null (Rust typed settings
explicit). The Rust result nests endpoint fields in `end`.
`finiteRatePistonTrace(settings,samples)` produces 2..1024
time-uniform points including t=0 and exact specified final size.
The trace is analytic sampling, not a discretization-dependent
numerical time integrator; changing sample count cannot change the
final state. Reversal or a subsequent leg uses the earlier endpoint
as its initial state. Sub-ulp thermal change is available in the ledger
even if the displayed endpoint rounds; chaining many such legs would
require a higher-precision carried state and is not certified here.

Inputs: n 1e-6..1e3 mol, initial and final T 1..1e4 K,
size 1e-6..1e6 L/m², duration 1e-12..1e9 s,
conductance 0 or 1e-20..1e9 W/K, ambient T 1..1e4 K.
Geometry requires 3D area 1e-8..1e4 m² and molar mass 1e-4..1 kg/mol.
Numerical validity bounds are not claims that a monatomic ideal gas
exists, remains single-phase or obeys continuum equilibrium everywhere
in these ranges. A leg leaving temperature domain is rejected, not
clamped. Instantaneous or cumulative signed diagnostics may be nullable
on cancellation; always keep energy units and stored display precision
distinct. No physical-device or external service required.

## Evidence

- JS and native Rust reference kernels use the existing ideal state
  calculation and unchanged R/dimension convention.
- 115 independent 100-digit mpmath state/trace fixtures and four SymPy
  identities; Julia 384-bit independent reference, including tiny
  positive entropy production and scaled late heat-rate tail.
- Native limit, relaxation/slow conduction, reversal, trace and
  acoustic/invalid-domain tests. Near-adiabatic and minute entropy
  cases, and representable subnormal heat flux receive focused tests.
- Lean exact energy ledger, temperature/mean/heat-gap identities,
  insulated/isochoric limits, finite paired Taylor recurrence and
  removable zero, relaxation composition/bounds, positive temperature
  and mean, Newton entropy-production sign. These are exact algorithms
  and characteristics under stated hypotheses, not a proof of
  IEEE rounding or of the whole heat-transfer/pressure model.
- Wolfram symbolic source optional/unrun; actual symbolic evidence is
  SymPy. Bounded scalar reference, no GPU/SIMD performance claim.
- Existing labs, links and deployment unchanged.

Run from repository root:

    node --test tests/finite-rate-piston.test.mjs
    cargo test --manifest-path rust/Cargo.toml --test finite_rate_piston
    python3 oracle/finite_rate_piston.py
    julia --startup-file=no oracle/finite_rate_piston.jl
    (cd lean && lake build && lake env lean Check.lean)
    wolframscript -file oracle/finite_rate_piston.wl # optional, unrun
