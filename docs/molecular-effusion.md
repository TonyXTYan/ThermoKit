# Molecular effusion through a planar aperture

Continuation of the [headless molecular collision backend](molecular-collisions.md)
for #24, prerequisite to the proposed kinetic-theory lab #23. This is a
**two-dimensional** hard-disc model of a reservoir emptying into an absorbing
exterior. It is not a simulation of a three-dimensional vessel, a porous
membrane, or flow through a finite-thickness nozzle.

## Geometry and event contract

Use the same consistent mass/length/time units and computational bounds as
the closed backend. The opening is on the right wall at x = width, between
lo and hi (strictly inside the box height). Its two solid wall portions are
zero-thickness segments; the two opening ends are circular centre-exclusion
rims of radius r for a disc of radius r. The right-wall solid side is swept
as an analytic plane restricted to its segment; the JavaScript rim uses
the pinned CMKit zero-length swept segment primitive with stored-coordinate
near-tangent guard, and the independent Rust reference uses the equivalent
point sweep. Rim normals can be oblique. A disc may partly protrude while its
centre remains inside and at least one radius from both solid segments.
There is no partition in an effusion state.

A clear centre crossing of the right plane with outward velocity removes the
particle exactly at the crossing. The centre must fit between lo+r and hi-r.
The existing shared-contact geometry band makes rim/escape grazing, touching
particle/escape and coupled rim impacts ambiguous before an arbitrary impulse
or removal. Unresolved nonaxial near-tangent projections reject explicitly.
A too-narrow aperture need not transmit any particle; equal-time coupled
rim collisions remain unresolved. The event budget counts escapes too.
Do not continue an ambiguous state as though its coupled impact were solved.
A budget return can be resumed with a new positive interval. No particle is
reinserted from the absorbing exterior, and no system-driven heating is imposed.

## JavaScript API

```js
import { prepareEffusionGas, advanceMolecularGas, molecularEffusionSummary,
         idealEffusionReference, effusionScaledSpeedDensity }
  from './js/molecular-collisions.js';
const { state, nextSeed } = prepareEffusionGas({
  box: [10, 10], aperture: [4, 6], seed: 42,
  groups: [
    {side: 0, species: 0, count: 12, m: 1, r: 0.05, kT: 1},
    {side: 0, species: 1, count: 12, m: 4, r: 0.05, kT: 1}
  ]
});
const frame = advanceMolecularGas(state, 0.5);
const summary = molecularEffusionSummary(frame, [0, 0.5, 1, 2, 4, 8]);
const comparison = idealEffusionReference(12/100, 1, 1, 2);
```

An effusion state is the existing molecular state with mandatory dense finite
`aperture:[lo,hi]` (required even when preparing zero particles),
`partition:null`, and distinct unsigned 32-bit particle `id` values.
`prepareEffusionGas` returns a new state and the next nonzero RNG state;
it draws uniform centre proposals from the accessible rectangle and rejects
solid overlaps and existing particles, then samples independent Maxwell
velocity components. A bounded packing failure rejects the preparation.
For one disc the accepted position is uniform over its accessible centre
domain. Sequential hard-core placement is not exact uniform many-particle
equilibrium; use dilute preparations and explicitly report statistical
conditions. Identical seeds and parameters reproduce one runtime's state.

`advanceMolecularGas` returns its original result fields and, in aperture
mode only, `escaped` (each record includes id, species, mass, radius, centre,
velocity, absolute/relative time, energy, momentum and speed),
`escapedEnergy`, `escapedMomentum`, `rimImpulse` (separate lower/upper
magnitudes), `energyResidual`, and `countResidual`. Event IDs refer to
the original stable IDs even when array indices shift after removal.
The consumer can append records and snapshots for time history. Existing
event impulse is zero for escape because removal is not a mechanical impulse.

For an open interval, raw energy change is E_remaining − E_initial, while
the residual is E_remaining + E_escaped − E_initial. The momentum residual
adds escaped momentum and subtracts signed solid-boundary impulse.
Count residual is N_remaining + N_escaped − N_initial. All three should
be near zero (count exactly zero) for completed or partial valid snapshots.
These are conservation checks rather than guarantees for arbitrary FP inputs.
Right wall pressure includes **planar** impulse divided by remaining solid
wall length and actual elapsed time. Rim impulse is separate, not attributed
to planar pressure. The point-gas ideal-pressure comparator remains a
bulk approximate comparator; near aperture and in a depleted reservoir it
is not a local wall-pressure measurement.

`molecularEffusionSummary` returns current bulk speed bins, escaped speed
bins, per-species remaining/escaped counts, escaped energy and momentum,
conditional mean escaped energy and measured number flux per *physical*
opening length and actual elapsed time. Flux is undefined at zero elapsed;
conditional mean is undefined if no exit occurred. For finite radius species,
effective clear centre length is max(0, hi−lo−2r); geometric finite-size and
density effects mean the ideal point-particle formula is only a comparator.

