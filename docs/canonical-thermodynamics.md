# Canonical partition functions and equilibrium heat capacities

Headless numerical reference for #40, #29 and #31. This is a grouped
backend slice, not a new lab, a change to the existing Boltzmann/entropy/
Ising gallery, or a complete magnetisation dynamics implementation.
The existing six-level [Boltzmann distribution](../js/boltzmann.js),
microcanonical [Einstein solid](microstates.md), and grand-canonical
[quantum modes](../js/quantum-modes.js) retain their distinct ensembles.
The general functions below reproduce their overlapping special cases
in independent tests.

## Domain and units

All inputs use one consistent energy unit. `kT` is thermal energy
(kBT), not temperature in kelvin. Entropy and heat capacity are
reported in units of kB. Energy, free energy and energy variance use
the energy unit, energy unit squared for variance. The magnetic energy
is −μB s with s=±1 and μ times B in the chosen energy unit; susceptibility
is ∂M/∂B at fixed kT. Physical conversion is the caller's responsibility.
The synthetic softmax score/temperature analogy is dimensionless.

Bounded floating inputs: finite energy/score |E| ≤ 10¹²⁰, thermal
energies and oscillator/Debye spacings in [10⁻¹²⁰,10¹²⁰],
1–1,024 dense levels with positive integer degeneracies up to
2⁵³−1, oscillator mode/spin/atom count 1–10⁹. The paramagnet accepts
positive moment 10⁻⁶⁰–10⁶⁰ and signed field magnitude ≤10⁶⁰
(nonzero magnitude ≥10⁻¹²⁰). Sampling seed is nonzero uint32,
draw count 0–10⁶. Debye quadrature panels 32–65,536, divisible by four.
Nonfinite/malformed/out-of-domain inputs reject. No arbitrary
precision or global host-FP error guarantee is claimed.

## Finite Gibbs ensemble

```js
import { canonicalGibbs, canonicalVariationalGap, sampleCanonical,
         syntheticSoftmax } from './js/canonical-thermodynamics.js';
const levels = [{energy:0,degeneracy:1}, {energy:1,degeneracy:3}];
const r = canonicalGibbs({levels,kT:1});
const comparison = canonicalVariationalGap({levels,kT:1,trial:[0.5,0.5]});
const draws = sampleCanonical(r.prob,10000,42);
const scores = syntheticSoftmax([1002,1001,1000],0.8);
```

Use ground energy E₀=min E and xᵢ=(Eᵢ−E₀)/kBT.
The shifted log partition is log Z′=log sum gᵢ exp(−xᵢ);
log Z=log Z′−E₀/kBT. Grouped level probability
pᵢ=gᵢ exp(−xᵢ)/Z′; individual microstate probability is pᵢ/gᵢ.
S/kB=log Z′+sum pᵢxᵢ, whereas level Shannon entropy is
−sum pᵢ log pᵢ. They differ by expected log degeneracy. Mean energy
and variance are central moments; C/kB=Var(E)/(kBT)². Fixed
levels/degeneracies and positive T are assumed.

Log-sum-exp is evaluated around the maximum log weight, with
log1p for the remaining relative weights and a separate correction
in each log probability. Positive weighted moments aggregate in
log space when individual weights or terms approach underflow.
This retains collective tails that round to zero individually.
The result provides `ground`, `shiftedLogZ`, `logZ`, `Z`,
`freeEnergyRelative` = −kBT log Z′, `freeEnergy`,
`meanAboveGround`, `meanEnergy`, `variance`, `entropy`,
`levelEntropy`, `heatCapacity`, `prob`, `logProb`, and
per-level shifted Boltzmann factor/log factor plus degeneracy.
Z is null if its absolute log is unresolved or its exponentiated
value is outside the nonzero finite storage range. A displayed
probability can round to zero even when its log remains finite.

**Cancellation policy.** Absolute logZ and F may be obtained by subtracting
large nearly equal terms. When their cancellation is within a
conservative host-relative band (64ε times operand sum), both
are null and `absoluteResolved=false`, not a misleading zero/sign.
Relative fields remain available. The high-temperature mean uses
error-free binary product expansions of degeneracy×energy and
separate expm1 thermal corrections, retaining otherwise lost signed
cancellation. A signed mean that remains unresolved relative to
its term scale (128ε) returns null with `meanResolved=false`.
This is a conservative condition indicator, not an exact
floating-point certification of every returned digit. Energy
shifts smaller than the input float's spacing cannot be recovered.

