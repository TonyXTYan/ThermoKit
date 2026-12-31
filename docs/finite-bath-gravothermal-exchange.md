# Closed finite-bath gravothermal exchange

This renderer-independent educational extension of the uniform Newtonian
virial sphere (#27) contrasts an isolated pair of bodies exchanging heat:
a constant negative heat-capacity, quasistatically revirialized sphere, or
a matched ordinary positive-C confined gas, and a finite positive-C bath.
It is not a stellar evolution, transport, opacity, nuclear burning, or
hydrodynamic solver. The existing virtual sphere reference domain applies.

Let T₀ and K₀ be the parent initial temperature and kinetic energy, C=K₀/T₀,
s=-1 for the sphere and s=+1 for the confined comparator. The bath starts
at bT₀ with heat capacity cC. A modeled conductance λC (J/s/K) gives
dJ/dt=λΔ, where J is signed extracted heat in units K₀,
Ts/T₀=1-sJ, Tb/T₀=b+J/c, Δ=1-b+κJ, κ=-s-1/c.
Thus J=(1-b)λt φ(κλt), φ(x)=expm1(x)/x, φ(0)=1.
The temperature contrast is (1-b)exp(κλt). Energy changes −K₀J and
+K₀J are equal and opposite in this model; the sphere's radius is obtained
from the existing virial exchange algorithm rather than duplicated.

A negative-C sphere in contact with a bath smaller than |C| relaxes,
c=1 is marginal (constant contrast, linear transfer until domain limit),
and c>1 has growing contrast. The ordinary comparator always relaxes.
Classification denotes the sign of the enabled model's linear growth;
λ=0 disables heat transport. Equal initial temperatures give no transfer
even on the unstable branch.

Entropy change over C is s log(1-sJ)+c log(1+J/(cb)).
The derivative with respect to J is Δ/(Ts Tb) in normalized temperatures,
and its time derivative is λΔ²/(Ts Tb)≥0. The JS/Rust algorithm uses
log1p remainder expansion and a compensated sum near equal temperatures;
error scales are conservative engineering diagnostics, not rigorously
outward-rounded floating-point bounds. Near cancellation the authoritative
entropy output is null/None. Raw diagnostic fields retain the computed
value. Nonzero tails that round to zero expose null/None and retain finite
log magnitude; a physical heat-rate may still be representable after the
normalized contrast has underflowed. Exact zero due to equilibrium or
disabled conductance is distinguished. Energy residual is the algebraic
ledger, not an independent physical or machine conservation certificate.
Temperature changes are separate from rounded plotted endpoints.

## API and valid inputs

JS `finiteBathGravothermalExchange` in
`js/finite-bath-gravothermal-exchange.js` accepts optional `sphere`
(parent sphere settings), `model` ('virial'/'confined'), `bathCapacityRatio`
and `bathTemperatureRatio` in [0.1,10], `rate` in [1e-30,2] s⁻¹ or 0,
`duration` in [1e-30,100] seconds or 0. Rust
`finite_bath_gravothermal_exchange(FiniteBathConfig)` uses typed model
and equivalent fields. Result shape: JS diagnostic fields are top-level;
Rust groups them in optional `diagnostics`. Complete results contain
initial/final states, elapsed duration, classification, normalized transfer,
signed heat, entropy and rate diagnostics. Sphere is null/None for the
confined comparator. Invalid input throws/Err; model boundary, overflow,
or unresolved temperature/entropy state returns atomic
`domain-limit-or-resolution` with elapsed zero and no final state.
Temperatures must stay within normalized star [0.1,11], bath [0.01,100],
with a margin for computed transfer uncertainty and parent sphere validity.
Monotonic J ensures admitted endpoint temperatures bracket the whole
analytic path. No extrapolation, clipping or partial integration is
reported; reduce requested duration for a shorter admissible path.

## Verification

- Python mpmath independent 180-digit integration of the exponential
  contrast and direct entropy expression generates 506 deterministic
  exact-stored-input fixtures; four independent SymPy identities.
- Node and Rust exercise shared independent fixtures and targeted
  disabled, equal, marginal ± adjacent capacity, domain and deep-tail
  regressions. Julia independently re-evaluates at 640 bits. Wolfram
  symbolic reference source only (vendor runtime not verified).
- Pinned Lean module implements exact supplied-factor recurrence,
  composition, energy/temperature ledger, contrast, stability signs,
  conditional entropy slope/production and nonnegativity under positive
  temperatures. Exponential factor and physical constitutive laws are
  explicit hypotheses. No IEEE accuracy or stellar evolution theorem.
- Closed form O(1) scalar path, no meaningful GPU/SIMD throughput claim.
  No UI, routing, generated artifacts or Pages changes.
