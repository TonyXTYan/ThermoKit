# Thermal expansion (backend reference)

Refs [#22](https://github.com/TonyXTYan/ThermoKit/issues/22). Reusable
renderer-independent scientific slice. No rendered lab, production UI
or Pages deployment; no changes to existing gas/temperature/phase labs.
This stage is a free-expansion/linear-elastic teaching reference, not a
calibrated engineering design or atomistic material predictor.

## Stress-free expansion

The instantaneous/differential coefficient is α(T)=d ln L/dT for an
isotropic solid. A simple adjustable temperature-dependent reference is

    alpha(T) = alpha0 + slope (T-Tref)
    s = integral_T0^T1 alpha(T) dT
      = (T1-T0) [alpha0 + slope ((T0+T1)/2-Tref)]
    L/L0 = exp(s), A/A0 = exp(2s), V/V0 = exp(3s)
    rho/rho0 = exp(-3s)

Alpha is K⁻¹; slope K⁻². A and V are reference area and volume for the
same free, geometrically similar isotropically expanding body. The
input length, area and volume may correspond to arbitrary geometry
(the backend does not assume a cube). Mass rho0 V0 is conserved.
Constant differential alpha produces an exponential, not an imposed
linear finite change. The small-strain approximations s,2s,3s are
exposed alongside exact expm1 fractions. When s is tiny, the
fraction/change can remain nonzero even when the display length
rounds to its initial number. Exact stored-input expansion accumulation
preserves reverse changes and avoids cancellation in variable alpha.
For a liquid the analogous coefficient beta is **volumetric**,
d ln V/dT, and the independent volumetric model uses exp(integral beta);
do not infer a solid linear alpha for a liquid.

Temperatures are absolute K except the explicit Celsius water API.
Bounds for the illustrative law: T0,T1,Tref 1..2000 K,
alpha0 and slope zero or signed absolute ≥1e-30, maximum absolute
alpha0 .01 and slope 1e-4, endpoint |coefficient|≤.02, |integrated
log strain|≤.25. Reference lengths/areas/volumes/density are in SI
(m, m², m³, kg/m³), each 1e-12..1e12. These broad numerical bounds
are not evidence of physical material validity over the whole range.

### Typical near-room coefficient presets

The constant model presets use typical coefficients reported by NIST:
aluminum 23.1×10⁻⁶/K, steel 11.5×10⁻⁶/K and silicon 2.6×10⁻⁶/K
from [Uncertainties in dimensional measurements made at nonstandard temperatures](https://nvlpubs.nist.gov/nistpubs/jres/099/jresv99n1p31_A1b.pdf);
fused silica/quartz 0.5×10⁻⁶/K from NIST
[Section 9, Table 9.10](https://www.nist.gov/system/files/documents/2019/05/29/section-9-reference-tables-20190506.pdf).
They are generic representative linear coefficients, not grade-specific
calibration data or certified uncertainty. The imposed 283.15..303.15 K
window is a deliberately narrow modeling restriction around the nominal
20°C reference, **not** a source-certified constant-coefficient range.
NIST's [Engineering Metrology Toolbox](https://emtoolbox.nist.gov/faq/faq.asp)
notes that reference coefficients can be averages and actual alloy grades
vary. For finite engineering temperature spans, use measured temperature-
dependent coefficients and uncertainty; the presets do not certify stress
or fit safety. No measured Young's-modulus grade is bundled.

## Water density anomaly

Use the air-free water density equation published in
[NISTIR 7383 (2013), GLP 10 equation 1](https://www.nist.gov/system/files/documents/2017/05/09/NISTIR_7383_2013-04-24_2015-01-14.pdf),
after Tanaka et al., Metrologia 38 (2001), 301–309. Temperature t in °C:

    rho = 999.974950 [1 - f(t)] kg/m³
    f(t) = (t-3.983035)^2 (t+301.797) / [522528.9 (t+69.34881)]
    beta = f'(t)/(1-f(t))

The air-free water at/near atmospheric pressure fit is restricted to
0–40°C (numerical positive input ≥1e-30°C, zero included). No pressure
variation, saline water, dissolved-air correction, freezing or density
of ice is predicted. Its density maximum occurs at 3.983035°C, and
volume of a fixed mass decreases on warming below the maximum. The
finite fraction V1/V0−1 = (f1−f0)/(1−f1) uses a factored difference so
small changes remain visible near the density maximum, even if both
rounded displayed densities coincide. Near a cancellation between two
nonzero terms, a nullable volume change is preferable to an unreliable
sign. Existing saturation tables serve different phase/pressure paths;
this reference does not duplicate their equation of state.

## Fit, expansion gaps and constrained stress

For a uniformly heated isotropic ball/ring, a drilled hole diameter scales
with the solid. Clearance is ring-hole diameter minus ball diameter.
The model does not close the hole when a body expands. The difference
is factored with relative log-stretch mismatch, retaining tiny clearance
even if rendered dimensions coincide. Initial gap and changes of two bars
growing inward from fixed outer supports similarly determine their
unconstrained clearance. Positive clearance is "clear", negative is
"interference", structurally zero is "touching-stored", and near unresolved
cancellation is "unresolved"; no contact/force penetration is computed.

A separate linear-elastic uniaxial model uses engineering thermal strain
e_th=expm1(s), imposed strain e, Young's modulus E (Pa):

    mechanical strain = e - e_th
    stress = E (e - e_th)
    elastic energy density = E (e - e_th)^2 / 2

Tension positive, compression negative. Both thermal and mechanical
strain magnitudes ≤.01, E from 1e3..1e13 Pa, imposed strain ±.01;
actual yield/creep/buckling may occur below those numerical bounds.
No claim of a material strength model. Near cancellation can return null.

## Bimetallic free-beam reference

Two perfectly bonded, unit-width layers, small uniaxial elastic strain,
plane sections, uniform temperature in each layer, unconstrained ends.
Reference interface z=0, bottom layer z∈[-t1,0], top z∈[0,t2].
Let w_i=E_i t_i, centroids z1=-t1/2,z2=t2/2, A=w1+w2,
zbar=(w1 z1+w2 z2)/A, p=w1 w2/A and sep=z2−z1.

    EI = w1 t1²/12 + w2 t2²/12 + p sep²
    kappa = p sep (e2-e1)/EI
    epsilon_neutral = (w1 e1+w2 e2)/A
    epsilon_interface = epsilon_neutral-kappa zbar

Positive curvature gives increasing axial strain towards the top layer
and larger top arc length. E_i is Young's modulus; e_i is the free
engineering thermal strain of each layer. EI is flexural rigidity per
width (N·m); curvature m⁻¹. This positive centroid formulation avoids
subtraction of nearly equal large stiffness terms. The mismatch uses
the exact log-strain difference in expm1 form. The neutral strain uses
weighted exact log terms plus a stable expm1(s)−s remainder; tiny
symmetric expansion/contraction does not erase the second-order
positive neutral strain. Neutral/interface strain may be null when
remaining cancellation is not reliably resolved. Centered mechanical
strains recover stresses at outer surfaces and both sides of bond;
force/moment residuals diagnose the free-section equilibrium. Tip
angle/coordinates show a constant-curvature reference arc neglecting
small axial stretch. Thickness 1e-8..1 m, E 1e3..1e13 Pa, reference
length 1e-12..1e12 m, free/mechanical strain ≤.01, |angle|≤π/2.
This is an ideal beam illustration, not plate/shell response, bonding
failure, plasticity or a large-strain thermoelastic simulation.

## Microscopic illustration

The separate discrete coordinate reference uses arbitrary dimensionless x
and energy in kelvin (U/k_B)=q x²+c x³+h x⁴, q,h>0 with
9c²<32qh, ensuring the derivative's nonzero-x quadratic factor stays
positive. Thus there is one stable minimum at x=0. A chosen positive
temperature (K) defines Boltzmann weights on a symmetric finite grid
x∈[-span,span]. This is an illustrative coordinate reference, not a
material lattice CTE model. Pairing ±x weights retains the small signed
difference through expm1; cubic sign reversal mirrors mean and preserves
variance. Endpoints have trapezoidal half weights; logCoordinateIntegral
is the log of the bounded grid quadrature including dx (no absolute
microscopic partition claimed). Results are exact finite-grid formulas
up to numerical approximation; they are not certified integrals over
the infinite domain.

Parameters q,h .001..1e6, nonzero |c| 1e-30..1e6 or 0, strict single-well
guard, T 1..1e4 K, span .1..10, 64..1024 positive pairs. Returned rows
include left/right energies and unnormalized weights. The meshScale
is dx times the largest harmonic, cubic and quartic inverse-width
estimate; above .25 indicates under-resolution, as does negligible
off-center weight. Significant boundary Boltzmann weight is flagged
separately. "finite-grid" status is a heuristic, not continuum
convergence evidence.

## API and evidence

JS `js/thermal-expansion.js`, Rust `thermal_expansion` expose
thermalLogStrain, typicalMaterialLaw, isotropicSolidExpansion,
volumetricLiquidExpansion, airFreeWaterDensity, airFreeWaterExpansion,
ballAndRingFit, expansionGap, constrainedThermalStress, bimetalFreeBeam
and anharmonicBondReference (Rust names snake_case). Rust Law.alpha0/slope
mean beta coefficients when passed to the **volumetric liquid** API.
Inputs validated, no arbitrary code evaluation.

- Independent Python/SymPy derives the expansion integral, water
  response and beam force/moment equations. 90 mpmath 100-digit reference
  cases; Julia 384-bit independent fixtures. Beam reference solves the
  2×2 force/moment system independently of the implementation.
- Executed JS and pinned Rust tests cover exact reverse/scaling,
  water maximum and both signs, fit and constrained stress, free beam
  symmetry and residuals, tiny weighted strains, paired Gibbs mirror
  and mesh/domain guards.
- Actual Lean exact algorithms and characteristics cover law composition,
  geometry area/volume remainders, mass balance, factored water deficit
  and density maximum, clearance, elastic constraint and centroid
  stiffness/force/moment, anharmonic single-well and signed finite-pair
  accumulation. They are not IEEE, physical calibration or continuous
  material proofs.
- NIST materials/water source documents above; no source-specific
  certainty beyond stated assumptions. Wolfram symbolic source optional
  and unrun locally; actual symbolic evidence SymPy.
- Scalar kernels and ≤1024 coordinate pairs do not justify an accelerated
  backend claim; no GPU/SIMD benchmark claimed.

Run from repository root:

    node --test tests/thermal-expansion.test.mjs
    cargo test --manifest-path rust/Cargo.toml --test thermal_expansion
    python3 oracle/thermal_expansion.py
    julia --startup-file=no oracle/thermal_expansion.jl
    (cd lean && lake build && lake env lean Check.lean)
    wolframscript -file oracle/thermal_expansion.wl # optional, unrun
