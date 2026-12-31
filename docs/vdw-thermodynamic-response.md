# Reduced van der Waals thermodynamic response

Backend companion to the existing reduced van der Waals phase lab
and to #46 ideal-gas thermodynamic identity. This is a homogeneous
phenomenological caloric/entropy model, not a microscopic partition
function, real water EOS, general real-material model or actual
pressure/piston apparatus. Existing equal-area coexistence remains
the only JS phase solver; no second solver is introduced.

## Consistent reduced units and reference law

Use t=T/Tc, v=V/(N vc), p=P/pc, Vbar=V/vc=Nv and Sbar=S/kB.
The energy unit per particle is εc=pc vc; total reduced U,F,H,G
are in units εc, reduced chemical potential per particle in the same
unit. For the molar convention replace kB by R and N by moles with
molar critical volume. The vdW critical scale gives ζ=kB Tc/εc=8/3.
Choose constant positive per-particle Cv/kB=c (bounded 0.5–10) and
entropy zero at t=v=1. The chosen internal energy has a consistent
additive reference, so absolute entropy/free energy/μ depend on
that specified convention, not an empirical third-law zero.

```
s = c log(t) + log((3v-1)/2)                    # Sbar/N
u = ζ c t - 3/v                                # Ubar/N
f = u - ζ t s
h = u + p v
g = f + p v = μ
p = 8t/(3v-1) - 3/v²
```

The pressure matches the actual existing JS phase pressure function
and native Rust isotherm. The monatomic c=1.5 positive-pressure
reference also matches the existing native gas equation with
critical units chosen consistently; tests execute that native API.

## Natural variables and derivative contract

The extensive energy identity is dUbar = ζt dSbar − p dVbar + μ dN.
The API returns U(Sbar,Vbar,N) and F(t,Vbar,N) values, ordered
gradient and symmetric Hessian, and H(Sbar,p,N) and G(t,p,N) values,
gradients and **local** Hessians only when the pressure-natural
response is resolved. H/G values and differential coefficients
are formal homogeneous-state quantities even if local inversion
is unstable; absence of H/G Hessians is explicit and not zero.
They do not define a global T,p or S,p inversion across coexistence
or prescribe a phase. Extensivity gives G=N μ and Ubar=ζt Sbar−p Vbar+N μ.

```
p_t = 8/(3v-1), s_v = 3/(3v-1), p_t = ζ s_v
p_v = 6/v³ - 24t/(3v-1)²
    = -6[(v-1)²(4v-1)+4(t-1)v³] / [v³(3v-1)²]
```

The factored derivative retains the quadratic critical cancellation
even at adjacent stored v around one. Positive p_v means mechanical
instability; negative p_v is only **local** stability (metastability
may occur inside the global coexistence region). Exact t=v=1
is singular; near cancellation or zero response may be unresolved.
Pressure-natural inversion is withheld if the derivative is not
resolved negative or its magnitude is ≤10^-6 of the ordinary
attraction/repulsion derivative magnitudes. In the resolved branch
v_t|p=−p_t/p_v, v_p|t=1/p_v, Cp/kB=c−t s_v p_t/p_v,
α Tc=−p_t/(v p_v), κ_T pc=−1/(v p_v), κ_S pc=κ_T pc×c/Cp.
The H/G Hessians follow implicit differentiation (equivalently the
Schur complement on replacing Vbar by p); the stable H_pp form
N c/(Cp p_v) avoids a subtractive cancellation. The user can inspect
the Maxwell equality/symmetry and response conditioning rather
than treating an unstable or spinodal derivative as a real response.

Signed potential, gradient and Hessian components expose raw,
nullable value and errorEstimate: conservative empirical
cancellation/conditioning diagnostics, **not directed rounding
enclosures**. Even the sign may be unresolved; do not present
raw near-cancellation quantities as resolved. Direct state
coordinates t,v,n are stored-input values; Vbar and entropy
are reconstructed from them.

## SVN inverse conditioning

A separate inverse accepts stored Sbar,Vbar,N and computes
v=Vbar/N, log t=(Sbar/N−log((3v−1)/2))/c and t=exp(log t).
The returned state evaluates at reconstructed rounded t,v, preserving
the original input entropy and volume and both reconstruction
residuals separately. Errors in V/N and log-T/exponential
rounding can reverse the sign of p_v near criticality even when
rounded t=1. The solver propagates conservative empirical coordinate
uncertainty through local derivative sensitivities, refuses ambiguous
pressure or p_v signs and uncertain domain boundaries; exact Sbar=0
and Vbar=N has structurally exact t=v=1. An otherwise accepted
inverse can withhold H/G response if inherited relative uncertainty
dominates. The returned coordinate/pressure error estimates are
empirical guards, not FP proofs. A near-critical refusal is
preferable to false stable/unstable classification.

## Existing simple phase solver: endpoint diagnostics

The JS wrapper actually uses the existing reduced coexistence solver
(t≥0.8); both native ports also accept supplied liquid and vapour
compositions and pressure, without solving a new phase diagram.
Rust uses its existing isotherm integral for the pressure/area
check. In the bounded subcritical region, require opposite outer
stable branches l<1<r, resolved negative p_v on both, common
pressure and equal-area/Gibbs residuals within numerical checks.
At coexistence, Δs=log[(3r−1)/(3l−1)] and

```
Δu = 3(1/l−1/r)
Δh = Δu + p(r-l) = ζ t Δs
dp_sat/dt = ζ Δs/(r-l)
```

These are conditional reduced latent heat and Clapeyron identities.
The critical slope limit from ζ s_v is 4; exactly critical latent
heat or Clapeyron ratio is not fabricated from zero divided by
zero. Conditions include an empirical endpoint conditioning
estimate based on pressure/Gibbs residuals and derivative magnitudes.
Coalescing or inconsistent supplied branches may refuse. This is
a numerical consistency check at supplied endpoints, **not** a
rigorous root enclosure or certificate of global phase stability.
Independent stress found actual endpoint error as much as 1.715
times the empirical estimate in its tested cases; do not treat
that estimate as a mathematical upper bound. The verified
numerical residual and branch conditions are stated separately.

Bounded homogeneous coordinates t∈[0.8,5], v∈[0.34,20],
N∈[10^-3,10^6], c∈[0.5,10]; coexistence diagnostics t∈[0.8,1],
bounded pressure and endpoint volumes. These are computational
teaching bounds only, not material or equipment operating ranges.

## Validation

JS `reducedVdwThermodynamics`, `reducedVdwFromSVN`,
`reducedVdwCoexistenceDiagnostics` and existing-solver wrapper;
Rust snake_case equivalents for state/inverse/supplied diagnostics.
Python independent SymPy natural derivatives and 100-digit Schur
transform reference,240 stored-state and66 full two-phase roots
(existing solver only seeds high-precision independent solve),
four exact SymPy identities. Julia 384-bit independent primary
Hessians and Schur reference; vendor Wolfram source only, runtime
unavailable. Lean exact factored pressure derivative and conditional
energy/response/Legendre/Clapeyron identities, not floating-point
or empirical EOS proof. Native tests include inverse adjacent-critical
refusals, positive local responses, mechanical instability, existing
phase solver near-critical conditioning and monatomic native parity.
Small scalar algebra; no GPU/SIMD claim. No UI/Pages/release.
