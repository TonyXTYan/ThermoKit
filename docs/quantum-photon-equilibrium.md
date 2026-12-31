# Finite quantum gases and photon cavity equilibrium

Related to [quantum statistics #41](https://github.com/TonyXTYan/ThermoKit/issues/41)
and [photon gas #42](https://github.com/TonyXTYan/ThermoKit/issues/42).
This is a deliberately scoped backend stage. Existing Quantum Statistics,
Bose fluctuations, Blackbody and natural-unit F3 thermal-fields models
remain unchanged. The finite discrete-level massive-particle and
continuum equilibrium photon models below are distinct.

## Finite discrete ideal gas, grand canonical

Independent orbitals at stored energy E_i and positive integer degeneracy
g_i (spin or other multiplicity). Each level includes g_i identical
independent orbitals. Temperature enters as kT=k_B T in the same
energy unit as E and chemical potential. The orbital reduced energy is
x_i=(E_i−μ)/kT; z_i=exp(−x_i). For BE, FD and Maxwell–Boltzmann
(formal classical Gibbs-factor reference), respectively:

| Statistic | Mean occupation | Variance | log Ξ per orbital |
| --- | --- | --- | --- |
| Bose–Einstein | z/(1−z) | z/(1−z)² | −log(1−z) |
| Fermi–Dirac | z/(1+z) | z/(1+z)² | log(1+z) |
| Maxwell–Boltzmann | z | z | z |

BE requires μ strictly below the ground; FD chemical potential can exceed
levels. Classical is a formal noninteracting grand Gibbs-factor model;
outside the dilute regime it is not a physically justified quantum
approximation (negative formal classical entropy possible). The backend
flags whether all per-orbital occupations are ≤0.01 as a simple dilute
indicator, not a universal accuracy guarantee.

`finiteGrandGas` accepts `statistics: 'bose'|'fermi'|'classical'`, a
dense list of 1–256 levels with energy and optional integer degeneracy
(default 1, maximum 1e6), kT=1e−100–1e100, E in ±1e100 and reduced
energy span ≤1e6. For FD/MB provide `reducedMu=(μ−E0)/kT` inside
±1e6 (MB log occupation ≤100); BE instead provide
`logReducedGap=log((E0−μ)/kT)` inside [−40, log(1e6)].
The reduced coordinate, not the rounded absolute μ, defines the
model. For absolute chemical potential, retain stored-input product
remainder in the sum E0+kT μ_red; near-zero BE absolute cancellation
can be null because exponentiating its supplied log coordinate is
rounded. Exact stored E_i equality defines ground degeneracy even
when a nonzero reduced gap underflows binary64. Absolute/log energy
differences and pair log ratios retain relative energy moments and
log heat capacities for these distinct tiny levels; orbital x is a
binary64 approximation and may itself round the extremely tiny
reduced splitting away.

Return per-orbital mean/variance/logΞ and per-level count; total mean
N, number variance, zero-of-energy-relative moments, absolute energy
variance and, when resolved, mean absolute U. FD displayed counts
are capped at capacity and level degeneracy, while independent hole
counts and log holes preserve tiny vacancies. This is a grand-canonical
fluctuation calculation, not a fixed integer count. log Ξ is the sum
of g_i log Ξ_i; grand potential Ω=−kT log Ξ, entropy
S/k_B = sum g_i (log Ξ_i+x_i n_i), number susceptibility
dN/dμ=Var(N)/kT. BE positive entropy uses stable log terms; FD entropy
uses particles/holes, avoiding cancellation near filled states.
MB's 1+x entropy factor is formed from the stored product/difference
before dividing by kT. For signed absolute energy and formal signed
entropy, log-scaled positive/negative sums with inherited log-magnitude
uncertainty return null on cancellation unresolved at the 0.1% relative
resolution threshold. An identically zero set of terms gives exact 0.
The guard is conservative and heuristic, not rigorous interval arithmetic.

Positive quantities accumulate log weights before rounding, preserving
representable counts/moments after individual tails underflow.
Log companions retain information when positive linear fields round to 0
(for quantities identically zero, log sentinel is −Infinity; JSON
serialization may represent that as null, distinct from a finite
nonzero log or explicitly unresolved signed quantity). Energy relative to
ground and its variance/covariance use E−E0; absolute variance of total
energy uses E itself. For fixed grand mean N, temperature variation
requires adjusting μ; the heat capacity in units k_B is the centered
fluctuation combination

- w_i=g_i Var(n_i),
- c=sum w_i E_i/kT / sum w_i,
- C_N/k_B=sum w_i (E_i/kT−c)^2.

Instead of subtracting two large raw moments or rounding the centre to a
dominant level, evaluate the equivalent pairwise sum
sum_{i<j} w_i w_j[(E_i−E_j)/kT]^2 / sum w_i in log space.
This is the derivative along a **grand mean-N** path, not canonical
heat capacity or a generic fixed-μ heat capacity. Equal stored energies
give exact zero. The ground fraction is a finite-system mean occupation
fraction, not a thermodynamic-limit BEC diagnosis.

## Mean-number inversion

`solveFiniteGrandMean(settings,target)` matches a positive finite
grand mean N (1e−200–1e12; FD strictly below integer total capacity).
For BE, bisect the logarithmic positive pole gap. For FD, bisect reduced
chemical potential, using independently accumulated hole count for
targets over half capacity. For MB, use analytic log normalization;
a compensated difference from weight sum and log1p preserves near-zero
roots, with a cancellation guard if non-ground terms make the sign
unresolved. The numeric monotonic bracket is bounded and finite;
log-residual, coordinate/bracket, iteration count, hole choice and
coordinate-uncertainty estimate are diagnostic. Rounded log equality
does not certify a root on a Fermi plateau: the response (log count
slope from variance) determines identifiability, and unresolved root
status has null state. These are numerical guards and estimated
brackets, not strict IEEE interval certificates; exact Lean bracket
theorems assume endpoint inequalities and monotonic interpretation.
No infinite/zero μ endpoint is synthesised.

## Continuum equilibrium photon gas, SI

Two transverse polarisations, chemical potential zero, thermal
equilibrium and vacuum energy removed. Let u=aT⁴ with
a=8π⁵ k_B⁴/(15 h³ c³). Photon number density is
16πζ(3)(k_B T/(hc))³. For volume V:
U=uV, p=u/3, mean N=nV, S=4U/(3T), F=−U/3,
ln Ξ=U/(3k_B T), C_V=4U/T, energy variance k_B T² C_V
and number variance N ζ(2)/ζ(3). This continuum mode result is
consistent with existing F3 natural-unit u=π² T⁴/15 and
n=2ζ(3) T³/π² after restoring ℏ,c,k_B, checked against the
native blackbody exitance σT⁴ and independent Planck integrals.
`photonCavityEquilibrium` uses SI temperature K (1e−3–1e8)
and volume m³ (1e−18–1e18), pressure Pa, energies J,
entropy/heat capacity J/K. The continuum approximation requires
many thermally accessible modes; not every numerical volume and
temperature is a physically large cavity. Not a discrete finite-box
mode spectrum, number-conserving light gas or nonequilibrium beam.

`photonAdiabaticExpansion`: reversible uniform cavity expansion
with T V^(1/3) invariant, mean number and entropy invariant for this
equilibrium family, U scaling inverse V^(1/3), Q=0 and work by
radiation W=U0−U1. A stable log volume ratio and expm1 preserves
small signed W even when displayed endpoint quantities round together.
Both endpoints must satisfy numerical bounds.

The outgoing blackbody exitance is c u/4, distinct from pressure
u/3. `photonCavitySpectrum` delegates to the existing ordinary-Hz
Planck spectral law; Rust uses matching stable log form and native
mode helper where representable.

## Directional momentum flux

`photonDirectionMoments` computes energy-weighted Cartesian
direction second moments for explicit unit vectors and positive
weights (≤65536 directions; weights 1e−100–1e100; unit norm
tolerance 1e−10). Radiation momentum stress is u times these
moments, trace u for exactly unit vectors; outgoing one-sided
positive-z flux is cu times weighted mean max(n_z,0).
For a collimated +z beam, zz=1 and outgoing fraction 1; for
isotropic radiation they approach 1/3 and 1/4. These are local
momentum/energy fluxes, not per-reflection impulses (reflecting
wall momentum reversal is separate). Power-of-two weight
normalisation, product decompositions and disjoint finite
expansions retain small signed cross moments even when huge
opposite contributions cancel. Positive diagonal/flux terms use log aggregation whenever any intermediate positive term is subnormal, including partially rounded nonzero terms. If subnormal product uncertainty
can dominate a cross component, it is null with explicit
underflow-unresolved status. Neutral ideal analytic cross moments
need not be exactly zero for stored rounded sample directions.

`photonIsotropicMoments` uses deterministic uniform azimuth
and midpoint in cos polar angle, both even grid counts 4–256.
This is quadrature, not a random mechanical photon trajectory:
zz=(1−1/n_polar²)/3, outgoing fraction 1/4 for even polar counts,
with observed convergence toward isotropy. No measured Monte
Carlo uncertainty or GPU/SIMD speed claim; arbitrary directions
and hardware kernels require independently validated workloads.

## Validation

JS `js/quantum-photon-equilibrium.js`; typed Rust
`quantum_photon_equilibrium` matching camelCase/snake_case fields,
nullable signed values via Option. Python 360-digit mpmath
independent finite distributions, direct grand mean root and
Planck integrals; exact SymPy identities plus independent
1280-bit Julia reference. Wolfram symbolic source is supplied but
not runtime-verified locally. Pinned Lean implements actual finite
weighted pair reference, centered variance identity, gauge
invariance, conditional bracket bisection and width/count
properties, occupation relations, positivity and cavity algebra
under stated exact field hypotheses. This is not an IEEE,
physical continuum convergence or thermodynamic-limit proof.

```sh
node --test tests/quantum-photon-equilibrium.test.mjs
cargo test --manifest-path rust/Cargo.toml --test quantum_photon_equilibrium
python3 oracle/quantum_photon_equilibrium.py
julia --startup-file=no oracle/quantum_photon_equilibrium.jl
cd lean && lake build && lake env lean Check.lean
```

Remaining #41/#42: massive-particle finite box and 1/2/3D continuum
DOS, thermodynamic-limit BEC validity by dimension, canonical exact
N and ensemble comparison, interactive spectra/filling/bose
fluctuations integration, real stochastic direction/impulse
visualisation, UI/design and related links. No new gallery route,
GitHub Pages activation, production integration or default-branch
change accompanies this reference.
