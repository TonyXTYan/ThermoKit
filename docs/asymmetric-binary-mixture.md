# Asymmetric nonideal binary mixture

Backend extension of #46's exact reviewed ideal and symmetric regular
binary solution. The dimensionless asymmetry parameter is a single
illustrative Redlich–Kister term, not a fitted material property,
real chemical apparatus, measured phase diagram or microscopic
partition function. Isothermal binary mixing at a shared positive
thermal energy is assumed. No gradients, kinetic phase separation,
ternary mixture, multiple distinct solids or real material prediction.

## Reduced free energy and component chemical potentials

Let x be the mole/particle fraction of component A. All mixing free
energies per particle and chemical-potential differences relative to
pure standard states are reduced by kT (or by RT on a molar basis).
For bounded dimensionless interactions χ and A (asymmetry),

```
g(x) = x log(x) + (1-x) log(1-x) + χ x(1-x)
       + A x(1-x)(2x-1)
g'(x) = log(x/(1-x)) + χ(1-2x) + A[6x(1-x)-1]
g''(x) = 1/x + 1/(1-x) - 2χ + 6A(1-2x)
```

The ideal and symmetric terms reuse the actual #46 binary-mixture
implementation. Relative reduced chemical potentials are

```
μ_A = g + (1-x)g' = log(x) + χ(1-x)^2 + A(1-x)^2(4x-1)
μ_B = g - x g'   = log(1-x) + χ x^2 + A x^2(4x-3).
```

Activities are exp(μ_i), not probabilities; they can exceed one.
An absent pure-limit component has limiting activity zero and log
activity/chemical potential mathematically tending to negative
infinity; the API returns null, not a finite invented number.
The present pure component has reduced μ=0. The composition-weighted
sum x μ_A+(1-x) μ_B=g and difference μ_A−μ_B=g' hold exactly.
Standard-state energy offsets are not part of this dimensionless
reference; affine offsets shift common tangent slope/intercept but
not coexistence compositions. Use the #46 standard-state convention
when converting to physical units. The mirror x→1−x,A→−A preserves
the free energy and exchanges component labels.

## Stability and actual common tangent

The fourth derivative g''''=2/x³+2/(1−x)³ is strictly positive
for 0<x<1, independent of the asymmetric term. Hence curvature is
strictly convex, and g''' increases strictly from negative to positive
infinity; there is just one curvature minimum. Positive minimum
curvature gives a strictly convex one-phase free energy. Negative
minimum gives two spinodal points, marking the local concavity
interval; spinodal and binodal are different and a locally stable
homogeneous phase can still be metastable globally.

The bounded numerical solver first finds the curvature minimum by
solving g'''=0, then the two spinodal roots of g''=0. For slopes s
between the two g' extrema, the outer stable branches each have
a unique root of g'=s. Solve the **intercept difference** between those
two roots to zero, equivalently requiring equal μ_B; the slopes
already agree, hence μ_A agrees too. Equal slope alone would be
insufficient. In exact mathematics, the derivative of the
intercept difference with respect to s is -(x_R-x_L), strictly
negative between the distinct outer branches. The derivative
g'-s changes sign in the pattern of two local minima separated by a
maximum; both outer minima are equal when intercepts agree.
Together with endpoint derivative divergence and strict convex
curvature, that identifies the common tangent as a global supporting
line for this binary model. The numeric result only approximates
this construction.

The exact symmetric case A=0 delegates to #46's reviewed symmetric
coexistence algorithm; no duplicate symmetric solver. For A≠0,
bounded bisection solves both stable-branch compositions and
intercept residual. Return coexistence only if outer roots are
ordered around both spinodals, both curvatures positive, and
slope match, secant/tangent and both chemical-potential residuals
within 10^-10 dimensionless numerical tolerance. Critical or
nearly coalescing/unresolvable roots are explicit statuses, never
a fabricated solved phase boundary. The critical guard is
10^-7(1+|χ|+|A|) on minimum curvature, and the intercept bracket
requires resolved opposing residuals. These are conservative numerical
conditioning guards, **not rigorous FP error bounds**.

## Phase fraction and convex envelope

For a composition lying between separated coexistence endpoints l,r,
the right phase fraction is (x-l)/(r-l) and the left fraction its
complement. The convex envelope is the weighted sum of endpoint
free energies. The lever residual is raw numerical bookkeeping,
not a certified physical bound. Compositions near either estimated
binodal are marked unresolved within the empirical boundary tolerance
t. If the endpoints were each uncertain by at most t, the phase
fraction would be uncertain by at most t/(r-l-2t), conditional on
an interior composition and gap>2t. The solver uses this expression
as an **empirical conditioning estimate**, reports
`fractionConditioningEstimate` and marks estimates above 10^-6
conditioning-limited. The exact lever identity is not an exact
floating-point phase fraction, especially near coalescence.
The same estimated endpoint and lever uncertainty feeds the signed
convex-envelope and free-energy-gain guards. A panel may report the
approximate fraction with uncertain gain; do not display the gain
as a resolved positive value when its diagnostic is null.

## Domain and validation

χ in [-4,8], A in [-2,2], nonzero interaction magnitude ≥10^-100,
composition in [0,1] with minimum nonzero x 10^-100.
The root solver brackets the interior away from the pure endpoints
by 2^-40. These limits are computational, not empirical material
ranges. Numerical signed g/μ/curvature/phase energy fields have
raw, nullable value and errorEstimate; signed uncertainty is an
empirical guard. Activity remains positive when a near-zero log
activity is sign-unresolved. No GPU/SIMD claim for scalar bisection.

JS and Rust actual parent API reuse; Python 100-digit independent
derivatives and full equal-potential two-equation roots (SciPy
seed only, mpmath final), 240 stored state and169 phase references,
five exact SymPy identities. Julia high precision branch reference
and vendor Wolfram source (vendor runtime unavailable). Lean checks
the actual bounded rational bisection algorithm and exact bracket
contraction, conditional monotonic-root containment, algebraic partial
potentials, lever rule, fourth-derivative positivity and *conditional*
supporting-line properties; no machine or general phase theorem
is asserted. Native tests include A→0, exact mirror, pure/dilute limits,
near-critical and lever conditioning, global support samples and
chemical-potential residuals. Parent #46 remains unchanged; integrate
and retarget checks first. No production lab, Pages or release.
