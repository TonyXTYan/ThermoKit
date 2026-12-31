# Abstract ideal stoichiometric equilibrium and chemical affinity

A bounded dimensionless ideal-mixture reference for #36, not a real
chemical reaction, kinetics, laboratory procedure or generalized
chemical property database. At common fixed T and P an abstract
conversion mA ⇌ nB has stoichiometry (-m,+n); its conserved amount
I=n N_A+m N_B is fixed. The ideal reference chemical potentials
are μ_i/kT = μ_i°/kT + ln x_i, with arbitrary supplied dimensionless
standard offsets at the modeled common T/P (pressure/standard state
is already absorbed in them; no pressure or temperature dependence
of standard offsets is inferred). Amounts use a consistent particle
or normalized sample basis, kT is a consistent energy per unit
amount, and G uses their product. Entropy is in corresponding kB units.

## Model and stable numerical representation

Let z=ln(x_B/x_A), x_A=1/(1+exp z), x_B=1/(1+exp(-z)).
Compute both from stable softplus logs independently so representable
minority populations are retained even when the displayed majority
rounds to exactly one. N=I/(n x_A+m x_B), N_A=N x_A, N_B=N x_B.
The conserved fractions are n N_A/I and m N_B/I; sum-to-one and
conservation are exact mathematical properties, displayed residual
is raw floating point, not a physical or rigorous IEEE certificate.
For allowed changes of extent ξ, dN_A=-m dξ, dN_B=n dξ.

Reaction Gibbs derivative Δ/kT=n μ_B/kT−m μ_A/kT, and affinity is
its **negative**. Forward favored when Δ<0, reverse favored when Δ>0.
The derivative of Δ/kT with respect to z is positive n x_A+m x_B,
while derivative of affinity is its negative. The second derivative
of G/kT with respect to extent is
m²/N_A+n²/N_B−(n−m)²/N=I²/(N_A N_B N)>0 for an interior.
This strict convexity and limiting opposite derivative signs imply a
unique equilibrium for positive conserved amount and finite standard
offsets; the pure endpoints have direction toward the interior and
unbounded limiting derivative (numeric affinity/curvature null).

The runtime uses an exact bounded bracket search on the **computed**
monotone Δ(z) (equal m=n uses closed form z*=μ_A°/kT−μ_B°/kT).
The raw bracket and root-error scale are practical numerical indicators,
not rigorously outward-rounded root intervals. The displayed root is a
numerical reference, not an assertion of exact equal activities or
exact zero residual. At equal stoichiometry, expansion of stored
standard shifts and z retains exact signed cancellations and true
zero; elsewhere rounded log terms carry a conservative uncertainty scale,
so the authoritative signed affinity is null if unresolved.
A direction of 'unresolved' must not be displayed as equilibrium.

The initial-to-equilibrium decrease of Gibbs energy is mathematically
N_initial kT times D_KL(initial mole-fraction vector || equilibrium)
because μ_A*/n=μ_B*/m at the constrained minimum and I is conserved.
This avoids subtracting large absolute G values. Near equal logits
the smaller fraction is used and the expm1/log1p remainders are evaluated
with stable normalized series, multiplying physical scale before
squaring the small logit change to preserve representable aggregates.
The extent change uses the anchored conversion-fraction difference,
scaled before tiny terms. For uncertain equilibrium displacement or
an unresolved nonzero gap/extent, authoritative results are null,
with raw values retained for diagnosis. True identical equal-
stoichiometry exact root gives zero gap and extent. Near a rounded
unequal-stoichiometry numerical root null is not an assertion of zero.
These numerical indicators are not universal relative-error proofs.

The parent #46 `binaryMixture` actually computes the ordinary ideal
mixture's G, entropy and activities. To preserve deep minority tails
we pass the minority as the first component and return
`parentSwapped` for label mapping; the parent reference retains its
own null/sign guards. Absolute G and entropy are from this parent;
the reaction-specific conserved totals, affinity, logit root,
curvature, KL gap and extent are computed separately. No nonideal
phase separation, general multi-species network or dynamics added.

## Public API and bounded input

JS `idealStoichiometricState(settings,z)` and
`solveIdealStoichiometricEquilibrium(settings,initialZ)` in
`js/ideal-stoichiometric-equilibrium.js`, Rust equivalents
`ideal_stoichiometric_state`, `solve_ideal_stoichiometric_equilibrium`
with `StoichiometricConfig`. Integer m,n in [1,4], I
(`conserved`) in [1e−9,1e9], kT in [1e−20,1e20],
each standard offset (`muA0OverKT`, `muB0OverKT`) in [−20,20].
z∈[−400,400] or ±∞ for pure endpoints, NaN rejected. Invalid input
throws/Err; root-error indicator over admitted threshold refuses.
Finite root is always interior under these model bounds. Result includes
initial/equilibrium states, raw root/residual/error, signed extent,
free-energy decrease and delta G (negative of decrease). All
null/Option fields are intentionally distinguished from zero.

## Verification and limits

- Independent Python mpmath 520-digit stationary point using Newton
  with analytic derivative, and direct G/KL consistency; 234 shared
  deterministic fixtures. Five SymPy differential/conservation identities.
- JS and pinned Rust actual runtime checks including pure endpoints,
  unequal stoichiometry, extreme minority, equal/delicate shift,
  subnormal aggregate gap, and opposite affinity/delta derivative signs.
- Julia independent 1900-bit reference and Wolfram exact symbolic
  source (vendor runtime unrun). Lean exact rational amounts,
  conserved extent, derivative sign and convexity identity, conditional
  KL balance and nonnegative inequality from supplied log bounds,
  exact rational bracket recurrence sign/order/width characteristic.
  No claimed real-log or floating-point theorem.
- Scalar bounded work and small bisection; no GPU/SIMD benchmark claim,
  actual apparatus, kinetics, generalized chemistry, UI or Pages work.
