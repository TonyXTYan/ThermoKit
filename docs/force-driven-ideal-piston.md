# Virtual force-driven ideal piston

Backend-only #26 companion to the prescribed-size #49 and later
finite-wall #69 models. It makes pressure work and volume evolve
together in an explicitly dimensionless internally equilibrated
monatomic ideal gas model. It is not a real piston design, rapid
fluid-flow solver, validated apparatus, or hardware optimization.

## Model and units

Let v>0 be generalized volume relative to a reference, u=dv/dτ
the dimensionless velocity, θ>0 gas temperature ratio, C=3/2,
M>0 dimensionless generalized inertia, p_e>0 constant external
generalized pressure, k≥0 spring curvature, d≥0 viscous damping,
h≥0 effective wall conductance, and θ_a>0 ambient temperature.
All quantities are normalized to one consistent thermal energy and
time scale, not real dimensions or material properties. The model

- v'=u;
- M u'=θ/v−p_e−k(v−1)−d u;
- C θ'=h(θ_a−θ)−θ u/v.

The gas energy U=Cθ, generalized pressure P=θ/v,
kinetic energy K=M u²/2, conservative load potential
V_load=p_e(v−1)+k(v−1)²/2. Heat into gas Q'=h(θ_a−θ),
gas work W'=θ u/v, dissipated mechanical energy D'=d u²
is booked as outgoing heat into the same fixed ambient bath.
Thus U'=Q'−W', (K+V_load)'=W'−D', and total
(U+K+V_load)'=Q'−D'. The ideal-lumped thermodynamics predicts
combined gas+bath entropy-production rate
h(θ_a−θ)²/(θ θ_a)+d u²/θ_a≥0. These are model identities,
not statements about real mechanical friction, heat transfer,
or local equilibration under arbitrarily rapid volume change.

## Numerical algorithm and actual parent reuse

Symmetric splitting for one panel of size Δτ:
1. Exact isochoric heat exchange for half panel; exact exponential
   damping for half panel, with D from kinetic energy loss.
2. Half conservative-force kick, full volume drift (v+Δτu)
   with exact insulated ideal-gas adiabatic temperature/work
   substep, then half conservative-force kick at the new state.
3. Half damping then half isochoric heat exchange.

The isochoric and adiabatic substeps actually call the independently
reviewed #49 `finiteRatePistonStep`/`finite_rate_piston_step`.
For internal conversion only, choose one parent's mole unit,
power-of-two T reference 256, volume reference 1 in parent's volume
unit, energy reference R·256, and map dimensionless h to R·h;
all outputs are renormalized. This is a purely numerical reference
scaling, no physical apparatus or geometry inferred. The parent's
adiabatic state endpoint is path-independent in this ideal model
even though the parent uses prescribed exponential volume; the
mechanical drift here is a straight generalized-volume step.
No #49 source changes. Parent Q, W and exact heat-step entropy
are reused, damping contributes D/θ_a. No separate wall thermal
mass or regenerator here.

Velocity-Verlet coupling is a finite-step approximation. The
raw first-law residual in the gas, mechanical subsystem and total
energy are independently calculated from stored endpoints and
accumulated substep exchanges. They are not constrained to zero;
in particular the mechanical discretization does not conserve
the continuous Hamiltonian exactly. Use compensated expansion
for signed cumulative exchanges and separate aggregate signed
authority: if cancellation dominates (|net| ≤1e−10 times the
absolute substep total, with nonzero substep contributions), the
ledger's authoritative Q or W is null/None, raw diagnostics still
available. Trace cumulative Q/W/D fields are **raw**. Entropy is
the sum of nonnegative modeled substep production if resolved in
every parent evaluation, otherwise null. Do not infer exact
continuous-cycle entropy from a finite-split calculation.

Coarse N and fine 2N traces start independently from the same state.
Compare all aligned times for v,u,θ and cumulative Q/W/D, scaled
relative to max(1,|coarse|,|fine|); max discrepancy is a practical
refinement indicator, not a rigorous global integration-error
bound. Accept only ≤0.005 and each fine gas/mechanical/total energy
residual divided by the reported energy scale ≤0.005. Return fine
trace on acceptance, coarse endpoint and ledger for comparison.
No artificial clamp or partial path is called complete; refuse
atomically (elapsed zero, no final) on domain/resolution/parent or
refinement failure. The numerical path is not a certification that
the exact trajectory never leaves the domain between panel nodes.

## API and bounded domain

JS `simulateForceDrivenIdealPiston(settings)` in
`js/force-driven-ideal-piston.js`, Rust equivalent
`simulate_force_driven_ideal_piston(ForcePistonConfig)`.
Initial volume and temperature ratios [0.25,4], velocity [−4,4]
(zero or magnitude≥1e−100); inertia [0.25,4], external pressure
[0.1,4], spring/damping/conductance 0 or [1e−12,4],
ambient temperature [0.25,4], duration 0 or [1e−6,10], integer
coarse steps 1–256, fine 2N≤512. Positive domains checked at every
substep. Obvious outward starting state at a boundary fails closed
before a kick can hide that exit; stationary exact state and zero
duration are admitted. At nonstationary volume boundaries zero
velocity is conservatively refused for a continuing panel; at
temperature/velocity boundaries require inward modeled derivative.
Unrepresentable nonzero stored increments or >0.1% relative
stored increment discrepancy are refused, not silently lost.
Thus legitimate tiny motions can be unavailable; no arbitrary
split/resume equivalence is promised. Final numerical point at an
endpoint boundary does not authorize further motion beyond it.

Invalid inputs throw/Err. Runtime refusal result reports reason
and no final/elapsed; JS and Rust result organization differs
(Rust point wraps state and optional ledger). No RNG, UI,
Pages, or actual device behavior. Bounded sequential scalar
integration and small traces, no GPU/SIMD gain claim.

## Verification

- 52 exact-stored-input 100-digit independent mpmath split references
  with no production imports; same fixtures both JS and Rust.
  Independent continuous seven-state SciPy DOP853 integration with
  stringent tolerances on all 52: max scaled discrepancy
  4.075e−5, max ratio to aligned refinement indicator 0.333332
  for these tested moderate cases (not rigorous global estimate).
  Three exact SymPy ODE energy/entropy identities.
- Independent Julia 384-bit split reference, 416 checks; symbolic
  Wolfram source only vendor runtime unrun. Targeted stationary,
  insulated temperature path/work, heat/damping/entropy signs,
  refinement and atomic underresolved/boundary cases.
- Lean exact rational substep/finite ledger algorithm and conditional
  energy, kick, damping, positive temperature/entropy identities;
  no floating-point or ODE global-error proof.
