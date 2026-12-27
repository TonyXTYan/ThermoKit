# Quantum and relativistic statistical mechanics

The fourteen calculations below run without a browser. Each has Lean
theorems, symbolic SymPy and Wolfram Language checks, a scalar Rust
implementation, binary64 SIMD and a WebGPU compute kernel. These checks have
their own inputs and identifiers. They do not register labs or change the
offline gallery. The [next 17 calculations](thermal-fields.md) use the
same batch interface with selectors 15–31.

## Try two thermometers at different heights

Place two supported probes at radii $3M$ and $8M$ outside a non-rotating
mass. In geometrised units their clock rates are $N=\sqrt{1-2M/r}$.
Set $T_\infty=150\sqrt{3}$ K and give each probe a gap of
$\Delta/k_B=900\ln 2$ K. At equilibrium $NT=T_\infty$.

| Radius | Clock rate | Local temperature | Excited population |
|---|---|---|---|
| $3M$ | $1/\sqrt{3}$ | 450 K | 1/5 |
| $8M$ | $\sqrt{3}/2$ | 300 K | 1/9 |

Could the temperature difference run a cyclic engine? Give a separate
reversible device local heats of +3 J and −2 J. Adding local values gives
1 J, but the first law uses a common energy convention. At infinity the
two contributions are $+\sqrt{3}$ and $-\sqrt{3}$ J. More generally,

$$
W_{\infty,\mathrm{out}}=\sum_i N_i Q_i =
T_\infty\sum_i Q_i/T_i \leq 0.
$$

The inequality uses the Clausius bound for a cyclic device without
another energy source. The probes measure populations. They supply no heat.
The code evaluates the ledger even for an infeasible choice of heats,
so a positive Clausius sum can expose a mistake.

From the repository root, run the R2 row with the [Rust batch example](../rust/examples/quantum_gr.rs).

```sh
printf '%s\n' '1,3,8,259.8076211353316,623.8324625039508,623.8324625039508,3,-2' |
  cargo run --quiet --release --locked --offline --manifest-path rust/Cargo.toml --example quantum_gr -- 9
```

The first four fields give the two temperatures and two probabilities.
The work and Clausius sum are zero up to rounding. The last two fields are
$-\ln 4$ and $-\ln 8$, the log ratios of excited to ground populations.
Set the second gap to two thirds of the first to equalise the populations.
Replace −2 J by −3 J to obtain negative work.

The [Lean integration example](../oracle/quantum_gr/Bridge.lean) uses
the Schwarzschild metric and logarithmic reservoir entropies to connect
the equilibrium criterion, the matching Planck spectra and those equal
probe readings. The metric function called `lapse` in the geometry library
returns $N^2$. Its square root is the clock rate used here.

## What each comparison covers

Independent physics and implementation reviews exercised the energy
conventions, marginal ordering, nearly degenerate matrices, small work
signals and precision-sensitive redshifts. A separate proof review rebuilt
all sixteen new modules and the worked examples. The review cases that
exposed rounding errors are part of the reference or Rust regression
tests.

The [calculation contracts](quantum-gr-models.md) give the parameter order,
sign conventions, units and limits. Each topic links to its compiled Lean
reference at the revision checked here. The [coverage check](../oracle/quantum_gr/Coverage.lean)
requires 63 named theorems across all fourteen topics and checks their axiom
dependencies. The numerical columns count **distinct** [version 1 cases](../oracle/quantum_gr/cases.json).
Rust and Wolfram Language use every valid case. The last three columns show
the number of direct shader cases, precision-sensitive rows replayed in
binary64 and rejected inputs, respectively.

