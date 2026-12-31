# IAPWS-95 upper-subcritical coexistence continuation

Backend-only extension of #38. It reuses the complete IAPWS R6-95(2018)
Helmholtz EOS (8 ideal/56 residual terms, including nonanalytic critical
terms), existing analytic derivatives and the same damped two-variable
log-density Newton equality solver from #56. The #57 Ice Ih corridor and
ordinary fluid APIs keep their exact original input domains/semantics.
No high-pressure water/ice extension, equipment model, or physical design.
The primary EOS source and coefficient attribution remain in
[iapws95-fluid-coexistence.md](iapws95-fluid-coexistence.md).

## Restricted upper liquid–vapour calculation

The new JS `iapws95UpperSubcriticalCoexistence(T)` and Rust
`iapws95_upper_subcritical_coexistence(t)` admit only 635–646.9 K.
635 K overlaps the original method for an exact compatibility check.
Same complete EOS/Newton implementation, different bounded ancillary
density seed bands; the ancillary saturation correlation is a seed
and comparator, **not the computed coexistence result**. The shared
solver solves p_l=p_v and g_l=g_v within its original numerical
tolerances and evaluates each candidate with positive local stiffness
and heat capacity. No general homogeneous branch or density-from-pressure
API extension: those retain their original [273.16,635] K domain.

Let Δ₀ be ancillary liquid-vapour density difference at T, R_c=322 kg/m³
the critical density as a density reference. The liquid band is
[max(R_c+0.05Δ₀, rho_l0−0.15Δ₀), rho_l0+0.25Δ₀], vapour band
[rho_v0−0.25Δ₀, min(R_c−0.05Δ₀, rho_v0+0.15Δ₀)].
Both seeds must lie on their respective sides of R_c. Branches cannot
collapse into the trivial equal-density zero-residual root. In addition
the solved gap must exceed Δ₀/2, with liquid above and vapour below
critical density, positive stiffness/thermal response and positive
specific-volume, enthalpy and entropy jumps. A numerical latent
identity check requires |Δh−TΔs|≤max(1e−4 J/kg, 1e−9 Δh).
Clapeyron dp/dT=Δs/Δv is reported for the computed model coexistence,
not an ancillary-only derivative.

### Condition diagnostics are not rigorous interval bounds

The inverse of the existing dimensionless Newton Jacobian has
components (-fp+δ_v fg)/((δ_l−δ_v) k_l) and
(-fp+δ_l fg)/((δ_l−δ_v) k_v), with δ=rho/R_c and k dimensionless
stiffness. Using the existing practical pressure comparison margin
(max(1e−4 Pa, 2e−11 |p|)) and a practical Gibbs comparison margin
(max(1e−6 J/kg, 2e−11 RT)), normalize the margins as
p_s=p_margin/(RT R_c) and g_s=g_margin/(RT). Report positive
liquid/vapour log-density indicators
(p_s+δ_v g_s)/((δ_l−δ_v) k_l) and
(p_s+δ_l g_s)/((δ_l−δ_v) k_v).
These are exact algebraic bounds on the linearized inverse-Jacobian
**if** the supplied residual bounds are valid; the actual numerical
scales are empirical comparison margins, not rigorous IEEE error
enclosures, root intervals, or a nonlinear existence/uniqueness
certificate. Require each indicator finite and ≤1e−5. Error/refusal
is explicit, not clamped or interpolated. The mathematical latent
identity and positive gaps are model checks, not experimental guarantees.

Result includes the standard EOS coexistence data, scope marker,
actual and ancillary density gaps, bands, Gibbs margin and log-density
indicators, and raw latent consistency residual. JS flattens inherited
coexistence fields; Rust groups them in `coexistence`.
At 646.9 K the model returns approximately 22.01183255 MPa,
rho_l=366.0371 and rho_v=277.5280 kg/m³, still distinct.
The highest admitted temperature intentionally stops 0.196 K below
the critical reference. **No exact critical/singular EOS solver**.

The exported `IAPWS95_CRITICAL_REFERENCE` is sourced from the critical
constants of [IAPWS R6-95(2018)](https://iapws.org/public/documents/k3PSK/IAPWS95-2018.pdf)
(inherited ancillary constants): Tc=647.096 K, pc=22.064 MPa,
rho_c=322 kg/m³. It is explicitly tagged reference-only-not-solved;
do not draw an interpolated numerical coexistence curve across the
uncomputed gap or claim a solved critical heat capacity.

## Verification

- 2001-point JS and Rust upper-domain path, branch separation, physical
  sign/latent, monotonic trace and pressure finite-difference/Clapeyron
  comparisons. At 635 K shared method exact agreement with prior API;
  out-of-domain old/ice APIs and exact critical solve still refused.
- Python uses independent 90-digit exact decimal-coefficient mpmath
  Helmholtz differentiation and raw-density findroot (the already
  reviewed independent #56 reference), 42 new roots plus 3 precise
  SymPy identities. Additional 161 decimal-coefficient evaluations at
  actual stored JS output densities check equal-p/g residuals (not just
  high-precision root comparisons). Shared data tests both native ports.
- Julia independent 512-bit finite differences/raw-density numerical
  Jacobian reference, 42 extra roots (plus inherited 83 cases). Wolfram
  symbolic source only vendor runtime unrun. Lean exact rational
  separated corridor/acceptance algorithm, supplied residual
  inverse-Jacobian indicator bound, latent residual identity and
  positive Clapeyron proofs under explicit hypotheses. No proof of
  empirical EOS or floating-point numerics.
- Bounded scalar iterative solver, no actual GPU/SIMD benchmark claim,
  no UI/Pages or route changes.