The variational comparison assumes uniform probability inside
each degenerate level. For a normalised trial q, F(q)−F(Gibbs)
=kBT D(q||p). The implementation uses the nonnegative generalised
KL term p[(1+δ)log(1+δ)−δ], δ=(q−p)/p, small-δ series,
and log-probability/tail aggregation where needed. Near-uniform
model weights are compared by integer-degeneracy differences and
expm1 of stored energy differences, and trial differences are
formed before rounding display probabilities; tiny model imbalance
can therefore be visible even when plotted p equals q. The local
uncertainty indicator rejects unresolved near-uniform differences;
for general nonuniform comparisons below 10⁻²⁴ divergence it
reports divergenceResolved=false with null divergence/gap/trial F
rather than a fabricated zero or tiny value. This is conservative,
not a rigorous global floating-point KL error bound. It does not
promise accuracy below the resolution of stored inputs. The returned divergence is dimensionless;
`gap` is energy; `trialFreeEnergy` may be null if the
absolute comparison is unresolved (`trialResolved=false`).
Sampling consumes a continuing deterministic xorshift32 stream,
returns counts and next seed, and draws using the finite cumulative
distribution. Probabilities below the generator resolution cannot
be individually sampled reliably; no cryptographic or physical
randomness claim.

Synthetic softmax uses E=−logit and dimensionless temperature,
returning normalised token probabilities/log probabilities, entropy
in nats, log-sum-exp, shifted log-sum-exp and formal free energy.
Score shifts leave probabilities unchanged for resolved differences.
This is an algebraic analogy, not actual model energy, temperature,
or product logits. Top-k/nucleus truncation and live UI remain later.

## Independent oscillator and Debye model

```js
import { einsteinCanonical, oscillatorPopulation, debyeCapacity }
  from './js/canonical-thermodynamics.js';
const solid = einsteinCanonical({spacing:1,kT:0.25,modes:300});
const occupancy = oscillatorPopulation({spacing:1,kT:0.25,maxOccupation:12});
const debye = debyeCapacity({theta:1,kT:0.25,atoms:100,panels:2048});
```

For one harmonic oscillator x=ε/kBT, q=e⁻ˣ,
Z=e⁻ˣ/²/(1−q), mean occupation q/(1−q),
U=ε/2+ε q/(1−q), F=ε/2+kBT log(1−q),
S/kB=−log(1−q)+xq/(1−q), C/kB=x²q/(1−q)².
The zero-point term shifts U and F but not entropy or heat capacity.
Use expm1/log1p for the high-temperature limit and log-domain tails
for low T. `perMode` and `total` are independent-mode quantities;
the absolute cancellation flag applies as above. `oscillatorPopulation`
returns the finite geometric probabilities/log probabilities from n=0
through maxOccupation plus the analytic tail q^(maxOccupation+1),
not a renormalisation of the truncated vector. At x→0,
C/kB→1 per oscillator, giving 3 per atom for 3N modes; at x→∞
heat capacity is exponentially frozen. This is canonical, not
the existing exact microcanonical stars-and-bars model.

The Debye heat capacity uses x=θ/kBT (θ is the Debye **energy**,
kB times Debye temperature). Per atom:

$$
C_V/k_B = 9 x^{-3}\int_0^x z^4\frac{e^{-z}}{(1-e^{-z})^2}\,dz
$$

For x≤1 integrate 9∫₀¹ u² C_mode(xu)du, avoiding tiny-interval
division. For x>1 integrate the thermal variable up to min(x,64)
and scale by 9/x³ in log space. The analytic omitted integral
bound for x>64 is e⁻⁶⁴(64⁴+4·64³+12·64²+24·64+24)/(1−e⁻⁶⁴)²,
scaled by 9/x³. Composite Simpson fine vs half panels reports
a |fine−coarse|/15 **error estimate**, not a rigorous global error
bound. The analytic tail bound is evaluated in ordinary floating
arithmetic (not outward-rounded interval arithmetic). Total
heat capacity and error indicators scale count inside the log
domain when per-atom values would underflow. Output perAtom,
heatCapacity, quadratureEstimate, tailBound, lowTemperatureReference
(per atom 12π⁴/(5x³), null for x<1), and highTemperatureLimit
(total 3N). Finite-size/real material corrections are not asserted.

