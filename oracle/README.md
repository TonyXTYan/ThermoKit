# Independent checks

[The table](cases.csv) is for one mole of monatomic ideal gas. Pressure is in kPa, volume in litres and temperature in kelvin. Heat entering the gas and work done by the gas are positive. The energies are in joules since 1 kPa·L = 1 J. Work, heat and change in internal energy accumulate from the start of each run.

- The four individual legs and both two-leg routes start at 300 K and 24 L. Both routes double the initial pressure and volume.
- The Carnot cycle starts at A (600 K, 10 L). Expansion to B doubles the volume. Both adiabats obey T³V² = constant, so halving the temperature multiplies the volume by √8. The cold isotherm C to D halves the volume. Row A reports the totals after returning to the start. Rows prefixed with `back-` take the same cycle in reverse.

[The reference calculation](reference.py) uses 50-digit decimal arithmetic and independent numerical integration. It forms R from the [SI defining constants](https://www.bipm.org/en/measurement-units/si-defining-constants), uses PV = nRT and U = 3PV/2, then obtains heat from Q = ΔU + W. For reversible work, substitute V = V₀x³ into ∫ P dV. With P = P₀x⁻ᵐ the integrand is 3P₀V₀ x^(2−m). The exponent m is 0 at constant pressure, 3 at constant temperature and 5 on a reversible adiabat. Work vanishes at constant volume.

Romberg integration stops when successive estimates differ by less than 10⁻³² J. This checks convergence without guaranteeing a rigorous error bound. The table rounds residuals below 10⁻²⁸ in magnitude to zero. The JavaScript test allows 10⁻¹⁰ in the stated units plus 10⁻¹³ times the reference magnitude for floating-point rounding and cancellation.

From the project root, run the tests with Node alone. Python 3.10 or newer can also verify the reference table using only the standard library.

```sh
node --test tests/oracle.test.mjs
python3 oracle/reference.py --check
```

To inspect fresh values, run `python3 oracle/reference.py`.
