# Finite wall heat capacity: a two-node ideal piston

Backend-only companion to the finite-rate ideal piston (#49). The gas is a
closed, internally equilibrated monatomic ideal gas, the wall is a lumped,
uniform-temperature solid with constant heat capacity, and the ambient
bath has fixed temperature. This is not a real device design and is not a
force-driven piston, acoustic transient, spatial heat equation or material
calibration. Existing isothermal and adiabatic modes remain unchanged.

## Equations and signs

Inputs are SI: amount `n` (mol), initial/end volume `V0,V1` (m³),
gas/wall/ambient temperatures `Tg,Tw,Ta` (K), wall capacity `Cw`
(J/K), gas–wall and wall–bath conductances `Kg,Kb` (W/K), duration
`d` (s), absolute gas pressure `nRTg/V` (Pa). The gas capacity is
`Cg=3nR/2`, with `R=8.31446261815324` J/(mol K). Set `a=log(V1/V0)`,
`λ=t/d` and prescribe `V=V0 exp(aλ)`. For positive duration,

```
G = Kg*d/Cg, W = Kg*d/Cw, B = Kb*d/Cw
dTg/dλ = -(2a/3+G)*Tg + G*Tw
dTw/dλ = W*Tg -(W+B)*Tw + B*Ta
```

The work done by the gas is `nR a avg(Tg)`. Heat into the gas
is `Kg d (avg(Tw)-avg(Tg))`, and heat into the wall from
the ambient is `Kb d (Ta-avg(Tw))`, where bars denote averages on
the normalized interval. Each internal-energy change is capacity times
temperature change. Gas and wall ledgers use opposite signs for their
shared heat. Combined ΔU = Q_b - W; the residual fields report raw
numerical differences, **not** mathematical or floating-point error
certificates.

The insulated gas is exactly adiabatic within this model. A completely
isolated gas–wall pair at fixed volume approaches the capacity-weighted
temperature with exponent `-Kg(1/Cg+1/Cw)t`, not a fixed-wall
temperature. For `Cw → ∞` with initial wall at the specified fixed
bath temperature, the gas exactly approaches the single-node model of #49
on any bounded interval. The test compares the analytic limit for
`Cw=10^12` J/K; a finite wall is never asserted identical to a fixed
bath. A wall initially out of equilibrium stores/releases energy even
when (V_0=V_1).

Gas entropy change `Cg log(Tg1/Tg0)+nRa`, wall entropy
`Cw log(Tw1/Tw0)`, bath entropy `-Qb/Ta`.
Under the positive temperature and reversible internal gas assumptions,
the instantaneous combined entropy production is the sum of
`Kg(Tw-Tg)^2/(Tw Tg)` and `Kb(Ta-Tw)^2/(Ta Tw)`;
both are nonnegative. This derivation is conditional on the model and
does not establish real apparatus entropy production or a FP theorem.

## Bounded computation

The native implementation evolves temperature *changes* from an
affine source, using an augmented 6×6 matrix to return both changes and
their interval averages. Off-diagonals are nonnegative; a scalar shift
makes the whole matrix nonnegative before division by a power of two
(row-sum norm at most one). Sum Taylor terms through degree 24 using
the matrix-product/reciprocal recurrence, remove the shift with the
exponential factor and square back. The bounded size/order gives
constant work (24 multiplications plus at most ten squarings) over
the admitted domain; no adaptive time integration or GPU acceleration
claim. Lean verifies exact rational recurrence nonnegativity and
conditional thermal identities, not binary64 error or continuum physics.

Admitted bounds: `10^-6 ≤ n ≤ 10^6`,
`10^-9 ≤ Vi ≤ 10^9`, `0.01 ≤ Ti ≤ 10^6`,
`10^-6 ≤ Cw ≤ 10^12`, conductances in [0,10^12],
duration [0,10^6]; nonzero scalar magnitudes must be at least
`10^-100`. Each dimensionless contact number is in [0,128] with
nonzero floor `10^-100`, and `|a| ≤ 10`. At zero duration a changed
volume is refused. These are computational bounds, not practical
operating suggestions. A run is rejected if derived temperatures are
nonfinite/nonpositive or are too cancellation-sensitive to trust.

Every signed output exposes `raw`, nullable `value`, and
`errorEstimate` (Rust snake_case and Option). Estimates use operand
magnitudes and accumulated operations, with a deliberately conservative
relative cancellation threshold; they are **empirical conditioning
guards**, not certified directed-rounding enclosures. Display raw values
only as diagnostics if `value` is null. An exact structural zero such
as zero conductance is retained. An evaluated materially negative
authoritative total entropy is refused. Absolute temperatures and means
are rounded state values; a tiny resolved ΔT may still be smaller than
the stored endpoint ULP. Splitting/resuming with rounded endpoint
temperatures is therefore not universally equivalent to a contiguous
path, especially at vanishing changes. No trajectory or exact
time-subdivision guarantee is implied.

## APIs and validation

JavaScript `finiteCapacityPistonWall(config)` in
`js/finite-capacity-piston-wall.js`; Rust
`finite_capacity_piston_wall(FiniteWallInput)` in the associated module.
Python/mpmath provides an independent 100-digit absolute-state 5×5 matrix
exponential and SymPy identities, with shared reproducible 360 input
fixtures. Julia implements the shifted recurrence independently; vendor
Wolfram Language exposes an independent high-precision MatrixExp
reference (source supplied, runtime unavailable). No real GPU/SIMD
execution claim for a small scalar state.

The native targeted suites compare ordinary/stiff bounded states,
weak/zero coupling, both volume directions, analytic fixed-volume
equilibration and fixed-bath limit, signed entropy/heat/work, input
rejections and ordinary path composition. Independent high-precision
checks are evidence within sampled admitted domains; not a theorem of
complete accuracy. The existing #49 model remains independent and
requires no unmerged import. UI, actual coupled piston motion, calibrated
material heat capacity and rapid non-equilibrium compression remain
outside this draft.
