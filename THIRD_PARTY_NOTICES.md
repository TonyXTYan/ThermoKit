# Third-party notices

## QMKit

The settings and headless runner in `labs/kit/define.js` and `labs/kit/run.js`
are adapted from [QMKit by Tony Yan](https://github.com/TonyXTYan/QMKit/tree/adba4ab1d2e9a4741fa63ff2a57715703d11b267/demos/kit).
ThermoKit keeps the slider and choice controls, validation, seeded random
numbers and simulation clock. It removes the quantum simulation settings
and worker code and uses JavaScript throughout.

The page uses a local snapshot in `labs/theme.css` of the same revision’s
`demos/kit/style.js` variables generated with `tools/look.mjs`, with the two
diagram colours taken from QMKit’s `apart` palette. The typography, sticky
layout, tabs and controls in `labs/style.css` adapt `demos/style.css` to a
paired chamber and diagram with a single view on small screens.

The [manifest](labs/qmkit.json) records the two JavaScript files’ revision, source paths and local
checksums. Run `node tools/from-qmkit.mjs --sums` to check these files offline.
The [importer](tools/from-qmkit.mjs) records the edits and can reproduce them
from the original revision.

MIT License

Copyright (c) 2026 Tony Yan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Lattice gas inspiration

[Vilas Winstein’s liquid–vapour simulation](https://vilas.us/simulations/liquidvapor/)
inspired this experiment. ThermoKit implements the square lattice gas from
the statistical mechanics described in [the model notes](docs/lattice.md).
No code, text, graphics or other assets from that simulation are included.

## Temperature and statistical mechanics equations

[The generator](tools/contact-equations.py) uses pdfLaTeX with amsmath and
Poppler’s pdftocairo to typeset sixteen equations as inline SVG. The Computer
Modern Type 1 fonts by Blue Sky Research and Y&Y are copyright © 1997
American Mathematical Society. All rights reserved. Their distribution
terms permit electronic publication of typeset documents and use in
applications. This gallery includes the rendered equations as paths.

## TeXCast

The slide adapter follows the component API described in
[TeXCast’s figure guide](https://github.com/TonyXTYan/TeXCast/blob/b253f0e6ea4f94a457e3460a4bcb55aa1086287d/docs/FIGURES.md)
and the conventions of [QMKit’s adapter](https://github.com/TonyXTYan/QMKit/blob/adba4ab1d2e9a4741fa63ff2a57715703d11b267/demos/texcast.js).
ThermoKit supplies its own renderer and example deck. TeXCast is a separate
build tool licensed under the LaTeX Project Public License 1.3c or later.
Neither the lab page nor the components script includes TeXCast.

## CoolProp

The offline water and R134a property tables in `js/fluid-data.js` were
generated with [CoolProp](https://coolprop.org/) 7.2.0 (HEOS backend).
The optional generator is in `oracle/fluids.py`. ThermoKit uses its own
interpolation and cycle code. The library is only needed for regenerating
the tables. See Bell et al., [Pure and Pseudo-pure Fluid Thermophysical
Property Evaluation and the Open-Source Thermophysical Property Library
CoolProp](https://doi.org/10.1021/ie4033999).

MIT License

Copyright (c) 2012-2018 Ian H. Bell and other CoolProp developers

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
