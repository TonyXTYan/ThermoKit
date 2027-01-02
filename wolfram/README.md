# ThermoKit in the Wolfram Language

Choose the function before the number. Gallery IDs and batch selectors
overlap. For example, `LabResult` uses 7 for the Brayton cycle and
`QGRResult` uses 7 for memory erasure.

| Calculation | Package | Function |
|---|---|---|
| Gallery IDs 1–39 | [Models.wl](Models.wl) | `LabResult` |
| Batch selectors 1–14 | [QuantumGR.wl](QuantumGR.wl) | `QGRResult` |
| Batch selectors 15–31 | [ThermalFields.wl](ThermalFields.wl) | `ThermalFieldResult` |

## Gallery examples

Open [ThermoKit.nb](ThermoKit.nb) beside [Models.wl](Models.wl). Evaluate
the first cell to load the local package. The notebook contains an editable
example for every lab, including both Stirling models. Solve for a reservoir
temperature, compare the Otto and Diesel efficiencies, trace the gamma loop
or differentiate the vortex cooling curve.

From a kernel in the repository root, try the following.

```wolfram
Get["wolfram/Models.wl"]
LabResult[3, {1, 600, 300, 2, 10, 0, 3}]
N[LabResult[13, {300, 6, 50, 50}]]
N[LabResult[15, {600, 300, 1, 2, 1, 2}]]
N[LabResult[15, {600, 300, 1, 2, 1, 3}]]
```

