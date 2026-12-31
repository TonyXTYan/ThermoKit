# Normalized pancake Gamma two-zone gas and finite regenerator

Original #35 finite two-zone mass/enthalpy and regenerator gap, using the
actual [reviewed pancake Gamma geometry](pancake-gamma.md), with hot and
cold volume derivatives; the earlier isothermal-perfect-regeneration
and uniform-bulk models are unchanged. This is **normalized virtual
thermodynamics on a prescribed crank path**, not real apparatus
geometry or pressure design, a resolved flow field, flywheel dynamics,
a periodic-cycle solution, efficiency or self-starting claim.

## Fixed abstract geometry and common-pressure assumption

Only the parent's fixed default slider geometry is used. No physical
geometry input is exposed; volumes are divided by the parent total
volume at phase zero and rates normalized consistently. Hot volume Vh
and cold volume Vc include the parent's assigned internal volumes;
their sum V changes only through the power-piston motion, whereas
the unsealed displacer exchanges the relative hot/cold volume. Actual
parent derivatives with respect to crank angle are multiplied by the
prescribed angular speed to get Vh′, Vc′, V′. Phase is given in turns.
The separate #90 uniform-bulk rotor normalization was independently
cross-checked at 24 fixed phases (same volume, pressure for uniform T,
and volume rate, max scaled difference 2.22e−16); it is not an
unmerged runtime dependency or claim of identical dynamics.

The total normalized gas amount is one, gas constant one, cv=3/2,
cp=cv+1=5/2, a single ideal-gas species and spatially uniform local
equilibria in each zone. State is (Th,Tc,Tr), two gas temperatures and
the finite thermal store temperature. The common pressure p is an
assumption (instantaneous mechanical equilibration, no pressure drop,
viscous flow field or mass storage in the regenerator):

p = 1/(Vh/Th + Vc/Tc),
nh = p Vh/Th, nc = p Vc/Tc, nh+nc=1.

Gas internal energies are Uh=cv p Vh and Uc=cv p Vc.
The actual displayed amounts are evaluated independently for
well-conditioned tails; their sum residual is diagnostic.

## Open-zone first laws and finite thermal store

External heat rates Qh=Kh(Th,bath−Th), Qc=Kc(Tc,bath−Tc),
normalized to the same energy/time units. Positive flow j is molar
transfer into the hot zone. Let A=Qh−cp p Vh′, B=Qc−cp p Vc′.
The two open-zone first laws imply

cv Vh p′ − hh j = A,
cv Vc p′ + hc j = B,

where hh and hc are the positive enthalpy coefficients assigned by the
flow direction. Therefore

j = (Vh B−Vc A)/(Vh hc+Vc hh).

The sign of the numerator determines the branch since the denominator
is positive. For j>0 the cold zone loses mass at source temperature
Tc and the hot zone gains it at exit temperature Te; hc=cp Tc,
hh=cp Te. For j<0 the hot zone loses mass at source Th, and
cold gains at Te; hh=cp Th, hc=cp Te.

The prescribed finite regenerator effectiveness η in [0,1] defines
Te=(1−η)Tsource+η Tr, bounded between source and matrix temperatures.
This is a simple instantaneous sensible-heat exchange for transiting
mass with a **finite** heat capacity Cr, no regenerator mass storage
or actual porous flow/geometry. Its heat storage rate
Qr=cp |j| (Tsource−Te)=(hc−hh)j can be signed, and Tr′=Qr/Cr.
At η=0 there is no thermal exchange, although mass moves.
At η=1 the idealized exiting gas reaches the current store temperature,
which still evolves; this is *not* a perfect infinite regenerator.

The pressure derivative comes from the summed equations,
p′=(Qh+Qc−cp p V′−Qr)/(cv V).
Temperature derivatives follow the ideal gas constraints:
Th′=Th(p′/p+Vh′/Vh−j/nh),
Tc′=Tc(p′/p+Vc′/Vc+j/nc).
Total gas amount is algebraically conserved, and both open-zone rate
residuals are returned as raw diagnostics. The exact summed energy
ledger is d(Ugas+Cr Tr)/dt=Qh+Qc−p V′. Positive p V′ is work out
under the prescribed motion; no net engine output/efficiency inference
from a finite transient (including a one-bath case).

## Conditional entropy accounting

