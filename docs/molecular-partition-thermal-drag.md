# Virtual translating partition drag and thermal encounter

This extension of the [3D translating partition](molecular-hard-spheres-partition.md)
and [seeded preparation](molecular-hard-spheres.md) is a normalized educational backend,
not an actual piston/apparatus model. It implements an external drag **split trajectory**
using the exact inherited ballistic collision kernel, and a separate finite-mass normal
thermal **encounter reference**. The thermal operator is not automatically dispatched by
the live loop. It is intentionally isolated pending integration of contact selection,
shared ties, exact event anchors and seeded continuation in that mode. There is no physical
conductivity/material, real pressure hardware or equipment design claim.

## Drag split (actual parent integration)

In consistent caller units, the ideal scalar drag substep is dv/dt = −γv, γ ≥ 0, with
factor f = exp(−γh). A kick changes only plane velocity (not position):
- v' = fv
- external signed momentum J = M(v'−v)
- positive dissipated energy D = M(v²−v'²)/2

These are external exchanges; the heat from drag is not silently deposited in either gas
chamber. The kick rejects a nonzero unsupported stored velocity increment rather than
reporting ideal dissipation with unchanged state. The actual stored differences use the
parent's bounded exact-product expansion helpers; ideal momentum/energy identities apply
to the stated drag law, not arbitrary floating-point operations.

For each split panel apply a drag half-kick, actual #99 inherited closed, finite-mass
ballistic partition advance, and a second half-kick. No new pair/plane contact solver,
geometry or wall solver is used. Zero drag (or zero elapsed time) calls the actual
unsplit parent and retains its state/events/verified-prefix result; the split-specific
fields label zero drag ledger. For nonzero drag, an ambiguous/tied contact, exhausted
budget, parent condition refusal, invalid final post-kick state or unresolved clock
causes atomic refusal of the whole proposed split advance. No partial or mutated input
state is returned by the wrapper. A valid output state can resume via the same parent
contract. The finite kick ordering is a numerical composition, **not exact continuous
drag time-of-impact**; near changing collision order refinement can fail or differ in
event count. There is no uniform convergence guarantee through nonsmooth shared events.

For a collision-free plane, the continuous solution is v(t)=v0 exp(−γt), with displacement
v0(1−exp(−γt))/γ, and removable zero-drag limit v0t. Fixed equal split panels approximate
displacement by the midpoint quadrature of this exponential; speed and energy attenuation
are exact in ideal arithmetic. `partitionDragRefinement` computes coarse and twice-fine
actual split trajectories separately, differences in final position/velocity, dissipation,
and event count. These are numerical diagnostics, not a proof or error enclosure. The
reference includes exact one-particle ballistic contacts, not a continuously dragged TOI solver.

The returned wall and stop impulse totals are summed from actual parent panel exchanges.
`boundaryMomentum` contains external wall/stop plus drag and is a **raw** signed diagnostic
from rounded per-panel aggregates. For the nonzero-drag split only,
`authoritativeBoundaryMomentum` has individual nullable axes: if nonzero unsigned
exchange scale exists, require magnitude > 10⁻¹⁰ times that scale, else null. Structural
no exchange remains zero. Zero-drag/zero-time branch retains the parent's ordinary schema
(JS property absent; Rust outer Option None), not a new claim that parent raw values are
outward-certified. A raw zero cancellation is not evidence that the exact signed net
was zero. `dragMomentum` and `dragDissipatedEnergy` directly accumulate stored kick
products via expansions. Total `energyChange` and `momentumResidual` derive from
stored endpoint particle+plane velocity differences. `energyResidual=energyChange+D`
and momentum residual are raw ledger diagnostics, not mathematical numerical error bounds.
Measured impulse pressures have the parent wall/partition averaging convention (not an
equilibrium EOS). `timeError` checks the exact stored requested final time for complete
split advances; unsplit parent owns its verified-prefix timestamps.

## Isolated normal thermal encounter (no live thermal dispatch)

An incoming gas particle with mass m and a translating plane of finite mass M have
signed relative normal velocity u=v−V and normal centre-of-mass velocity
c=(mv+MV)/(m+M). The relative effective mass is μ=mM/(m+M).
The supplied chamber side s is −1 (left) or +1 (right); approaching requires su<0.
For a purely elastic encounter choose the outgoing relative velocity r=−u.
For accommodation probability α, the first supplied uniform determines a diffuse
normal encounter. Its second variate U∈(0,1) generates
r=s sqrt(−2 kT log(U)/μ), i.e. the normalized **flux-weighted** Rayleigh speed
in relative normal coordinates. This is a model with a prescribed ideal reservoir, not
a material wall temperature simulation; tangent gas velocity components are unchanged.

The normal exchange reconstructs v'=c+Mr/(m+M), V'=c−mr/(m+M) (runtime uses
increment form to preserve close stored differences). Therefore total normal
momentum is conserved in exact arithmetic and gas+plane energy change is
Q=μ(r²−u²)/2. Elastic Q=0; diffuse heat is positive into gas+plane, negative out
to the prescribed reservoir. If incoming flux already has the same Rayleigh law,
outgoing diffuse flux has the same law, and its mean normal relative kinetic energy
is kT, giving zero conditional mean Q. This is a statement about the assumed
encounter distribution, not an equilibrium guarantee for a trajectory or two chambers.

The exact stored output velocity increment, outgoing relative sign and discrepancy
must pass practical relative 10⁻⁸ guards. In particular, a small total lab-frame
relative error does not suffice: the actual stored energy change must agree with
the ideal relative-coordinate heat at **encounter-energy scale**
μ(r²+u²)/2 within 10⁻⁸, otherwise refuse atomically. High common velocities and a
tiny relative approach can lose the conservation ledger despite apparently accurate
increments and must not be silently admitted. `idealHeatRaw`, `storedEnergyChange`,
`modelEnergyResidual` (stored minus ideal) and signed impulse residual distinguish
the modeled event from rounding. For diffuse encounters, additionally require
|ideal heat| > 10⁻¹⁰ times encounter scale and actual vs ideal agreement to 10⁻⁸ relative
to that heat; otherwise the heat is nullable, rather than asserting a near-zero sign.
For resolved diffuse, booked `heatIn` is actual stored kinetic change; for elastic
it is the ideal physical zero and the accepted stored discrepancy is separate.
The returned `energyResidual` after booking is an accounting diagnostic, not independent
validation; `modelEnergyResidual` is the independent relative-coordinate comparison.

Caller must establish actual contact, approaching side, and absence of unresolved shared
contacts before using this encounter; it does **not** select or schedule collisions.
`seededThermalPartitionEncounter` reuses actual parent xorshift draw blocks, consumes
four finite-grid variates, uses the first two, returns next seed only on success.
No new RNG, no IID or exact physical sampling claim. Supplied uniforms are deterministic;
the test ensemble illustrates conditional reference moments with finite-sample variation.

## APIs and bounds

- JS [molecular-partition-thermal-drag.js](../js/molecular-partition-thermal-drag.js):
  `partitionDragKick`, `advanceDragPartition`, `partitionDragRefinement`,
  `thermalPartitionEncounter`, `seededThermalPartitionEncounter`.
- Rust [molecular_partition_thermal_drag.rs](../rust/src/molecular_partition_thermal_drag.rs):
  corresponding snake-case functions, typed records.
- Parent closed translating-plane domain preserved; duration 0–100, abstract drag 0–10⁴,
  1–256 split panels, 1–128 coarse refinement panels, aggregate event budget 1–10,000.
  Each nonzero kick exposure ≤80; nonzero supported velocity components ≥10⁻¹⁰⁰ in magnitude,
  absolute velocities ≤10⁴; unresolved kick/clock/continuation refuses. These are computational
  bounds, not physical design recommendations. Thermal encounter masses in [10⁻⁴,10⁴],
  prescribed kT in [10⁻¹⁸⁰,10⁶], relative σ≤10³ and same velocity/relative guards.
  No actual thermal partition trajectory, finite conductive heat capacity, simultaneous
  coupled thermal impulse solver, drag or heat hardware claim.

## Validation

[Python](../oracle/molecular_partition_thermal_drag.py) independent 100-digit normal COM
and drag references: 180 encounters, 120 kicks, 80 single-particle independent split
trajectories, five SymPy identities. [Julia](../oracle/molecular_partition_thermal_drag.jl)
evaluates these independently at 384 bits (2,180 checks). JS/Rust fixture tests use actual
parent ballistic advance, high common-speed encounter refusal, wall cancellation/zero
branch schema, atomic ties, and 8,192 seeded independent-relative variates (illustrative
finite RNG, not true IID). [Wolfram](../oracle/molecular_partition_thermal_drag.wl) is
symbolic source-only, vendor runtime not executed. [Lean](../lean/ThermoKit/MolecularPartitionThermalDrag.lean)
formalizes exact relative-coordinate exchange, energy/momentum, nonnegative drag,
actual free split recursion and conditional one-elastic-event split ledger; does not prove
continuous drag TOI, stochastic equilibrium or IEEE error. Small sequential split/encounter,
no new GPU/SIMD or unsupported measured performance claim.
