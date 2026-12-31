# Finite photon joint fluctuations and supplied thermal sampling

Related issue #42. This is a renderer-independent virtual **fixed-shape
finite ideal PEC thermal cavity** extension of the actual
[finite thermal mode spectrum](finite-thermal-photon-modes.md). It is not a
ray trajectory, a real cavity specification, material model, vacuum/Casimir
pressure, or a thermodynamic-limit proof. Photon number is not constrained:
the ideal zero-chemical-potential thermal ensemble is assumed. No photon
interactions or equilibration mechanism are simulated.

## Retained equilibrium

The parent units are E_unit = π ħ c / L_unit; length is in L_unit,
kT in E_unit, volume V = Lx Ly Lz. The validated parent bounds remain
.25 ≤ Li ≤ 4, .02 ≤ kT ≤ 8, inclusive mode-index cap 0–20 (the parent's
listing cap). Each allowed index triple has g = 1 or 2 independent
polarizations. With reduced frequency x = energy/kT, the single-polarization
occupation is geometric: P(n=j) = (1−q) q^j, q = exp(−x). Thus its mean
is q/(1−q), variance q/(1−q)^2. The grouped count is the sum of g
independent occupations, not one geometric with a rescaled energy.

For each triple define the five feature coefficients a = (1, x, x fx,
x fy, x fz), with parent direction weights fi = (ni/Li)^2 / sum_j(nj/Lj)^2.
The returned vector order is photon number, U/kT, and three diagonal stress
works Wi/kT. Independence gives retained mean = sum(g mean(n) a) and
covariance = sum(g Var(n) a a^T). This is a positive semidefinite Gram
matrix mathematically; its thermal energy variance agrees with the parent's
dimensionless heat capacity. Since fx+fy+fz=1, energy is the trace of
stress work and the corresponding energy row and variance are sums of the
stress rows and entries. Floating residuals are raw numerical diagnostics,
not corrected entries or absolute error certificates.

Pressure is Wi/V, expressed in E_unit/L_unit^3; pressure covariance therefore
uses (kT/V)^2 times the stress-work block, and number-pressure covariance
uses kT/V. These are equilibrium thermodynamic diagonal stress fluctuations
from mode populations, not instantaneous wall collision impulses. No
off-diagonal Maxwell stress inference is made. The continuum pressure,
ray pressure/flux and directional sampling remain the distinct prior
backend scopes.

Positive retained means/covariances use log-add-exp before display conversion.
For cap zero the matrix and mean are structurally zero, log entries and
correlations null. Finite logarithms identify positive tails even if a
display value underflows. Correlations are computed from log covariance
and log diagonal variance, with numerical excess above one bounded to one;
this is a display rounding safeguard, not a proof of floating PSD.
Each omitted covariance has a mathematical bound: group number variance
uses the parent's positive omitted number-variance bound, each energy/stress
diagonal uses its heat-capacity bound, and cross entries use the geometric
mean of their two bounds by Cauchy–Schwarz. Returned upper/logUpper values
are ordinary binary64 evaluations of these mathematical expressions,
not outward-rounded numerical certificates. The retained cutoff need not
approximate the full spectrum closely.

## Supplied thermal draws and finite-sample comparison

`finitePhotonJointFluctuations(config)` returns the retained expected means,
covariance, correlations and pressure statistics. Rust exposes
`finite_photon_joint_fluctuations` with the same vector order. JS
`finitePhotonThermalSamples({lengths,kT,cap,uniforms})` and Rust
`finite_photon_thermal_samples` accept 1–4096 dense rows, each containing
exactly one supplied finite uniform in [0,1) per polarized mode, at most
1,000,000 total uniforms. Ordering is parent lexicographic (i,j,k) and
polarizations consecutively within each triple. Cap zero accepts empty
rows. No hidden RNG or seed is used; all rows are supplied by the caller.

Each polarized occupation is floor(−log1p(−u)/x). Its exact mathematical
bin is half-open [1−q^n, 1−q^(n+1)). If the evaluated quotient lies within
128 binary64 eps × max(1,quotient) of a positive integer, the batch refuses
atomically: the stored inputs/approximate geometry cannot reliably resolve
the threshold. Exact u=0 is in bin zero. This conditioning margin is a
practical conservative policy, not a formal floating-point bound. The
sample vectors and realized pressures are separate from the expected
ensemble fields; sample covariance/variance use a symmetric online
centered outer-product update and n−1 denominator, null when only one
row. They are raw numerical sample statistics; in particular a small
signed empirical cross-covariance is not a certified sign. The conditional
mean standard error is sqrt(diagonal covariance / number of rows), evaluated
in the log domain. This is valid for independent ideal uniform draws
across rows and polarizations, **not** an accuracy guarantee for arbitrary
supplied deterministic rows, correlated streams or a single realization.
A deterministic external test stream illustrates convergence. Finite
seeded test rows reproduce the same computations but are not a claim of
mathematical IID pseudorandomness.

## Evidence and implementation limits

The exact Lean reference evaluates finite Gram entries, append and symmetry,
energy-row trace, five-feature quadratic expansion and conditional
nonnegativity, geometric variance algebra, integer occupation sample
trace and bounded rational inverse-CDF bin search with sound interval and
fuel properties. It proves no floating-point, electromagnetic PDE or
empirical model theorem. JS and pinned Rust execute the retained algorithms;
Python 100-digit direct moments/quantiles + SymPy, independent Julia
384-bit fixtures and Wolfram source supply cross-checks. The vendor
Wolfram runtime was not available. All work is CPU scalar finite enumeration
and bounded supplied sample accumulation; no unmeasured GPU/SIMD claim.
No production lab, Pages, promotion or merge is involved.