Use gas entropy relative to an arbitrary common constant,
Sgas=nh(cp log Th−log p)+nc(cp log Tc−log p),
and matrix entropy Cr log Tr. The bath entropy change is
−Qh/Th,bath−Qc/Tc,bath. Under the declared ideal equilibrium and
instantaneous exchange assumptions, the entropy production rate
decomposes into:

- external bath contact: Kh(Th,bath−Th)^2/(Th,bath Th) plus cold equivalent;
- finite store heating/cooling: cp |j| [log(Te/Tsource)+(Tsource−Te)/Tr];
- downstream mixing at common pressure:
  cp |j| [Te/Tdestination−1−log(Te/Tdestination)].

All three are nonnegative in exact arithmetic: the matrix exchange
has Te between source and store, and x−1−log x≥0 for x>0. The
regenerator term uses log1p minus linear remainder and a positive
quadratic-scale term for small temperature differences; downstream
temperature difference uses a stored-product residual. Raw tiny
negative/nonfinite computed entropy is refused, not silently clamped.
Integrated entropy compared with stored gas/matrix entropy and bath
entropy is a numerical residual, not a universal proof of real
regenerator irreversibility or efficiency. No leakage/chemical reaction,
viscous flow, or external mechanical load is added.

## Polished numerical contract and limits

`pancakeGammaTwoZoneRates` evaluates the instantaneous reference;
`pancakeGammaTwoZoneTrace` computes coarse/fine finite-time paths.
The Rust functions expose matching typed state/rates/ledger.
Normalized bath temperatures .75–1.5 (hot≥cold), initial temperatures
.5–1.5, evolving temperatures .25–4, pressure .08–6 and both amounts
.005–.995. Conductances and effectiveness exactly zero or bounded
positive, Cr .1–10, η≤1, phase initial −1..1 turns, lead −180..180
degrees, prescribed speed zero or magnitude 1e−8–2 turns/time, duration
zero or 1e−6–4, 16–512 coarse panels, coarse dt≤.02. Zero duration
executes zero panels; a static equal-temperature no-drive state has
exact zero rates. State increments that lose nonzero displacement
or violate admitted domains refuse atomically; no hidden clipping.

Stored phase is formed with an exact expansion of phase and speed×time.
The returned phaseResidual preserves a low component even if rounded
phase lands on a cardinal. Only true stored-cardinal residual zero
permits authoritative exact zero derivative. The displacer case also
carries the degree/lead and wrap residual. At near-but-not-exact
cardinals, geometryResolved is false, authoritative volume
rates/work/flow are null; raw approximate values are retained for
finite evolution and diagnostics. An unrepresentable phase wrap or
increment refuses. These are practical precision guards, not
a rigorous trigonometric sign bound. For small cancelled flow numerator
relative to term scale, authoritative direction/mole rate is null;
raw signed approximate branch drives the bounded reference evolution.
Source/exit temperatures are branch diagnostics and not an actual
transport event if raw flow is zero or unresolved.

The temperatures are evolved with finite classical RK4 at common
prescribed geometry and matching rate quadrature; both coarse and
fine paths are executed. Report endpoint and integrated-rate scaled
difference and numerical mass, regenerator, gas-energy, total-energy
and entropy residuals. These are practical refinement diagnostics,
not a rigorous global error estimate. At sign switching the
piecewise branch can reduce observed convergence order.
Signed heat, work, transfer and regenerator integrals are authoritative
only when non-cancelled and coarse/fine agreement is adequate;
otherwise nullable/raw diagnostics. The path status is practical
resolved/refine-or-unresolved, not a thermodynamic classification.
Final frame uses exact requested duration and normalized geometry,
no physical time or dimensional interpretation.

## Evidence

Actual parent geometry and independent #90 normalization crosscheck,
JS/Rust implementation and actual finite trace tests; 128 independent
100-digit directional linear-system/entropy fixtures, 36 independent
DOP853 traces, symbolic identities, Julia 384-bit direct linear
solve/RK4 references, and vendor Wolfram source support cross-port
validation (vendor runtime unrun). Lean exact finite algebraic
open-zone linear solve, common-pressure mass/EOS, conditional entropy
inequalities, energy balance and exact finite RK4 reference under
stated assumptions; integration accuracy and FP guards are distinct.
Small sequential CPU solver, no unmeasured GPU/SIMD claim.
No production UI, Pages, promotion or merge.
