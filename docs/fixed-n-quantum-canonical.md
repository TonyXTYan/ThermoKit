# Fixed-N finite quantum gas canonical reference

Bounded headless reference for #41, complementary to the grand-canonical finite-level model in #53 and enumerated Gibbs model in #45. It does **not** depend on those unmerged branches, and adds no new lab/production route.

## Model

Noninteracting indistinguishable particles occupy a supplied list of grouped single-particle energies, with degeneracy (g_i) counting the number of independently available orbitals. The canonical particle number (N) is exactly fixed in each configuration, unlike a fixed grand *mean* number. No interaction, continuum thermodynamic limit, phase transition, infinite homogeneous gas, finite-volume condensation criterion or grand-canonical fluctuation equivalence is implied.

For each level and occupation (n_i), the canonical coefficients are:

- BE: `choose(g_i+n_i−1,n_i)`, counting configurations of identical bosons over degenerate orbitals.
- FD: `choose(g_i,n_i)` for (n_i≤g_i), zero above capacity.
- MB: `g_i^n_i/n_i!`, the formal classical indistinguishability (Gibbs normalization) convention. This is not a count of quantum microstates; its formal finite-system entropy need not be nonnegative in all admitted states. The occupation probabilities coincide with the fixed-N multinomial classical gas, not an independent Poisson particle-number distribution.

With energy reference (E_*=\min_i E_i) and (x_i=(E_i-E_*)/(k_BT)), multiply each coefficient by `exp(−n_i*x_i)`. The bounded truncated polynomial product gives shifted canonical partition coefficient (Z_N^*) at degree (N); absolute log partition is `log(Z_N*)−N*E*/kT`. The physical free energy is evaluated separately as `N*E*−kT*log(Z_N*)`: a reduced absolute log shifting to an unrepresentable subnormal does not erase a representable physical energy. Absolute or signed-cancelling terms are nullable, not silently zero. Partition log accumulation retains the positive rare excited-state contribution with log1p.

The dynamic program combines levels by summing over possible occupation (0≤n_i≤N) (FD additionally capped). The exact rational Lean recurrence is independently equivalent to enumerating the admissible fixed-N sector; it proves all states have exactly (N) particles and nonnegative weight when coefficients are nonnegative.

Occupation moments are computed with separate pair marginals from products of all other level coefficient rows; integer-centered occupation products retain rare hole contributions even when the displayed conditional mean rounds to an integer. Variances, off-diagonal covariance and row residuals are reported. The covariance matrix is symmetric by construction; row sums are independently checked diagnostics, not forced by adjusting the entries. Cross-covariance near cancellation may be null. A fixed total means `Var(sum(n_i))=0`, not zero individual occupation fluctuation. For a fixed N, shifting every energy coordinate leaves energy variance invariant. The implementation tries each level as a reference and reports the best-conditioned covariance contraction, or null if none meets the cancellation guard. The alternate direct DP energy variance is a raw diagnostic, not an independently certified scalar. Canonical heat capacity divided by (k_B) is the dimensionless energy variance for T-independent levels.

Entropy is the conditional Shannon entropy of occupation probabilities plus expected log multiplicity, computed as stable mixture entropy (retaining tiny rare-state tails) rather than cancellation of `logZ + U/kT`. Fully filled finite FD levels have one configuration, zero entropy and variance; equal-energy systems have zero energy variance but may have substantial occupation variance. No identification of finite ground-state occupation with thermodynamic-limit condensation.

## Numerical scope and API

`fixedNCanonicalGas({statistics,levels,particles,kT})` in `js/fixed-n-quantum-canonical.js`; Rust `fixed_n_canonical_gas` in `thermokit::fixed_n_quantum_canonical`. Statistics strings: `bose`, `fermi`, `boltzmann`. Each level has finite `energy` (same units as (k_BT)) and integer `degeneracy` 1…64. At most 12 level groups and 24 particles; (10^{-100}≤k_BT≤10^{100}), absolute single-level energy ≤1e100, and dimensionless total thermal spread (N(\max E-\min E)/(k_BT)≤300). Reduced level gaps >0 must be at least 1e-50 and distinct stored energies must remain distinguishable in the reduced coordinate. The explicit small domain ensures no direct weight underflow in the finite coefficient recurrence, not a guarantee for arbitrary FP cancellation; invalid/unresolved domains are rejected or signed quantities returned null. Normal physical free energy remains available when an absolute reduced log is outside the representable domain. The guards intentionally leave some pathological cases unresolved; diagnostics are not rigorous interval bounds. Physical mean energy and free energy use the original reference and conservative cancellation checks. Energy above reference, reference energy, relative/raw log partition, physical/relative energy outputs, occupation moments and covariance are separately exposed.

BE/FD integer multiplicities are constructed with exact BigInt/u128 recurrence then converted for numerical weighted calculations. MB coefficients are finite bounded formal factors. Positive recurrence weights and compensated sums are used; relative partition separately uses log-sum. Independent high precision tests are empirical validation of admitted cases, not proofs of FP evaluation. Runtime work for coefficient products/pair marginals is bounded by the caps (small L,N); no GPU/SIMD implementation or unmeasured performance claim. Finite box spectrum enumeration, dimensional continuum DOS, wider logarithmic temperature ranges, macroscopic limits and production controls remain future work.

## Reproducible evidence

- `node --test tests/fixed-n-quantum-canonical.test.mjs`; Rust pinned integration test `fixed_n_quantum_canonical`: fixed N/degenerate exact factors, full FD capacity, grand-marginal distinction, shift, cold tails and rare-hole covariance under all six permutations. Includes physical free energy at ±1e-300 with dimensionless absolute-log underflow.
- `python3 oracle/fixed_n_canonical_reference.py`: 198 independent exhaustive 260-digit references, five exact SymPy combinatoric/count/derivative identities. `julia --startup-file=no oracle/fixed_n_canonical_reference.jl` independently enumerates with exact BigInt multiplicity and 900-bit BigFloat.
- `lean/ThermoKit/FixedNCanonical.lean`: rational partition coefficient recurrence, exact sector length/weight/number invariants, sector enumeration and recurrence equivalence, finite exact multiplicity examples, mixture variance, integer-centered covariance, fixed-number gauge invariance. No claim of host floating point or arbitrary transcendental proofs.
- `wolfram/FixedNCanonical.wl` and `wolfram/CheckFixedNCanonical.wls`: independent exact enumeration source with fail exit test runner, vendor runtime **unrun**.

No production UI, deployment, release or issue closure.
