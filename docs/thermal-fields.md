# Thermal fields, relativistic gases and horizons

These 17 calculations extend the [first 14 models](quantum-gr.md) with
selectors 15–31. They run without the gallery. The [model reference](thermal-fields-models.md)
gives the argument order, return values, equations and domains. The examples
use natural units with $c=\hbar=k_B=1$ and use $G=1$ for Schwarzschild geometry.

## What does a uniformly accelerated thermometer read?

Start a two-level detector in its ground state in the Minkowski vacuum.
Give it gap $\Delta=\log 2$, effective coupling 1 and elapsed proper time 4.
Compare proper acceleration $2\pi$ with inertial motion. From the repository
root, build the [batch example](../rust/examples/quantum_gr.rs) and pass
the two input rows to the same calculation.

```sh
cargo build --release --locked --offline --manifest-path rust/Cargo.toml --example quantum_gr
printf '6.283185307179586,0.6931471805599453,1,4,0\n0,0.6931471805599453,1,4,0\n' |
  rust/target/release/examples/quantum_gr 27 --simd
```

| Motion | Up rate | Down rate | Total rate | Equilibrium population | Population at 4 | Heat absorbed | Temperature |
|---|---:|---:|---:|---:|---:|---:|---:|
| Accelerated | 0.110318 | 0.220636 | 0.330953 | 1/3 | 0.244627 | 0.169563 | 1 |
| Inertial | 0 | 0.110318 | 0.110318 | 0 | 0 | 0 | 0 |

The accelerated detector's excitation rate is half its decay rate.
The ratio fixes the temperature because $u/d=e^{-\Delta/T}$.
Consequently $p_\infty=u/(u+d)=1/3$. At time 4 the detector has absorbed
$\Delta p(4)$ and is still approaching equilibrium. Remove `--simd` to
evaluate each row separately.

### Compare with a supported probe near a horizon

For $M=1$, put the same mode of Killing energy $E_\infty=0.05$ at two
different radii. The local energy and temperature both scale as $1/N$ where
$N=\sqrt{1-2M/r}$. Their ratio stays fixed.

```sh
printf '1,4,0.05\n1,2.02,0.05\n' | rust/target/release/examples/quantum_gr 29
```

| Radius | Local Tolman temperature | Acceleration temperature | Local energy | Bose occupation |
|---:|---:|---:|---:|---:|
| 4 | 0.056270 | 0.014067 | 0.070711 | 0.397838 |
| 2.02 | 0.399872 | 0.391993 | 0.502494 | 0.397838 |

The flat-space acceleration estimate divided by the local Tolman
temperature is $(2M/r)^2$. It tends to one at the horizon and is only
one quarter at $4M$. The [three-library proof](../oracle/thermal_fields/Bridge.lean)
links this stationary occupation to a Fock number operator and relates
the temperature ratio to the redshift of radial light signals.

The equilibrium calculation assumes a static exterior. The mass-loss
calculation uses a separate quasi-static emission law. Neither derives
particle production during collapse, greybody factors or the last stage
of evaporation.

## What is proved and what is computed

Each row has a numerical kernel, Wolfram Language and SymPy checks, and a
link to the corresponding Lean declarations. The [coverage check](../oracle/thermal_fields/Coverage.lean)
verifies 109 named theorems across these topics. The three-library proof
adds seven results about Bose and Fermi means, free propagators, outgoing
rays and a static mode. These are exact statements under their listed
hypotheses. Floating-point results are checked separately.

