# Pancake gamma Stirling reference

The vertical, low-temperature-difference geometry is a backend proposal for
[#35](https://github.com/TonyXTYan/ThermoKit/issues/35). It does not replace
the existing horizontal gamma engine. It shares its crank-slider and
common-pressure calculation, but deliberately separates ideal two-temperature
kinematics from a finite-rate **one uniform bulk temperature** model.

## Geometry and controls

The lower plate is hot, the upper plate cold. A loose displacer moves between
them with a nonzero annular bypass (air can pass around it, not through a
sealed divider). A separate sealed power piston changes the total gas volume.
Both follow prescribed crank-slider motion on one shaft; the positive phase
lead convention is displacer ahead of the power piston. There is no computed
flywheel acceleration, mechanical load, torque balance, regenerator flow,
pressure drop, convection field or acoustic transient.

- Chamber/displacer/piston radii, clearance, thickness, crank radii and rod
  lengths are metres. Volumes are litres, pressure kPa, temperature K,
  charge mol, heat/work J, and entropy J/K. Angle input is degrees
  (0–360), returned angular derivatives are per radian. RPM is rev/min.
- The effective annular volume is π(r_c²−r_d²) times disc thickness; it
  and the cold duct are assigned to the cold volume bookkeeping. Rod
  displacement is neglected. Hot and cold chamber volume sum to a constant;
  only the power piston changes the total gas volume.
- The normalized slider travel comes from the horizontal model's
  crank-slider relation. Geometry constraints prohibit negative clearance
  or rod shorter than crank. These are synthetic dimensions rather than
  measured hardware parameters.

JS exports `pancakeGammaGeometry`, `pancakeGammaIsothermalState`,
`pancakeGammaIsothermalCycle` and `pancakeGammaFiniteCycle` from
`js/pancake-gamma.js`; corresponding typed Rust entry points are in
`pancake_gamma`. Each finite call returns a 2N-panel history after the N/2N
comparison. JS uses flat camelCase fields; Rust separates geometry/settings,
thermal parameters, the nested cycle and per-point state, using snake_case.

## Ideal, reversible two-zone comparison

At a given angle, each zone has its prescribed bath temperature and shares
pressure P=nR/(Vh/Th+Vc/Tc). The mole inventories sum to n. Reversible
heat recovery is assumed (perfect regeneration). Interpolated real engine
heating is not implied. The period work is the integral of P dV and the
hot-zone integral is P dVh. Integration of the logarithmic common-pressure
relation gives W=(1−Tc/Th)Qh and Qc=W−Qh, with heat positive into gas and
work positive by gas. Equal temperatures and phase 0 or ±180° give zero
ideal work; phase reversal reverses it. Independent composite Simpson
integrals and step-halving report discrepancies; nullable W/Qh flag
unresolved signs rather than declaring an engine. Efficiency is only
meaningful for positive engine work and heat input.

## Finite-rate, single bulk air temperature

Air is ideal diatomic gas with constant C=2.5 nR. Contact conductances Kh and
Kc (W/K) are multiplied by the hot/cold chamber-volume fractions. This is a
geometric proxy for exposure, not a resolved transport or regenerator
model. Unlike the ideal two-zone model, increasing both conductances does
not force the two zones to different temperatures simultaneously:
the bulk temperature tends toward a weighted bath temperature. All piston
motion remains prescribed and locally thermodynamic equilibrium is assumed.

For each panel, freeze fractions at the midpoint and vary total volume
exponentially between exact geometry endpoints. Write a=log(V1/V0)/2.5,
bh=Kh fh Δt/C, bc=Kc fc Δt/C, z=a+bh+bc and J=bh Th+bc Tc.
The analytic solution is T1=e^(-z)T0+J φ1(z), where
φ1(z)=(1-e^(-z))/z and φ2(z)=(1-φ1(z))/z, continued at zero.
Mean T=T0 φ1+J φ2. The signed work is C a mean T; heat from each bath
is C bi(Ti-mean T); the ΔU ledger uses the direct increment formula,
avoiding subtraction of absolute internal energies. The transformed
coordinate Y=T(V/V_initial)^0.4 has homogeneous factor exp(-bh-bc);
accumulate affine source contributions and close periodic Y with
1−exp(-Σb), evaluated with expm1. With both contacts zero the insulated
initial temperature is specified; all cycle heat/work/entropy vanish.

The per-panel entropy production integral is C times the sum of
bi(Ti−T)^2/(Ti T) over normalized time. Paired Gauss 8/16 rules compare
quadrature and account for inherited temperature/gap uncertainty; a null
result means unresolved, not negative or zero entropy. A direct leak
conductance transfers heat bath-to-bath separately, without changing gas
state or work. Its heat appears in total Qh/Qc and its positive entropy
in total production. Periodic W=(1−Tc/Th)Qh,gas−Tc Sgas. With only one
active heat contact, W=Qactive=−Tactive Sgas, Qinactive=0; a passive
single bath cannot produce work. Equal baths likewise cannot produce
positive work.

Finite aggregate raw heat/work, endpoint change and integral energy
residual are diagnostics only. Reported signed net gas/total heat, work
and efficiency are nullable. Heuristic inherited binary64 temperature
scale 64ε(N+1) max(Tinitial,Th), paired entropy quadrature discrepancies,
compensated sums and aggregate relative uncertainty tests prevent
cancellation-dominated net work/heat from passing as resolved. Initial
and final T, independent ΔU endpoint vs integrated ΔU, periodic heat/work
and raw work discrepancy are checked. The history contains raw cumulative
quadrature diagnostics; the final authoritative net ledger can be null.
These error indicators are not rigorous interval bounds. Refine or
restrict range if a signed net ledger is unresolved. Step-halving reports
observed work and heat convergence; the returned fine result remains a
frozen-panel approximation, not a certified full-system solution.

Temperature bounds: ordered bath 250–450 K, bulk 1–10,000 K, fixed n
1e−6–1 mol, 1–600 RPM, conductance zero or 1e−10–1000 W/K.
Even panels N=64–2048. A panel with bh+bc>20 is rejected as too stiff
for this reference. Synthetic geometry bounds are checked at entry.
The independent solver examples demonstrate approximately second-order
observed convergence on the tested nondegenerate cases, not a theorem for
all configurations.

## Validation

```sh
node --test tests/pancake-gamma.test.mjs
cargo test --manifest-path rust/Cargo.toml --test pancake_gamma
python3 oracle/pancake_gamma.py
julia --startup-file=no oracle/pancake_gamma.jl
cd lean && lake build && lake env lean Check.lean
```

Python uses mpmath (75 digits), independent geometry, direct affine T
recurrence and quadrature, and SciPy DOP853 for three continuous ODE
comparisons; four SymPy identities accompany 87 cases. Julia independently
uses 384-bit BigFloat and direct T recurrence, with step-refinement checks
against the continuous Python ODE references. The Wolfram source
`oracle/pancake_gamma.wl` checks exact symbolic identities but is not
locally runtime-verified. Lean checks finite affine computation and
periodic fixed-point, geometry, volume, inventory, first-law and entropy
identities over exact fields under stated hypotheses; it is not an
IEEE floating-point or continuum mechanical proof. This bounded serial
cycle reference has no demonstrated SIMD/GPU benefit; no accelerator
benchmark or implementation is claimed.

Remaining work includes mechanical flywheel/load and torque coupling,
regenerator and two-zone finite-rate mass/enthalpy flow, actual heat
transfer correlations and experimental calibration, visualization and
interaction. No production lab or Pages change accompanies this backend.
