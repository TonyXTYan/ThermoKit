# Event-driven molecular collisions

First bounded backend slice of #24, prerequisite to the future kinetic-theory
lab #23. Renderer-independent **two-dimensional** classical hard discs with
multiple species, reflective outer walls and an impermeable freely translating
finite-mass vertical partition. No existing lab is changed.

## Convention and domain

Use consistent length, mass and time units in one inertial frame. If these
units correspond to L metres, M kilograms and T seconds, convert velocity by
L/T, energy by ML²/T², impulse by ML/T and planar pressure (force per length)
by M/T². The temperature variable kT is thermal energy in those energy units,
not kelvin. In 2D the ideal point-gas comparator is pressure × area = N kBT,
not three-dimensional pressure in pascals. Finite radius, density, drift
and finite sampling matter.

State: `{box:[width,height], t, particles:[{m,r,x:[x,y],v:[vx,vy],species,side}], partition:null}`
or partition `{x,v,m,min,max}`. Side = 0 without partition; otherwise −1
(left) or +1 (right). Partition spans the box, translates only along x and
has fixed mechanical stops at min/max. It carries its own kinetic energy.
Disc centres remain at least their radius from all boundaries. All impacts
are elastic. Walls and stops exchange momentum with the container, not
energy. Gas/partition exchange momentum and energy via impacts, not a
scripted equalisation.

Bounds: 0–256 discs; box dimensions 10⁻³–10³; masses 10⁻⁶–10⁶;
radii ≥10⁻⁶ and smaller than half box side; velocities at most 10⁸ per
component; time ≤10¹², interval ≤10³, event budget 1–10,000. Initial and
intermediate states reject invalid geometry and overlaps beyond the
64ε × box-size round-off band. These are computational domain bounds,
not accuracy guarantees at extreme numerical scales. Use resolved gaps,
radii and times. Inputs remain unchanged.

## Headless API

```js
import { prepareMolecularGas, advanceMolecularGas, molecularGasObservables }
  from './js/molecular-collisions.js';
const initial = prepareMolecularGas({
  box: [10, 10], seed: 42,
  partition: { x: 5, v: 0, m: 20, min: 1, max: 9 },
  groups: [
    { side: -1, species: 0, count: 12, m: 1, r: 0.1, kT: 2 },
    { side: 1, species: 1, count: 12, m: 2, r: 0.1, kT: 1 }
  ]
});
const frame = advanceMolecularGas(initial, 0.5);
console.log(frame.status, frame.wallPressure, molecularGasObservables(frame.state));
```

Preparation places discs on a rectangular grid chosen to spread the requested
count across the available side. Velocities use independent Maxwell
components with variance kBT/m from seeded xorshift32 and Box–Muller. Spatial
preparation is deterministic, not random equilibrium sampling. Seed zero is
rejected. Identical inputs reproduce a state in one runtime; last bits of
trigonometric functions can differ across runtimes.

`advanceMolecularGas(state,dt,maxEvents)` returns a new state, actual elapsed
and remaining time, status, event records, signed wall/stop momentum
exchange, per-wall and partition-face impulse magnitudes/pressures, energy
change and momentum residual. Impulse on first body (on piston for stop) is
signed; external impulse is what the gas+partition gained. Pressures are
absolute impulse divided by elapsed time and boundary length (null at zero
elapsed); partition-face entries left/right are zero without a partition.
Events record absolute and relative time, kind and participant indices.
The consumer can retain these snapshots; rendering/history storage is
not part of this backend.

`molecularGasObservables` gives total and per-side counts, masses, momentum,
energy, COM-subtracted energy, species counts and area. Lab-frame kinetic
kT = E/N for a 2D gas. COM-subtracted estimator uses N−1 for N>1, undefined
otherwise. Ideal-pressure comparator uses lab-frame energy/area, assumes
isotropic non-drifting point gas; it is not proof of thermal equilibrium.
`molecularSpeedHistogram` uses half-open explicit bins plus under/overflow.

Native Rust module `thermokit::molecular`: State, Particle, Partition,
Preparation, prepare, advance, observables, speed_histogram. Uses `size`
for `box` and snake_case equivalents of result fields.
[Unmodified MIT CMKit contact snapshots](../js/vendor/cmkit-contact/README.md)
at pinned revision provide the JavaScript sweepBalls and resolveContact.

