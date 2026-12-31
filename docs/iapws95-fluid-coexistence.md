# Ordinary water: Helmholtz EOS and fluid coexistence

Draft backend for #38, explicitly stacked on #54 at `af542968f43bf7a5260e6e38af543b29eaaea43a` for ancillary saturation references and initial branch brackets. Parent #54 scientific review and all five hosted checks clear; merge/integrate parent first, then retarget/review this stack against main. Existing van der Waals lab and fluid-cycle tables remain unchanged.

Planned full 56-term IAPWS-95 R6-95(2018) Helmholtz equation, bounded subcritical 273.16–635 K: analytic derivatives, SI properties, branch-specific density roots and equality of pressure/chemical potential with explicit local stability and residual checks. No exact critical/ice or full domain claim. Official source: [IAPWS R6-95(2018)](https://iapws.org/public/documents/k3PSK/IAPWS95-2018.pdf), publication with attribution allowed by its title page. Runtime, tests and proofs not yet implemented.