| Code | Topic and proof | Example of a checked result | WGSL | Replay | Reject |
|---|---|---|---:|---:|---:|
| 1 · Q1 | [Gibbs states][gibbs] | Free-energy minimum for arbitrary finite density operators, including non-commuting trials. The batch uses a complex Hermitian qubit. | 8 | 4 | 0 |
| 2 · Q2 | [Quantum entropy][entropy] | Unitary invariance and entropy increase under dephasing. Relative entropy uses a full-rank reference. | 5 | 2 | 3 |
| 3 · Q3 | [Entanglement][purification] | Equal marginal entropies for pure pairs. Two thermal marginals from a purification. | 5 | 2 | 1 |
| 4 · Q4 | [Thermal contact][thermalisation] | Kraus positivity and trace preservation. Strict contraction for relaxation. | 6 | 0 | 2 |
| 5 · Q5 | [Measured work][work] | Unitary transition probabilities, the adjoint reverse experiment, Crooks and Jarzynski. | 6 | 1 | 1 |
| 6 · Q6 | [Qubit Otto cycle][otto] | Periodic populations under partial contact, heat balance and the condition for positive work. | 5 | 2 | 2 |
| 7 · Q7 | [Memory erasure][erasure] | Heat bound with an initially independent Gibbs bath. An exact finite reset is impossible for a full-support memory. | 4 | 3 | 1 |
| 8 · R1 | [Maxwell–Jüttner gas][juttner] | Normalisation, momentum flux and heat capacity limits with the rest-frame measure $d^3p$. | 7 | 0 | 1 |
| 9 · R2 | [Tolman equilibrium][equilibrium] and [quantum work][bath] | Redshifted thermal equilibrium and the work bound. Initial correlations can contribute through loss of mutual information. | 4 | 2 | 2 |
| 10 · R3 | [Klein equilibrium][klein] | Redshifted chemical potential and local Fermi statistics, including rest energy. | 4 | 1 | 1 |
| 11 · R4 | [Ray transfer][transfer] | Planck spectrum and bolometric intensity given collisionless propagation. | 6 | 2 | 1 |
| 12 · R5 | [Cosmological photons][cosmology] | Number and entropy in a comoving volume with inverse-scale-factor redshift. | 4 | 1 | 1 |
| 13 · R6 | [Newtonian virial theorem][virial] and [circular binary][binary] | Time-averaged virial balance. A separate isolated homologous gas sequence has negative heat capacity. | 4 | 1 | 1 |
| 14 · R7 | [Stellar matter][stellar] | The constant-density interior solves both stellar equations. Cold Fermi matter obeys a separate hydrostatic chemical-potential relation. | 5 | 2 | 2 |
| | **Total** | | **73** | **23** | **19** |

The Lean proofs concern real and complex mathematical models. Error bounds
on numerical routines require additional checks. The batch kernels cover
fixed-size problems. The scalar [finite-system routines](../rust/src/quantum_gr/finite.rs)
also accept spectral decompositions, arbitrary unitary measurement bases,
rectangular pure states and finite work protocols. The reverse drive uses
the adjoint. A three-level cyclic permutation distinguishes this from
replaying the forward drive. Rare paths retain log probabilities.

For R7 the accelerated row evaluates the uniform-density analytic profile.
The [adaptive solver](../rust/src/quantum_gr/stellar.rs) stays on the CPU.
For a cold free Fermi gas it uses $x=p_F/(mc)$ and divides energy density
and pressure by $4\pi g m^4c^5/h^3$, including spin degeneracy $g$.
Radius and mass use the inverse square root of that density scale in
geometrised units. It evolves $r^2$ and $m/r$ in decreasing enthalpy and
ends at zero pressure. The [SciPy calculation](../oracle/quantum_gr/stellar.py)
uses momentum quadrature and integrates in radius to the first zero of
enthalpy. [Wolfram Language](../wolfram/StellarGR.wls) locates the first
pressure zero of the uniform interior and checks the cold-gas integrals
in rapidity coordinates. These tests concern equilibrium. They give no
dynamical stability criterion.

## Reproduce the checks

The [verifier](../tools/check_quantum_gr.py) runs the exact SymPy checks,
recomputes the high-precision reference values, runs the Rust tests and
checks native and WebAssembly batches in scalar and SIMD modes. Use Python
3.12 with SymPy 1.14 and mpmath 1.3, Node.js 22.7 or newer and a recent
stable Rust toolchain with `wasm32-unknown-unknown` installed. The Rust
crate has no external dependencies. Native paired execution requires
x86-64 SSE2 or AArch64 NEON.

```sh
rustup target add wasm32-unknown-unknown
python3 tools/check_quantum_gr.py
```

The following options are independent except that `--relativity` requires
`--lean`. A requested check fails visibly if a prerequisite is missing.

| Option | Additional check |
|---|---|
| `--sweep` | [462 independent SciPy cases](../oracle/quantum_gr/sweep.py), 33 per topic. Uses NumPy and SciPy. Include `--gpu` to require every sweep row on the shader. |
| `--stellar` | Regenerate the four momentum and three stellar surface calculations in memory and compare with [stellar.csv](../oracle/quantum_gr/stellar.csv). Requires NumPy and SciPy. |
| `--gpu` | Run the [WGSL kernels](../gpu/quantum_gr.wgsl) through [wgpu-py](../gpu/quantum_gr.py) with a compute adapter. Check forced execution, precision guards, a closed device and interruption after a successful first chunk. |
| `--wolfram mathics` | Run the [Wolfram Language package](../wolfram/QuantumGR.wl), [assertions](../wolfram/CheckQuantumGR.wls), shared input cases and stellar checks in Mathics3. |
| `--wolfram wolframscript` | Run the same checks with an installed Wolfram kernel. |
| `--lean PATH` | Build the [statistical mechanics library][sm], check the worked examples, audit the axioms and check theorem coverage. |
| `--relativity PATH` | Compile the [Schwarzschild module][gr] and the downstream bridge in isolation. The libraries must agree on Lean and Physlib. |

