# Mixed diagonal thermoelastic constraints

Backend extension to the exact reviewed thermal expansion reference (#50).
The same three differential temperature laws provide principal free
expansion strains; no new empirical material data. This is homogeneous
small-strain linear thermoelasticity with an isotropic elastic stiffness,
not a general anisotropic stiffness tensor, real constrained geometry,
failure/yield, buckling or structural safety model. All principal directions
are aligned with the chosen normal axes. No shear, rotations, gradients,
contact mechanics or dynamic stress propagation.

## Model

Each axis uses the existing `thermalLogStrain` / `thermal_log_strain`
law with common initial and final temperature, its own reference
temperature and linear differential expansion coefficient. Let its
integrated log strain be s_i and its free engineering strain
`θ_i = expm1(s_i)`. This finite free expansion is then used as an
eigenstrain in a **small-strain** constitutive model, not finite-strain
elasticity. A locked axis has a prescribed total engineering strain;
a free axis has prescribed zero normal stress. Zero prescribed strain is
a clamp. No actual fixture is modeled.

For Young's modulus E and Poisson ratio ν, the shear and bulk moduli
are `G=E/[2(1+ν)]`, `K=E/[3(1-2ν)]`. The mechanical strain
is total strain minus θ. Stress is positive in tension:
`σ_i=2G(e_i-tr(e)/3)+K tr(e)`.
Let f be the number of free axes, S the sum of the locked mechanical
strains and `D=1+(f-2)ν`. Analytic elimination gives every free mechanical
strain `-ν S/D`, trace `S(1-2ν)/D`, locked stress
`2G(e_i+ν S/D)`, and free stress exactly zero. Bounds on ν make all
denominators positive. A fully free body has exactly zero mechanical
strain and elastic energy. For identical thermal strains θ and zero
imposed strain, the fully clamped normal stress is `-E θ/(1-2ν)`;
with one locked axis it is `-E θ`, the two free axes acquiring the
Poisson strains. With two identical locked axes and a free third axis
the stress on each locked axis is `-E θ/(1-ν)` (plane-stress reference).

Elastic stored energy density is nonnegative under positive moduli:
`U=G[(e1-e2)^2+(e1-e3)^2+(e2-e3)^2]/3 + K tr(e)^2/2`.
The pairwise form avoids a subtraction of large nearly equal quadratic
energies. It equals half the mechanical strain–stress double product
in the exact model. Zero traction on free axes makes the stationary
energy a minimum conditional on fixed locked strains and the stated
positive-definite stiffness; Lean checks the exact algebra, not empirical
material behavior or FP precision. No heat or work cycle is inferred
from this static stored-energy calculation.

## Numerical contract

Input E is limited to 10^3–10^13 Pa; ν to [-0.8,0.49],
including a bounded auxetic illustration but excluding incompressibility
and the negative stiffness domain. Nonzero E,ν and imposed components
must be at least magnitude 10^-100. Exactly three dense law/input axes;
a null imposed component denotes traction-free. Each law has the
existing #50 bounds; free thermal and total strain magnitude ≤0.01,
mechanical magnitude ≤0.02. These are computational teaching-domain
bounds, **not** real material applicability, safe strain or stress
thresholds. The model refuses invalid generated small-strain states.

Native arithmetic keeps the Taylor remainder of expm1 separate from
its log strain when forming constrained mechanical strain and their sum.
Pairwise deviations keep identical free or identically locked-law axes
exactly equal. Near cancellation, signed values have `raw`, nullable
`value`, and `errorEstimate` fields (Rust snake_case / Option).
The uncertainty threshold is a conservative empirical conditioning guard,
not a mathematically certified rounding bound. Display null as unresolved,
not falsely as zero. Free-axis stress is structural zero, as is the
fully free energy; equal-axis distortion is exact zero only when
the equality follows from the model inputs. Signed traces and energy
components can be unresolved even when the other quantities are usable.
The returned positive raw elastic energy is not an empirical safety
metric. Absolute thermal strains are stored rounded values.

## Implementation and validation

JS `mixedThermoelasticConstraints` and native Rust
`mixed_thermoelastic_constraints` use the exact #50 scalar law directly,
without modifying parent implementation. Python/mpmath independent
120-digit full stiffness matrix solve, 500 stored-input fixtures and
four SymPy checks. Julia independently uses a 512-bit matrix solve;
vendor Wolfram source supplies high-precision reference, runtime unavailable.
Native tests cover free, clamp, plane stress, uniaxial and auxetic cases,
axis permutation, tiny ±CTE residual and domain guards. Lean formalizes the
actual exact mixed-elimination algorithm and constitutive/energy properties
under hypotheses, including nonnegative rational energy and conditional
stationary minimum. No GPU/SIMD claim: three-axis scalar analytic model.
No production lab, Pages or release changes. Parent #50 dependency must
be integrated first and checks rerun after retargeting.