## Event and ambiguity policy

Relative contact solves $|x+vt|^2=r^2$ for summed radius r. CMKit's projected
stable half-chord calculation gives first approaching contact; the Rust
reference uses the same formula. Moving partition and fixed planes use gap
divided by closing normal speed. The exact isolated two-body impulse along
unit normal n from second to first is $J=-2(u\cdot n)/(1/m_a+1/m_b)$.
The other body receives the opposite impulse, tangent components unchanged.
Walls reflect the normal component. Free drift is exact in real arithmetic,
not a guarantee of exact floating-point results.

Candidates sort by time, then kind (wall, stop, partition, pair), particle/
wall index. Independent simultaneous events can be processed one at a time
with recomputation, including exact endpoint events. **Shared-body near-ties
within 64ε × max(remaining time, candidate time, 10⁻¹²) stop at the earliest
contact without any arbitrary coupled impulse**, status ambiguous with tie
records. Symmetric opposing piston collisions are deliberately unresolved;
do not continue an ambiguous state as if both were resolved. Corners are
included in this policy. Budget exhaustion returns the actual partial
snapshot with status budget before the next impulse, including possible
outstanding zero-time contact at an exact endpoint; increase budget or
resume a positive interval when appropriate. Zero duration is a no-op.
Complete means the requested interval was processed within this domain.

Candidate enumeration and validation O(N²) per event; event dependencies
are sequential. No GPU/SIMD/Wasm event adapter or real-time performance
claim. Parallel candidate scanning or broad-phase indexing is a later
measured optimisation, not offered as a substitute for correctness.

## Evidence

- `python3 oracle/molecular.py`: 42 independently generated exact SymPy
  event fixtures (direct quadratic root, independent rational impulse),
  3 symbolic conservation identities, 8 seeded preparation rows.
- `node --test tests/molecular-collisions.test.mjs`: 6 tests, all event
  timestamps/tags, full states and impulse ledger, seeded preparation,
  split stepping, initial contact/grazing, mirrored coupled tie and
  statistical/analytic pressure.
- `cargo test --manifest-path rust/Cargo.toml`: native pinned Rust 1.85.1,
  42 tests including the same molecular event and preparation fixtures.
- `julia --startup-file=no oracle/molecular_reference.jl`: 226 independent
  256-bit precision certificate assertions on fixture mass/energy/momentum
  and isolated collision; not a third production scheduler.
- `cd lean && lake build && lake env lean Check.lean`: pinned Lean 4.36.0,
  124 audited repo theorems including 21 molecular theorems: actual scalar/
  vector impulse conservation, normal reversal, tangent, wall/partition,
  drift, quadratic/plane event time, exact earliest and bounded fuel.
  The proof is exact arithmetic under stated hypotheses, not host FP,
  simultaneous-contact solver or convergence proof.
- [Wolfram source](../wolfram/Molecular.wl) and [test runner](../wolfram/CheckMolecular.wls):
  exact isolated collision/TOI examples, runtime unavailable and unrun.
  Run `wolframscript -file wolfram/CheckMolecular.wls`. Independent SymPy
  verifies the analytical examples without invoking Wolfram.
- AMD EPYC 9V74, Node 24.24.0, median 3 batches of 5 calls on the same
  fixed preparation seed; durations .5–.504, consumed result. Measured about
  0.155 ms (16 discs, 0 events), 1.043 ms (32, 1 event), 3.888 ms
  (64, 1 event), 143.4 ms (128, 15 events); workload-dependent CPU baseline.
- 12 independently seeded 16-disc dilute trajectories, radius .015,
  box 10×10, kT=1, duration 60: 1,794 events. Mean average measured
  wall-pressure/initial-energy-per-area = 1.00327, standard error 0.00349
  across independent trajectory means. This empirical finite-size result
  does not prove equilibration or the thermodynamic limit. One-disc exact
  flux test includes finite radius effective travel distance.

Remaining #24: 3D and general volumetric pressure, real aperture/effusion
with escaped-particle/energy records and regime validation, optional friction
and thermal contact with energy accounting, coupled impacts, large-N
optimisation and measured acceleration when suitable. Keep #23 dependent
on agreed full prerequisite and independent review. No publication,
production UI, lab or existing gallery changes.