| Key | Code | Lean reference | Calculation and limits |
|---|---:|---|---|
| E1 | 15 | [KMS condition][E1] | Evaluate one flip correlation across the closed thermal strip. Lean proves the boundary identity and its trace-one converse for arbitrary finite matrices. |
| E2 | 16 | [Detailed balance][E2] | Resolve both directed fluxes, their log ratio and entropy production. The rate ratio belongs to the bath even when the populations are out of equilibrium. |
| E3 | 17 | [Open qubit][E3] | Compare population decay and rotating coherence with a Kraus channel. The raising and lowering generator is an input. The second law here concerns populations. |
| E4 | 18 | [Fluctuation and dissipation][E4] | The numerical oscillator assumes equilibrium noise and positive damping. The finite spectral proof handles elastic lines separately from the coth formula. |
| K1 | 19 | [Mass shell][K1] | Change observer and check the scalar weight and the Jacobian for d³p/E. The integral theorem uses axial boosts and integrable weights. |
| K2 | 20 | [Stress-energy][K2] | Transform a perfect fluid and check both contractions. Integrating the boosted classical gas tests how isotropy gives this form. |
| K3 | 21 | [Collision entropy][K3] | Evolve four beams exactly. The more general H-theorem assumes a positive solution of a finite, reversible collision system. |
| K4 | 22 | [Quantum gas][K4] | Resolve one mode and its radial contributions to number, energy and pressure. The Bose continuum result assumes μ < m. An individual mode can have μ = m at nonzero momentum. |
| F1 | 23 | [Thermal propagators][F1] | Trace an oscillator coordinate and a single fermion level. Check the one-sided values and jumps. |
| F2 | 24 | [Matsubara frequencies][F2] | Transform the two Green functions. Subtract the fermion jump before summing the inverse series. |
| F3 | 25 | [Photon gas][F3] | Two transverse polarisations give energy density π²T⁴/15 and isotropic outward flux one quarter as large. The vacuum energy is excluded. |
| F4 | 26 | [Vacuum correlations][F4] | Restrict the supplied massless Minkowski two-point function to the orbit. Subtract the common inertial pole before taking the coincidence limit. |
| H1 | 27 | [Unruh–DeWitt detector][H1] | Evaluate the stationary, weak-coupling response. Lean evaluates the regulated Fourier integral and its limit. Finite-time switching is outside the model. |
| H2 | 28 | [Rindler equilibrium][H2] | An accelerated probe measures a/(2π). Lapse weighting gives the same reference temperature at every supported position. |
| H3 | 29 | [Schwarzschild equilibrium][H3] | Regularity of the Euclidean radial plane selects the equilibrium temperature once the period is identified with inverse temperature. |
| H4 | 30 | [Horizon entropy][H4] | Integrate the first law up to an additive constant, choosing S = A/4. The separate merger bound assumes the area inequality. |
| H5 | 31 | [Mass loss][H5] | Prescribe constant α and outward power α/M². Stop at positive mass. The net entropy result assumes an outgoing entropy flux 4P/(3T). |

For a finite system with more levels, the [Rust matrix routines](../rust/src/quantum_gr/finite/spectra.rs)
accept energies before multiplication by β and row-major complex matrices
in the energy eigenbasis. `correlation` accepts arbitrary A and B.
`spectral_lines` accepts a Hermitian observable and groups transitions by
equal binary64 gaps, including the zero line. The sign convention is
$e^{+i\omega t}$ in $\langle A A(t)\rangle$ with no overall $2\pi$.
For very long times use `correlation` directly to retain the rounding
residual of each gap. These scalar routines complement the fixed-size batches.

## Reproduction

Use Python 3.12 with SymPy and mpmath, Rust with `wasm32-unknown-unknown`
and Node.js 22.7 or later. The Rust crate has no external dependencies.
Native paired execution needs x86-64 SSE2 or AArch64 NEON. Use separate
checkouts for the optional Lean dependencies. No submodules are needed.

```sh
rustup target add wasm32-unknown-unknown
python3 tools/check_thermal_fields.py
```