Rust: `ApertureState { gas: State, aperture:[lo,hi], ids }`,
`prepare_effusion` returns state and next RNG state; `advance_effusion`
returns `EffusionAdvance` containing `Advance` and open ledgers, active
IDs and escaped records. Obtain its resumable aperture state with
`state()`. Events carry optional stable id/other_id (None for the closed
backend); unresolved tie indices refer to the returned active state and
its IDs. `effusion_observables`, `effusion_speed_histogram` and
`effusion_summary` expose equivalent grouped quantities, using snake_case
and Option for undefined scalars. Closed `advance` still accepts the
original State type.

## Analytic initial flux and speed distribution

For an equilibrium Maxwell reservoir with no bulk drift, dilute enough
that the opening is short compared with the mean free path, define
thermal speed scale σ = √(kBT/m). The one-way number flux per opening
length (2D) or area (3D) is

$$J = n \int_0^\infty v_x f(v_x)\,dv_x
= n\sqrt{\frac{k_BT}{2\pi m}}.$$

Equal densities and temperatures, masses 1 and 4: initial light/heavy
flux ratio 2. This is not a maintained-reservoir assumption in the
simulation; the actual reservoir loses particles and energy. The
flux-weighted outgoing normal velocity has mean kinetic energy kBT,
while each tangent component contributes kBT/2. Thus escaping particles
carry 3kBT/2 on average in 2D, compared to bulk kBT, and 2kBT in 3D,
compared to bulk 3kBT/2. The scaled speed z=v/σ of crossings follows
χ_(d+1), not bulk χ_d: density √(2/π) z² exp(−z²/2) in 2D and
z³ exp(−z²/2)/2 in 3D. `idealEffusionReference` and
`effusionScaledSpeedDensity` (Rust snake_case) expose these analytic
reference values only; the latter is per unit dimensionless z, not
physical speed. At kT=0 the number flux is zero with no outgoing energy
distribution. There is no 3D particle simulation.

## Independent and runtime verification

- `python3 oracle/effusion.py`: 28 independently generated isolated
  exact direct-quadratic cases and symbolic Maxwell flux, χ3
  normalisation/CDF/energy. `oracle/effusion-fixtures.txt` is shared
  by real JS and Rust executables.
- `node --test tests/molecular-effusion.test.mjs`, pinned Rust1.85.1
  `cargo test --manifest-path rust/Cargo.toml molecular::tests`:
  escape, solid wall, normal/oblique rim, two-rim/grazing/particle ties,
  stable IDs, split/budget/resume, all exact fixtures, and seeded actual
  one-particle trajectories. Prior closed 800 rational wall schedules and
  1,000 nonaxial tangent families are retained.
- Both ports run 100,000 independent dilute one-particle trajectories per
  species with a continuing xorshift32 seed stream from 123456789; box 2×2,
  opening 0.6–1.4, radius 0.0001, kT=1, duration 0.15, mass 1 then 4.
  A finite short-window comparison uses n≈1/4, accessible clear length
  0.7998. Measured exits 1,155 and 581 (ratio 1.988), predicted 1,196.53
  and 598.26 using initial ideal flux. Counts are within 5√expected of
  predicted (rare-event binomial approximation).
- Mean exit energy / kT = 1.45867 ±0.03582 and 1.45873 ±0.04913
  (empirical standard errors). Normal / tangent energies 0.96356/0.49510
  and 0.97679/0.48194; bulk means 0.99578 and 1.00244. Escape scaled-speed
  CDF at z=1,2,3: (0.20866,0.75065,0.97576) and
  (0.22375,0.74699,0.97074), versus χ3 values
  (0.19875,0.73854,0.97071); each within 5 binomial standard errors plus
  finite-domain allowance. Both native ports reproduce counts/summary.
  This is a short-window, collisionless rare-escape check, not evidence
  that an evolving or dense reservoir obeys the initial-flux formula.
  A separate interacting 24-disc seeded test checks open conservation
  ledgers and completed advancement, not an equilibrium proof.
- `julia --startup-file=no oracle/effusion_reference.jl`: independent
  161 high-precision geometry/energy/impulse and midpoint
  quadrature of flux and χ3; not a third event scheduler.
- Lean exact reference: isolated centre-plane clearance/time and
  stable partition of marked escaped records; six explicit new theorems,
  exact count and rational
  component ledger identities under stated hypotheses, not a host-FP or
  general event-scheduler proof.
- [Wolfram source](../wolfram/Effusion.wl) and
  [failure-exit runner](../wolfram/CheckEffusion.wls) are optional exact
  formula references, runtime unavailable and unrun. Python/SymPy
  independently verifies analytic results.

No new GPU/SIMD/Wasm molecular path; sequential event dependence and
bounded O(N²) scans remain. No production lab or published page. Remaining
#24 scope includes 3D, optional thermal/friction contact, genuinely coupled
impacts, general openings and scalable measured acceleration. #23 should
use only independently reviewed, agreed-scoped prerequisite functions.
