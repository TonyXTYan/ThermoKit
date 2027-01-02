# Independent checks

## Find a reference calculation

Gallery IDs 1–37 and batch selectors 1–31 use separate numbering. For
example, gallery ID 7 is the Brayton cycle and batch selector 7 is memory
erasure. Run these checks from the repository root. They leave the stored
values unchanged.

| Calculation | Inputs and reference values | Check |
|---|---|---|
| Ideal gas paths and Carnot cycles | [cases.csv](cases.csv) | `python3 oracle/reference.py --check` |
| [Gallery IDs 1–37](../docs/rust.md#model-rows) | [models.csv](models.csv) has seven input slots and three results per row | `python3 oracle/models.py` |
| [Batch 1–14](../docs/quantum-gr-models.md) · Q and R | [Inputs](quantum_gr/cases.json) and [results](quantum_gr/reference.json) | `python3 oracle/quantum_gr/reference.py` |
| [Batch 15–31](../docs/thermal-fields-models.md) · E, K, F and H | [Inputs](thermal_fields/cases.json) and [results](thermal_fields/reference.json) | `python3 oracle/thermal_fields/reference.py` |
| Optional stellar checks for R7 | [stellar.csv](quantum_gr/stellar.csv) covers cold gas integrals and stellar surfaces | `python3 oracle/quantum_gr/stellar.py` |
| [Joule Box](../docs/joule-box.md#how-it-is-checked) | Vapour pressures, heat contents, heats of burning and flame temperatures from CoolProp 7.2.0, and formulas in SymPy | `python3 oracle/joule_box.py` |
| Water and R134a properties | [Fluid tables](../js/fluid-data.js) from CoolProp 7.2.0 | `python3 oracle/fluids.py --check` |

The [gallery reference](../docs/verification.md) uses decimal inputs. IDs 30 to
32 come from [a solver of differential equations](driven_engine.py), and the whole
table takes about 12 seconds.
[Q and R](../docs/quantum-gr.md) preserve the input decimals and check
30 significant digits. [E, K, F and H](../docs/thermal-fields.md) first
round inputs to binary64, then check 32 significant digits at those
exact binary values. In both JSON collections, match each result by
model key and case name. The GPU verifier runs `ok` cases in the shader
and replays `f64` cases on the CPU. Cases marked `invalid` must be rejected
and have no result.

**Before regenerating values**, review the inputs and the equations.
Adding `--write` to [models.py](models.py) replaces the last three columns.
The same option on the two batch reference scripts replaces the respective
`reference.json`. Running [fluids.py](fluids.py) **without** `--check`
overwrites the bundled fluid data. Inspect the diff and rerun the checks
for the affected collection.

## Ideal gas paths and Carnot cycles

[The table](cases.csv) is for one mole of monatomic ideal gas at temperatures in kelvin. In 3D, P is pressure in kPa and V is volume in litres. In rows marked `2D-`, P is force per unit length in N/m and V is area in m². Both products give joules. Heat entering the gas and work done by the gas are positive. Work, heat and change in internal energy accumulate from the start of each run.

- The four individual legs and both two-leg routes start at 300 K and V = 24. Both routes double P and V.
- The Carnot cycle starts at A (600 K, V = 10). Expansion to B doubles V. On a reversible adiabat, T³V² stays fixed in 3D and TV stays fixed in 2D. Halving the temperature therefore multiplies V by √8 in 3D or 2 in 2D. The cold isotherm C to D halves V. Row A reports the totals after returning to the start. Rows marked `back-` take the same cycle in reverse.

[The reference calculation](reference.py) uses 50-digit decimal arithmetic and independent numerical integration. It forms R from the [SI defining constants](https://www.bipm.org/en/measurement-units/si-defining-constants), uses PV = nRT and U = dPV/2 for d translational degrees of freedom, then obtains heat from Q = ΔU + W. For reversible work, substitute V = V₀x³ into ∫ P dV. With P = P₀x⁻ᵐ the integrand is 3P₀V₀ x^(2−m). The exponent m is 0 at constant pressure and 3 at constant temperature. On a reversible adiabat it is 5 in 3D and 6 in 2D. Work vanishes at fixed V.

Romberg integration stops when successive estimates differ by less than 10⁻³² J. This checks convergence without guaranteeing a rigorous error bound. The table rounds residuals below 10⁻²⁸ in magnitude to zero. The JavaScript test allows 10⁻¹⁰ in the stated units plus 10⁻¹³ times the reference magnitude for floating-point rounding and cancellation.

From the project root, run the tests with Node alone. Python 3.10 or newer can also verify the reference table using only the standard library.

```sh
node --test tests/oracle.test.mjs
python3 oracle/reference.py --check
```

To inspect fresh values, run `python3 oracle/reference.py`.