The tested Lean revisions are [8f888ec][sm] and [574da9c][gr], with
Lean and Mathlib 4.36.0 and [Physlib 9e41c32][physlib]. These standalone
checkouts are optional. Use their respective package manifests and prefetch
the normal Lake dependencies. A complete run with sibling checkouts is

```sh
python3 tools/check_quantum_gr.py --sweep --stellar --gpu --wolfram mathics \
  --lean ../physlib_StatisticalMechanics --relativity ../physlib_Relativity
```

### Numerical evidence and precision

- [SymPy](../oracle/quantum_gr/symbolic.py) checks 70 identities.
  The separate [reference calculation](../oracle/quantum_gr/reference.py)
  treats the input decimals as exact and requires agreement of 30 significant
  digits at 60 and 120 decimal digits of working precision. The
  [stored outputs](../oracle/quantum_gr/reference.json) are never used as
  kernel inputs. Run `python3 oracle/quantum_gr/reference.py --write` only
  for an intentional reference update and review the resulting changes.
- All 96 valid cases and 19 domain rejections passed. The 462 additional
  SciPy cases use matrix exponentials, a system–bath unitary, direct
  momentum and photon integrals, and inward integration from a stellar
  surface. The verifier checks invariants as well as individual values.
  Odd batches exercise a scalar tail. Padding, repeated rows, empty
  batches and replay explain larger row counts in the log.
- Binary64 uses $10^{-12}+10^{-11}|y|$ as the default error budget for
  reference value $y$. Binary32 uses $2\times10^{-6}+2\times10^{-5}|y|$.
  For small radiances, photon densities, populations and selected other
  observables the absolute allowance drops to $10^{-320}$ and $10^{-37}$
  respectively. Results outside the representable range may underflow.
  Inspect the log fields for rare events. At very small pressures or work
  differences, prefer the reported value to a subtraction of rounded
  energies. The CPU keeps extra product and division residuals in
  cancellation-sensitive calculations.
- The largest errors as fractions of the applicable budgets were 0.0392
  for binary64 and 0.121 for WGSL on the stored cases, and 0.0386 and
  0.224 on the SciPy sweep. WebGPU ran on Vulkan SwiftShader. Separate
  review also exercised OpenGL llvmpipe. Both are software adapters.
- The Wolfram Language run passed 40 assertions, all shared cases and
  12 further stellar checks using Mathics3 10.0.1. Mathics uses SymPy
  internally. Agreement here does not establish an independent proprietary
  kernel run. The other optional versions tested were NumPy 2.5.5,
  SciPy 1.18.1 and wgpu 0.31.1.

### Batch interface

Use the numeric code in the first column for a homogeneous batch.
On the Rust side `Model::shape` gives input and output lengths and
`Model::batch` receives eight-wide rows padded with zeros. On Wasm,
`thermo_qg_input` and `thermo_qg_output` expose disjoint buffers with
`thermo_qg_capacity` rows of eight doubles each. Write one input batch,
call `thermo_qg_batch(code, count)` and consume the output only on success.
The result is the number of paired rows or −1 for a rejected batch.
`thermo_qg_lanes` distinguishes portable and SIMD builds. The
[Node adapter](../tools/quantum-gr-wasm.mjs) shows chunking, validation
and scalar tails.

For GPU use `dispatch(device, code, rows)` with unpadded rows. This forces
shader execution. With a `fallback(code, rows)` callback, sensitive rows
run in binary64 from their original inputs and a device failure replays
the entire batch. Inspect `shader_rows`, `cpu_rows` and `reason`. The host
checks domains before converting inputs to binary32. For example, at
$M=1$ the exterior radius $2(1+2^{-26})$ rounds to the horizon in binary32.
The precision guards are conservative screens tested on these cases.
They do not certify every possible floating-point input.

### Conventions for reuse

- Use natural logarithms. Entropies given in bits multiply by $\ln 2$ to
  give nats. For complex coherences, the Bloch y component is
  $-2\,\mathrm{Im}(\rho_{01})$. Q4 takes the excited population on the
  second diagonal.
