# Dynamic dry buoyant parcel

Partial backend for #28, explicitly stacked on #52 at
`9b1aaf458da34c76f3f9071f18adaf425ef9c658` for the actual dry
hydrostatic atmosphere and adiabatic parcel baseline. Virtual one-dimensional
educational pressure-equilibrated dry parcel, **not** a weather, moist
convection, aircraft, or real balloon prediction. No production lab.

## Model in SI, per unit parcel mass

Use the prescribed ambient T_a(h), P_a(h), density and gravity from the
parent dry ideal atmosphere. The parcel has the same molar mass M,
constant γ, and is continuously in pressure equilibrium P_p=P_a.
This idealization assumes fast pressure adjustment; it does not model
acoustic propagation, mixing/entrainment, compressible flow or parcel
shape. Ambient hydrostatic balance remains independent of parcel motion.

The parcel heat capacity at constant pressure per mass is
c_p=γ R/[M(γ−1)]. Positive finite ambient relaxation λ (s^-1) transfers
signed heat qdot=c_p λ(T_a−T_p), while linear drag d (s^-1) produces
acceleration −d v and dissipative power d v², booked as loss from this
parcel's resolved mechanical/enthalpy system. It is not hidden heating
of the parcel. In pressure equilibrium and same composition,
ρ_a/ρ_p=T_p/T_a. The equations are

    dh/dt = v
    dv/dt = g(T_p/T_a−1) − d v
    dT_p/dt = −(g/c_p)(T_p/T_a)v + λ(T_a−T_p).

At neutral displacement, the dry parcel lapse is g/c_p. In a local layer
with environmental lapse smaller than this, a pressure-equilibrated
adiabatically lifted neutral parcel becomes cooler (restoring buoyancy);
with larger lapse it becomes warmer (unstable sign). This is not a
universal convection criterion beyond the stated assumptions.

## Anchored numerical state and local energy identity

Track z=h−h0, w=v−v0, χ=log of the nonadiabatic potential-temperature
gain, cumulative signed heat Q, positive drag loss D, and gross heat
G=∫|qdot|dt. The exact parent dry adiabatic baseline T_ad(h) is evaluated
at each stage. Then

    T_p = T_ad(h) exp(χ)
    χdot = λ(T_a/T_p−1).

This preserves the exact parent dry trajectory for λ=0 (χ=Q=G=0);
drag disabled gives D=0. The parent static parcel returns a newly
exposed additive field `temperatureContrastErrorScale` (Rust equivalent):
it is the already-computed existing near-neutral uncertainty estimate.
No parent numerical algorithm, old field, or branch is changed.
Compute log contrast from its raw adiabatic departure plus χ, use expm1
for near-neutral buoyancy and heat. Anchored coordinate updates retain
substantial changes even if an absolute display endpoint rounds together.
Numerical integration still uses stored binary64 stage states.

Per unit mass, the specific enthalpy H=c_p T_p obeys
Hdot=qdot+V_specific dP_a/dt=qdot−g(T_p/T_a)v. Combining with
Kdot=v[g(T_p/T_a−1)−d v] and gravitational potential derivative gv gives

    d(H+g h+v²/2)/dt = qdot − d v².

Endpoint ledger uses stable ΔH=c_p T0 expm1(log T_p/T0),
ΔPE=g z, ΔKE=w(v0+w/2), and signed raw residual
ΔH+ΔPE+ΔKE−Q+D. This is an exact continuum balance under the stated
model, not an assertion that RK4 preserves the nonlinear energy exactly.
Gross heat helps distinguish signed cumulative cancellation; raw heat
and raw energy are separate from nullable sign-resolved diagnostics.
No heat exchange is counted twice.

## Integration, validity, and uncertainty

Actual RK4, comparing a full step with two half steps, uses the latter
on acceptance. Per-coordinate estimated local defect is their
difference divided by 15; adapt to a bounded relative tolerance plus
coordinate-specific absolute tolerances. The recorded path includes
only the initial state and accepted step endpoints. If an attempted
stage is outside the model domain (including a ground/top crossing),
unrepresentable anchored increment, minimum step, or finite step
budget, reduce the step where possible; if no further step resolves,
return an explicit stopped-domain-or-resolution status and the last
verified prefix with actual elapsed time. This is **not** an exact
event-location method and must not be drawn as a completed or
extrapolated trajectory. No trajectory is silently clamped. Height/velocity admission compares the exact stored anchored sums (h0+z, v0+w) and exact sum of supplied layer thicknesses by expansion arithmetic as well as rounded stage bounds. An outward sub-ULP displacement at the top/bottom is refused without advancing time. An inward sub-ULP step may validly retain the exact anchor even when the displayed altitude rounds to the boundary. Independent high-precision ODE references are smooth interior models; separate Python/Julia/WL exact rational stored-anchor predicate fixtures verify the mathematical boundary convention.

Dynamic subset: parent parameters and 1–64 layers each thickness
1–100000 m, total top ≤100000 m; initial temperature 100–2000 K,
initial speed ≤200 m/s (nonzero magnitude ≥1e−10), finite rates 0–2 s^-1
(nonzero ≥1e−12), duration 0 or 1e−6–120 s, max step .001–2 s,
relative tolerance 1e−9–1e−4, 1–8192 accepted-step budget and bounded
attempt fuel. Stage temperature and pressure/density must remain
positive within explicit computational bounds, stage speed ≤500 m/s,
and log thermal gain/contrast bounded. These are computational
educational bounds, not empirical safety limits.

The inherited profile-rounding estimate, local step defects,
gross heat/signed cancellation and accumulated local force/thermal
indicators condition signed buoyancy, heat, displacement, velocity
increment and total energy. Nullable values are unresolved signed
diagnostics, not zero; raw coordinates/path and raw balance residual
remain available as numerical diagnostics. These are **local
empirical indicators**, not rigorous propagated global error bounds,
validated interval trajectories, or a general convergence theorem.
In particular a raw near-neutral direction is not authoritative if
the corresponding signed quantity is null.

JS `simulateDryBuoyantParcel(config)`; Rust typed
`simulate_dry_buoyant_parcel`. Both return initial/final path samples,
raw and nullable signed readouts, accepted/rejected counts,
elapsed/requested duration, local defect and balance diagnostics.
Tests include exact stationary and zero duration, stable/unstable lapse,
dry baseline, drag/heat and domain/budget prefixes. Independent Python
direct physical temperature ODE DOP853 (72 deterministic trajectories),
three 60-digit direct RK4 refinements and two exact SymPy identities;
actual JS/Rust smooth interior max-step refinement. Julia uses independent
fixed-small-step 256-bit direct-temperature RK4 and atmosphere formula.
Vendor Wolfram runner source-only, runtime unrun. Lean actual six-state
RK4/step-doubling and finite fuel, exact conditional energy/thermal and
disabled-channel/positive drag-gross characteristics; no FP proof or
generic nonlinear convergence theorem. Sequential bounded scalar
trajectory; no measured GPU/SIMD implementation.
