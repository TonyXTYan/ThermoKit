# Fixed-density thermodynamic response of massive ideal quantum gases

Partial #41 extension, explicitly stacked on #61 at
`b42d4b2eae61333b91e443529c555abcf88e8c90`. Uses its actual bounded
continuum number/pressure/number-response integration, density solve and
SI scale. No new EOS/root solver, finite-box or interacting/BEC fluctuation
claim, production lab, or real apparatus.

## Normal homogeneous continuum

Let s=d/2, η=μ/(k_B T), λ_T the thermal wavelength and g the fixed
spin degeneracy. Define A=n λ_T^d/g, B=p λ_T^d/(g k_B T), R=∂A/∂η,
and v=B/A=p/(n k_B T), r=A/R. The ideal nonrelativistic DOS gives
∂B/∂η=A and U/V=s p. At fixed physical n, A varies as T^(−s).
Differentiating the constraint gives:

    (dη/d ln T)_n = −s r
    Dp = (∂p/∂T)_n/(n k_B) = (s+1)v − s r
    C_V/(N k_B) = s Dp
    K_T/(n k_B T) = r
    α T = Dp/r
    κ_T n k_B T = 1/r
    C_P/(N k_B) = C_V/(N k_B) + Dp²/r.

The general relation C_P−C_V=T V α²/κ_T is used only when the
normal-state isothermal inverse is finite. From scale invariance, entropy
per particle depends only on reduced density/η, and the isentropic
thermodynamic bulk modulus K_S/(n k_B T)=(1+1/s)v, with
κ_S n k_B T=1/[(1+1/s)v]. This is a **thermodynamic** response,
not a prediction of hydrodynamic transport or sound in a collisionless gas.
C_P/C_V=κ_T/κ_S in the normal model. For MB in the admitted dilute range
η≤−5, v=r=1 exactly, C_V/Nk_B=s, C_P/Nk_B=s+1, αT=1.
We explicitly reject physically nondilute formal MB extrapolation.

The Helmholtz energy per particle is F/(Nk_BT)=η−v, entropy
S/(Nk_B)=(s+1)v−η, and (∂μ/∂T)_n/k_B=η−sr. These are
thermodynamic-limit fixed-density responses computed from grand-potential
integrals; they are not exact finite-N canonical results. The sign of a
local chemical-potential temperature derivative need not be negative.
The entropy display reuses the parent's independently integrated entropy;
the identity residual is a diagnostic, not a proof of numerical accuracy.

## Ideal three-dimensional Bose limit

For d=3 and D≥ζ(3/2), use the parent's thermodynamic-limit critical
reference or explicitly resolved condensed excess. μ=0, p is independent
of increasing n at fixed T on this branch, v=ζ(5/2)/D. Then r=0,
K_T=0, C_V/(Nk_B)=s(s+1)v (thermal contribution divided by **total**
particle density); this agrees with the normal formula as r→0.
The isothermal inverse is singular: κ_T, α and C_P are represented by
null with explicit status, never fabricated finite numbers. The
isentropic slope of the ideal scale-invariant EOS remains finite under
the stated thermodynamic assumptions. The equality case is the parent's
rounded critical-reference constant, not a numerical determination
of an exact physical transition. d=1,2 homogeneous gas has no finite-T
ideal saturation; the bounded normal root can refuse an extremely
degenerate state without creating artificial condensate. No unbounded
negative-temperature or interacting-condensate thermodynamics.

## Numerical authority and dimensions

Direct eta-specified API uses the parent's positive quadrature estimates.
Fixed-density API uses the actual target D and retains the parent solution
and residual, including raw η vs authoritative η. To propagate root
uncertainty, use local positive occupation derivative envelopes:
|R′|≤R for FD; for BE |R′|≤(1+2 f_max)R within a positive-gap
neighborhood. Pressure satisfies B′=A. Combine these local sensitivity
estimates with parent's quadrature differences, positive tail comparators
and machine roundoff. This is a conservative **empirical conditioning
indicator**, not an outward-rounded FP or global root certificate.
A Bose root whose uncertainty is comparable to the positive gap, or
whose response loses useful precision, is explicitly unresolved. For
strong cancellation in Dp, do not output an authoritative Cv unless
positive sign and bounded relative resolution are established. Signed
Helmholtz and μ-temperature derivative are nullable when small relative
to inherited uncertainty, with raw diagnostics separate. These guards
do not transform a local numerical residual into a rigorous proof.

Dimensionless API outputs names containing DensityKT refer to **n k_BT**
(not total Nk_BT), and DensityKB to n k_B. SI projection uses parent
validated positive mass, temperature, degeneracy and nonrelativistic
domain. Number density m^−d, pressure/bulk modulus J/m^d (Pa for d3
only), compressibility m^d/J, heat-capacity density J/(K m^d),
physical expansivity K^−1, Helmholtz energy per particle J and energy
density J/m^d. SI density-solved calls use requested physical density
for projection rather than an accidentally different rounded root
density.

JS `continuumFixedDensityResponse`, `solveContinuumFixedDensityResponse`
and SI counterparts. Rust analogous typed functions and null/Option
singular or unresolved fields. Direct invalid domain raises a range
error; density solve retains parent's solution and returns response=null
with a reason when downstream conditioning refuses. No new GPU/SIMD
claim: bounded scalar response layer reuses the CPU quadrature.

Independent 90-digit mpmath PolyLog references and constant-density
finite-temperature differentiation, separate parent GL32-node Newton
quadrature at 256-bit in Julia, SymPy exact identities, vendor Wolfram
source runner only (unrun). Lean exact branch-aware algebraic reference,
normal response/Legendre/constraint identities and conditional
positivity; no analytical DOS integral theorem or FP certification.
