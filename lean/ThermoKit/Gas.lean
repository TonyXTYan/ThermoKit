import ThermoKit.Core

/-!
# Fixed samples

Use V in L and P in kPa, or area in m² and force per length in N/m in
the plane. In both conventions PV is in J, n is in mol and T is in K.
Each equation of state uses the single gas phase. The physical domain
has positive n, V and T, non-negative a and b, and V > nb. Theorems
that only need non-zero denominators use the weaker hypotheses.
-/

open Lean.Grind
namespace ThermoKit
variable {K : Type} [Field K]

namespace Gas

def ideal (n R T V : K) := n*R*T/V

/-- The displayed pressure is recovered by multiplying by size. -/
theorem pressure_size (n R T : K) {V : K} (h : V ≠ 0) : ideal n R T V * V = n*R*T :=
  Field.div_mul_cancel h

/-- Use p₀ = ρRT and x = bρ to match the pressure contributions on the plot. -/
def vdw (p₀ x a ρ : K) := p₀ + p₀*x/(1-x) - a*ρ^2
def virial (p₀ x a ρ : K) := p₀ + p₀*x - a*ρ^2 + p₀*x*x

/-- The three pressure terms satisfy the van der Waals equation. -/
theorem vdw_equation (n R T V a b : K) (size : V ≠ 0) (free : 1 - b*(n/V) ≠ 0) :
    (vdw (ideal n R T V) (b*(n/V)) a (n/V) + a*(n/V)^2)*(V-n*b) = n*R*T := by
  have h : V-n*b = V*(1-b*(n/V)) := by grind
  rw [h]
  unfold vdw ideal
  grind

/-- Second and third virial coefficients for this truncation. -/
theorem virial_coefficients (rt a b ρ : K) (h : rt ≠ 0) :
    virial (ρ*rt) (b*ρ) a ρ = ρ*rt*(1+(b-a/rt)*ρ+b^2*ρ^2) := by
  unfold virial
  grind

/-- The exact remainder vanishes through cubic order in density. -/
theorem virial_remainder (p₀ x a ρ : K) (free : 1-x ≠ 0) :
    vdw p₀ x a ρ - virial p₀ x a ρ = p₀*x^3/(1-x) := by
  unfold vdw virial
  grind

/-- For fixed volume both non-ideal pressure models have form mT − aρ².
Solving for temperature preserves the target pressure on an isobar. -/
theorem isobaric_target (m p a ρ : K) (h : m ≠ 0) :
    m*((p+a*ρ^2)/m) - a*ρ^2 = p := by grind

/-- The finite change used by the simulation equals the difference of
the state function U = Cv T − an²/V, including on an isotherm. -/
theorem internal_energy_change (cv T₀ T₁ n a V₀ V₁ : K) (h₀ : V₀ ≠ 0) (h₁ : V₁ ≠ 0) :
    (cv*T₁-a*n^2/V₁) - (cv*T₀-a*n^2/V₀) =
    cv*(T₁-T₀) + a*n^2/V₀*((V₁-V₀)/V₁) := by grind

/-- With x = nb/V the virial correction to the expansion integral is
the difference of the endpoint primitive x + x²/2. -/
theorem virial_entropy_term [IsCharP K 0] (x y : K) :
    (x-y)*(1+(x+y)/2) = (x+x^2/2) - (y+y^2/2) := by grind

/-- For E = ∫(∂P/∂T) dV/(nR), the adiabatic log-temperature ratio
−2E/d cancels the expansion entropy. Includes both d = 2 and d = 3. -/
theorem adiabatic_entropy [IsCharP K 0] (n R d E : K) (degrees : d ≠ 0) :
    n*R*(d/2*(-2*E/d)+E) = 0 := by grind

/-- If the reversible isothermal work is T ΔS − ΔU, the energy balance
requires heat transfer T ΔS. The work relation is a hypothesis. -/
theorem isothermal_heat (u₀ u₁ t s q : K)
    (energy : balance u₀ u₁ q (t*s - (u₁-u₀)) 0) : q = t*s := by
  unfold balance at energy
  grind

end Gas

namespace FirstLaw

/-- Two routes between the same endpoints. Isochoric legs do no work.
The result is independent of the choice of internal energy model. -/
theorem path_difference {u₀ u₁ u₂ u₃ p₀ p₁ v₀ v₁ q₁ q₂ q₃ q₄ : K}
    (heat : balance u₀ u₁ q₁ 0 0)
    (expand : balance u₁ u₃ q₂ (p₁*(v₁-v₀)) 0)
    (expandFirst : balance u₀ u₂ q₃ (p₀*(v₁-v₀)) 0)
    (heatLast : balance u₂ u₃ q₄ 0 0) :
    (q₁+q₂)-(q₃+q₄) = (p₁-p₀)*(v₁-v₀) := by
  have a := compose heat expand
  have b := compose expandFirst heatLast
  unfold balance at a b
  grind

end FirstLaw
end ThermoKit
