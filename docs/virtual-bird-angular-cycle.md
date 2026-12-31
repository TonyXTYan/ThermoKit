# Normalized evaporative angular cycle with paid redistribution

This is the original #33 torque/center-of-mass and actual mechanical-return
gap, extending the independently reviewed [virtual drinking-bird thermal
model](virtual-drinking-bird.md). It is an **abstract normalized pedagogical
model**, not a real working-fluid, pressure apparatus, dimension, material,
construction, performance or safety specification. The synthetic
coefficients are not experimental measurements. No real volatile substance
or hardware modification is involved. The parent threshold-only model is
unchanged.

## Synthetic energy layers

The actual parent thermal step is called with its drive disabled, preserving
its finite external wet inventory, humidity-dependent evaporation sink,
exhaustion split, ambient sensible heat and ledger/uncertainty. Then the
actual parent reversible finite-reservoir drive is used to fund an abstract
redistribution fraction f in [0,1]. It is not a genuine fluid flow or
hydrodynamic constitutive law. For normalized angular coordinate θ, inertia I,
positive gravity coefficient g and shift coefficient s, define

U(θ,f) = g(1−cos θ)+s f(1+cos θ),
K = I ω²/2, torque = −(g−s f) sin θ.

The two potential terms are evaluated as nonnegative half-angle squares;
the effective gravity/shift coefficient uses a stored-product residual
to distinguish exact cancellation. The term s f models a changing abstract
center-of-mass bias. At f sufficient to make g−s f negative the upright
configuration is unstable, but an exactly resting θ=0,ω=0 has no forced kick.
The caller can start from the documented small nonzero angular perturbation.
A stationary diagnostic is not a guarantee of stability.

Increasing f at fixed θ requires actual potential energy
ΔU = price Δf, price=2s cos²(θ/2).
Only a resolved positive parent reversible work increment is accepted.
If that work exceeds remaining fraction capacity, reduce the *effective
drive time* by a bounded factor and retry (16 attempts, no other accumulated
thermal change), or freeze. Full capacity, unavailable or under-resolved
drive freezes both redistribution and its intended thermal exchange. The
stored paid potential and actual parent work are checked for relative
agreement, otherwise both refused. No free potential store or ideal
efficiency claim. A positive thermal gap alone does not guarantee motion.

## Finite angular integrator

At fixed f let Δθ=d, midpoint ωm=d/dt=(ω0+ω1)/2. The exact-real
potential secant is G=(g−s f) sin(θ0+d/2) sinc(d/2).
The discrete-gradient update satisfies
I(ω1−ω0)=−dt(G+c ωm), where c is the sum of damping and load coefficients.
Solve d = (dt ω0 − dt² G/(2I))/(1+c dt/(2I)) by finite fixed-point
iteration. The analytic derivative bound |∂G/∂d|≤|g−s f|/2
follows from representing G as an average derivative along the
segment; the configured contraction scalar <.25 is enforced.
Maximum 48 iterations with explicit practical residual check.
This is the discrete-gradient model, not an exact continuous trajectory.

In exact arithmetic the midpoint momentum identity gives
ΔK+ΔU+c dt ωm²=0. The damping and load terms are separate nonnegative
energy sinks, with load recorded as work out. Native diagnostics use
the stored angle and stored momentum change with stable trigonometric
and kinetic differences to check residuals. The relative represented
displacement/impulse and energy residual checks are practical
conditioning/refusal thresholds, not universal FP error certificates.
Actual independently integrated continuous fixed-f mechanics provides a
refinement comparison.

## Hybrid event semantics and energy

The upright phase may receive paid redistribution. On a discrete step
whose endpoint reaches the tip threshold, set f to zero and release
the **actual evaluated** remaining fluid potential 2s f cos²(θ/2)
as a nonnegative external tip dissipation. The angular coordinate and
velocity from the mechanical step are unchanged. The new returning
phase has f=0; its actual pendulum motion continues under damping/load
and the gravity term, with thermal exchange still active and drive
disabled. On reaching the upright reset neighborhood (or a resolved
crossing of zero with endpoint inside the upright threshold), only
the phase label changes. No angle/velocity reset, artificial restart or
free energy. A crossing overshoot outside the upright domain refuses,
requiring a smaller step. A tipped state may stall or fail to return.

Events are endpoint decisions on the numerical step, with bracket
[start,end]; not an exact continuous root. The reported observed tip-to-tip
intervals use the brackets of consecutive events, not certified whole
orientation cycles or a real-time apparatus period. The fixed trace
can show no tip, one tip, or repeated tips; repeated events depend on
initial conditions, wet budget, humidity and finite model domain, and
do not establish self-starting or sustained cycles.

Whole-step ledger: ambient heat − evaporation − mechanical damping
− tip dissipation − load work = change in thermal + mechanical energy,
with paid drive an internal transfer, never an extra source.
The ledger includes actual stored thermal changes, discrete mechanical
differences and inherited submodel numerical residuals. Signed ambient
heat uncertainty is inherited from the parent and guarded over trace
aggregation; inventory under-resolution flag is preserved. Trace separately
reports sum of per-step residuals, recomputed aggregate ledger residual
and raw endpoint energy change/residual (near-cancellation not certified).
Sensible/damping entropy production is only a partial entropy account,
excluding actual evaporation thermochemistry. All energy scales are
normalized; no real efficiency or experimental comparison.

## Domain and refusal

Defaults and input are synthetic, inherited thermal bounds/validation,
g,s in [.001,10] and [.001,20], I in [.05,10], damping/load in [0,10],
tip angle [.6,1.6], reset angle [.05,.4] (normalized radian coordinate).
θ within [−π,π], angular velocity within [−20,20], with nonzero angular
state/fraction/damping/loads ≥1e−80 in absolute magnitude; nonzero
computed displacement/impulse ≥1e−100. Generated state is checked,
not silently clipped. Exact zero states/coefficients are distinct and
can legitimately stall. These lower bounds prevent false zero-energy
or zero-torque authority from subnormal unsupported inputs, not a
claim that every admitted angular transition is numerically resolved.
Time steps exactly zero or 1e−8–.02; maximum 4096 trace steps. State
time/wet/temperature within actual parent domain. Near-unrepresentable
motion or leaving admitted angular domain refuses atomically; no
commit of partial cycle state. In particular, a very small step need
not be representable from an arbitrary rounded state.

## Evidence

JS and Rust actually call the parent thermal and reversible drive
contracts. Independent 220-digit Python implicit roots and hybrid steps,
16 independent DOP853 fixed-f continuous ODE refinement cases, symbolic
ledger identities, Julia 1024-bit bracketed roots/hybrid reference, and
vendor Wolfram source support cross-port checks; vendor runtime unrun.
Default finite normalized trace observed six tips/six returns over
4096 × .02 with exhausted inventory and small energy residual. First
tip refinement at dt .02/.01/.005 over the same finite horizon is
observational convergence, not an exact period guarantee.
Lean exact bounded iteration/conditional contraction, midpoint
discrete-gradient energy, paid potential, label-only event mechanics,
combined ledger and nonnegative damping/release prove algebra under
stated hypotheses, not floating arithmetic, thermochemistry or actual
apparatus dynamics. Small sequential scalar solve, no unmeasured
GPU/SIMD claim. No production route, Pages, merge or promotion.
