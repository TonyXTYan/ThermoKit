# Virtual normalized pancake Gamma flywheel dynamics

Backend-only #35 extension of the prior [pancake Gamma reference](pancake-gamma.md).
The prior prescribed periodic isothermal/two-zone and uniform-bulk
finite-rate cycle models remain unchanged. This is a distinct
initial-value virtual rotor and uniform-bulk gas, **not** a real device,
finite-rate two-zone gas transport, regenerator, calibrated performance,
engine efficiency, or proof of self-start or sustained periodic operation.

## Model

Use the actual fixed default inherited pancake geometry and its
hot/cold contact fractions, `pancakeGammaGeometry` /
`pancake_gamma_geometry`, normalized by its volume at crank angle 0.
The displacer changes contact fractions, not the sealed total volume
except for the separate power piston as in the parent. Lead is a virtual
phase setting; no geometry/physical design controls are added.
Let q be unwrapped crank position in turns, w=dq/dτ in turns per
normalized time, θ>0 bulk temperature ratio, v(q)>0 normalized total
volume, v_q analytic derivative per turn =2π times parent's derivative
per radian divided by reference volume. P=θ/v is normalized gas pressure,
C=5/2 as in #51. Heat conductances h_h,h_c multiplied by parent's
contact fractions f_h,f_c give H,K. Common fixed bath ratios θ_h≥θ_c>0.

- q'=w;
- I w'=(P−P_e)v_q−(f+l)w;
- C θ'=Q_h'+Q_c'−W_g';

where I is generalized normalized inertia (turn coordinate), P_e
constant external generalized pressure reference, f,l≥0 passive
velocity-proportional friction and load coefficients. Thus generalized
gas torque is (P−P_e)v_q, not SI torque or a physical rotor design.
Q_h'=H(θ_h−θ), Q_c'=K(θ_c−θ), W_g'=P v_q w,
D'=f w² (friction heat into cold bath), and L'=l w² (useful
mechanical energy transferred to an ideal passive sink, irrespective
of direction of rotation). No independent source of drive torque,
imposed speed, free mechanical reset, or efficiency calculation.

Gas energy U=Cθ, rotor energy K_r=I w²/2, external conservative
pressure potential V_e=P_e(v−1). Then U'=Q_h'+Q_c'−W_g',
(K_r+V_e)'=W_g'−D'−L', total (U+K_r+V_e)'=Q_h'+Q_c'−D'−L'.
The modeled gas/baths/friction entropy-production rate is
H(θ_h−θ)²/(θ_h θ)+K(θ_c−θ)²/(θ_c θ)+D'/θ_c≥0.
The ideal load exports mechanical energy, no separate entropy
production attributed to it. Initial rotor and gas stored energy
can transfer even with one bath or equal bath temperatures; no
finite-time load work is evidence of an engine cycle or net
one-bath conversion.

At exact cardinal phase q integer or half-integer the inherited
power piston has zero volume derivative; use exact zero torque
rather than trigonometric roundoff. Starting spin zero there gives
a thermally responsive stall, not spontaneous motion. Other
initial pressures/phases can produce transient acceleration.
In the insulated undamped unloaded case the uniform ideal gas
adiabatic invariant θ v^(1/C) and conservative energy provide
independent limiting checks.

## Numerical algorithm and guardrails

Simultaneous bounded RK4 for q,w,θ, and weighted rate integration
for Q_h,Q_c,W_g,D,L,S. Cumulative signed rates use expansion
accumulation and stage absolute contribution scales. The authoritative
heat/work signs are null/None if mixed-sign cancellation dominates
(|net|≤1e−10 absolute stage contribution sum), or if a nonzero
final net is ≤10 times coarse/fine discrepancy. Raw rates/traces
and endpoint energy deltas remain numerical diagnostics, not a
sign-resolved continuous solution or rigorous error enclosure.
Positive D,L and S are weighted positive integrals in the model.

Coarse N and fine 2N traces start at exactly the same initial state.
Max scaled discrepancy at every aligned time over q,w,θ and all
six accumulated rates (relative to max(1,abs coarse,abs fine)) ≤0.002,
and max gas/mechanical/total endpoint ledger residual divided by
its practical energy scale ≤0.002. Only return fine trace on acceptance;
this is a practical refinement and ledger indicator, **not a
rigorous global integration error bound or continuous domain proof**.
No exact Hamiltonian conservation claim for RK4.

Normalized JS `simulatePancakeGammaFlywheel(settings)` and Rust
`simulate_pancake_gamma_flywheel(FlywheelConfig)`:
initial phase turns [−1,1], spin [−3,3] (zero or magnitude≥1e−100),
temperature [.5,1.5], lead degrees [−180,180], hot/cold bath ratios
[.75,1.5] with hot≥cold, conductances 0 or [1e−12,4],
inertia [.01,1], external pressure [.5,1.5], passive friction/load
0 or [1e−12,.1], duration 0 or [1e−6,12], integer coarse steps
1–256 (fine 2N≤512). Stage states q∈[−64,64], spin∈[−4,4]
(zero or magnitude≥1e−100), θ∈[.5,1.5]. Initial/continuing
outward boundary direction is refused unless exact stationary
state. Nonzero phase too close to mathematical cardinal (distance
<4096·EPS·max(1,|q|)) is refused; exact cardinals allowed. Phase
wrapping/angle conversion ambiguity and nonzero increments lost
or >0.1% relative stored increment discrepancy are refused.
These conservative numerical limits can reject physically valid
tiny excursions; no silent clipping or arbitrary split/resume
equivalence. Invalid model throws/Err; unresolvable numerical
path refuses atomically, elapsed zero and no final, with reason.
No partial path asserted complete.

Result contains initial/final state, fine trace including geometry
and raw cumulative balances, signed ledger and finite-step residuals,
coarse endpoint/ledger and refinement indicator. Rust uses typed
optional final/ledger. The virtual normalization and fixed
inherited geometry are not engineering dimensions. One small
sequential scalar RK4 trajectory, no GPU/SIMD performance claim.

## Verification

- 42 independent 80-digit mpmath direct crank projection/RK4
  fixtures, stored input floats, no native or parent code imports;
  shared JS/Rust tests. Three exact SymPy energy/entropy identities.
- Independent continuous SciPy DOP853 nine-state trajectories
  on 42 cases, max scaled discrepancy6.03e−9, max ratio to
  aligned refinement indicator0.06744 over these moderate cases
  (empirical only).
- Julia 384-bit independent direct geometry/RK4 378 checks.
  Wolfram symbolic source only vendor runtime unrun. Exact Lean
  torque/passivity, conditional combined energy/entropy and RK4
  stationary/constant/weighted rate ledger characteristics; not
  a proof of floating-point or nonlinear endpoint integration error.
- Actual fixed parent geometry mapping, exact stall/equal baths,
  insulated adiabatic invariant, passive load/friction and
  energy/entropy signs, phase and panel-refusal edge tests.
  No new route, generated bundle, Pages or deployment changes.
