# Batch measurements

These are local timings for the [quantum and relativistic calculations](quantum-gr.md)
at code revision `6355b949f11a1d8df07ff49bce79299d8be17bc8`, measured on
27 December 2026. The [timing table](quantum-gr-timings.csv) records the first
call, warmed median and 95th percentile in nanoseconds per batch. Each size
has three independent CPU trials and one software WebGPU trial.

## Results

Each entry below is the median / 95th percentile in **milliseconds for
65,536 rows** in the first trial. The last column measures an independent
host–device copy of a buffer with the same byte count, including readback.
The WGSL column includes transfers.

| Calculation | Scalar Rust | Native SIMD | WGSL on CPU | Copy only |
|---|---:|---:|---:|---:|
| R1 · Gas moments | 63.221 / 68.427 | 33.509 / 45.576 | 206.552 / 249.156 | 0.555 / 0.736 |
| R2 · Static probes | 2.893 / 5.023 | 2.607 / 2.693 | 261.385 / 318.575 | 0.666 / 1.391 |
| R4 · Radiation | 4.143 / 4.385 | 4.392 / 13.197 | 192.158 / 230.819 | 0.649 / 0.780 |

The most repeatable SIMD improvement was in the relativistic gas quadrature
(R1). Across the three trials, the 65,536-row batch took
1.84–1.89 times as long in scalar Rust as in SIMD.
For probe pairs (R2) and radiation (R4) the corresponding ratios were
1.10–1.12 and 0.94–0.98.
The two-row batch was the first with a lower SIMD median in all three
trials for each calculation. That advantage did not persist at every size.
For R4 the largest batch was faster in scalar Rust throughout. A single
row always takes the scalar tail. No measured size established an
end-to-end gain for software WebGPU.

## Method

- Linux x86-64 on an AMD EPYC 9V74 host with a four-CPU quota. Rust 1.85.1
  with the repository release profile and SSE2 pairs. The scalar and SIMD
  functions receive identical binary64 arrays and must return identical
  results. Exponentials, logarithms and fused rounding still use scalar
  functions per lane. WebAssembly SIMD128 correctness is checked separately.
  Disassembly with WABT 1.0.39 found 127 `f64x2.add`, 176 `f64x2.mul`,
  78 `f64x2.div` and 11 `f64x2.sqrt` instructions in the SIMD module.
  The portable module contained no `f64x2` instructions. These are
  static counts for the entire binary.
- Python 3.12.14 with wgpu 0.31.1 on Vulkan SwiftShader, reported as a CPU
  adapter. Opening the adapter and creating the compute pipeline took
  782, 657 and 616 ms for R1, R2 and R4 respectively.
  Hardware GPU speed and a hardware crossover batch size remain unknown.
- Each size gets a first call, three warm-ups and 30 measured samples.
  For small CPU batches each warmed sample averages enough calls to process
  about 2,048 rows. The 95th percentile is the 29th sorted sample.
  CPU measurements include validation and calculation and exclude CSV
  transport. WebGPU timings include validation, Python packing, buffer
  allocation, upload, compute, readback and unpacking. Every timed shader
  row is required to execute in binary32 with fallback disabled. The final
  output is checked against scalar Rust with the verifier's budgets.
- Tried 0, 1, 2, 3, 31, 32, 33, 1,024 and 65,536 rows. Empty requests skip
  device submission. R1 spans inverse temperatures from 0.001 through
  10,000. R2 varies the inner radius, temperature and excitation gap.
  R4 varies redshift, temperature and ordinary frequency. These are
  homogeneous batches. The stellar surface finder and general matrix
  routines are separate scalar calculations.

## Reproduce

Run the reference checks first. Then use the [timing command](../tools/bench_quantum_gr.py)
with [the native example](../rust/examples/quantum_bench.rs). Each invocation
emits JSON lines. Omit `--gpu` to repeat only the native trials.

```sh
for topic in R1 R2 R4
do
  python3 tools/bench_quantum_gr.py --topic "$topic" --gpu
done
```