## Noninteracting paramagnet

```js
import { equilibriumParamagnet } from './js/canonical-thermodynamics.js';
const spin = equilibriumParamagnet({field:-0.5,moment:2,kT:1,spins:100});
```

For h=μB and x=h/kBT, Z₁=2cosh x, Z_N=Z₁ᴺ,
magnetisation per spin M=μ tanh x, U=−h tanh x,
S/kB=log(2cosh x)−x tanh x, C/kB=x² sech² x,
χ=μ² sech² x/kBT. Stable q=exp(−2|x|) formulas preserve rare
spin populations and tails, rather than subtracting from a rounded
unit population. For zero field χ=μ²/kBT and C=0. High temperature
gives Curie susceptibility, low temperature polarises spins at
nonzero field. M changes sign under field reversal; S, U, C and χ
are even. The result includes up/down population/log population
and perSpin/total partition, free energy, magnetisation, U, S, C,
χ. Total independent-mode/spin quantities use count-in-log
scaling if a per-unit value is subnormal or has rounded to zero.
No interacting Ising order, negative-temperature interpretation,
stochastic relaxation, live field quench or hysteresis is implied.

## Verification and references

- Independent `python3 oracle/canonical_thermodynamics.py` generates
  68 100-digit stored-input cases (finite Gibbs, high/low limits,
  Debye integration, paramagnet, near-equal KL, unresolved absolute
  cancellation and recoverable aggregate subnormal tails).
  Eight exact SymPy derivative, fluctuation and mode-count identities.
- `node --test tests/canonical-thermodynamics.test.mjs` and Rust1.85.1
  `cargo test --manifest-path rust/Cargo.toml --test canonical_thermodynamics`
  execute the same fixtures, compatibility, shift and derivative,
  seeded sampling, convergence and invalid-input tests.
- Independent Julia `oracle/canonical_thermodynamics_reference.jl`
  evaluates the 68 stored-input references with 384-bit arithmetic
  and its own quadrature. Not a production runtime port.
- Lean `ThermoKit/CanonicalThermodynamics.lean` is a finite rational
  algorithm/proof module: normalisation and common factor invariance,
  weighted moments and centred variance, energy shifting, bounded
  selector, actual geometric truncated weights and tail, spin variance
  and inversion, oscillator fluctuation algebra and Simpson-cell
  polynomial exactness/mode count. Exact statements are under their
  explicit hypotheses, not arbitrary transcendental or FP proofs.
  Real canonical partition/free-energy variational results and solid
  heat capacity limits already exist at the pinned
  [Physlib canonical](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/2c223f18505c87269ebc4d91c360dd040f081ff7/PhyslibStatisticalMechanics/Ensembles/Canonical.lean),
  [free energy](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/2c223f18505c87269ebc4d91c360dd040f081ff7/PhyslibStatisticalMechanics/Thermodynamics/FreeEnergy.lean) and
  [solid heat](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/2c223f18505c87269ebc4d91c360dd040f081ff7/PhyslibStatisticalMechanics/Ensembles/SolidHeat.lean) proofs.
  The local lightweight standard-library Lean module does not import
  or re-prove that real-analysis stack.
- [Wolfram exact reference](../wolfram/CanonicalThermodynamics.wl) and
  [failure-exit runner](../wolfram/CheckCanonicalThermodynamics.wls)
  are optional and runtime-unrun; independent Python/SymPy validates
  the formulae.
- Rust module `thermokit::canonical_thermodynamics` exposes the same
  typed functions with snake_case, vectors/slices, Option for
  unresolved values, and separate occupation/level probability fields
  where appropriate. No external dependencies introduced.

Scalar closed forms, at most 1,024 levels and bounded scalar quadrature:
no new GPU/SIMD/Wasm kernel or unmeasured acceleration claim. Further
batch performance, real data, negative-T material and field-quench
kinetics, full UI, export and publication remain separate.
