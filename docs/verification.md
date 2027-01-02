# What ThermoKit checks

The 25 labs of the offline page have JavaScript implementation tests, Lean theorems, SymPy
derivations, Rust calculations and Wolfram Language examples. The offline
page runs JavaScript, with Rust for the Joule Box and the particles of Mixing. You can check the models in the other languages
without changing the browser or fetching submodules.

| Method | Coverage | What a pass means |
|---|---|---|
| [Lean](lean.md) | 163 theorems including six shared results | Lean checks exact implications under explicit hypotheses, including the two-reservoir second-law bound. |
| [SymPy](sympy.md) | 232 identities and 201 numerical cases | Independent expressions simplify to zero or give the stored high-precision reference outputs. |
| [Rust and WebAssembly](rust.md) | 42 calculations across 26 labs | Native Rust and the scalar and SIMD128 WebAssembly builds each agree with all 201 reference cases. Separate checks compare the actual fluid controls and additional settings against JavaScript. |
| [Wolfram Language](../wolfram/README.md) | 84 identities, the same 201 cases and an exploratory notebook | The package and checks ran with Mathics3. The proprietary kernel and notebook front end remain untested. |
| [Heat-bath sweeps](rust.md#lattice-sweeps) | 131 grids for Ising and lattice gas | JavaScript, native Rust, scalar WebAssembly and WebAssembly SIMD128 agree exactly. |
| [WebGL 2](../tests/lattice-gpu.py) | Two heat-bath labs | The software WebGL implementation agrees with the CPU through replay. A forced context loss exercises the CPU fallback. |
| [Particles of the mixing lab](microstates.md#computation) | Free flight, discs and spheres | Rust and JavaScript agree exactly on every place, velocity and count tried. WebGL 2 draws the same picture but for a few particles at the edge of a pixel. |
| [Direct fluid checks](../oracle/check_fluids.py) | 1,528 water and 1,032 R134a settings | Interpolated heat, work and efficiency or COP stay within regression thresholds against direct CoolProp calculations. |

The [Joule Box](joule-box.md#how-it-is-checked) has a page of its own and other checks: 199 JavaScript tests,
11 of the Lean theorems, and [a Python file](../oracle/joule_box.py) that compares its material data and flames with CoolProp and its
formulas with SymPy. Its slow loops are in Rust too, and [compared](../tests/joule-kernel.test.mjs) with the JavaScript. It has no Wolfram Language version, and is left out of the counts for those and for SymPy.

The [statistical backends](statistical-backends.md) add independent Ising
benchmarks, sampling diagnostics, phase and quantum calculations and a
catalogue of equations with links to Lean proofs. The [per-lab inventory](#per-lab-inventory)
counts the gallery checks separately.

Two verifiers cover 32 headless calculations. Each checks SymPy, Rust and
SIMD by default. Lean, Wolfram Language and WebGPU are optional. These results
are excluded from the lab counts below.

| Collection | Selectors | Fixed inputs | Independent sweep |
|---|---|---|---|
| [Quantum and relativistic thermodynamics](quantum-gr.md) | 1–14 | 96 valid, 19 invalid | 462 cases |
| [Thermal fields, gases and horizons](thermal-fields.md) | 15–31 | 189 valid, 60 invalid | 816 cases and 144 integrated physics checks per binary64 path |

## Per-lab inventory

The two count columns are Lean theorems specific to that lab and SymPy
identities. The last column describes the narrower contract checked
numerically across all three executable languages and the Python reference.
The [parameter table](rust.md#model-rows) gives units and input order.

| Lab and selected JS tests | Lean | SymPy | Shared calculation |
|---|---:|---:|---|
| [Gas laws](../tests/nonideal.test.mjs) | 9 | 21 | Pressure, internal energy and compressibility in 2D and 3D for ideal, van der Waals and truncated virial gases |
| [Temperature](../tests/heat-flow.test.mjs) | 16 | 31 | Two gas temperatures and total [entropy gain](../tests/contact.test.mjs) at any part of the transfer and at any time after they are joined, in 2D and 3D. Energy, heat capacity and entropy of a monatomic gas, nitrogen and copper. A two-state paramagnet at positive and negative temperatures. Mean heat and the [chance of backward heat](../tests/chances.test.mjs) in head-on hits. The moving atoms and the live flips are in JavaScript only, and heat from the torch and dry ice is in JavaScript, SymPy and Lean |
| [First law](../tests/oracle.test.mjs) | 8 | 16 | Heat along two ideal-gas routes, a path by hand with van der Waals attraction and size, a load that changes at once, a stroke between leaking walls, and change in internal energy |
| [Carnot](../tests/physics.test.mjs) | 4 | 4 | Signed reservoir heats and work in both directions for ideal gas |
| [Otto and Diesel](../tests/engine.test.mjs) | 3 | 5 | Temperature after heat addition, work and efficiency |
| [Same heat, every engine](../tests/race.test.mjs) | 2 | 6 | Heat, work and efficiency of a kilogram of air in the Stirling, Otto, Diesel and Brayton engines of the race, with losses. Its Rankine engine is the one below |
| [Four-stroke](../tests/four-stroke.test.mjs) | 4 | 5 | Integrated work, net exhaust enthalpy loss and residual temperature |
| [Stirling](../tests/gamma.test.mjs) | 18 | 22 | Ideal cycle heat, work and efficiency, gamma pressure, specific volume and temperature at selected crank angles, and for the [pancake](../tests/pancake.test.mjs) and [two-syringe](../tests/syringes.test.mjs) engines the pressure at an angle with the work and efficiency of a whole turn. For each of the three when it [runs by itself](../js/engine-dynamics.js), the energy of the wheel, the work of the air and the heat in after two turns |
| [Brayton](../tests/brayton.test.mjs) | 4 | 7 | Gas turbine heat, net work and efficiency, and the pressure and powers of the [running one](../tests/turbine-run.test.mjs) |
| [Burner](../tests/brayton.test.mjs) | 2 | 5 | Fuel, product water and heat for methane and hydrogen |
| [Ramjet](../tests/ramjet.test.mjs) | 5 | 7 | Exit Mach number, temperature and matched-pressure specific thrust, and thrust and drag [in flight](../tests/ramjet-flight.test.mjs) |
| [Staged combustion](../tests/staged.test.mjs) | 2 | 6 | Turbine mass flow and heat release in preburners and chamber |
| [Rankine](../tests/fluids.test.mjs) | 3 | 5 | Boiler heat, net work and efficiency from corner enthalpies |
| [Refrigeration](../tests/fluids.test.mjs) | 4 | 5 | Evaporator heat, signed net work and cooling COP from corner enthalpies |
| [Vortex tube](../tests/vortex.test.mjs) | 3 | 6 | Outlet temperatures and cooling per kilogram supplied for an assumed separation |
| [Entropy and microstates](../tests/microstates.test.mjs) | 2 | 3 | Split probability, combined entropy in kB, forward kBT/ε for A |
| [Expansion and mixing](../tests/microstates.test.mjs) | 8 | 24 | Equilibrium entropy gains in kB for vacuum, distinct gases and identical gases. For [collisions and attraction](../tests/discs.test.mjs), the entropy that disc volume adds, the second virial coefficient and the energy of the bonds. [Rust and JavaScript](../tests/motion.test.mjs) follow the particles and agree exactly. The [statistics over time](../tests/mixing-stats.test.mjs) agree with the binomial and Maxwell–Boltzmann distributions, with the rate at which points return and, within a few per cent, with kinetic theory for collisions and diffusion |
| [Boltzmann distribution](../tests/stat-distributions.test.mjs) | 2 | 3 | Partition function, mean level index, heat capacity in kB |
| [Brownian motion](../tests/microstates.test.mjs) | 3 | 3 | Diffusivity (µm²/s), planar mean squared distance (µm²), RMS distance (µm) |
| [Ising magnet](../tests/matter.test.mjs) | 2 | 3 | Flip cost in J units, Metropolis acceptance, bulk zero-field order |
| [Lattice gas](../tests/lattice.test.mjs) | 9 | 10 | Local occupation probability, equivalent field h/J, critical kBTc/ε |
| [Information and work](../tests/finite.test.mjs), [its game](../tests/games.test.mjs) | 2 | 2 | Thermal excitation, report information and mean work with optimal feedback |
| [Bose fluctuations](../tests/finite.test.mjs), [its crowds](../tests/games.test.mjs) | 2 | 2 | Canonical ground population mean and variance, then variance on one energy shell |
| [Quantum statistics](../tests/stat-distributions.test.mjs) | 3 | 6 | Bose–Einstein, Maxwell–Boltzmann and Fermi–Dirac mean occupancies |
| [Blackbody radiation](../tests/stat-distributions.test.mjs) | 2 | 3 | Planck and Rayleigh–Jeans radiance in W/(m² sr µm), emitted flux (W/m²) |
| [Liquid and vapour](../tests/matter.test.mjs) | 4 | 6 | Raw reduced pressures at a and b, integral of reduced pressure from a to b |

## Reproduce the checks

Choose the command for the collection you changed. Run it from the
repository root. The gallery and the two batch collections have separate
test suites, input formats and prerequisites.

| Collection | Default command | Additional checks and prerequisites |
|---|---|---|
| Interactive labs | `python3 tools/verify.py` | [Gallery options](#gallery-options) |
| Batch Q and R (1–14) | `python3 tools/check_quantum_gr.py` | [Sweeps, stellar models, WebGPU, Wolfram Language and Lean](quantum-gr.md#reproduce-the-checks) |
| Batch E, K, F and H (15–31) | `python3 tools/check_thermal_fields.py` | [Sweeps, integrated physics, WebGPU, Wolfram Language and Lean](thermal-fields.md#reproduction) |

See the [reference data](../oracle/README.md) for the input files and
the [worked examples](examples.md) to inspect a single calculation.

### Gallery options

Use Python 3.10 or later and Node.js 22.7 or later. The base command checks
the standalone build, runs the JavaScript tests and verifies the independent
50-digit [ideal-gas integrals](../oracle/README.md).

```sh
python3 tools/verify.py
```

`--fluids` also runs the Python checks of the Joule Box, which need SymPy too. Add any combination of `--sympy`, `--fluids`, `--lean` and `--rust` or use
`--all` for those four. Wolfram Language and the [WebGL comparisons](../tests/lattice-gpu.py)
are opt-in. To include both in the gallery checks, run

```sh
python3 tools/verify.py --all --wolfram mathics --gpu
```

The [GitHub Actions workflow](../.github/workflows/physics.yml) runs the gallery
checks and Python regression tests. Run the two batch verifiers separately
for the 32 headless calculations. The workflow uses Python
3.12, Node.js 24, SymPy 1.14.0, mpmath 1.3.0, CoolProp 7.2.0, Lean 4.36.0
with Lake and Rust 1.85.1 with the `wasm32-unknown-unknown` target. The
WebGL job installs Playwright 1.62.0 and its matching Chromium. The
Wolfram Language job uses Mathics3 10.0.1. On a machine with the Wolfram
kernel installed, use `--wolfram wolframscript`. The runner requires a
successful exit and a summary covering every reference case, since Mathics
can exit successfully on an incomplete input expression.

Use `--skip-base` to rerun one suite in isolation, for example
`python3 tools/verify.py --skip-base --gpu`. The runner fails if a selected
tool is missing. Run the [browser suite](../tests/browser.py) separately for
touch, keyboard and link checks and the [layout checks](../tests/workbench.py)
for the workbench. Physics checks run
independently of the Pages deployment and need no publishing permissions.

## How the comparisons work

Each row of [models.csv](../oracle/models.csv) contains an integer calculation
ID, seven inputs padded with zeros and three expected results. The
[Python reference](../oracle/sympy_models.py) uses exact decimal constants,
SymPy expressions, high-precision quadrature of the four-stroke burn and
[a solver of its own](../oracle/driven_engine.py) for the engines that run by themselves.
The test suite compares the [actual JavaScript labs](../oracle/compare.mjs)
against those values. The Rust executable, WebAssembly exports and Wolfram
package receive only the inputs for each calculation.

After intentionally changing the model or adding reviewed inputs, run
`python3 oracle/models.py --write` to recompute the final three columns.
Inspect the changes and repeat the other checks. Normal verification never
rewrites the table. A registry comparison catches a newly added lab without
coverage. This check counts models, not every branch of their implementations.

The default numerical tolerance is `2e-11 × max(1, |reference|)`. The
four-stroke integral allows `2e-9` on that scale in JavaScript and `2e-8`
in the Wolfram Language check because their quadrature differs.
[The engines that run by themselves](#engines-that-run-by-themselves) allow
`1e-6` in JavaScript and `5e-6` in the Wolfram Language. Rust uses
the default tolerance for every row. Additional sweeps compare 1,404 control combinations
and 1,992 fluid settings between JavaScript and WebAssembly.

### Engines that run by themselves

Calculations 30 to 32 follow a gamma, a pancake and a two-syringe Stirling engine
for two turns after a push. Heat takes time to pass, air leaks past the piston
of the two open engines, and friction and a generator hold the wheel back. Each
language integrates the equations in its own way.

| Language | State | Steps | Largest scaled error in the 9 rows |
|---|---|---|---|
| Python reference | Energy and mass of each space | Extrapolated midpoint steps of order 14, at 20 decimal digits | Halving the steps changes at most 10⁻¹⁵ |
| Rust | Energy of all the air, mass of the hot part | Dormand and Prince, order 5, 720 or more in a turn | 3.5 × 10⁻¹² |
| Wolfram Language | Energy and mass of each space | Cooper and Verner, order 8, 12 or more in a turn | 2.4 × 10⁻⁶ |
| JavaScript | Pressure and mass of each space | Runge and Kutta, order 4, 2,880 in a turn | 2.1 × 10⁻⁷ |

The rates have a kink where the air turns back between the spaces or at the
leak. The first three find each of those angles and start again there. The
lab's own integrator steps across them. Its error is then up to 1.3 × 10⁻⁶ in
these rows at the 720 steps of its default, and falls with more steps. The
check takes 2,880 so that a wrong equation stands out. The Python reference stops
with an error where it can't resolve a turn or its error estimate exceeds 10⁻¹¹.
Random settings from the same ranges also agree between JavaScript and
WebAssembly to 10⁻⁶ of the largest output, 55 engines that run on and 5 that
stop in both.

The fluid balances start from enthalpies recorded at the JavaScript corners.
Rust also interpolates the same property tables independently. To check
the tables and interpolation against their source, the direct CoolProp
test computes isentropic outlets from pressure and entropy. The largest
absolute differences in the sampled grid were about 9.39 × 10⁻⁷ in steam
efficiency and 6.11 × 10⁻⁶ in cooling COP. These are sample results.
They give no guarantee between samples.

The statistical mechanics rows cover deterministic observables. Sampling
tests separately compare empirical distributions and moments against known
laws. Two subcritical isotherm rows use coexistence volumes from an independent
high-precision solution of the simultaneous pressure and area equations.
[The integration tests](../tests/statistics.test.mjs) check the JavaScript
coexistence solver against those endpoints and compare seeded trajectories
after replay. See the [model documentation](../README.md#statistical-mechanics)
for ensemble assumptions, units and finite-size limits.

For the [lattice gas](lattice.md), the common calculation checks the
unrounded conditional probability and the mapping to the Ising model.
The [sampler tests](../tests/lattice-kernel.test.mjs) check the periodic
stencil, threshold comparisons and counter-based replay. Run
`python3 tests/lattice-gpu.py` with Chromium and Playwright to compare
WebGL 2 via SwiftShader with the CPU, including a forced context loss.
The same test checks recorded observations, statistics and rendered grids
in both the lattice gas and the Ising magnet. This tests numerical agreement
on a software renderer. Hardware speed and device support vary.

The Rust comparison covers every even width from 8 to 128, including
counter rollover at 2³² sweeps. The Wolfram Language and SymPy
equilibrium checks use a separate 4 × 4 torus.
A row transfer matrix and direct enumeration of 65,536 states agree on
the mean and variance of occupied fraction at coexistence. These describe
an equilibrium ensemble. The 60-sweep spread in the lab is a measurement
on one trajectory.

The Lean proofs do not certify floating-point execution. The shared
calculations cover selected states and totals. Flywheel trajectories of more than
two turns, particle animation, whole turns of the ideal gamma engine, non-ideal process paths
and rendering still depend on additional JavaScript tests. A model can
conserve energy and still be a poor fit for a real machine. None of the
checks establish measured combustion timing or turbulent vortex separation.
