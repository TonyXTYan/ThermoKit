# Seeded bounded 3D molecular gas preparation

Original #23/#24 seeded packing and thermal preparation, using the
[reviewed 3D hard-sphere engine](molecular-hard-spheres.md) and its
partition, aperture and [thermal-wall RNG](molecular-thermal-wall.md).
This is a virtual normalized hard-sphere gas snapshot, not a pressure
apparatus or dense interacting equilibrium sampler. No change to the
reviewed collision dynamics or existing illustrative renderer.

## Input and output contract

JS `prepareHardSphereGas3D({box,groups,seed,attemptsPerParticle,removeCOM,partition,aperture})`
returns the actual initialized parent state plus seed and preparation
diagnostics. Rust `prepare_hard_sphere_gas_3d` takes typed
`PreparationGroup` values and a `PreparationMode`, returning the matching
typed `PreparedState`. The state can be passed directly to the matching
closed, partition or aperture advance APIs. No simultaneous partition and
aperture, no thermal-wall bath assignment in this preparation call
(the reviewed thermal-wall initializer remains separate).

The three box side lengths are .01–100 in consistent caller length
units. Up to 256 input groups and 128 total spheres. Each active group
has integer count, species ID 0–255, mass 1e−4–1e4, radius 1e−5–50
with actual fit and strictly positive accessible center interval,
and kT exactly zero or 1e−12–1e6 in consistent energy units.
Nonzero thermal speed scale sqrt(kT/m) ≤ 1000; final native parent
speed/component/domain validation still applies. Species IDs with
positive populations must share mass and radius (temperature can differ
between cohorts or chambers); valid zero-count groups constrain neither
geometry, species identity, RNG nor particle count. Empty gas is legitimate.
For partition mode each group specifies side −1 or +1, with actual parent
position/stop/clearance validation. For closed or aperture modes group
side is absent/zero. Aperture preparation starts with all centers
strictly inside the virtual box, no escaped IDs or arbitrary injected flow.

A nonzero uint32 seed and integer attempt limit 1–256 (default 128) are
required. Each particle ID is assigned in input group order, then actual
placement attempts are made in descending radius order, breaking equal
radius ties by ID. The output particle order is the original ID order.
Each candidate center is proposed from three open-midpoint uniforms within
its accessible rectangular center interval. The interval is contracted
by 512 binary64 eps × max(box length), and the exact stored-coordinate
expansion checks squared pair separation strictly greater than
(radiusA+radiusB+margin)^2. Cross-chamber constraints are handled by
the impermeable partition. A necessary geometric sphere-volume check can
refuse obviously excessive volume; it is a floating evaluation with
a conservative margin, not a rigorous packing-capacity certificate.
Final strict parent initial validation checks all stored geometry,
stop constraints, and speed/relative-component bounds.

This is sequential hard-core rejection, largest-first, *not* uniform
sampling of the full many-body allowed configuration space. Exhausting
the attempt budget or another domain guard refuses atomically, with no
partial state or returned advanced seed. It does not prove that no
packing exists. No input object is mutated. Empty gas uses no draws.
No optimization or actual physical apparatus parameters are inferred.

## Reproducible velocity preparation and COM convention

The exact existing `thermalWallUniforms` / Rust `uniforms` xorshift32
four-draw block is actually reused. Each position attempt consumes one
block (first three uniforms used, fourth discarded), then each particle
in ID order consumes one block for velocity, including a cold particle
(which returns exact zero). Box–Muller uses the first two draws for a
Gaussian pair, the third and fourth for a second pair whose sine component
is discarded. All draws are finite open midpoint values (state+0.5)/2^32.
Thus the ideal independent-uniform interpretation corresponds to the
three Maxwell Cartesian components with variance kT/m. This is finite
seeded pseudo-random sampling, not exact continuous IID randomness;
the finite grid truncates extreme tails. No rescaling to an exact
kinetic-temperature target, equilibration or collision-induced mixing
is asserted. Returned initial and next seed, consumed blocks, actual
placement attempts and margin make replay explicit. Velocity generation
is separate from placement after all positions succeed.

By default no COM correction: gas particles retain their sampled drift.
If removeCOM is true, subtract the **global gas** mass-weighted velocity
from all particles before parent validation. This conditions/correlates
the draws and reduces kinetic energy; it is not independent Maxwell
sampling or a temperature normalization, does not include the partition
mass or velocity, and does not separately zero each chamber or species.
Reported mass, momentum and energy before and after use parent shared
stored-product expansion sums; removedCenterVelocity and driftEnergy
are separate from the raw rounded energy residual. In exact arithmetic
the momentum becomes zero and energy decreases by M|Vcom|²/2; actual
floating residuals are diagnostics, not claimed exact zero. A single
particle has exact zero corrected velocity; empty gas has mass zero
and zero diagnostic center velocity. The actual parent may refuse
unrepresentably small relative speeds, positive increments, rounded
contacts or other unresolved advance conditions after successful
preparation (including very short dt); this preserves existing
conditional collision semantics rather than silently clipping. A
successful snapshot is not a guarantee every future step is representable.

## Verification

Actual JS/Rust parent closed/partition/aperture initializers/validators
and collision advance are exercised. Independent exact stored-coordinate
Fraction/100-digit Maxwell fixtures, independent Julia rational/384-bit
reference, and vendor Wolfram source are provided (vendor runtime unrun).
Finite-sample observed seeded moments and mass scaling are tested, not
a proof of IID statistics. Lean exact bitvector seed nonzero recurrence,
bounded first-fit rational certificate, accessible interval, and finite
mass/momentum/kinetic-energy centering characteristics are separate
from floating point or physical law proofs. Bounded CPU sequential
packing O(N² × attempts) and scalar Box–Muller; no unmeasured GPU/SIMD
or dense-gas speed claim. No production UI, deployment, promotion or
merge.
