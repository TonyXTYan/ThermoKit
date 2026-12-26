# ThermoKit

Explore thermodynamics with a piston, a pressure gauge and a live energy balance.

**Open [dist/index.html](dist/index.html) in a browser.** Download the raw file if
you are reading this on GitHub. The single file contains all three labs, the diagrams,
the guides and the credits. No installation, network connection or submodules are needed.

Each lab opens in **3D** by default. Choose **2D** to confine the gas to a plane.
The same numerical ranges now describe area in m² and force per unit length in N/m,
so you can compare expansion ratios in the two models.

| Lab | Try this |
|---|---|
| Ideal gas law | Choose adiabatic compression at 300 K. Halve the volume from 16 L to 8 L, then halve the area from 16 m² to 8 m² in 2D. Why does the planar gas get hotter? |
| First law | Raise the pressure before expanding, then swap the order. Switch dimensions and compare the shaded work and the change in internal energy. |
| Carnot engine | Switch dimensions at the same reservoir temperatures and expansion ratio. Which diagram changes shape? Reverse the cycle to try the refrigerator and heat pump. |

The volume or area slider is a keyboard alternative to dragging. On phones, switch
between **Chamber** and **Diagram** above the experiment. In the Carnot lab,
choose **Diagram** to switch from P–V or P–A to T–S. **Lab guide** explains each calculation.
Download a diagram as SVG, or use **Share** to save the settings and position along a path.
Links for the planar gas include `dim=2`.
For local copies, send the file along with the part of the link starting with `#`.
To embed a lab from a copy you host, use a relative URL such as this one.

```html
<iframe title="Carnot engine" width="100%" height="950"
  src="dist/index.html#carnot?hot=600&amp;cold=300&amp;plot=ts&amp;embed=1"></iframe>
```

## Physics and limits

Each path describes a fixed amount of monatomic ideal gas in successive equilibrium
states. All paths are reversible. The default view projects three-dimensional
motion onto the screen. In 2D the particles move only in the plane. Both
animations illustrate thermal motion. The gauge uses the ideal gas law.
Playback follows the legs of a path and cannot predict the power of a real engine.

| Model | Gas law | Absolute pressure | Work by gas | Internal energy | Reversible adiabat |
|---|---|---|---|---|---|
| 3D | PV = nRT | Force per area, kPa | ∫ P dV | 3nRT/2 | PV<sup>5/3</sup> constant |
| 2D | PA = nRT | Force per length, N/m | ∫ P dA | nRT | PA² constant |

Both kPa·L and (N/m)·m² give joules. Use moles for n and kelvin for T.
The molar gas constant R is the product of the [SI defining constants](https://www.bipm.org/en/measurement-units/si-defining-constants)
for Avogadro's number and Boltzmann's constant.

Each direction of motion contributes nRT/2 to U. Heat into the gas and work
done by it are positive, so ΔU = Q − W. For an insulated reversible path in
D dimensions, set Q = 0 and substitute the gas law. This gives
`(D/2) dT/T = −dX/X`, where X is volume or area. Integrating gives
`PX^γ = constant` with γ = 1 + 2/D.
Halving X raises the temperature by a factor of 2<sup>2/D</sup>, giving
about 476 K in 3D and 600 K in 2D from a start at 300 K.

In either dimension the Carnot isotherms exchange equal and opposite
entropies of magnitude `nR ln r`, where r is the isothermal expansion ratio.
The engine delivers work `nR (Th − Tc) ln r`. The reverse cycle consumes the same work.

See OpenStax on the [first law](https://openstax.org/books/university-physics-volume-2/pages/3-3-first-law-of-thermodynamics)
and the [Carnot cycle](https://openstax.org/books/university-physics-volume-2/pages/4-5-the-carnot-cycle).
The [LearnChemE Carnot lab](https://learncheme.github.io/demos/CarnotCycleIdealGas/)
inspired the two diagrams and heat-pump mode.

## Build and check

Edit the physics in [js/thermo.js](js/thermo.js) and the labs in [labs/](labs/).
The definition of each experiment lives in [models.js](labs/models.js).
Use Node.js 22.7 or newer. The build and tests use only Node's standard library.

```sh
node tools/from-qmkit.mjs --sums
node tools/build.mjs
node tools/build.mjs --check
node --test tests/*.test.mjs
```

Commit the rebuilt `dist/index.html` along with changes to its sources.
[Independent reference values](oracle/README.md) come from numerical integration
with 50-digit decimal arithmetic. Run `python3 oracle/reference.py --check` to
reproduce them with the Python standard library. The optional browser test
`python3 tests/browser.py` uses Playwright and Chromium to exercise the bundled
file offline at phone and desktop widths.

## Reuse

The [MIT licence](LICENSE) covers ThermoKit. [Third-party notices](THIRD_PARTY_NOTICES.md)
identify the local framework files adapted from [QMKit](https://github.com/TonyXTYan/QMKit).
[Page themes](labs/theme.css) use QMKit’s black and white palettes, font stacks and `data-theme` selector.
The offline provenance check follows [SRKit](https://github.com/TonyXTYan/SRKit)'s example.
When adapting work, check the licence of each source file and asset, record the
upstream revision and changes, and carry the required notices in both source and
distribution. Credit teaching references in the lab guide even when writing
the implementation independently.
