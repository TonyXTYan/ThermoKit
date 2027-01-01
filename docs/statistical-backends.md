# Statistical mechanics backends

These ES modules run without a browser or network. They have no side effects on
the gallery. All examples below use Node.js 22.7 or newer from the repository root.

## Compare a trajectory with an exact answer

```sh
node --input-type=module <<'JS'
import { compareRing, scalingScan } from "./js/experiments.js";
import { isingCritical } from "./js/ising.js";

const {exact,runs} = compareRing({
  size:12, temp:2, field:.15, seed:42, burnIn:1000, samples:10000,
});
console.log(exact.energy);
for (const {sampler,energy} of runs) {
  console.log(sampler, energy.rhat);
  console.table(energy.chains);
}
console.table(scalingScan({
  sizes:[8,16,32], temperatures:[isingCritical], burnIn:2000, samples:10000,
}).map(({size,scaledSusceptibility,binder})=>({size,scaledSusceptibility,binder})));
JS
```

[The ring and square models](ising-benchmark.md) use $k_B=1$.
`compareRing` returns the exact equilibrium values and two runs per update
method. Each method starts once with every spin up and once with every spin
down. Each chain uses a distinct seed and the estimates remain separate.
For energy and signed magnetisation per spin, `error` is the observed mean
minus the exact answer. In the example the exact energy is −0.507072.
The up-start Metropolis estimate is −0.522409 with estimated standard
error 0.006629. Only about 1,942 of the 10,000 retained measurements count
as independent observations for this observable. Changing the seed can
change both estimates.

## Clipped jumps and detailed balance

Take one trial per step in each row of a two-state chain. A proposed jump has
probability q of being offered and conditional probability a of passing a
preliminary check. The target jump probability T then faces a cap qa. The
remaining acceptance is min(1,T/(qa)) when qa > 0. With zero capacity no
jump is possible. The realised jump probability is min(T,qa). The unused
probability in each row stays in the same state.

```js
import { jumpBalance } from "./js/jump-balance.js";
const forward = {target: 0.2, proposal: 0.3, acceptance: 1};
const reverse = {target: 0.4, proposal: 0.3, acceptance: 1};
const step = jumpBalance({p: 2/3, forward, reverse});
```

Here p is the initial probability of state zero. All seven inputs are
probabilities between zero and one inclusive. If T represents a rate times
a step length, choose a short enough step to keep T in that interval.

| Field | Meaning | Example in exact arithmetic |
|---|---|---|
| forward, reverse | Realised jumps f from 0 to 1 and r from 1 to 0 | 1/5, 3/10 |
| missedForward, missedReverse | Each target minus its realised probability | 0, 1/10 |
| current | Change in the probability of state one, p f − (1 − p) r | 1/30 |
| stationary | Invariant probability of state zero, r/(f+r) | 3/5 |

Before clipping, the initial weights (⅔, ⅓) obey detailed balance.
Reducing both jumps in the same proportion preserves this law. The cap
above cuts only the reverse jump and changes the invariant weights to
(⅗, ⅖). When both jumps vanish every law is invariant and `stationary`
is null. When both equal one, the chain alternates. It has a unique
stationary law but need not converge to it.

A positive capacity below the numerical range can turn a transition into
an absorbing state. The numerical backends reject it when the corresponding
target is positive. Near equilibrium, judge current by an absolute tolerance
relative to the flows.

* [Rust](../rust/src/jump_balance.rs) uses `jump_balance(p, forward, reverse)`
  with two `Trial` values and an optional invariant probability. Both
  WebAssembly builds export `thermo_jump_balance(field,p,tf,qf,af,tr,qr,ar)`.
  Fields 0–5 follow the table in order. Invalid calls and a missing
  invariant probability give NaN.
* [SymPy](../oracle/jump_balance.py) solves the fixed point of the two-row
  matrix independently. [Wolfram Language](../wolfram/JumpBalance.wl) uses
  `JumpBalance[p, {tf,qf,af}, {tr,qr,ar}]` and gives the six fields in order.
