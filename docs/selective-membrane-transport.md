# Selective membrane transport (virtual reference)

Partial backend for #37, explicitly based on #48 at
`29649537658d98d36d9df8554d1160e394844d59`. No production lab or apparatus
design. This model extends the impermeable-solute limit with **one ideal
neutral non-electrolyte solute**, not a calibrated membrane, electrolyte,
microscopic diffusion or general Onsager system.

## State and force laws

Use L, mol, K, kPa, s and m², as in the parent (`kPa L = J`). The given
initial reservoir volumes L0,R0 and solute amounts a0,b0 are fixed anchors.
Two signed transfer coordinates q (L) and s (mol) are positive left→right:
L=L0−q, R=R0+q; a=a0−s, b=b0+s. Thus total solvent volume and solute
amount are exact affine invariants of the mathematical coordinates; displayed
Float64 compartments can round, and the returned rounding residuals are
diagnostics. Both solutes must be positive (at least 1e−12 mol); both
van't Hoff factors must be 1. Parent domain and chamber volume 1e−6–1e6 L,
ideal dilute concentration ≤1 mol/L apply. This intentionally excludes zero
solute concentration and singular log endpoints. Solvent mobility is the
parent L/(s kPa); independent solute mobility M (mol/s) multiplies the
dimensionless log activity ratio log[(a/L)/(b/R)]; zero blocks that channel.
No physical temperature is inferred from a numerical scale.

The compatible common free energy at fixed bath T, arbitrary additive
constant/reference concentration, is

    F(q,s) = −(pLext−pRext)q + ½ hL L² + ½ hR R²
             + RT[a(log(a/L)−1)+b(log(b/R)−1)].

Here hL,hR are the parent's hydrostatic coefficients. Negative partial
derivatives are the solvent pressure drive D and solute drive RT log(cL/cR).
Each fixed-coordinate slice is convex, and the ideal solute term is an
explicit phenomenological free-energy expression, not an exact molecular
liquid partition. Both channels descend the same F when solved exactly.

## Numerical step

1. Rebase actual parent #48 solvent-only backward Euler at current volumes
   and solute amounts. It solves dq = dt K D(q1,s0) without changing solute.
2. Hold resulting volumes fixed and solve ds = dt M log(cL(s1)/cR(s1)) by
   increasing-residual bisection, at most 160 iterations, with positive/dilute
   bounds and log-ratio sign/conditioning guards.
3. Commit both updates only if both stages resolve; otherwise return the
   unchanged input state and elapsed zero. No partial step advances history.

This is sequential first-order Lie splitting of two implicit scalar flows,
not a simultaneous coupled nonlinear solve. Changing the order changes the
finite step. For exact solves, convexity gives F(new)−F(old)≤−gain·drive²
(with the positive unit conversion for the solute channel), then telescoping
gives descent for the composition. No general FP enclosure or continuum
convergence theorem is claimed.

The authoritative signed forces may be null near cancellation; the raw
stored-coordinate diagnostics remain separate. Relative residual thresholds
and inherited coordinate rounding estimates are conservative empirical
conditioning checks, not rigorous outward-rounded bounds. Tiny or stiff
steps, unresolved signs, one-sided bound violations, or unrepresentable
transfers can fail closed. No artificial concentration clamp or elapsed
time. The free-energy diagnostic uses the parent exact signed solvent-ledger
algorithm at the rebased state and stable log1p remainder for solute exchange;
signed unresolved components and total are null. All accepted numerical
energy changes which are resolved must be nonpositive; no claim that raw
roundoff residuals certify exact dissipation.

## APIs

JS: `selectiveMembraneState(config,q=0,s=0)` and
`advanceSelectiveMembrane(config,q,s,dt)`. Add required
`soluteMobility` to a parent config. Use returned `solventTransfer`,
`soluteTransfer` for next step against the unchanged initial config.
Inherited parent `transfer` and `limits` refer only to the locally rebased
solvent model, not global cumulative coordinates. The Rust
`SelectiveConfig` wraps the parent `Config`; analogous public functions
return typed state and diagnostic Option values. Zero dt, independent zero
mobilities, mirror symmetry, and atomic failures are tested.

Reference: Python mpmath 100-digit independent roots and SymPy derivatives,
Julia 384-bit independently recomputed roots, Wolfram source runner (vendor
runtime unrun). Lean exact reference transfers, ratio roots, residual
secants, positivity/conservation, conditional monotonicity and convex tangent
descent, plus parent bisection signs; proofs do not certify floating point or
a real membrane. Scalar root finding is not a measured SIMD/GPU workload.
No hardware acceleration claim.

The independent continuous ODE test case (volumes 1/1.7 L, solute .04/.01
mol, normal inherited bath, g=3, pLext=103/pRext=99, K=.001, M=.01,
t=.5) was integrated separately with SciPy DOP853, giving
q≈−.03172009140267666 L, s≈.007301539856048625 mol. Actual sequential
5/10/20/40-step refinements reduce Euclidean coordinate error by factors
between 1.8 and 2.1 in each native JS/Rust fixture. These are numerical
first-order demonstrations in one smooth interior case, not a general
convergence theorem; the coordinate norm mixes scaled numerical units
and is only a fixed fixture diagnostic. The exact reflected compartment
example gives opposite transfers and identical free-energy change.
