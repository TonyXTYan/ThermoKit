# Finite isolated two-state spin entropy and negative temperature

Headless backend extension to the reviewed noninteracting equilibrium
paramagnet #45. Different from #55 finite accessibility/quench and #73
live positive-temperature ramp. Fixed bounded spectrum, isolated
counting and canonical comparison only. No negative-temperature bath,
unbounded oscillator/gas, interacting Ising, physical magnetic apparatus,
or dynamical energy-transfer model.

## Energy and exact state counts

For N distinguishable independent two-state spins with identical
positive level gap Δ, let k count the excited levels. The fixed
Hamiltonian has energies ±Δ/2 per spin, so U/Δ = k−N/2;
the ground spin is +1 in this convention. Exact shell multiplicity
Ω(k)=C(N,k), total 2^N. An alternative cumulative volume convention
counts all shells at or below the specified energy:
Γ(k)=sum_{j=0}^k C(N,j). The Boltzmann shell entropy is kB log Ω,
the Gibbs volume entropy is kB log Γ. These are distinct finite-system
entropy definitions; this lab illustrates their consequences rather
than declaring one universally appropriate.

Return exact decimal strings for shell, volume, total and excluded
higher multiplicity; do not parse these as approximate floating
point counts. N is bounded to 1–120. Native multiplicative row
recurrence C(N,k+1)=C(N,k)(N−k)/(k+1) uses exact JS BigInt or Rust u128.
Every count ≤2^120, and the intermediate product ≤120×2^120<2^127;
the equal-gap exchange product is bounded by 2^(N_A+N_B)≤2^120.
The implementation validates exact row/partition totals. The Lean
reference implements an independent Pascal row and the native
multiplicative row recurrence, with exact sum/length, conditional
division/row certificate and exchange-support/integer-bound
characteristics. It does not automatically verify the host runtime.

## Finite-difference inverse temperatures

For either count A(k)=Ω(k) or Γ(k), the dimensionless inverse
temperature βΔ, where β=1/(kBT), is represented by a finite difference.
The forward value is log[A(k+1)/A(k)], backward is log[A(k)/A(k−1)],
centered is half log[A(k+1)/A(k−1)]. All three conventions are shown
as distinct values; outside the available energy grid a difference
is unavailable. For βΔ=0 the reduced kBT/Δ is divergent and the
API returns null with status zero-inverse-temperature, not zero
temperature. Otherwise kBT/Δ=1/(βΔ). These are finite differences,
not a differentiable-temperature theorem for all finite ensembles.

The shell derivative changes sign on the upper population-inverted
half. In particular the centered shell sign follows
(N−k)(N−k+1)−k(k+1)=(N+1)(N−2k), with exact zero at the middle of
an even system. Forward/backward differences can differ around the
entropy maximum; they are not forced into a single label.
Volume βΔ is strictly positive wherever an adjacent shell exists:
Γ grows even on the inverted half. Stable log-ratio using the exact
integer difference prevents the tiny positive derivative from
rounding away near the top (N=120, k=120 backward ≈7.523×10^-37).
The volume entropy display itself can round to the total entropy;
the separate exact excluded count and stable entropy deficit retain
the small distinction.

Negative β in the shell convention describes the bounded inverted
spectrum, not a temperature below absolute zero on a colder–hotter
scale. β=0 is the uniform canonical point, and decreasing β makes
higher energies relatively more favorable. An unbounded spectrum
does not generally admit this negative-β partition function.
We make no claim about a negative-temperature reservoir or the
validity of extending the positive-temperature live-bath dynamics.

## Isolated equal-gap exchange

Two independent subsystems of sizes N_A,N_B≥1 and total size ≤120
exchange excitation number at fixed total K and fixed identical gap.
The allowed microstate multiplicity for j excited spins in A is
C(N_A,j) C(N_B,K−j); the exact total is C(N_A+N_B,K).
The API returns the support, decimal-string counts, normalized
probability, exact mode tie handling and conditional equilibrium
mean/variance (hypergeometric distribution). Neighbor entropy
changes use log[Ω_joint(next)/Ω_joint(current)], with exact
integer comparison sign. An unavailable adjacent state is null;
multiplicity increase is not a transition rate or guaranteed
dynamical direction. For example an inverted subsystem and a
low-excitation one at the same fixed gap can have an energy-transfer
step toward the latter with greater joint shell multiplicity.
This is an exact isolated combinatorial comparison, not coupling or
transport simulation. Volume entropy is not substituted into this
fixed-total-energy shell counting.

## Bounded signed canonical reference

Use reduced signed βΔ=b in [-100,100] (nonzero |b|≥10^-100) with
the same fixed two-state Hamiltonian. Excited and ground populations
are p=1/(1+exp b), q=1/(1+exp(-b)); the parent #45 probability and
log-partition API is reused by mapping its reduced field to b/2
at unit moment/unit positive thermal energy. This is a mathematical
probability mapping: the fixed Hamiltonian here is not reversed.
The physical β is signed and the spectrum remains bounded.
The user can compare the canonical β to a shell finite difference,
but there is no exact finite-N equivalence assertion.

Partition log = N log[2 cosh(b/2)], mean U/Δ = −N tanh(b/2)/2,
variance (U/Δ) = N p q, C/kB = N b² p q, entropy
−N[p log p+q log q]. Heat capacity is nonnegative on both signed
canonical branches. The finite canonical free energy F/Δ is
−log Z/b for b≠0 and null at b=0. Tiny probabilities/log probabilities,
minority mean populations and excess log partition above the
dominant weight are displayed separately; a rounded majority
probability or absolute energy can reach an endpoint before the
rare occupations vanish. Stable near-zero log-cosh and entropy
deficit retain the order-b² correction. At |b|≥1 the entropy
deficit is N log 2 minus the actual entropy, avoiding a false
overshoot of the entropy ceiling. The canonical comparisons use
exact model formulas but floating-point evaluations are not
certified enclosures.

## APIs and evidence

JS `isolatedSpinMicrocanonical`, `isolatedSpinExchange`,
`boundedCanonicalSpinBeta`; Rust snake_case counterparts.
Independent Python exact integer/Fraction counts and 280-digit
canonical references (280 shell +120 exchange +240 canonical and
four SymPy identities), exhaustive independent Pascal 7380 shells
in each native port, Julia BigInt/1024-bit independent reference.
Lean exact recurrence and conditional characteristic identities.
Vendor Wolfram independent 300-digit source is provided; vendor
runtime unavailable. No GPU/SIMD claim for bounded tiny count rows.
The parent #45 must integrate first (including its historically
cancelled unrelated WebGL install gate), then retargeted CI and
owner review. No production UI, GitHub Pages or release.
