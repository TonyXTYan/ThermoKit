# Virtual transient Victor Meyer reference

This renderer-independent extension of [the static reference](victor-meyer-water-saturation.md)
models **synthetic displacement-equivalent amounts**, not real chamber mixing, mass transfer,
equipment dynamics or a chemical protocol. Relative to the static model, the recovery and
vaporization fractions change with a virtual time coordinate. No chemical identities, real rates,
physical heating recipe, construction, pressure-design or nonideal-gas claim is made.

## Finite sample compartments

Let initial sample amount (n=m/M). Four normalized nonnegative compartments are condensed
(C), available vapour (V), collected displacement-equivalent (A), and virtual loss (L).
The time coordinate and first-order rates are abstract; (C(0)=1), all others start at zero:

```
dC/dt = -kv C
dV/dt = kv C - (kc+kl)V
dA/dt = kc V
dL/dt = kl V
C+V+A+L = 1
```

The loss rate is a generic sensitivity control, not a model of any specific leak, dissolution
or chemistry. Collection is the displacement-equivalent signal; actual mixed gas species would
require a different coupled conservation and transport model. Condensed and available vapour
are transient; collected and lost are cumulative. Amounts in mol use the parent synthetic sample
mass/molar-mass contract. The hot available-vapour volume is a separate ideal volume reference,
not the physical geometry of a vessel.

With dimensionless exposures (x=k_vt,c=k_ct,l=k_lt,y=c+l), condensed is
`exp(-x)`; available vapour is `x exp(-min(x,y)) phi(abs(x-y))`,
where `phi(u)=-expm1(-u)/u` and `phi(0)=1`.
Total converted fraction is `-expm1(-x)`. Computing the absorbing fraction
as (1-C-V) would lose very small positive transfers. Instead use **uniformization**:
let (lambda=max(x,y)), (a=x/lambda,b=y/lambda). Iteration begins at ((1,0,0))
and advances `(C,V,B) -> ((1-a)C,(1-b)V+aC,B+bV)`, where (B=A+L).
The continuous chain's absorbing probability equals the expected (B_j) under Poisson
weights (w_j=e^{-lambda}lambda^j/j!). The runtime directly sums the nonnegative absorbing
terms through 512 transitions with compensated accumulation and then splits (B(c/y,l/y)).
Zero conversion or zero total outlet exposure has an exact structural absorbing zero;
equal exposures use the removable analytic limit for (V).

In exact arithmetic each transition preserves total probability and nonnegativity, and (B_j)
is nondecreasing and at most one. Thus the mathematical absolute omitted absorption mass
is at most the omitted Poisson mass, itself bounded above by
(w_{512}(lambda/513)/(1-lambda/514)) for the admitted (lambda).
**`poissonTailEstimate` is the rounded evaluation, not a rigorous outward-rounded numerical bound**:
it may understate near subnormal rounding, or round to zero for a positive true tail.
For the analytic zero-outlet/zero-conversion branch it is zero because no truncation is used.
Small roundoff overshoot of total absorption above converted fraction is projected onto
that mathematically known bound only after a relative guard; larger discrepancy refuses.
This is not a general FP or relative error certificate.

## Separate ideal carrier blank

The prescribed abstract temperature profile is
`Th=T0+dT, dT=(Ttarget-T0)(1-exp(-kT*t))`, warming only.
There is no actual heat-balance or heating equipment simulation. At an explicitly
assumed constant absolute pressure and volume, the ideal amount of a carrier remaining
relative to its initial amount is (n_0T_0/T_h); the corresponding **independent**
blank displacement amount is `n0*dT/Th`. The blank is an algebraic calibration
comparator, not an extra vapor species transported by the sample chain.
`deltaHot` is evaluated using the stable analytic rise; `hotTemperature` is the rounded
absolute temperature used in the parent reference. `hotTemperatureRiseStatus` distinguishes
`exact-zero`, `stored-visible` and `analytic-only` (positive rise smaller than a displayed
temperature increment). In the last case a positive analytic blank may coexist with an
unchanged rounded temperature; neither is evidence of measured physical warming.

The collection scaling is the actual #54 ideal gas-law factor (RT_c/P_d), where (P_d)
is computed using the parent's absolute ambient pressure, signed head and optional liquid-water
saturation subtraction. The heated and collection temperatures are separate. A predicted
sample-only volume, blank volume, and their sum (rounded ideal synthetic measurement) are
returned. Inference subtracts the **rounded** blank from that sum. If a nonzero modeled signal
is not greater than (10^{-10}) times the sum of absolute subtraction operands, the raw difference
is retained but `blankCorrectedVolume` and inferred mass are null. This is a practical
cancellation guard, not a rigorous relative accuracy guarantee; near its boundary errors
of order (10^{-7}) were observed in independent stress. Structural zero signal is separately
labeled. Inference calls the actual parent inverse with modeled converted and conditional
collected fractions, only if both meet the parent's (10^{-12}) lower bound and collection
volume meets its (10^{-100}) domain. Otherwise `below-inference-domain` is explicit; a
positive model signal can survive when the measured inverse is unresolved. The apparent
mass assumes complete recovery, the corrected mass assumes known model fractions. Neither
infers unknown physical losses. The parent [uncertainty model](victor-meyer-water-saturation.md)
remains separate; this trace passes zero uncertainty and does not claim instrument error analysis.

## APIs and bounded domain

- JavaScript: `meyerCompartmentFractions(x,c,l)`, `victorMeyerTransient(settings)`,
  `victorMeyerTransientTrace(settings,panels)` in
  [js/victor-meyer-transient.js](../js/victor-meyer-transient.js).
- Rust: corresponding snake-case functions and typed structs in
  [rust/src/victor_meyer_transient.rs](../rust/src/victor_meyer_transient.rs).
- Duration 0–(10^6), nonnegative synthetic rates 0–(10^6); each **stored binary64
  computed exposure** is exactly zero or at least (10^{-100}) and at most 80. The exact sum of
  the stored outlet exposures must be at most 80 (error-free addition remainder check).
  Nonzero carrier blank amount is (10^{-100})–1000 mol or exactly zero. This floor prevents
  under-resolved positive sample/blank amounts; it is a computational model bound, not a
  recommendation for a physical setup. Parent sample mass, molar mass, collection pressure
  and temperature guards apply unchanged; ideal total collection volume cap (10^4) m³
  is a numerical reference bound only. Hot temperatures 273.16–1000 K with target ≥ initial.
  Trace has 1–256 panels, exact requested endpoint and single zero-duration frame; each
  intermediate exposure must satisfy the same bounds or whole operation refuses. No hidden
  continuation or clamp of user inputs.
- `amountResidual` is a rounded conservation diagnostic, not an error certificate.

Independent [Python/SymPy reference](../oracle/victor_meyer_transient.py) generates exact-stored
340-digit analytic fixtures (251 fractions, 102 dry measurement rows) and five ODE/limit/ledger
identities. [Julia](../oracle/victor_meyer_transient.jl) independently evaluates the closed form
at 1152-bit precision; [Wolfram](../oracle/victor_meyer_transient.wl) is symbolic source-only,
vendor runtime not executed. Lean [finite recurrence and identities](../lean/ThermoKit/VictorMeyerTransient.lean)
proves exact discrete transition conservation, positivity, absorption monotonicity/boundedness,
weighted prefix and structural zero, split/blank identities; the Poisson initial exponential,
continuous chain and finite-tail inequality are mathematical derivations, not IEEE proofs.
Small scalar workloads bounded to 512 transitions per frame; no GPU/SIMD speed claim.
