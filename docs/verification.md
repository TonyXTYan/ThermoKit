# What ThermoKit checks

ThermoKit has JavaScript implementation tests for all 13 lab models.
The optional [SymPy script](../oracle/symbolic.py) checks 26 algebraic identities.
It reads the lab names from the registry so a new lab cannot silently fall
outside the table. It derives expressions separately from the JavaScript and
does not establish that the implementation satisfies them. This repository
has no Lean proofs, Wolfram notebooks or Wolfram Language checks.

| Lab | SymPy checks | Selected implementation tests |
|---|---|---|
| Gas laws | Consistency of pressure and internal energy for three equations of state, virial coefficients, 2D and 3D adiabats | [Ideal gas](../tests/physics.test.mjs), [interactions](../tests/nonideal.test.mjs), [speeds](../tests/distributions.test.mjs) |
| First law | Difference in heat between the two routes equals the signed area between them for an ideal gas | [Numerical reference cases](../tests/oracle.test.mjs) |
| Carnot | Efficiency from reversible entropy transfer | [Cycle](../tests/physics.test.mjs), [reference cases](../tests/oracle.test.mjs) |
| Otto and Diesel | Rejected heat for constant-volume and constant-pressure heat input | [Air-standard cycles](../tests/engine.test.mjs), [shaft](../tests/flywheel.test.mjs) |
| Four-stroke | Closed-cylinder integrating factor and normalisation of the burn rate | [Pressure, valves and work](../tests/four-stroke.test.mjs) |
| Stirling | Fixed rod length, gamma mean temperature and ideal regenerator balance | [Gamma](../tests/gamma.test.mjs), [geometry](../tests/gamma-geometry.test.mjs), [cams](../tests/stirling-drive.test.mjs) |
| Brayton | Ideal compressor and turbine efficiency limit | [Gas turbine](../tests/brayton.test.mjs) |
| Brayton burner | Methane and hydrogen atom balances with excess air | [Combustion](../tests/brayton.test.mjs) |
| Ramjet | Stagnation enthalpy with speed in m/s and enthalpy in kJ/kg | [Stations and nozzle](../tests/ramjet.test.mjs) |
| Staged combustion | Total propellant mass in all three routing variants | [Branch balances](../tests/staged.test.mjs) |
| Rankine | Net heat equals turbine work less pump work | [Water cycle](../tests/fluids.test.mjs) |
| Refrigeration | Heating and cooling coefficients of performance differ by one for an isenthalpic valve | [R134a cycle](../tests/fluids.test.mjs) |
| Vortex tube | Energy balance and slope of cooling versus cold fraction | [Separation and plots](../tests/vortex.test.mjs) |

## Reproduce the checks

From the project root, use Node.js 22.7 or newer and a Python environment
with SymPy 1.14.0 and CoolProp 7.2.0 for the optional calculations.

```sh
node tools/build.mjs --check
node --test tests/*.test.mjs
python3 oracle/symbolic.py
python3 oracle/reference.py --check
python3 oracle/fluids.py --check
```

The [gas reference](../oracle/README.md) independently integrates selected
ideal-gas paths with 50-digit arithmetic. CoolProp checks that the bundled
property tables reproduce their source data. Neither exercise validates
real machines, combustion timing, vortex separation or fluid flow.
The [camera tests](../tests/spatial.test.mjs) check projection, picking,
state preservation and stage highlighting. The [offline browser suite](../tests/browser.py)
uses Playwright and Chromium for touch, keyboard, link and layout checks.
