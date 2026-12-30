# Thermodynamic potentials and binary mixtures (backend reference)

Planning scope: [#32](https://github.com/TonyXTYan/ThermoKit/issues/32)
and [#36](https://github.com/TonyXTYan/ThermoKit/issues/36). No lab or
production deployment is supplied. Membrane dynamics, liquid water
activity, arbitrary multicomponent equations of state, general nonideal
coexistence/critical phenomena and open-system dynamics remain separate.

## Extensive ideal gas

The renderer-independent JavaScript module `js/thermodynamic-potentials.js`
and Rust module `thermodynamic_potentials` expose `idealThermodynamicState`
(`ideal_thermodynamic_state`) for inputs TVN, SVN, TPN and SPN. Here
`kT` is thermal **energy**, S is entropy divided by the Boltzmann constant,
N is a positive continuous amount in particle units, V is volume in a
consistent chosen unit; P has units energy/volume. Use a consistent energy
scale throughout. Reference temperature, specific volume and entropy per
particle are configurable; this is an arbitrary entropy reference, not an
absolute third-law entropy. Constant dimensionless heat capacity c = Cv/NkB
is positive. This is a single ideal-gas phase; no intermolecular forces.

    s = S/N = s0 + c log(kT/kT0) + log(V/(N v0))
    PV = N kT, U = c N kT
    H = U+PV, F = U-kT S, G = H-kT S
    mu = (c+1-s) kT, G = N mu

The natural input inverse solves the corresponding analytic log formula
for kT/volume. N, V, kT and positive reference scales are limited to
[1e-40,1e40], c to [.001,1000], s0 to ±1e6, input S to ±1e50 and P
to [1e-120,1e120]. Inverse endpoints rounded outside this domain are
rejected; there is no clamping. Each potential includes ordered natural
variables, gradients and symmetric Hessians for U(S,V,N), H(S,P,N),
F(kT,V,N), G(kT,P,N). Their gradients are respectively (kT,-P,mu),
(kT,V,mu), (-S,-P,mu), (-S,V,mu). Cross-derivative symmetry is explicit.
The local differential sums gradient times small variable changes, not a
finite path change. Near cancellation, unresolved entropy/potentials
and dependent gradient/Hessian coefficients may be null/None rather
than claim reliable sign. Exact zero with structurally zero terms is
preserved. Finite-domain response algorithms are not machine-verified
rounding enclosures.

Four reversible fixed-N legs retain the standard isothermal, isochoric,
isobaric and adiabatic assumptions, returning ΔU, ΔS, Q and W by gas
(work sign positive out). Two rectangular P–V routes demonstrate
different work and heat for the same state change. The route ledger uses
stored endpoint PV products rather than subtracting rounded displayed
temperatures; near-cancelling route entropy changes can be null/None,
while ideal adiabatic legs retain exact ΔS=0. Arbitrary paths,
finite-rate heat transfer and non-equilibrium entropy production
are not implemented here.

## Mixtures and chemical potentials

At common temperature and pressure, the symmetric binary regular
solution takes mole fraction x in [0,1], standard-state chemical potentials
muA0 and muB0 and interaction energy Omega (all signed inputs ±1e40).
Ideal mixing, excess term and total Gibbs energy follow

    g = x muA0 + (1-x) muB0
        + kT [x log x + (1-x) log(1-x)] + Omega x(1-x)
    muA = muA0 + kT log x + Omega (1-x)^2
    muB = muB0 + kT log(1-x) + Omega x^2
    G = N g

The activities use the corresponding log activities. At pure endpoints
the absent component has activity zero and no finite chemical potential;
overflow/underflow of a strictly positive activity returns null, preserving
the log if resolved. Stable log-domain scaling retains small total mixing
entropy and energy even if individual terms underflow. Signed near-cancelled
absolute energies or curvature return null. At an interior fraction the
local stability classifier uses g'' = kT/[x(1-x)]-2 Omega;
the positive ideal curvature is sufficient for stability if too large to
represent. This is not global stability. Thermodynamic redistribution
direction is determined by chemical potential differences at equal kT;
there is no kinetic prediction. A stored equality is labeled as such.

The symmetric regular-solution critical ratio chi=Omega/kT is 2. Above
2, lower spinodal fraction uses a rationalized quadratic root. Lower
coexisting fraction follows y/tanh(y/2)=chi with y>0, x=1/(1+exp y).
The other phase is represented by its complementary fraction. The
monotone positive-root numerical bisection returns a bracket and two
residuals, including the dimensionless common-tangent residual.
Critical ratios within 64 machine eps of 2 are explicitly unresolved;
chi>700 reports a spinodal but not a binodal. The numerical residual is
not an outward-rounded rigorous interval certificate or a general
phase-equilibrium solver. Standard-state linear terms do not change
these symmetric coexistence fractions.

## Partition bridges

The EOS entropy reference alone does not define a microscopic partition
function. The separate finite independent sites model has M identical
0/1 occupancy sites of energy epsilon, with fugacity weight
exp((mu-epsilon)/kT). It returns occupancy, logarithmic weight and Xi,
mean N, variance, grand potential and susceptibility d<N>/dmu =
Var(N)/kT. M is an integer 1..1e9; total tails are scaled before rounding.
This is an independent-site model, not a general fluid or exchange
simulation. The explicit classical MB mixture algorithm instead takes
supplied single-particle log partitions zA, zB and each integer population
0..10000; Z = zA^NA zB^NB/(NA! NB!). It returns log factorials, log
multinomial multiplicity, log Z, F, and exact finite addition/removal
free-energy differences. It does not infer z from the ideal EOS or
equate a finite ΔF to a continuum derivative. Unresolved absolute log Z,
energy or differences are nullable; no physical log of zero is evaluated.

## Verification and limits

- JS and Rust production-reference scalar kernels, shared 44 exact-symbolic
  and 100-digit independently generated fixtures.
- Python/SymPy derives natural potential gradients/Hessians and mixture
  partial derivatives independently; mpmath evaluates the stored-input
  fixtures. Julia 384-bit independent reference checks the same cases.
- Lean's `ThermoKit.Potentials` has executable exact algebra and finite
  recurrences plus checked Euler/Legendre, extensivity, differential,
  route, component, spinodal, finite classical and grand algorithms.
  The underlying analytic real differentiation framework is reused from
  pinned physlib_StatisticalMechanics
  [Potentials](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/2c223f18505c87269ebc4d91c360dd040f081ff7/PhyslibStatisticalMechanics/Thermodynamics/Potentials.lean)
  and Chemical, Coexistence, GrandCanonical modules; the Coexistence result
  is VDW, not a proof of this regular-solution root. No proof of floating
  point error bounds, generic binodal existence or general continuum phase
  transition is claimed.
- Wolfram source-only reference verifies symbolic derivatives, mixture and
  partition identities; runtime unavailable. Symbolic validation is actual
  SymPy.
  These bounded scalar kernels and at most 10,000 log-factorial terms do not
  justify a GPU/SIMD performance claim. No hardware path is implemented.

Run from repository root:

    node --test tests/thermodynamic-potentials.test.mjs
    cargo test --manifest-path rust/Cargo.toml --test thermodynamic_potentials
    python3 oracle/thermodynamic_potentials.py
    julia --startup-file=no oracle/thermodynamic_potentials.jl
    wolframscript -file oracle/thermodynamic_potentials.wl # optional, unrun
    (cd lean && lake build && lake env lean Check.lean)