* [The general jump proof](https://github.com/TonyXTYan/physlib_ColdAtoms/blob/e744c66ed28abf284d2ba7b339804804ceaa028b/PhyslibColdAtoms/Simulation/JumpStep.lean)
  covers the proposal rule. [The two-state calculation](https://github.com/TonyXTYan/physlib_StatisticalMechanics/pull/11)
  derives the current and checks this example.

## Estimate sampling error

`analyseSeries(values, options)` in [uncertainty.js](../js/uncertainty.js)
takes equally spaced finite readings after equilibration, including rejected
proposals. The sample variance uses divisor $n-1$. If the true covariance at
lag $k$ is $C_k$, the exact finite-window identity is

$$
\mathrm{Var}(\bar X)=\frac{nC_0+2\sum_{k=1}^{n-1}(n-k)C_k}{n^2}.
$$

[The Lean proof](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/59797c1f292a12566f84f9a18bdd12f1c62e5444/PhyslibStatisticalMechanics/Dynamics/Sampling.lean#L71)
assumes a finite trajectory space and covariance depending only on lag.
In a single run the covariances are unknown. The two estimators below
approximate the long-run variance inflation $g$.

* `method: "geyer"` is the default for reversible updates. A zero-padded
  Fourier transform gives the linear autocorrelations with a common
  divisor $n$. Sum adjacent pairs starting at lag zero, stop before the
  first non-positive pair and take the running minimum of the retained
  pairs. Then $g$ is twice their sum minus one. See
  [Geyer (1992)](https://doi.org/10.1214/ss/1177011137).
* `method: "batch"` uses non-overlapping batches of width
  $\lfloor\sqrt{n}\rfloor$. Multiply the sample variance of the complete
  batch means by their width and divide by the variance of the full series.
  The incomplete tail still contributes to the reported mean. This is the
  choice for the square checkerboard heat bath, whose ordered passes need
  not form a reversible sweep. Batches shorter than the decorrelation time
  can give unrealistically small errors.

Both methods floor `inefficiency` at one, conservatively ignoring any gain
from negative correlations. `ess` is $n/g$ and `mcse` is the estimated Monte
Carlo standard error $\sqrt{s^2/\mathrm{ess}}$. `acf` is the full sequence
of empirical autocorrelations starting at lag zero. Use `includeAcf: false`
for compact output. Large scans summarise each grid point before continuing.

At least two readings are required. Constant traces and traces shorter
than four have no error estimate. Check for `null` before doing arithmetic.
Warnings at fewer than 50 effective samples or 20 complete batches are
heuristics. `splitRhat(chains)` uses the classical split variance ratio on
at least two equal-length chains, discarding an odd middle observation.
It returns `null` for zero within-half variance. A value near one cannot
exclude trapping or bias. Neither diagnostic establishes equilibration.

## Investigate a two-dimensional transition

`scalingScan` assumes $J=1$ and zero field. It returns the measurements of
`finiteSizeScan` with the following scaled quantities. These use the
known square-lattice Ising exponents as inputs to a data-collapse test
(see [Pelissetto and Vicari, 2002](https://doi.org/10.1016/S0370-1573(02)00219-3)).
The exponents are outside the scope of the finite-system Lean proofs.

| Field | Definition with $m=M/L^2$ |
|---|---|
| `scaledTemperature` | $L(T/T_c-1)$ |
| `scaledMagnetisation` | $L^{1/8}\langle \lvert m\rvert\rangle$ |
| `symmetrySusceptibility` | $\chi=L^2\langle m^2\rangle/T$ |
| `scaledSusceptibility` | $\chi/L^{7/4}$ |

At zero field a **finite** equilibrium system has $\langle m\rangle=0$
by spin reversal. A trajectory that never reverses may have a large
sample mean. The original `susceptibility` subtracts its square, so that
estimate is retained alongside the symmetry-based one. The latter still
requires adequate sampling of $m^2$. Compare the Binder cumulant and
scaled quantities at several temperatures for each width. The example at
$T_c$ gives scaled susceptibilities about 0.482, 0.478 and 0.468.
`diagnostics` reports separate errors for energy, signed and absolute
magnetisation and the unscaled symmetry response. There is no error
estimate for a Binder crossing.

## Coexisting phases and quantum gases

```sh
node --input-type=module <<'JS'
import { coexistenceByRatio } from "./js/coexistence.js";
import { quantumMode, quantumGas, photonSpectrum } from "./js/quantum-modes.js";

console.log(coexistenceByRatio(10));
console.log(quantumMode({statistics:"bose",x:Math.LN2}));
console.log(quantumGas({statistics:"fermi", mu:2, kT:.8,
  levels:[{energy:1,degeneracy:2},{energy:3}]}));
console.log(photonSpectrum({T:5800,frequency:6e14}));
JS
```

[Coexistence](../js/coexistence.js) uses the vapour-to-liquid free-volume
ratio $r=(g-b)/(l-b)$. The output `temp`, `p`, `liquid` and `vapour` are
reduced by their critical values. At $r=10$ the reduced temperature is
0.873120 and pressure 0.567665. The endpoint $r=1$ denotes the critical
limit with coincident volumes. Since $1-T/T_c\sim(r-1)^2/36$, ratios
strictly between one and $1+24\sqrt{\epsilon_{\mathrm{machine}}}$ are rejected
to keep the two roots numerically distinguishable. The Maxwell tests
check the equal-area integral, both stable slopes and agreement with the
existing temperature-based solver. The homogeneous potential has two
minima. Mixtures on its convex envelope share the equilibrium Gibbs energy.

For a spin-resolved orbital, set $x=(\epsilon-\mu)/(k_BT)$.
`quantumMode` returns the mean occupation, its variance and the natural log
of the grand partition function. Bose statistics require $x>0$. Fermi
statistics allow any real $x$. For `quantumGas` give a finite list of
independent levels, each with a positive integer degeneracy (default one).
`energy`, `mu` and positive `kT` share one energy unit. The means, variance
and `logZ` on each level refer to one orbital. The totals include degeneracy.
The reservoir fixes chemical potential and temperature. Particle number
can fluctuate. No continuum density of matter states or condensate is assumed.

`photonSpectrum` accepts kelvin and ordinary frequency in Hz. At zero chemical
potential it returns occupation, mean excitation energy in J, spectral energy
density in J/(m³ Hz) and radiance in W/(m² sr Hz). It assumes isotropic
radiation with two polarisations and omits vacuum energy. The tests include
the frequency-to-wavelength Jacobian and the integrated Stefan–Boltzmann flux.

## Look up equations and proofs

```sh
node --input-type=module <<'JS'
import { equationsFor } from "./js/proofs.js";
console.log(equationsFor("ising").find(e => e.key === "response"));
JS
```

[The catalogue](../js/proofs.js) covers selected equations in all 25 labs.
Each immutable record has a stable `lab` and `key` pair, LaTeX without
delimiters, assumptions and an array of proofs. Each proof has a qualified
Lean theorem name, revision, source path, line and pinned GitHub `url`.
A `reference` links to the readable Pages declaration when that result
was already published. Reading the catalogue needs no network access.
Following a link requires access to its repository or site.

The algebraic proofs concern exact equations under their stated inputs.
Statistical estimates, floating-point implementations and the choice of
visual representation require separate checks. The additional backends
run in JavaScript. The existing Rust, SymPy and Wolfram coverage of the
gallery is described in [verification](verification.md).

Run `node --test tests/*.test.mjs` for the offline suite. With the public
Lean library checked out alongside this repository and the pinned commits
available locally, the following command also verifies every external source
line against Git and the generated declaration index.

```sh
STAT_MECH_REPO=../physlib_StatisticalMechanics node --test tests/proofs.test.mjs
```
