# ThermoKit

Explore thermodynamics with a piston, a pressure gauge and a live energy balance.

**Open [dist/index.html](dist/index.html) in a browser.** Download the raw file if
you are reading this on GitHub. The single file contains all three labs, the diagrams,
the guides and the credits. No installation, network connection or submodules are needed.

| Lab | Try this |
|---|---|
| Ideal gas law | Drag the piston to 8 L. Compare the pressure after compressing the gas from 16 L with the temperature held fixed and with the cylinder insulated. |
| First law | Raise the pressure before expanding, then swap the order. Compare the shaded work and the final internal energy. |
| Carnot engine | Step around a cycle on the pressure–volume and temperature–entropy diagrams. Reverse the cycle and compare the refrigerator and heat pump. |

The volume slider is a keyboard alternative to dragging. On phones, switch
between **Chamber** and **Diagram** above the experiment. In the Carnot lab,
choose **Diagram** to switch between P–V and T–S. **Lab guide** explains each calculation.
Download a diagram as SVG, or use **Share** to save the settings and position along a path.
For local copies, send the file along with the part of the link starting with \`#\`.
To embed a lab from a copy you host, use a relative URL such as this one.

\`\`\`html
<iframe title="Carnot engine" width="100%" height="950"
  src="dist/index.html#carnot?hot=600&amp;cold=300&amp;plot=ts&amp;embed=1"></iframe>
\`\`\`

## Physics and limits

Each path describes a fixed amount of monatomic ideal gas in successive equilibrium
states. All paths are reversible. The illustrated particles show thermal motion.
The gauge uses the ideal gas law. The playback clock measures progress through
the legs, so it cannot predict the power of a real engine.

- \`PV = nRT\` with absolute pressure in kPa, volume in litres, amount in mol and
  temperature in kelvin. One kPa·L is one joule. The molar gas constant is the product
  of the [SI defining constants](https://www.bipm.org/en/measurement-units/si-defining-constants)
  for Avogadro's number and Boltzmann's constant.
- \`U = 3nRT/2\` from the three translational degrees of freedom. Heat into the gas
  and work done by it are positive, so \`ΔU = Q − W\` and \`W = ∫ P dV\`. On reversible
  adiabats \`Q = 0\` gives \`TV^(2/3) = constant\`.
- On a Carnot cycle, the isotherms exchange equal and opposite entropies of
  magnitude \`nR ln r\`, where r is the isothermal expansion ratio. The engine delivers
  work \`nR (Th − Tc) ln r\`. The reverse cycle consumes the same work.

See OpenStax on the [first law](https://openstax.org/books/university-physics-volume-2/pages/3-3-first-law-of-thermodynamics)
and the [Carnot cycle](https://openstax.org/books/university-physics-volume-2/pages/4-5-the-carnot-cycle).
The [LearnChemE Carnot lab](https://learncheme.github.io/demos/CarnotCycleIdealGas/)
inspired the two diagrams and heat-pump mode.

## Build and check

Edit the physics in [js/thermo.js](js/thermo.js) and the labs in [labs/](labs/).
The definition of each experiment lives in [models.js](labs/models.js).
Use Node.js 22.7 or newer. The build and tests use only Node's standard library.

\`\`\`sh
node tools/from-qmkit.mjs --sums
node tools/build.mjs
node tools/build.mjs --check
node --test tests/*.test.mjs
\`\`\`

Commit the rebuilt \`dist/index.html\` along with changes to its sources.
[Independent reference values](oracle/README.md) come from numerical integration
with 50-digit decimal arithmetic. Run \`python3 oracle/reference.py --check\` to
reproduce them with the Python standard library. The optional browser test
\`python3 tests/browser.py\` uses Playwright and Chromium to exercise the bundled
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
