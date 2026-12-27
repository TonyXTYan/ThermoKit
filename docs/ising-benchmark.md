# Ising benchmarks

Use the finite ring as a case where a direct thermodynamic calculation and
a Monte Carlo trajectory can be compared at **the same size and field**.
Use the periodic square to study how observables change with size near the
two-dimensional transition.

From the repository root, this example compares two random-site samplers
on the ring and measures a square lattice at three temperatures.

```sh
node --input-type=module <<'JS'
import { exactRing, sampleRing, finiteSizeScan } from "./js/ising-benchmark.js";
import { analyseSeries } from "./js/uncertainty.js";

const ring = { size: 12, temp: 2, field: 0.15 };
console.log(exactRing(ring));
for (const sampler of ["metropolis", "bath"]) {
  const run = sampleRing({ ...ring, sampler, burnIn: 500, samples: 10000 });
  const { mean, mcse, ess } = analyseSeries(run.energy);
  console.log({ sampler, mean, mcse, ess });
}
console.table(finiteSizeScan({
  sizes: [8, 16], temperatures: [2.1, 2.27, 2.5], burnIn: 1000, samples: 4000,
}));
JS
```

## What the ring calculation measures

Set $k_B=1$. Temperature $T>0$, coupling $J$ and uniform field $h$ share
one energy unit. For spins $s_i=\pm1$ the canonical distribution is
proportional to $\exp(-E/T)$, with

$$
E=-J\sum_{i=1}^N s_i s_{i+1}-hM,\qquad M=\sum_i s_i,\qquad s_{N+1}=s_1.
$$

`exactRing` accepts `size` ($N$), `temp` ($T$), `coupling` ($J$, default
1) and `field` ($h$, default 0). There is one bond per site. A single
site contributes a constant self-energy $-J$, and a two-site ring has two
parallel bonds. Negative $J$ favours opposite neighbours.

Split the field energy equally between the two endpoints of a bond. For
$u,v=\pm1$ define

$$
A_{uv}=\exp\left(\frac{Juv+h(u+v)/2}{T}\right),\qquad Z=\mathrm{tr}(A^N).
$$

The trace closes each path and sums it exactly once. See the Lean theorem
[ringPartition_eq_trace](https://tonyxtyan.github.io/physlib_StatisticalMechanics/PhyslibStatisticalMechanics/Ensembles/Ising.html#PhyslibStatisticalMechanics.Ising.ringPartition_eq_trace)
with $n=N-1$ and $\beta=1/T$.

Binary powering needs only $O(\log N)$ matrix products. Each entry stores
a log weight and the conditional means and variances of $E/T$ and $M$.
Concatenating paths with fixed intermediate spin adds independent random
variables. Summing over the intermediate spin mixes two distributions
with normalised weights $p,q$, means $a,b$ and variances $v_a,v_b$.
The new variance is $p v_a+q v_b+pq(a-b)^2$. This avoids subtracting
large, nearly equal second moments. Factoring out the common minimum
energy keeps small field splittings visible in cold, frustrated rings.
The implementation uses double precision and can lose relative accuracy
in quantities very close to zero. The Lean identity concerns real numbers.

| Result | Meaning |
|---|---|
| `logZ` | Natural logarithm of the full partition function |
| `energy` | $\langle E\rangle/N$ |
| `m` | Signed magnetisation $\langle M\rangle/N$ |
| `susceptibility` | $\partial_h\langle M/N\rangle=\mathrm{Var}(M)/(NT)$ |
| `heatCapacity` | $\partial_T\langle E/N\rangle=\mathrm{Var}(E)/(NT^2)$ at fixed field |

The response formulas follow by differentiating the normalised finite
Gibbs sum. Susceptibility has inverse energy units. Heat capacity is in
units of $k_B$ per spin.

## Sampling and convergence

`sampleRing` returns two `Float64Array` series, `energy` and `m`, each per
spin. One sweep makes $N$ random site choices with replacement. At a
chosen site let $\Delta E$ be the energy cost of reversing its spin.

* `metropolis` proposes a fresh uniform spin, including the current one.
  The net flip probability is $\tfrac12\min(1,\exp(-\Delta E/T))$.
* `bath` resamples the site conditionally on its neighbours, giving a
  flip probability $1/(1+\exp(\Delta E/T))$.

Both ratios of forward to reverse flip probabilities equal
$\exp(-\Delta E/T)$. The real-probability random-site kernels converge
on finite rings under the hypotheses in
[LocalUpdates](https://tonyxtyan.github.io/physlib_StatisticalMechanics/PhyslibStatisticalMechanics/Dynamics/LocalUpdates.html).
This result gives no finite burn-in guarantee. In particular, extremely
rare moves can fall below the resolution of the pseudorandom generator.

The sampling defaults are `seed: 1` (unsigned 32-bit), `start: "random"`
(also `"up"` or `"down"`), `sampler: "metropolis"`, `burnIn: 100`,
`samples: 1000` and `stride: 1`. Measurements start at sweep
`burnIn + stride`, retaining rejections and repeated states. The generator
uses the [PCG](https://www.pcg-random.org/paper.html) RXS-M-XS 32-bit
permutation. Runs exceeding its period are rejected. Ring sampling and
series lengths are each capped at ten million entries.

Vary the initial spin direction, seed and run length. Compare estimates
and their autocorrelation-aware errors against the ring result. A stable
mean from a single trapped trajectory can be misleading.

## Periodic square

`finiteSizeScan` returns one record per width and temperature, in that
order, using the existing square model with $J=1$, $N=L^2$ and two
forward bonds per site. The grid starts each point afresh, drawing a
new seed from the supplied grid seed. Use the same grid order to replay
a run. Set `keepSeries: true` to include the raw series at each point.

The square Metropolis kernel always proposes the opposite spin, with
widths 3 to 128. The square heat bath uses two successive checkerboard
passes and requires an even width from 8 to 128. Its full sweep need not
be reversible. Interpret error estimates based on reversibility with
care for that update order.

The table above also describes the sample estimates on the square,
except that the scan does not estimate `logZ`. Let $m=M/N$. The extra
columns are

* `absM` for $\langle |m|\rangle$,
* `susceptibilityAbs` for $N\mathrm{Var}(|m|)/T$, a fluctuation measure
  distinct from the signed magnetic response,
* `binder` for $1-\langle m^4\rangle/(3\langle m^2\rangle^2)$,
  returned as `null` if all observed magnetisations vanish.

These are plug-in estimates from empirical moments and can be biased by
finite sampling. At zero field, compare Binder curves for several widths
near $T_c=2/\mathrm{asinh}(1)$. Their crossings drift with size and
sampling noise. The exact infinite square critical point does not apply
to a one-dimensional ring.

Run `node --test tests/ising-benchmark.test.mjs` to repeat checks against
independent enumeration, response derivatives, low-temperature limits
and seeded sampling on both geometries.