The Carnot result gives signed heat from the hot bath, signed heat from
the cold bath and work in joules. The vortex result gives cold and hot
temperatures in kelvin and cooling in kJ/kg. The last two examples bring
one mole at 600 K into thermal contact with two moles at 300 K. Both
monatomic gases reach 400 K. Their combined entropy increases by about
1.413 J/K in 2D and 2.119 J/K in 3D. Change the fifth input to `1/2`
to transfer half the heat required for equilibrium. The sixth input
selects fixed area in 2D or fixed volume in 3D. Five-input calls and legacy
seven-input calls with two trailing zeros retain the original 3D behaviour. The [input and output
table](../docs/rust.md#model-rows) covers every ID. Supply the stated
inputs or pad the remaining positions with zeros. Use valid lab settings.
The symbolic expressions assume their physical domain and allow symbols
for continuous quantities. Use integer selectors. The four-stroke
integral needs numeric settings.

Models 16 through 26 cover statistical mechanics. The notebook includes
one example of each. Try `N[LabResult[16,{16,32,16}]]` for equal sharing
between two Einstein solids, then change the last number to 12. To compare
the three single-state population laws evaluate `N[LabResult[21,{0.8}]]`.

For a grand-canonical lattice gas, compare the five possible counts of
occupied neighbours at the particle–hole symmetry point.

```wolfram
N[Table[LabResult[24, {0.5, -2, m}], {m, 0, 4}]]
N[LabResult[25, {1, 1/5}]]
N[LabResult[26, {2, 1, 2}]]
```

Here $k_B T/\varepsilon=0.5$ and $\mu/\varepsilon=-2$. Each row gives the
conditional occupation probability, the equivalent Ising field $h/J$
and the bulk critical temperature $k_B T_c/\varepsilon$ at zero field.
The probabilities for complementary counts add to one. The middle row
has probability $1/2$. Change the chemical potential to see the field
shift and the symmetry break.

Models 28 and 29 are the pancake and two-syringe Stirling engines. They
give the pressure at one crank angle in kPa, the work of a turn in mJ and
the efficiency. They integrate numerically, so their inputs must be numbers.

```wolfram
N[LabResult[28, {360, 293, 90, 0, 80}]]
N[LabResult[29, {550, 305, 90, 0, 80}]]
```

Models 30 to 32 are the gamma, the pancake and the two-syringe engine when they run by
themselves after a push. They give the energy of the wheel after two turns, the
work of the air and the heat in, all in mJ, to about one part in 10⁵. They return `$Failed`
if the engine stops before. Set ``ThermoKit`Private`drivenPanels`` from 12 to 24
for a finer result. Each takes Mathics about ten seconds.

```wolfram
LabResult[30, {900, 300, 90, 80, 20, 100, 120}]
```

## Batch checks

Run either command from the repository root. The script exits with a
failure status on a failed check.

```sh
wolframscript -file wolfram/Check.wls
mathics -q -f wolfram/Check.wls
```

[Check.wls](Check.wls) evaluates 82 exact identities and compares the
package's three outputs for every row of the [shared table](../oracle/models.csv).
For example, it checks hydrogen balance for both fuels and expresses the
shortfall from maximum vortex cooling as a non-negative square at a fixed
non-negative temperature gap.

For thermal contact, each gas has heat capacity $C_i=d n_i R/2$ in
$d$ dimensions. The checks show that switching from 2D to 3D preserves
both temperatures at any fixed progress and multiplies the entropy
change by $3/2$. In each dimension they check energy conservation and
differentiate the entropy twice with respect to the transferred
fraction $f$. If $Q_{\mathrm{eq}}$
is the signed equilibration heat from A to B in joules, the slope is
$Q_{\mathrm{eq}}(1/T_B-1/T_A)$. The curvature is
$-Q_{\mathrm{eq}}^2(1/(C_A T_A^2)+1/(C_B T_B^2))$. For unequal starting temperatures
the curvature is strictly negative and the maximum occurs at $f=1$.
For equal starting temperatures every setting has zero heat transfer.
Two regressions check equal and nearly equal temperatures. For numerical
inputs containing machine numbers, the contact calculation forms exact
ratios and uses 40 digits internally to limit cancellation. The input
precision still limits the accuracy of the result.

The statistical mechanics checks include fluctuations in the energy
shared by two Einstein solids, the curvature of the mixing entropy
deficit, the pressure, second virial coefficient and bond energy of
discs and spheres with a square well, the six-level heat capacity and the variance of planar squared
displacement. They compare forward and reverse Metropolis probabilities
for one spin flip and differentiate the three orbital population laws.
The radiation check integrates the Planck series to recover the emitted
flux. The fluid checks reduce the two coexistence conditions to the
[Maxwell equation](../docs/matter.md) used in the lab.

An exact finite [lattice gas](../docs/lattice.md) calculation uses a
periodic square of four rows, each with 16 possible states. At
$\mu/\varepsilon=-2$ and $k_BT/\varepsilon=1/\ln 4$, each bond joining
unlike sites contributes a factor $1/2$ to the weight. The transfer
matrix $T$ counts the horizontal bonds in one row and the vertical
bonds to the next. Closing the square gives $Z=\mathrm{tr}(T^4)$.
Inserting a diagonal matrix of row particle counts once or twice gives
the first and second moments. The density mean $1/2$ and variance
$2947402817/24001207553$ agree with [direct enumeration](../docs/sympy.md#statistical-mechanics).
This is an equilibrium benchmark for a small square. For the initial
half-filled slab on any even square, counting occupied pairs along
each axis gives an interpolated $1/e$ range of $L(1-e^{-1})/2$ sites,
where $L$ is the side length.

The batch suite passed under Mathics3 10.0.1. The example expressions
also ran there with the local package loaded. Mathics uses SymPy for some
operations, so this is a separate formulation with a partly shared algebra
engine. The official Wolfram kernel and graphical notebook interface were
unavailable for testing. Neither is needed for the offline labs.

## Quantum and relativistic thermodynamics

For the [first 14 batch calculations](../docs/quantum-gr.md), give
`QGRResult` the exact number of inputs in the
[model reference](../docs/quantum-gr-models.md). Try erasing a fair bit
with zero final error and $k_B T=1$ in the chosen energy unit.

```wolfram
Get["wolfram/QuantumGR.wl"]
ThermoKit`QuantumGR`QGRResult[7, {1/2, 0, 1}]
```

The first three results give initial entropy, final entropy and entropy
loss in nats. The fourth gives a lower bound on heat to the bath,
$\ln 2$ energy units. The memory and thermal bath start uncorrelated.
The bound here is a limit because joint unitary evolution with a finite
full-rank bath cannot reset the bit perfectly.
Change the error to `1/2` to leave the distribution unchanged and see the
bound fall to zero.

Run `python3 tools/check_quantum_gr.py --wolfram mathics` to compare
the package with the reference cases and run the stellar checks.

## Thermal fields and horizons

The [17 thermal field calculations](../docs/thermal-fields.md) use
`ThermalFieldResult` in a separate package. Supply the occupied inputs
listed in the [model reference](../docs/thermal-fields-models.md).
For a detector at unit Unruh temperature with gap log 2, try

```wolfram
Get["wolfram/ThermalFields.wl"]
ThermoKit`ThermalFields`ThermalFieldResult[27, {2 Pi, Log[2], 1, 4, 0}]
```

The fourth result is the equilibrium population 1/3. The fifth is the actual
population after four units of proper time, about 0.244627. Use exact inputs
where possible. A machine real is interpreted at its stored binary value.
The Python comparison sends the exact dyadic rational for each binary64
input, including those close to a singularity. To run both the internal
assertions and every shared case, use
`python3 tools/check_thermal_fields.py --wolfram mathics`. Substitute
`wolframscript` for `mathics` with an installed Wolfram kernel.
