# Finite-rate noninteracting paramagnet field ramp

Backend extension of the exact reviewed live field/quench/constant-bath
reference (#55, stacked on #45 equilibrium). This is an expected
ensemble of independent two-state spins, not a trajectory of sampled
individual spins. No interaction, ferromagnetic equilibrium hysteresis,
spin-glass dynamics, material calibration or actual magnetic apparatus
is modeled.

## Field and bath

Use the reduced field x = μB/kT, where μ is a magnetic moment, B is
the signed field, and kT is a positive thermal energy in the chosen
energy units. Set λ=t/τ on a single linear field ramp x(λ)=x0+(x1-x0)λ.
The same fixed-temperature reversible-bath transition convention as
#55 has rate γ towards the equilibrium mean spin q(x)=tanh(x).
With z=γτ, the expected spin m in [-1,1] satisfies

```
dm/dλ = z [q(x(λ)) - m].
```

The normalized spin Hamiltonian is -x σ; physical total energy is
-N kT x m. Input z=0 represents an isolated ramp/instantaneous quench
with unchanged populations and no heat. At fixed field the exact
constant-field reference is reused separately from #55 and checked
against the general integrator. Endpoint equilibrium partition/occupation
and free energy use the parent #45 canonical backend in
**reduced units** (moment = thermal energy = 1). The actual mean and
occupation are distinct from that instantaneous equilibrium, and
physical extensive work/heat are scaled by N kT. To label a plot in
magnetic field units use B=x kT/μ; no magnetic system is implied by
the dimensionless model.

## Exact panel reference and continuous error

On P equal panels, approximate the equilibrium target by the line
through its endpoint tanh values q0,q1. For h=z/P let
a=1-exp(-h), b=1-a/h and c=1/2-b/h, with exact removable zero limits.
The endpoint and normalized panel average of the **interpolated target**
ODE are

```
m_next = (1-a)m + (a-b)q0 + b q1
m_avg  = (1-b)m + (b-c)q0 + c q1
```

These are positive convex weights and hold exactly in real arithmetic.
The implementation computes small-h coefficients with stable series,
preserves signed increments and path means as compensated offsets
from the original mean. For constant field or z=0 it uses one panel.
No stochastic trajectory, relaxation inferred from data, or exact
continuous tanh solution is claimed by the panel integration itself.

For the true continuously varying tanh target, the bound
|tanh''(x)| ≤ 1 gives a uniform linear-interpolation forcing error
B = ((x1-x0)/P)^2/8. In exact arithmetic, variation of constants
bounds the endpoint deviation by B(1-exp(-z)), and the path-average
deviation by B(1-(1-exp(-z))/z). The bounds extend to the ledger by
multiplication and triangle inequalities. They are intentionally
conservative; a coarse panel can be insufficient to resolve a sign.
These are *mathematical interpolation bounds for exact panel arithmetic*,
not floating-point enclosures. Leveraging the same convex weights,
Lean proves exact rational panel invariance, composition and
contraction, conditional error enclosures, and finite geometric error
envelope; the continuous calculus and exponential-coefficient hypotheses
are expressly separate.

## Work, heat, entropy

Let D=m1-m0 and I=average(m)-m0, dx=x1-x0. In reduced units per spin:

```
ΔU = -dx*m0 - x1*D
W_on = -dx*(m0+I)
Q_in = -x1*D + dx*I
ΔU = W_on + Q_in
```

The total extensive outputs multiply these by N kT. Work on the spin
system is positive when it supplies energy; heat into the spins is
positive from the bath. Heat is not inferred by subtracting two rounded
large endpoint energies. The equilibrium free-energy comparator is evaluated by a stable
log-cosh difference, N kT [log cosh(x0)-log cosh(x1)], not the nonequilibrium instantaneous
energy. A slow sweep from equilibrium approaches reversible work;
a closed finite-rate sweep can form a lag loop and dissipate work,
but this is not equilibrium interacting hysteresis. A single ramp
need not end in equilibrium; a cyclic protocol must preserve state.

Per-spin entropy production for the ideal reversible bath is the
binary Shannon entropy change (in kB units) minus reduced heat in.
Under the stated positive-temperature kinetics it is nonnegative
for the continuously varying model. Its interpolation bound includes
binary entropy continuity (p error = mean-spin error/2, capped at 1/2)
and the heat bound; conditional entropy-rate sign algebra is formalized.
Coarse panel approximations may have uncertain signed entropy; no
negative authoritative physical entropy is claimed.

## Numerical and domain contract

Reduced field endpoints [-8,8], z in [0,10^4], initial mean [-1,1],
integer N 1–1024, kT in [10^-30,10^30], integer panels 1–4096.
Nonzero reduced endpoint, z and initial mean have magnitude at least
10^-30. This is the bounded computational domain only, not a range
suggestion for physical apparatus. Intermediate target values may cross
zero. Scalar sequential time integration: no new GPU/SIMD performance
claim.

Every signed diagnostic has `raw`, `panelValue` (nullable under
empirical arithmetic conditioning), `value` (also nullable if the
continuous interpolation bound masks its sign), `numericalGuard` and
`interpolationBound` (Rust snake_case + Option). These are sign
resolution and approximation diagnostics, not directed-rounding
precision certifications. Raw residuals are bookkeeping diagnostics.
The model rejects materially negative authoritative entropy. A rounded
absolute mean at a segment handoff may lose a tiny increment even
when its offset remains resolved; universal exact split equivalence
is not asserted. A finite loop assembled from returned raw means
needs its own cumulative numerical and approximation accounting.

## Validation and scope

JS `finiteParamagnetFieldRamp` and Rust
`finite_paramagnet_field_ramp` reuse parent equilibrium and constant
step references without editing those modules. Python/mpmath supplies
160 independent 90-digit continuous variation-of-constants quadratures,
160 independent high precision absolute panel references and three
SymPy algebraic checks. Julia does the 512-bit exact panel recurrence
and verifies its continuous error envelopes. Vendor Wolfram source is
an independent high-precision panel reference, runtime unavailable.
Native tests exercise isolation, constant field, slow reversible sweep,
finite-rate loop, mirror symmetry, refinement/error bounds and domain.
The Lean module verifies actual panel algorithms and exact algebra
conditional on mathematical assumptions, not arbitrary floating point
or experimental validity. Parent #45 then #55 integration / retargeted
CI and owner preview gate required. No production UI, Pages or release.
