# Victor Meyer and ordinary-water saturation reference

Related to [Victor Meyer #25](https://github.com/TonyXTYan/ThermoKit/issues/25)
and a first partial foundation for [water phase diagram #38](https://github.com/TonyXTYan/ThermoKit/issues/38).
This draft implements two renderer-independent, bounded reference models.
The existing reduced van der Waals phase lab, Joule Box and
CoolProp-derived Rankine/refrigeration tables remain unchanged.
No apparatus construction, real sample handling, experimental
operating procedure, production lab or Pages activation is included.

## Water liquid–vapour ancillary

Source: [IAPWS SR1-86(1992), Revised Supplementary Release on
Saturation Properties of Ordinary Water Substance](https://iapws.org/technical-guidance/release/Supp-sat),
[release PDF](https://iapws.org/public/documents/6dGkr/Supp-sat.pdf),
equations (1)–(3), validity section 6 and rounded verification Table 1.
ITS-90 temperature 273.16 ≤ T ≤ 647.096 K, p_c=22.064 MPa,
ρ_c=322 kg/m³. This is an empirical saturation-only ancillary,
not the [IAPWS-95](https://iapws.org/technical-guidance/release/IAPWS-95)
Helmholtz equation of state, a chemical-potential equality solver, or
an ice/sublimation/melting correlation. Nothing is extrapolated below
the triple point or beyond critical. The constants are numerical
correlation inputs from the published release, expressed in
binary64; near-endpoint comparisons use the stored reference constants.
The measured triple-point pressure and the ancillary endpoint are
not required to coincide beyond the published correlation precision.

`waterSaturation(T)` implements τ=(T_c−T)/T_c and the release's
six-term pressure function f(τ). p=p_c exp(T_c f/T),
d ln p/dT=−T_c f/T²−f'/T and dp/dT=p d ln p/dT.
The liquid density uses the six-term fractional-power sum and the
vapour density the six-term logarithmic correlation. The implementation
retains (T_c−T)/T_c, pressure deficit via expm1 and liquid
density ratio via log1p near the critical endpoint. Saturated specific
volume difference uses expm1 of the log-density contrast rather than
subtracting nearly equal volumes. The implied latent entropy is
(dp/dT)(v_g−v_l) and latent enthalpy is T times that (Clapeyron);
both vanish at the critical endpoint, and are differences, not absolute
enthalpy/entropy or a solved Gibbs surface. Pressure/slope,
density and volume fields are Pa, Pa/K, kg/m³, m³/kg;
latent entropy J/(kg K) and latent enthalpy J/kg. At critical,
pressure slope is the one-sided ancillary limit.

`waterSaturationTemperature(P)` inverts the numerical ancillary
over its pressure endpoints by bounded bisection, keeping a numerical
temperature bracket, iteration count and pressure residual. A
pressure equal to the endpoint returns the endpoint. Rounded
pressure equality is not an exact continuum agreement theorem;
the bracket describes the evaluated numerical correlation, not
a rigorous uncertainty band. Source correlation itself has an
empirical uncertainty (release section 7), separate from binary64
roundoff. The computed triple pressure is approximately 611.65707 Pa;
comparison to Table 1 rounded 611.657 Pa, 101325 Pa at 373.1243 K,
and 22.064 MPa at critical is part of the tests.

The existing 55 CoolProp 7.2.0-derived saturated water table rows
(30–300 °C) are independently compared without changing their values:
maximum observed relative differences ancillary vs saved table
4.754e−5 pressure, 2.721e−4 saturated-liquid specific volume,
1.299e−4 saturated-vapour specific volume and 1.012e−4 latent
enthalpy. These differences are useful model cross-checks, not
new certified uncertainty bounds. The local Python environment
did not have CoolProp installed; an optional comparison executes
if its runtime is available. No fresh local CoolProp run is claimed.
Hosted existing CoolProp verification remains separate.

## Synthetic ideal Victor Meyer displacement

Known or unknown sample molar mass M, sample mass m (kg), hot
temperature T_hot and collection temperature T_col (K), collection
ambient absolute pressure P_a (Pa), signed hydrostatic head
ρ g h (Pa), independent of the ideal virtual hot-state pressure.
The signed height h is positive when the liquid head adds pressure
to the collected gas, negative when it subtracts; the simulator accepts
a signed head rather than instructing any actual apparatus reading.

The collected gas absolute pressure is P_g=P_a+ρgh. In the wet option
alone, assume collection water and gas share the supplied T_col and
are in saturated vapour equilibrium, with additive ideal partial
pressures, so P_d=P_g−p_sat(T_col). In dry collection p_water=0.
Neither humidity, non-equilibrium evaporation, dissolution nor real
sample chemistry is inferred. The dry pressure is computed from
compensated signed products/sums; nonpositive or cancellation-sensitive
states are rejected. In particular P_d must exceed 1e−8 times
the absolute-term pressure scale and for wet collection must be
at least 1e−4 P_g. The latter is a conservative numerical/model
guard, not an empirical accuracy guarantee. The ancillary error and
actual saturation assumption may dominate real measurements.

`victorMeyerForward` takes known synthetic M and computes
n0=m/M, n_vap=n0 f_v, n_rec=n_vap f_c for supplied known
vaporised fraction f_v and collection recovery f_c. Unvaporised and
unrecovered vapour bookkeeping are n0(1−f_v) and n_vap(1−f_c);
they and recovered amount sum to n0. Fractions only model synthetic
sensitivity, not solvent chemistry, condensation, leaks, diffusion or
a physical transfer-rate law. Collected dry moles are equated to
recovered displaced moles under one-for-one ideal displacement,
not a claim that the collected gas is the sample's vapour.
V_col=n_rec R T_col/P_d; wet water-vapour moles separately
P_water V_col/(R T_col). The ideal hot sample-vapour reference
volume is n_vap R T_hot/P_hot, not the collected volume.
Varying T_hot alone changes that reference but not recovered
mole count or collected volume. The hot state is prescribed,
not computed vaporisation, thermal expansion of the vessel,
temperature history or gas displacement transient.

`victorMeyerInfer` takes the measured virtual collection volume.
n_meas=P_d V_col/(R T_col). Apparent M=m/n_meas assumes complete
vaporisation/collection; corrected M=m f_v f_c/n_meas assumes
the supplied known recovery only. Unknown loss cannot be inferred
from one volume measurement. Zero displacement has no inferred
molar mass; positive volume is incompatible with zero recovery
under this model. Units m³, kg/mol, mol, K, Pa, m, kg/m³, m/s².
No real compounds, equipment or chemical handling settings are specified.

Bounded synthetic domain: m 1e−9–1 kg, known M .001–1 kg/mol,
T_hot 273.16–1000 K, P_hot and P_a 1e3–2e6 Pa, T_col wet
273.16–373.15 K and dry 200–500 K, signed head h in ±2 m,
density 500–2000 kg/m³, gravity .1–30 m/s², fractions zero or
1e−12–1, volume zero or 1e−100–1e4 m³. These are numerical
reference bounds only, not apparatus/equipment recommendations
or a statement that the physical ideal gas model is valid over
all those ranges. The inverse may indicate an out-of-typical-range
molar mass from inconsistent synthetic assumptions; it is not
silently clipped.

## First-order independent uncertainty

Inputs are independent standard uncertainties in matching SI units:
sampleMass, collectionVolume, collectionTemperature, ambientPressure,
headHeight, headDensity, gravity, vaporizedFraction, collectionFraction,
and optionally waterPressureModel (Pa, wet only). All are
nonnegative, finite and explicitly validated; missing standard
uncertainty means zero input contribution, not perfect physical
knowledge. A separate uncertainty in the ancillary pressure can be
supplied; it is not estimated automatically.

For corrected M, log-differential contributions:
dm/m + df_v/f_v + df_c/f_c + dT_col/T_col − dV_col/V_col − dP_d/P_d.
dP_d=dP_a+g h dρ+ρ h dg+ρ g dh−p'_sat dT_col−δp_water.
Thus the T sensitivity includes 1/T_col+p'_sat/P_d for wet
collection, rather than treating temperature's pressure correction
as an independent second input. For each independent standard
uncertainty multiply by the corresponding signed log derivative.
Relative standard uncertainty is Euclidean norm of the contributions,
absolute standard uncertainty M times that; dry-pressure uncertainty
reported similarly. First-order independence is assumed (no
covariance matrix, fit or probability distribution). A warning appears
when relative input/pressure uncertainty is large, total propagated
relative uncertainty exceeds 20%, or uncertainty crosses fraction
or T_col model boundaries. This is a local linear propagation,
not a guaranteed interval or accuracy claim; no derivative of loss
fraction is inferred. Unknown/zero-displacement molar mass has
no propagated standard uncertainty.

## Verification and remaining scope

JS modules `js/water-saturation.js`, `js/victor-meyer.js`;
typed Rust `water_saturation`, `victor_meyer` with corresponding
snake_case/nested settings, nullable inverse molar mass/uncertainty.
Independent Python 100-digit mpmath equation and numerical derivatives
(including finite bracket inversion and first-order analytic derivative
comparison), seven exact SymPy identities and three official anchor
rows, Julia 384-bit equation/uncertainty reference. Wolfram symbolic
and numeric anchor source supplied but not locally runtime-verified.
Lean implements exact gas-law/recovery balance, correction signs,
first-order log differential, finite sum of squares positivity and
scaling, pressure derivative algebra, Clapeyron relation and actual
finite bracket iteration/hypotheses. It does not prove empirical
accuracy, complete phase equilibrium or floating-point stability.
Small closed-form scalar kernels have no measured GPU/SIMD benefit;
no accelerator claim is made.

```sh
node --test tests/victor-meyer-water.test.mjs
cargo test --manifest-path rust/Cargo.toml --test victor_meyer_water
python3 oracle/victor_meyer_water.py
julia --startup-file=no oracle/victor_meyer_water.jl
cd lean && lake build && lake env lean Check.lean
```

Remaining #25: actual validated carrier/vessel thermal expansion,
time-dependent displacement/recovery and nonideal gas if useful,
UI, uncertainty correlation/measurement model, preview and related
links. Remaining #38: actual IAPWS-95 Helmholtz EOS/density/Gibbs
coexistence solution, ice and melting/sublimation boundaries,
consistent reference state, phase fractions and latent state-path
UI, independent wider EOS and convergence checks. This stage
provides only the liquid–vapour ancillary foundation; no
GitHub Pages/default branch change or production lab completion.
