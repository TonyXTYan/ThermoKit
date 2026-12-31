# Gravitational thermodynamics reference

Related to [virial equilibrium #27](https://github.com/TonyXTYan/ThermoKit/issues/27)
and [dry atmosphere #28](https://github.com/TonyXTYan/ThermoKit/issues/28).
These are deliberately separate equilibrium models, with common ideal
gas and thermodynamic concepts. This is a backend stage, not a production
lab, N-body evolution or real atmospheric weather simulation.

## Uniform-density Newtonian sphere

A synthetic uniform-density gas sphere, total mass M, radius r, molar mass
m and amount n=M/m, uses Newtonian potential energy U=−3GM²/(5r), derived
from integrating shell energy −GM(r)dm/r. Assume an isolated bound system
with negligible boundary pressure, steady/time-averaged scalar virial
balance 2K+U=0 and classical monatomic translational kinetic energy
K=(3/2)nRT. Consequently E=K+U=−K, and the global mean kinetic
temperature has negative derivative dE/dT=−(3/2)nR along this family of
quasi-static virial equilibria. The mass distribution is not a solution of
stellar structure; there is no fusion, radiation transport, degeneracy,
relativity, mass loss, or measured stellar evolution. The temperature is
a kinetic-energy average, not a local isothermal profile.

`virialSphere` computes these quantities, density and compactness.
`virialEnergyExchange` uses a fraction f of |E| extracted (f>0;
negative f adds energy), E'=E(1+f), r'=r/(1+f), T'=T(1+f).
Signed increments are evaluated without differencing rounded display
endpoints, preserving tiny energy changes even where the displayed radius
and temperature round unchanged. The example assumes quasi-static
re-equilibration; there is no predicted elapsed time or relaxation
trajectory. For comparison, fixed-volume ordinary monatomic ideal gas
at equal n has positive C=(3/2)nR. The canonical energy-fluctuation
identity C=Var(E)/(k_B T²) under a finite, differentiable partition
function and temperature-independent Hamiltonian gives nonnegative
heat capacity; `canonicalVarianceHeatCapacity` implements this
nonnegative reference. An unconfined Newtonian gravitational system
does not automatically have a convergent canonical Z. The negative
microcanonical slope does not contradict the canonical identity.

Units SI: kg, m, kg/mol, mol, K, J, J/K. Default G=6.67430e−11
m³ kg⁻¹ s⁻² (model constant). Synthetic accepted mass 1e10–1e32 kg,
radius 100–1e14 m, molar mass 1e−4–0.2 kg/mol, G 1e−12–1e−9,
|GM/(rc²)|≤0.001, kinetic temperature 1e−8–1e8 K; these are reference
guards and not a guarantee that a gas is classical or physically
uniform throughout the range. f in [−0.9,10] with both equilibria
within domain. Canonical variance is a supplied nonnegative finite
J² value and T is positive; it is not an inferred gravitational Z.

## Dry piecewise atmosphere

The ambient atmosphere is static, plane-parallel, dry, constant g
and molar mass m, ideal-gas law ρ=mP/(RT) and hydrostatic
dP/dh=−ρg. For isothermal T, P=P0 exp(−h/H) and H=RT/(mg).
For a linear interval T(h)=T0−Γ Δh, define x=−Γ Δh/T0 and
I=(Δh/T0) log1p(x)/x (continuous value 1 for log1p(x)/x at zero).
Then Δ ln P=−(mg/R) I. At piecewise boundaries, evaluate continuous temperatures (the same
rounded endpoint at the shared realised altitude) and add analytical
interval integrals using compensated summation. Cumulative altitude
coordinates are binary64; internal sum-residual magnitudes and
temperature rounding scales are propagated to near-neutral uncertainty. Positive layer lengths and temperatures imply nonincreasing
pressure; x near zero uses its continued limit, not a separate invalid
division by lapse. The reported pressure-gradient is −gρ. The logarithmic
pressure ratio and relative change are stable even if the displayed
pressure rounds to its initial value. Pressure and density may be null
if positive magnitude underflows binary64; their logs remain available.

`dryAtmosphereState` and `dryAtmosphereProfile` take surface temperature,
pressure, molar mass, gravity, heat capacity gamma and a dense ordered
list of layers (thickness m, lapse K/m, positive cools with height);
requested heights must be in [0,total height]. A profile is a list of
up to 64 constant-lapse layers, ≤1e6 m total. Surface and layer endpoints
100–2000 K, surface pressure 1–1e9 Pa, gravity .001–100 m/s²,
molar mass .001–.2 kg/mol, gamma 1.01–2, thickness .001–1e6 m,
slope −.1–.1 K/m; sample list ≤4096. These are synthetic hydrostatic
inputs, not measured atmospheric profiles. There is no moist model,
variable gravity, changing composition, wind or atmospheric feedback.

## Dry pressure-equilibrated parcel

`dryAdiabaticParcel` moves a fixed-composition dry parcel between
prescribed heights (either direction). At common ambient pressure and
reversible dry adiabat, ln(Tp/Tp0)=κ Δln P with κ=1−1/γ. Density is
mP/(RTp). The instantaneous ideal parcel buoyant force per parcel mass,
neglecting added mass/drag, is g(ρambient/ρparcel−1)=g(Tp/Tambient−1).
Evaluate κ=(γ−1)/γ to avoid cancellation near unity. The dry lapse Γd=κmg/R follows from the local adiabat. To avoid
subtracting nearly equal absolute temperatures, evaluate
ln(Tp/Tambient)=ln(Tp0/Tambient,0)+sum[(Γ−Γd) I] over the actual
interval, signed for ascent or descent. Use expm1 to obtain the
relative temperature contrast. Lapse lower than Γd is stable for an
initially ambient parcel, higher is unstable, and exact equality
is neutral in the ideal model. A cancellation guard returns null
buoyant acceleration and unresolved direction when the signed
contrast is too small to exceed the inherited lapse, cumulative height and
local temperature roundoff scale by the conservative 0.1% relative
resolution criterion. The authoritative logTemperatureRatio and
buoyantAcceleration both become null; rawLogTemperatureRatio is diagnostic only.
At identical height and identical initial temperature exact zero
is retained. The guard is heuristic, not a rigorous interval bound.
For a reversible parcel there is no heat exchange (Q=0) and no
moisture/latent heat. The atmosphere and parcel do not interact
dynamically. Parcel temperature bound 1e−6–1e6 K for this numerical
reference, not a physical claim at every extreme. A finite-rate heat
exchange parcel/trajectory with drag, added mass and moist process
needs its own validated model; it is deliberately not included.

## Confined isothermal height distribution

`isothermalHeightDistribution` models the height-only density on
[0,L] for a dilute ideal gas at constant T, m and g: weight exp(−h/H),
normalisation Z_h=H(1−exp(−L/H)) (units metres), density weight/Z_h
(inverse metres), and CDF=(1−exp(−h/H))/(1−exp(−L/H)).
This is a continuous configurational integral, not the full molecular
quantum partition function. Stable expm1 handles short columns;
mean and variance have analytic truncated-exponential moments,
with small x=L/H series continued to uniform limits L/2 and L²/12.
Positive tails may underflow and are nullable, with their logs
retained. For very small h/H, evaluate the CDF as (h/Z_h) times
(1−exp(−h/H))/(h/H), continued at zero, to retain a representable
subnormal probability even if h/H itself rounds to zero. Heights and parameters use the ambient bounds with L
.001–1e6 m. This static equilibrium distribution is distinct from a
warm driven parcel and a self-gravitating ensemble.

## Validation and limitations

JS module `js/gravitational-thermodynamics.js`, matching typed Rust
module `gravitational_thermodynamics`. JS camelCase, Rust snake_case;
typed settings and nullable values map to Rust Option fields. Python
independent 100-digit mpmath shell/interval quadratures and exact
SymPy identities, Julia independent 384-bit analytic reference,
and symbolic Wolfram source (not locally runtime-verified).
Lean implements the finite weighted layer accumulation and virial/
canonical identities: explicit denominator/domain hypotheses,
temperature/heat-capacity ledger, additivity, positivity/monotonic
pressure and lapse stability in exact ordered fields. This is not
an IEEE accuracy/continuum proof. The bounded scalar reference has
no demonstrated GPU/SIMD advantage; no accelerated workload or
benchmark is claimed.

```sh
node --test tests/gravitational-thermodynamics.test.mjs
cargo test --manifest-path rust/Cargo.toml --test gravitational_thermodynamics
python3 oracle/gravitational_thermodynamics.py
julia --startup-file=no oracle/gravitational_thermodynamics.jl
cd lean && lake build && lake env lean Check.lean
```

Remaining for #27/#28: actual relaxational finite-particle N-body
energy-conservation study, multiple stellar equilibrium models,
scientifically sourced measured atmosphere comparisons, finite-rate
parcel heat/trajectory and optional moist physics only after model
validation, interactive UI and preview, related-lab links and
production integration. No UI, default branch or Pages change.
