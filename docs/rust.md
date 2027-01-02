# Rust and WebAssembly

The [Rust library](../rust/src/lib.rs) computes a selection of physical
quantities in every lab. The native library, command-line program and
WebAssembly module share the same Rust code. The browser labs continue to
run in JavaScript, apart from the [Joule Box](joule-box.md#speed), whose slow loops are in
[a crate of their own](../rust/joule/src/lib.rs), and [Mixing](microstates.md#computation), whose
particles are in [another](../rust/motion/src/lib.rs). The Rust implementation can check results independently
of the page and supplies no animation, controls or plotting code.

The [batch examples](examples.md) use separate selectors from the gallery IDs
in [Model rows](#model-rows). The [command-line program](../rust/examples/quantum_gr.rs)
reads CSV rows with exactly the inputs each model needs. The [Rust and Wasm
batch interface](quantum-gr.md#batch-interface) uses eight slots per row,
with zeros in the unused slots.

## Build and check

Tested with Rust 1.85.1. Run from the repository root. Install the target
once with `rustup target add wasm32-unknown-unknown`. After that the builds
need no network or third-party crates.

```sh
cargo test --locked --offline --manifest-path rust/Cargo.toml
cargo build --release --locked --offline --manifest-path rust/Cargo.toml
cargo build --release --locked --offline --manifest-path rust/Cargo.toml --target wasm32-unknown-unknown --lib
cargo rustc --profile simd --locked --offline --manifest-path rust/Cargo.toml --target wasm32-unknown-unknown --lib -- -Ctarget-feature=+simd128
node tools/check-rust.mjs
node rust/tests/fluid-grid.mjs
```

The portable WebAssembly module stays in the `release` directory.
The `simd` profile builds a separate module using SIMD128. The full
checker needs a Node version with SIMD128 support. Neither module is
required by the gallery. Run `python tools/verify.py --rust` for the
same builds and checks alongside the core tests.

The two Node scripts follow `CARGO_TARGET_DIR` when set. Use an absolute
path if building and checking from different directories.

For example, this computes the state of one mole of ideal gas at 300 K in
24 L, using the default Cargo output directory.

```sh
echo '1,1,300,24,3,0,0,0' | rust/target/release/thermokit
```

The executable reads headerless numeric CSV, one model ID and seven inputs
per line. It writes three outputs per line and stops on an error. In Rust,
`thermokit::evaluate(id, inputs)` returns a `Result<[f64; 3], &'static str>`.
Typed functions are available in [gas](../rust/src/gas.rs),
[cycles](../rust/src/cycles.rs), [flow](../rust/src/flow.rs),
[steam](../rust/src/steam.rs), [small engines](../rust/src/small_engines.rs),
[driven engines](../rust/src/driven_engine.rs) and [statistics](../rust/src/statistics.rs).

Use `thermo_eval(id, index, a, b, c, d, e, f, g)` from WebAssembly. All arguments
are binary64. Model and output selectors must be exact integers in range.
This keeps JavaScript from silently truncating fractions at the boundary.
Select output 0, 1 or 2. Invalid selectors, out-of-domain inputs and
non-finite results return NaN. The module has no host imports.

## Lattice sweeps

The [Rust heat bath](../rust/src/lattice.rs) updates a periodic square
in place. Use `lattice::sweep(side, cells, thresholds, seed, step, count)`.
The even width ranges from 8 to 128. Supply one byte per site in row-major
order, with 1 for occupied or spin +1 and 0 for vacant or spin −1.
The five integer thresholds are the conditional fill probabilities
rounded in units of 2⁻³¹, in order of increasing neighbour count from
zero through four. A draw equal to the threshold leaves the site empty.

The seed is an unsigned 32-bit integer. The first counter is `step`.
Both counter words contribute to each draw, including after 2³² sweeps.
Supply non-negative integers with `step + count` at most 2⁵³ − 1.
Each sweep updates the even checkerboard sites before the odd sites.
The SIMD128 build mixes and compares four sites of the same colour
at once, then handles up to three remaining sites per row individually.

* Run `thermokit --lattice side seed step count p0 p1 p2 p3 p4` to read
  a binary grid on standard input and write the resulting bytes to
  standard output. The default command still uses CSV.
* In WebAssembly, write the grid to `memory.buffer` at the byte offset
  returned by `thermo_lattice_cells()`. Call
  `thermo_lattice(side, seed, step, count, p0, p1, p2, p3, p4)`.
  The result is 1 on success or 0 on invalid input. Read the grid back
  from the same offset. Each instance owns one scratch grid.
  `thermo_lattice_lanes()` returns 1 for scalar or 4 for SIMD128.

The [checker](../tools/check-rust.mjs) compares every byte against the
[JavaScript kernel](../js/lattice-kernel.js) on all even widths for
both a lattice gas and an Ising heat bath. It also checks deterministic
neighbour rules, threshold equality, an empty batch and counter limits.
All implementations receive the same quantised table. Model 24 separately
checks the unrounded lattice gas probabilities.

## Model rows

Supply unused trailing inputs as zero. Inputs and outputs use the following
conventions. Temperatures are in K, angles in degrees, ratios and efficiencies
on output are fractions. Heat entering the working fluid and work leaving
it are positive. Each cycle's heat supplied is the positive input, separate
from its rejected heat. Gas size means L in 3D and m² in 2D. The corresponding
pressure unit is kPa or N/m, so pressure times size is always in J.

| ID | Inputs in order | Outputs in order |
|---|---|---|
| 1 | Amount (mol), T, size, dimension, model, a, b | Pressure, internal energy (J), compressibility factor |
| 2 | Amount (mol), T, size, dimension, pressure factor, size factor | Heat for constant size first, heat for constant pressure first, change in internal energy (all J) |
| 3 | Amount (mol), hot T, cold T, expansion ratio, initial size, reverse flag, dimension | Signed hot heat, cold heat and work (J) |
| 4 | Diesel flag, compression ratio, heat (J) | Temperature after heat addition, work (J), efficiency |
| 5 | Diesel flag, compression ratio, heat (J), advance, duration | Indicated work (J), net enthalpy loss (J), residual T |
| 6 | Hot T, cold T, expansion ratio, heat recovery (%) | Ideal Stirling heat supplied and work (kJ/kg), efficiency |
| 7 | Pressure ratio, compressor efficiency (%), turbine efficiency (%), hydrogen flag, air ratio | Brayton heat supplied and work (kJ/kg air), efficiency |
| 8 | Hydrogen flag, air ratio | Fuel and product water (kg/kg dry air), heat (kJ/kg dry air) |
| 9 | Flight Mach, heat (kJ/kg), pressure recovery (%) | Exit Mach, exit T, specific thrust (m/s) |
| 10 | Routing, crossfeed (%), feed (kg/s) | Turbine flow (kg/s), preburner and main chamber heat release (MW) |
| 11 | Water enthalpies at pump inlet and outlet, turbine inlet and outlet (kJ/kg) | Boiler heat and net work (kJ/kg), efficiency |
| 12 | R134a enthalpies at compressor inlet and outlet, condenser outlet (kJ/kg) | Cooling and signed work (kJ/kg), cooling COP |
| 13 | Supply T, absolute pressure (bar), cold fraction (%), separation (%) | Cold T, hot T, cooling (kJ/kg supplied) |
| 14 | Hot T, cold T, lead, crank angle | Gamma Stirling pressure (kPa), volume (m³/kg), mean T |
| 15 | Initial T of A and B, amounts of A and B (mol), fraction of equilibration heat transferred, dimension (2 or 3) | Current T of A and B, total entropy change (J/K) |
| 16 | Oscillators per solid, total quanta, quanta in A | Split probability, combined entropy in kB, forward kBT/ε for A |
| 17 | Particle count, initial left volume fraction | Equilibrium entropy gains in kB for vacuum, distinct gases and identical gases |
| 18 | Bath T, level spacing Δ/kB (K), first excited degeneracy | Partition function, mean level index, heat capacity in kB |
| 19 | Bath T, radius (µm), viscosity (mPa s), time (s) | Diffusivity (µm²/s), planar mean squared distance (µm²), RMS distance (µm) |
| 20 | kBT/J, spin, four-neighbour sum, field energy h/J | Flip cost in J units, Metropolis acceptance, bulk zero-field order |
| 21 | Reduced energy (E − μ)/(kBT) > 0 | Bose–Einstein, Maxwell–Boltzmann and Fermi–Dirac mean occupancies |
| 22 | Cavity T, wavelength (µm) | Planck and Rayleigh–Jeans radiance in W/(m² sr µm), emitted flux (W/m²) |
| 23 | Reduced T, two reduced molar volumes a ≤ b | Raw reduced pressures at a and b, integral of reduced pressure from a to b |
| 24 | kBT/ε, μ/ε, occupied neighbours (integer 0–4) | Conditional occupation probability, h/J, critical kBTc/ε |
| 25 | Gap Δ/kBT in (0, 30], symmetric bit error from 0 to ½ | Initial excitation probability, information in nats, optimal work out in kBT |
| 26 | Integer N from 1 to 20, positive kBT/Δ, integer E/Δ from 0 to 4N | Ground population mean and variance at fixed T, variance at fixed E |
| 27 | Number of discs or spheres, initial left volume fraction x, final filled fraction η < x, well depth ε/kBT ≥ 0, well width in diameters ≥ 1, dimension (2 or 3) | Entropy added by disc volume to an expansion into vacuum (kB), second virial coefficient over squared or cubed diameter, mean bond energy per particle in kBT to second virial order |
| 28 | Lower and upper plate T, lead, crank angle, heat recovery (%) | Pancake Stirling pressure (kPa), work in a turn (mJ), efficiency |
| 29 | Hot and cold syringe T, lead, crank angle, heat recovery (%) | Two-syringe Stirling pressure (kPa), work in a turn (mJ), efficiency |
| 30 | Hot and cold wall T, lead, heat recovery (%), generator load (%), push (rpm), heat transfer (W/(m² K)) | Gamma Stirling that runs by itself: energy of the wheel after two turns, work of the air and heat from the hot wall (all mJ) |
| 31 | The same seven inputs | The same for the pancake engine |
| 32 | The same seven inputs | The same for the two-syringe engine |
| 33 | T, size, size after the insulated piston moved, T after heat at that size, dimension, a, b | One mole of a van der Waals gas by hand: heat in, work by the gas, change in internal energy (all J) |
| 34 | T, size, size after the load changed at once, dimension, a, b | One mole of an insulated van der Waals gas: last temperature (K), new load (kPa or N/m), work (J) |
| 35 | T, size, last size, seconds, conductance (W/K), room temperature, dimension | One mole of an ideal gas between leaking walls: last temperature (K), heat in and work by the gas (J) |
| 36 | TA, TB (K), nA, nB (mol), conductance (W/K), time (s), dimension | Two monatomic gases after that time in contact: both temperatures (K) and the entropy made (J/K) |
| 37 | Body (0 monatomic, 1 nitrogen, 2 copper), T (K), dimension | Energy (J/mol), heat capacity (J/(mol K)) and entropy above that at 300 K (J/(mol K)), at a fixed volume |
| 38 | Gap (K), T (K, can be negative) | A mole of a two-state paramagnet: energy (J/mol), heat capacity and entropy (J/(mol K)) |
| 39 | TA, TB (K), masses of an atom of A and B, number of hits, packet (zJ) | Mean heat from A to B in a head-on hit (zJ), the chance that so many together carry heat from B to A, and the factor by which a packet from A to B changes the number of arrangements |
| 40 | Engine (0 Stirling, 1 Otto, 2 Diesel, 3 Brayton), hot and cold T, machine quality (%), its own setting (heat recovery in %, compression ratio or pressure ratio) | One engine of the race: heat and work (kJ/kg), efficiency |
| 41 | Flight Mach number, heat (kJ/kg of air), inlet recovery without shocks (%), drag area over inlet area | A ramjet in level flight: thrust (N), drag (N), share of the total pressure after the inlet |
| 42 | Shaft speed over full speed, air flow (kg/s), pressure ratio at full speed, compressor and turbine efficiency (%), gas temperature (K) | A running gas turbine with open guide vanes: pressure ratio made, power of the compressor and of the turbine (MW) |

Flags are 0 or 1. The alternative to diesel is Otto in model 4 and petrol
in model 5. The alternative to hydrogen is methane. Routing 0, 1 and 2
select fuel-rich, oxidiser-rich and full-flow staged combustion respectively.
Gas models 0, 1 and 2 select ideal, van der Waals and third virial. The units
of a and b are J times size per mol² and size per mol respectively.

## Scope and checks

- Models 2 and 3 use ideal gas paths. Size and dimension cancel in the
  ideal Carnot totals. Model 1 checks a single equilibrium state and does
  not implement a phase transition or non-ideal process integration.
- Model 5 integrates the sinusoidal burn with 1,024 Simpson subintervals.
  It uses the same idealised pressure and residual model as the lab.
  Model 14 computes a single crank position. Neither model supplies a
  flywheel trajectory.
- Models 30 to 32 follow a [Stirling engine that runs by itself](../rust/src/driven_engine.rs)
  from rest at the wall temperatures, with the wheel pushed to a given speed. The
  wheels have 0.08, 4 × 10⁻⁴ and 6 × 10⁻⁴ kg m². Heat transfer may be 1 to 1,000 W/(m² K)
  and the push 10 to 300 rpm. An engine that falls below 1.2 rad/s within the two
  turns is an error, or NaN in WebAssembly. The steps end where the air turns
  back, so these models also meet the default tolerance.
- Models 11 and 12 isolate the cycle balances using corner enthalpies.
  The additional functions `steam::water` and `steam::r134a` start from
  the actual lab controls. In WebAssembly call
  `thermo_liquid(id, index, source, condenser, superheat, efficiency)`.
  For 11 the source is the boiler, for 12 the evaporator. Both saturation
  settings use °C. Enter superheat in K, zero for 12, and turbine or
  compressor efficiency in percent. Outputs match the corresponding row.
- Model 15 couples two rigid cells of monatomic ideal gas. Each starts
  at 150–900 K with 0.5–4 mol. Enter a fraction from 0 (initial state)
  to 1 (thermal equilibrium), then the dimension of both gases. There is
  no assumed heat transfer rate. At the same fraction, the 2D gases
  have the same temperatures as in 3D but gain two thirds as much total
  entropy. The typed Rust function `gas::contact` keeps its 3D default.
  Use `gas::contact_in_dimension` to choose the dimension explicitly.
  The Rust and WebAssembly adapters also accept legacy seven-input
  calls with two trailing zeros as 3D. New reference rows require 2 or 3.
  When the temperatures nearly match, the individual entropy changes
  almost cancel. Rust combines the linear terms analytically and uses
  the series for the inverse hyperbolic tangent for small corrections.
- Model 24 checks the local law before quantisation. The native tests
  sum grand canonical weights over all 65,536 configurations on a
  periodic 4 × 4 lattice to check each conditional fill probability.
- [The build script](../rust/build.rs) reads numerical entries from the
  generated [CoolProp tables](../js/fluid-data.js) in this checkout.
  Rust independently interpolates saturation and superheat properties,
  then determines the isentropic outlet by the wet tie line or by
  bisection in superheated vapour. The JavaScript and Rust implementations
  share the data source. [Native tests](../rust/tests/numerics.rs) also
  use six direct CoolProp flash examples independent of the tabulation.
- The [checker](../tools/check-rust.mjs) runs 201 [reference cases](../oracle/models.csv)
  across all 42 calculations in native Rust, scalar WebAssembly and the
  SIMD128 build. It reports each build's maximum scaled error separately.
  These cases check the numerical models. The [lattice sweeps](#lattice-sweeps)
  exercise the vectorised loop. JavaScript and scalar WebAssembly
  also agree on 1,404 additional control combinations, on 60 random engines that run
  by themselves, of which 5 stop, and on 1,992
  [fluid settings](../rust/tests/fluid-grid.mjs). The fluid grid tolerance is
  `2e-11 × max(1, |reference|)`. This measures numerical agreement under
  the lab assumptions. It does not bound the error against real equipment.

See the [lab documentation](../README.md) for physical assumptions and
[credits](../THIRD_PARTY_NOTICES.md) for data sources.
