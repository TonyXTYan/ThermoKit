# ThermoKit in the Wolfram Language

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
```

The Carnot result gives signed heat from the hot bath, signed heat from
the cold bath and work in joules. The vortex result gives cold and hot
temperatures in kelvin and cooling in kJ/kg. The [input and output
table](../docs/rust.md#model-rows) covers every ID. Supply the stated
inputs or pad the remaining positions with zeros. Use valid lab settings.
The symbolic expressions assume their physical domain and allow symbols
for continuous quantities. Use integer selectors. The four-stroke
integral needs numeric settings.

## Batch checks

Run either command from the repository root. The script exits with a
failure status on a failed check.

```sh
wolframscript -file wolfram/Check.wls
mathics -q -f wolfram/Check.wls
```

[Check.wls](Check.wls) evaluates 18 symbolic identities and compares the
package's three outputs for every row of the [shared table](../oracle/models.csv).
For example, it checks hydrogen balance for both fuels and expresses the
shortfall from maximum vortex cooling as a non-negative square at a fixed
non-negative temperature gap.

The batch suite passed under Mathics3 10.0.1. The example expressions
also ran there with the local package loaded. Mathics uses SymPy for some
operations, so this is a separate formulation with a partly shared algebra
engine. The official Wolfram kernel and graphical notebook interface were
unavailable for testing. Neither is needed for the offline labs.