- A redshift $z$ corresponds to $g=1/(1+z)$. The frequency factor for a
  single ray is $g^3$ and the integrated intensity factor is $g^4$.
  At the received wavelength in metres multiply per-Hz intensity by
  $c/\lambda^2$ and $10^{-6}$ to obtain the per-µm value. A wavelength
  spectrum that omits its normalisation also needs the factor $2hc^2$.
- Q5 uses work on the system. Q6 and R2 use work delivered by the system.
  Q7 reports a lower bound on heat delivered to the bath. Negative values
  of that bound are possible when the memory gains entropy.

## Performance measurements

See the [reproduction notes and measurements](quantum-gr-performance.md)
for the batch sizes, hardware, compiler and precision. Scalar Rust is the
default. Native SIMD and headless WebGPU are explicit choices.

## Further reading

- C. Jarzynski, [Nonequilibrium equality for free energy differences](https://doi.org/10.1103/PhysRevLett.78.2690), 1997.
- D. Reeb and M. M. Wolf, [An improved Landauer principle with finite-size corrections](https://doi.org/10.1088/1367-2630/16/10/103011), 2014.
- R. C. Tolman and P. Ehrenfest, [Temperature equilibrium in a static gravitational field](https://doi.org/10.1103/PhysRev.36.1791), 1930.
- O. Klein, [On the thermodynamical equilibrium of fluids in gravitational fields](https://doi.org/10.1103/RevModPhys.21.531), 1949.
- J. R. Oppenheimer and G. M. Volkoff, [On massive neutron cores](https://doi.org/10.1103/PhysRev.55.374), 1939.

[sm]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/tree/8f888ecaeac98a218fb885436b372717487a0d1e
[gr]: https://github.com/TonyXTYan/physlib_Relativity/blob/574da9c946ac7c63a35efef2f80548b128346848/PhysLibRelativity/GR/SchwarzschildRadialNull.lean
[physlib]: https://github.com/TonyXTYan/physlib/tree/9e41c325e7102c87ca15c8f293f622672c34a3e3
[gibbs]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/8f888ecaeac98a218fb885436b372717487a0d1e/docs/PhyslibStatisticalMechanics/Quantum/Gibbs.md
[entropy]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/8f888ecaeac98a218fb885436b372717487a0d1e/docs/PhyslibStatisticalMechanics/Quantum/Entropy.md
[purification]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/8f888ecaeac98a218fb885436b372717487a0d1e/docs/PhyslibStatisticalMechanics/Quantum/Purification.md
[thermalisation]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/8f888ecaeac98a218fb885436b372717487a0d1e/docs/PhyslibStatisticalMechanics/Quantum/Thermalisation.md
[work]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/8f888ecaeac98a218fb885436b372717487a0d1e/docs/PhyslibStatisticalMechanics/Quantum/Work.md
[otto]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/8f888ecaeac98a218fb885436b372717487a0d1e/docs/PhyslibStatisticalMechanics/Quantum/Otto.md
[erasure]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/8f888ecaeac98a218fb885436b372717487a0d1e/docs/PhyslibStatisticalMechanics/Quantum/Erasure.md
[juttner]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/8f888ecaeac98a218fb885436b372717487a0d1e/docs/PhyslibStatisticalMechanics/Relativistic/Juttner.md
[equilibrium]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/8f888ecaeac98a218fb885436b372717487a0d1e/docs/PhyslibStatisticalMechanics/Relativistic/Equilibrium.md
[bath]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/8f888ecaeac98a218fb885436b372717487a0d1e/docs/PhyslibStatisticalMechanics/Relativistic/QuantumBath.md
[klein]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/8f888ecaeac98a218fb885436b372717487a0d1e/docs/PhyslibStatisticalMechanics/Relativistic/Klein.md
[transfer]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/8f888ecaeac98a218fb885436b372717487a0d1e/docs/PhyslibStatisticalMechanics/Relativistic/RadiativeTransfer.md
[cosmology]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/8f888ecaeac98a218fb885436b372717487a0d1e/docs/PhyslibStatisticalMechanics/Relativistic/Cosmology.md
[virial]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/8f888ecaeac98a218fb885436b372717487a0d1e/docs/PhyslibStatisticalMechanics/Dynamics/Virial.md
[binary]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/8f888ecaeac98a218fb885436b372717487a0d1e/docs/PhyslibStatisticalMechanics/Dynamics/BinaryOrbit.md
[stellar]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/8f888ecaeac98a218fb885436b372717487a0d1e/docs/PhyslibStatisticalMechanics/Relativistic/Stellar.md