The default command checks the [exact identities](../oracle/thermal_fields/symbolic.py),
the [input catalogue](../oracle/thermal_fields/cases.json), high-precision
references and Rust tests. It builds the [native kernels](../rust/src/quantum_gr/thermal_fields.rs)
and both [WebAssembly variants](../tools/quantum-gr-wasm.mjs). It checks
scalar and paired results, empty and odd batches, output padding and
rejected inputs. The [batch interface](quantum-gr.md#batch-interface) is
shared with the earlier models. IDs in the gallery use a separate interface.

| Option | Additional work |
|---|---|
| `--sweep` | NumPy and SciPy run an [independent sweep](../oracle/thermal_fields/sweep.py) and [integrated physics checks](../oracle/thermal_fields/physics.py) on all four binary64 paths. |
| `--gpu` | Require wgpu-py and an adapter. Force eligible rows through the [WGSL kernels](../gpu/thermal_fields.wgsl), verify [precision guards](../gpu/thermal_fields.py), mix rows and test device loss. |
| `--wolfram mathics` | Run [ThermalFields.wl](../wolfram/ThermalFields.wl) and the [Wolfram assertions](../wolfram/CheckThermalFields.wls) under Mathics3. Use `--wolfram wolframscript` for an installed Wolfram kernel. |
| `--lean PATH` | Build [statistical mechanics][sm], check all worked examples, audit axioms and verify the named theorems. |
| `--quantum PATH --relativity PATH` | With `--lean`, also compile the required [quantum][qm] and [relativity][gr] sources in a temporary directory and check the seven linking results. |

The tested revisions are [statistical mechanics c4c529d][sm],
[quantum mechanics 0a8ab3b][qm] and [relativity 574da9c][gr].
They share Lean and Mathlib 4.36.0 and [Physlib 9e41c32][physlib].
Fetch the normal Lake dependencies for the statistical mechanics checkout.
For a full run with sibling checkouts use

```sh
python3 tools/check_thermal_fields.py --sweep --gpu --wolfram mathics \
  --lean ../physlib_StatisticalMechanics \
  --quantum ../physlib_QuantumMechanics --relativity ../physlib_Relativity
```

### Timing a batch

The [timing tool](../tools/bench_quantum_gr.py) accepts every key in the
table. It cycles through the shader-eligible examples and compares the
timed WGSL results with the native calculation. The shader time includes
packing, transfers and readback. Use an idle machine and examine the
adapter name before interpreting the timings.

```sh
python3 tools/bench_quantum_gr.py --topic K4 --gpu --sizes 1 2 33 1024
```

## Verification results

| Check | Evidence |
|---|---|
| Lean | The [17 library modules][sm] introduce 308 theorems. The whole library passed 100 examples and the axiom audit, `checked 1689 declarations; standard axioms only: true`. |
| Symbolic | SymPy 1.14.0 checked 81 identities. Mathics3 10.0.1 passed 57 assertions and the shared input catalogue. Mathics uses SymPy internally. The proprietary Wolfram kernel was unavailable. |
| Fixed inputs | The [reference generator](../oracle/thermal_fields/reference.py) reproduced all 1,368 outputs in 189 valid rows to 32 significant digits. Another 60 rows test rejection. It uses the exact binary64 inputs, at least 100 decimal digits of working precision and a second evaluation with 40 extra digits. |
| Independent calculations | The sweep has 48 cases per topic, 816 in total. The integral and evolution tests add 144 checks over 16,907 rows on each binary64 path. These include a two-qubit dilation, dispersion relations, gas moments, Fourier reconstruction and regulated vacuum integrals. |
| Packed arithmetic | Native scalar and SSE2, WebAssembly scalar and SIMD128 passed. NEON was unavailable. The paired kernels process independent rows. Transcendentals and selected ill-conditioned residuals use scalar arithmetic within each lane. |
| WebGPU | Both Vulkan SwiftShader and OpenGL llvmpipe ran 107 fixed and 796 sweep rows directly in WGSL. The remaining 82 fixed and 20 sweep rows took explicit binary64 replay. Both adapters were software implementations. These results establish numerical agreement on the tested inputs and give no hardware performance estimate. |

The [verifier](../tools/check_thermal_fields.py) checks each field using
an absolute allowance plus a relative allowance times the reference
magnitude. Binary64 uses $10^{-300}$ and $10^{-11}$. Binary32 uses
$2\times10^{-6}$ and $2\times10^{-5}$, with a smaller absolute allowance
of $10^{-37}$ for sensitive quantities such as spectral tails. The two
components of rotating coherence also receive a rounding allowance
proportional to their joint magnitude. Consistency checks on the
difference of two rounded values allow for rounding of both operands.
They are separate from comparisons of the small change itself.

The [reference table](../oracle/thermal_fields/reference.json) is generated
from physical inputs alone. To update it after a deliberate model change,
run `python3 oracle/thermal_fields/reference.py --write` and review the
numerical differences. The comparison suite never rewrites it.

Passing the physical domain checks cannot guarantee representable
intermediate products or a resolved difference at every scale. For
example, temperature and a Fermi energy rounded independently can
change which side of a sharp occupation edge is sampled. The shader
screens for such cases before packing. Direct shader calls report a
precision error outside the screened region. A caller can explicitly
supply a binary64 fallback to `dispatch`.

## Further reading

- R. Kubo, [The fluctuation-dissipation theorem](https://doi.org/10.1088/0034-4885/29/1/306).
- T. Matsubara, [A new approach to quantum-statistical mechanics](https://doi.org/10.1143/PTP.14.351).
- S. R. de Groot, W. A. van Leeuwen and C. G. van Weert, *Relativistic Kinetic Theory* (1980).
- W. G. Unruh, [Notes on black-hole evaporation](https://doi.org/10.1103/PhysRevD.14.870).
- S. W. Hawking, [Particle creation by black holes](https://doi.org/10.1007/BF02345020).

[sm]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/tree/c4c529d5a693cdb66ced156776550a1d24356735
[qm]: https://github.com/TonyXTYan/physlib_QuantumMechanics/tree/0a8ab3b255aa80e5a903c537ac2361b8b567e0e2
[gr]: https://github.com/TonyXTYan/physlib_Relativity/tree/574da9c946ac7c63a35efef2f80548b128346848
[physlib]: https://github.com/TonyXTYan/physlib/tree/9e41c325e7102c87ca15c8f293f622672c34a3e3
[E1]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/c4c529d5a693cdb66ced156776550a1d24356735/docs/PhyslibStatisticalMechanics/Quantum/KMS.md
[E2]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/c4c529d5a693cdb66ced156776550a1d24356735/docs/PhyslibStatisticalMechanics/Quantum/DetailedBalance.md
[E3]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/c4c529d5a693cdb66ced156776550a1d24356735/docs/PhyslibStatisticalMechanics/Quantum/MasterEquation.md
[E4]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/c4c529d5a693cdb66ced156776550a1d24356735/docs/PhyslibStatisticalMechanics/Quantum/FluctuationDissipation.md
[K1]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/c4c529d5a693cdb66ced156776550a1d24356735/docs/PhyslibStatisticalMechanics/Relativistic/Distribution.md
[K2]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/c4c529d5a693cdb66ced156776550a1d24356735/docs/PhyslibStatisticalMechanics/Relativistic/StressEnergy.md
[K3]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/c4c529d5a693cdb66ced156776550a1d24356735/docs/PhyslibStatisticalMechanics/Relativistic/CollisionEntropy.md
[K4]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/c4c529d5a693cdb66ced156776550a1d24356735/docs/PhyslibStatisticalMechanics/Relativistic/QuantumGas.md
[F1]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/c4c529d5a693cdb66ced156776550a1d24356735/docs/PhyslibStatisticalMechanics/Fields/Propagator.md
[F2]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/c4c529d5a693cdb66ced156776550a1d24356735/docs/PhyslibStatisticalMechanics/Fields/Matsubara.md
[F3]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/c4c529d5a693cdb66ced156776550a1d24356735/docs/PhyslibStatisticalMechanics/Fields/PhotonGas.md
[F4]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/c4c529d5a693cdb66ced156776550a1d24356735/docs/PhyslibStatisticalMechanics/Fields/Vacuum.md
[H1]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/c4c529d5a693cdb66ced156776550a1d24356735/docs/PhyslibStatisticalMechanics/Fields/Detector.md
[H2]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/c4c529d5a693cdb66ced156776550a1d24356735/docs/PhyslibStatisticalMechanics/Fields/Rindler.md
[H3]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/c4c529d5a693cdb66ced156776550a1d24356735/docs/PhyslibStatisticalMechanics/Relativistic/Hawking.md
[H4]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/c4c529d5a693cdb66ced156776550a1d24356735/docs/PhyslibStatisticalMechanics/Relativistic/AreaLaw.md
[H5]: https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/c4c529d5a693cdb66ced156776550a1d24356735/docs/PhyslibStatisticalMechanics/Relativistic/Evaporation.md
