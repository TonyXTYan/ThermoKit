# Finite hard-wall box spectrum and DOS reference

Scoped headless #41 backend. Supports a **single particle** in a 1–3 dimensional rectangular hard-wall (Dirichlet) box, not a periodic box, real gas interaction, continuum BE/FD distribution, thermodynamic-limit condensation, or an N-body cutoff error guarantee. This complements supplied finite levels in #59 and grand-canonical #53 without importing unmerged code.

## Spectrum and exact counting

The physical scale is $E_{unit}=\pi^2\hbar^2/(2mL_0^2)$. Choose positive integer weights $w_i=L_0^2/L_i^2$ (restricting the admitted inverse-square aspect ratios), and integer modes $n_i=1,2,\ldots,M_i$. Then $E/E_{unit}=\sum_i w_i n_i^2$. The constant integer spin multiplicity represents degenerate internal states, not field-dependent splitting. An anisotropic rectangular box is allowed within the integer ratios; no generic real aspect-ratio solver is claimed.

The exact algorithm enumerates Cartesian tuples, groups equal **integer** energy indices, returns shell degeneracy with spin, sorted cumulative counts, and a sparse occupied-bin histogram with integer bin width. Density means count divided by dimensionless bin width; omitted zero bins have count zero *in the enumerated set*. Every tuple occurs once. A rectangular coordinate cap may omit some states with lower energy than other enumerated ones. The first omitted index is exactly
`groundIndex + min_i(w_i*((M_i+1)^2−1))`.
The spectrum is complete for integer indices through `firstOmittedIndex−1`; any result beyond is explicitly partial (at least the enumerated count). An occupied histogram bin is complete only if its entire integer interval ends before the first omitted index.

The leading Weyl comparator is the volume of the positive-orthant ellipsoid,
`spin * orthantUnitBallVolume(d) * E_index^(d/2) / sqrt(product(w))`,
with constants 1, π/4, π/6 for d=1,2,3. It is an asymptotic continuum comparison, **not** a finite shell count. Subnormal positive Weyl tails use log scaling before conversion. Physical DOS per energy unit would divide the dimensionless density by (E_{unit}).

## Single-particle finite partition and controlled tail comparison

Reduced temperature `tau=k_BT/E_unit`. For axis i, the shifted excitation index $q_i=w_i(n_i^2-1)$ and shift removes the ground index. The complete rectangular finite spatial partition factorizes into the product of positive Gaussian axis sums $S_i=\sum_{n=1}^{M_i}\exp[-w_i(n^2-1)/\tau]$. Spin multiplies the total and does not alter the energy distribution. The backend keeps the log of the positive excited spatial contribution by summing the nonempty subset products, avoiding lost subnormal aggregate tails. The absolute unshifted log is `logShiftedPartition−groundIndex/tau`; near cancellation its authoritative value is null and raw value is explicitly diagnostic. The guard uses a conservative relative cancellation threshold of 1e-8, not a proof of FP error.

For the **infinite** box, the omitted shifted axis sum $T_i=\sum_{n=M_i+1}^{\infty}\exp[-a_i(n^2-1)]$, $a_i=w_i/\tau>0$, obeys the mathematical comparison
`firstTerm ≤ T_i ≤ firstTerm/(1−exp[-a_i*(2*M_i+3)])`.
The ratio of consecutive terms beyond the first is at most the displayed geometric ratio, since the integer square gap grows. Divide by finite (S_i); the full-to-finite omitted ratio is $\prod_i(1+T_i/S_i)-1$. Its lower/upper comparison uses positive nonempty subset products in log space, retaining log ratios even if ordinary fractions round to 0 or 1. Omitted fraction is ratio/(1+ratio). Numerically returned values approximate the mathematical bounds; they are **not certified outward-rounded FP intervals**. They bound the single-particle partition sum, not finite energy means, variance, thermodynamic-limit phase criteria, or N-body partition error. Higher caps typically tighten the comparison; when the bound is loose a larger cap/another model is needed, not an extrapolated claim.

Finite positive moment sums use log aggregation before conversion. Because axes are independent under the finite single-particle measure, excitation mean and variance add. Each axis variance is evaluated as the positive pair sum `sum(i<j,p_i*p_j*(q_i−q_j)^2)`, avoiding subtraction of nearly equal moments. Heat capacity divided by (k_B) is finite energy-index variance divided by (\tau^2), with physical T-independent levels. Separate log moments retain information below representable ordinary Float64 values. Log −∞ means exactly zero when only the single ground term is admitted, or the zero mathematical lower comparator described below.

The continuum single-particle comparison uses Gaussian integral $I_i=\sqrt{\pi/a_i}/2$. Decreasing nonnegative integrands give `max(0,I_i−1) ≤ sum_{n=1}^∞ exp(−a_i*n*n) ≤ I_i`; products give the corresponding unshifted partition comparators. The lower bound is deliberately replaced by zero when any (I_i≤1+10^{-8}), including numerically delicate threshold cases. It is a conservative trivial bound near that threshold, not a claim that the exact mathematical positive lower expression is zero. This is a leading single-particle/dilute classical reference only; not continuum BE/FD occupation statistics.

## APIs and validation scope

`hardWallBoxSpectrum({weights,caps,spin,binWidth})`, `hardWallCountAt({weights,caps,spin,index})`, `hardWallWeylCount({weights,spin,index})`, `hardWallSingleParticlePartition({weights,caps,spin,tau})` in `js/finite-hard-wall-spectrum.js`; Rust typed equivalents in `thermokit::finite_hard_wall_spectrum`. Dimension 1–3, integer weights 1…1024, per-axis caps 1…64, spin 1…64. Exact mode tuple count ≤64³, total degeneracy ≤64⁴. Integer bin width 1…1e7; integer count index 0…1e12, Weyl real index in the same range. Reduced temperature 1e-6…1e12. Reject malformed arrays, nonfinite and out-of-domain values. Numerical log bounds remain approximate, no outward-rounding certification or universal precision claim. This scalar/limited integer grouping implementation has no GPU/SIMD acceleration or unmeasured performance claims.

- `node --test tests/finite-hard-wall-spectrum.test.mjs` and pinned Rust integration test: exact counts/partial completeness, maximum tuple volume, finite moments, tail convergence and cold aggregate subnormal cases, nullable signed log and continuum boundary.
- `python3 oracle/finite_hard_wall_reference.py`: 263 independent exact Cartesian/100-digit Gaussian/Jacobi theta fixtures, including actual infinite-tail comparison using direct or transformed reference, plus five exact SymPy identities.
- `julia --startup-file=no oracle/finite_hard_wall_reference.jl`: independent exact Cartesian and 384-bit direct/Jacobi reference, actual 13,629 checks.
- `lean/ThermoKit/FiniteHardWall.lean`: exact integer mode tuple enumeration, mode count/validity/completeness, omitted-axis bound, exact shell examples, finite geometric recurrence and dominated tail inequality, positive subset product and variance identities. These are exact algorithm characteristics under explicit hypotheses, not a proof of host exponentials, real integration, empirical physics or absolute FP enclosures.
- `wolfram/FiniteHardWall.wl` and `wolfram/CheckFiniteHardWall.wls`: independently structured finite exact/symbolic source and failure-exit checks; vendor runtime **unrun**.

No new production route, no deployment, no issue closure. Next possible work is validated finite-box quantum-gas composition at explicit cutoffs, continuum DOS distribution integrals, and separate physical regime/thermodynamic-limit analysis.
