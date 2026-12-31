# Finite normalized thermal photon modes

Partial backend for #42. Distinct from thermodynamic-limit blackbody
radiance/pressure and specular ray-impulse proposals. No real optical
cavity dimensions, device construction, performance optimization,
vacuum energy, Casimir force, or hardware model. This is a virtual
educational ideal closed rectangular perfectly conducting boundary
model with zero photon chemical potential.

## Exact mode classification and units

Choose an arbitrary reference length L_unit and energy
ε_unit=π ħ c/L_unit. The three normalized side lengths L_i lie in
[.25,4], reduced kT=k_B T/ε_unit in [.02,8]. Mode indices are
nonnegative integers n_i. The normalized energy is

    ε_n / ε_unit = sqrt(Σ_i (n_i/L_i)²),  x=ε_n/(k_B T).

For the ideal PEC rectangular electric-field modes, the x component
has product cos(k_x x) sin(k_y y) sin(k_z z), with cyclic analogues
for y,z. These satisfy the vanishing tangential electric field
condition; the divergence constraint for all three positive indices
leaves a two-dimensional transverse amplitude space. If exactly one
index vanishes, only its corresponding normal component survives
and the divergence condition is automatic (one polarization). If
two or three indices vanish, every electric-field product vanishes:
no physical mode. This is the transverse rectangular eigenmode
classification, not a general cavity or Maxwell numerical solver.

With inclusive cubic index cutoff 0≤n_i≤K, the exact allowed triple
count is K³+3K², polarized-mode count 2K³+3K². K≤64 for aggregate
evaluation, K≤20 for a listed spectrum. Empty K=0 has no retained
thermal modes, not a statement about the infinite cavity.

## Retained thermal sums and directional pressure

For polarization multiplicity g_n, the oscillator photon population
is f=1/(exp(x)−1); omit vacuum/zero-point energy entirely. The thermal
partition and retained extensive quantities are

    log Z = Σ −g_n log(1−exp(−x))
    N = Σ g_n f
    U/(k_B T) = Σ g_n x f
    S/k_B = log Z + U/(k_B T)
    C_V/k_B = Σ g_n x² f(1+f)
    Var(N) = Σ g_n f(1+f)
    Var(U)/(k_B T)² = C_V/k_B.

Photon number is not conserved at thermal equilibrium. For a uniform
rectangular deformation at fixed cutoff indices and temperature,
x depends on L_i. Differentiating log Z gives

    p_i V/(k_B T) = ∂log Z/∂log L_i
                   = Σ g_n x f (n_i/L_i)² / Σ_j(n_j/L_j)².

This is the directional **thermal stress** of the retained ideal modes,
not a ray momentum transfer rate or vacuum boundary force. The exact
trace is Σ p_i V=U. A cube is isotropic by permutation symmetry, even
with the cubic index cutoff; a finite anisotropic shape need not be
isotropic. The retained trace residual is a rounded numerical
diagnostic, not an error certificate. Uniform scale L→aL and
T→T/a leaves all x, photon populations and entropy invariant and
scales U→U/a and pressure→p/a⁴ for a fixed index set: the reversible
shape-preserving adiabatic reference, not arbitrary path/dynamic
thermalization.

The continuum comparator comes from the positive-octant density of
states with two polarizations, π V r² dr in reduced frequency r.
Thus log Z_cont=π⁵ V(kT)³/45, U/(kT)_cont=3 log Z_cont,
N_cont=2π ζ(3)V(kT)³, C_V/kB=12 log Z_cont and
p_cont=kT log Z_cont/V. This matches the native thermal radiation
identity in [thermal fields](thermal-fields.md). It is a
thermodynamic-limit comparator, not a normalization of the retained
finite modes. At fixed finite K, sufficiently high T tends to one
kB per *retained oscillator*; an infinite spectrum has no such
finite total mode-count limit.

## Mathematical omitted-tail comparator

Let y_i=n_i/(L_i kT), c_i=1/(sqrt(3)L_i kT), W=Σ c_i n_i.
For nonnegative indices, W≤x≤sqrt(3)W. Any omitted triple has some
n_j≥K+1; x≥x_min=(K+1)/(max_i L_i kT). Set
d=1−exp(−x_min)>0. Bound all omitted terms by extending to **all**
nonnegative triples, multiplicity at most two, and sum the union of
the three shifted geometric octants. Overlap is counted repeatedly,
which only enlarges the positive bound.

For octant j, independent q_i=exp(−c_i) and geometric factors
G_j=exp(−c_j(K+1))/∏(1−q_i).
Under the normalized shifted geometric weights,

    m_j = Σ c_i q_i/(1−q_i) + c_j(K+1)
    varW = Σ c_i² q_i/(1−q_i)².

Then upper bounds on omitted number and log Z are both
2 Σ G_j/d; on U/(k_B T) are 2 sqrt(3) Σ G_j m_j/d;
on Cv/kB are 6 Σ G_j(m_j²+varW)/d²; on Var(N)
are 2 Σ G_j/d². Entropy bound adds log Z and energy bounds.
Each omitted directional stress numerator is bounded by the energy
bound since the directional fraction is in [0,1]. Convert by
kT/V for the corresponding pressure. These inequalities are
mathematical under the stated model, often loose, not empirical
proof of thermalization or guaranteed convergence at a particular
cutoff. All computed bounds are rounded binary64 estimates of the
mathematical expression, **not rigorous outward-rounded certificates**.
A displayed upper bound can round or underflow to zero while the
mathematical omitted tail remains positive; always retain and inspect
the finite natural logarithm in `tail.logUpper` for cold tails.
Similarly per-mode log population/energy/capacity is retained when
a displayed cold number rounds zero. `tail.logUpper.logZ` is the
natural logarithm of the positive omitted bound on log Z.

## API and validation

JS `finitePhotonMode({indices,lengths,kT})`,
`finitePhotonModeCount(cap)`, `finitePhotonSpectrum({lengths,kT,cap})`
and `finitePhotonThermodynamics({lengths,kT,cap})`. Rust analogous typed
functions; forbidden modes are explicit false/None. All retained
mode counts are exact integers. The mode list and aggregate return
normalized energies and stresses, not engineering dimensions.

Independent Python 90-digit direct sums and separate tensor-product
geometric moments, SymPy exact identities, Julia 384-bit independent
enumeration, and vendor Wolfram source runner (vendor runtime unrun).
Lean exact polarization, bounded nested count algorithm and closed
2K³+3K² formula, stress trace/scale and norm/finite-geometric
characteristics; not analytic infinite-sum/FP Maxwell certificates.
Current Node24.24.0 CPU smoke benchmark (virtual cube, kT=2, K64,
536576 polarized modes), five measured evaluations median≈299 ms
on this Dot cloud. This is not a guaranteed device benchmark, and
new path has no executed GPU or SIMD implementation. The bounded
CPU operation suits on-demand recalculation, not every animation frame.
Actual cube K64 retained energy / continuum energy≈.9021, .9727,
.9928 at reduced kT=1,2,4; corresponding mathematical tail comparator
relative to continuum≈1.21e−14, 6.12e−7, .00336. This is a finite
numerical illustration, not a proof of asymptotic convergence.
