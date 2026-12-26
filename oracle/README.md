# Independent checks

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
