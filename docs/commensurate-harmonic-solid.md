# Commensurate finite harmonic solid

Partial #29 backend, explicitly stacked on #45 at
`3ada0bc6a1c56b94cef0ebc5633840ffeec12f47`. Extends the existing
identical-oscillator stars-and-bars entropy and the parent oscillator
canonical formulas. No lab or production activation.

## Exact microcanonical model

A distinguishable independent harmonic mode i has nonnegative integer
occupation n_i and spacing w_i ε in a common positive energy unit ε.
The excitation Q=Σ_i w_i n_i excludes the constant zero-point energy
E0=εΣ_i w_i/2. All occupation vectors at exactly Q are equally counted.
Supported input: 1–24 modes, integer weights 1–64, Q and cutoff 0–192.
Empty subgroups are allowed only internally or by the split at either end.
The polynomial coefficient of x^Q in ∏_i(1−x^{w_i})^−1 is the shell
multiplicity Ω(Q). Start a[0]=1 and all other counts zero; add modes
one at a time, scanning upward e=w_i,…,Q and setting a[e]+=a[e−w_i].
This is the exact truncated product, including unreachable holes. No
occupation cutoff beyond the exact shell constraint is needed.

Counts use JS BigInt (decimal strings at API boundary) or checked Rust
u128. For each fixed Q, the number of weighted compositions is bounded
by the number of ordinary compositions at total ≤Q; more tightly,
for any nonempty fixed last mode, at most one last occupation is possible
per first M−1 ordinary occupations summing ≤Q. Thus Ω≤C(Q+M−1,M−1)
≤C(215,23)=5054915609196169769280868073525 (<2^102).
Every per-mode count is ≤Ω, exact first/second numerators are ≤192Ω and
192²Ω (<2^118). Each subsystem coefficient product is ≤Ω. The independent
integer binomial's largest intermediate is bounded by 215Ω (<2^110).
All native operations nevertheless use checked arithmetic.

For occupied shell Q, marginal count C_i(n)=Ω_{-i}(Q−w_i n), and
subsystem split C_A(e)=Ω_A(e)Ω_B(Q−e). Both sum to Ω(Q); exact moments
retain numerator strings/u128 and approximate displayed ratios use
Float64. Variance uses centered positive sums, not subtraction of
raw second moments. Exact weighted occupation numerators satisfy
Σ_i w_i Σ_n n C_i(n)=QΩ. Equal weights and reachable Q reduce to
the existing stars-and-bars formula. The displayed entropy is shell
S/kB=lnΩ; for empty shell there is no distribution or entropy.
Neighbor differences ln(Ω(Q+1)/Ω(Q)) and ln(Ω(Q)/Ω(Q−1)) are signed
finite-shell diagnostics, in inverse excitation units; they are null
when the adjacent shell is unreachable or beyond the supported Q range.
A signed difference is not a negative canonical bath temperature or
a claim about equivalence of ensembles. No finite disconnected-shell
sampling or ergodicity claim is made.

## Canonical comparison (positive bath only)

Use reduced kT=k_B T/ε, .25≤kT≤10^6. Group equal integer spacings and
call the actual parent #45 harmonic oscillator thermodynamics.
Sum group positive excitation log partitions, thermal energies,
entropy and heat capacity. Physical energies are in units ε, C_V in kB,
entropy in kB. The mean energy includes E0; zero point shifts F/log Z
but contributes no heat capacity. The high-temperature limit is M kB;
all gapped modes are exponentially frozen out at low T. The user can
vary frequencies through the common unit and integer weights, without
claiming an empirical or continuum Debye lattice spectrum.

Canonical probability of any finite displayed shell is
P(Q)=Ω(Q)exp(−Q/kT)/Z_thermal, with the **infinite untruncated**
analytic parent denominator; it is not renormalized over displayed
shells. Keep log probabilities (−∞ for impossible shells) even when
Float64 probability underflows. The displayed captured mass is computed
by log-sum-exp; numerical excursions above zero log mass within the
empirical guard are projected to display 1, raw log mass retained.
Omitted mass estimated by −expm1(log captured) is returned only when
well above scaled numerical uncertainty; otherwise null, not false zero.

Analytic omitted-mass comparator: if Σ_i w_i n_i>Qmax, then some mode
has w_i n_i>Qmax/M. For independent geometric occupations the union bound
is min(1, Σ_i exp[−w_i(floor(Qmax/(Mw_i))+1)/kT]).
This is a mathematical upper bound, not certified outward-rounded
floating-point output; log form retained. The bound can be loose.
The absolute logZ=logZ_thermal−E0/kT and free energy F=E0−kT logZ_thermal
are cancellation-guarded nullable, with separately labelled raw
diagnostics; no exact sign claim near unresolved cancellation.

## API and validation

JS `harmonicShellCounts(weights,maxExcitation)`,
`harmonicShell({weights,excitation,splitIndex})`,
`harmonicCanonicalSpectrum({weights,maxExcitation,kT})`.
Rust analogous typed functions. Exact counts decimal/u128; log probabilities
can be −∞ as documented. No renderer or device.
Independent Python exact enumeration/recursive counts, 400-digit mpmath
canonical and three SymPy derivative identities; Julia exact separate
polynomial multiplication and 1536-bit canonical; Wolfram source-only
runner with explicit test failure exit (vendor runtime unrun). Lean
actual well-founded Nat coefficient/marginal algorithms, shell ground,
recurrence and marginal sum proofs, exact moment normalization,
excitation additivity and finite geometric partition algebra. These
do not certify IEEE computations or actual material thermodynamics.
Bounded scalar/short DP workload; no measured GPU/SIMD acceleration.
