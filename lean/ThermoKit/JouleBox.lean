import ThermoKit.Core

/-!
# The steps of the Joule Box

What one exchange in `js/joule-box.js` does, in exact arithmetic. The model repeats
these steps square by square. Exponentials and square roots enter through the
properties that the code relies on: a share `s` with `0 ≤ s ≤ 1` for `1 - exp(-f)`, and a root `d`
with `d * d = a² + 2bs`. How finely the box resolves a flow or a flame is not covered.
-/

open Lean.Grind
namespace ThermoKit.JouleBox

section Field
variable {K : Type} [Field K]

/-- Two heat capacities that only exchange heat with each other act as this one. -/
def paired (c₁ c₂ : K) := c₁*c₂/(c₁+c₂)

/-- Heat that `conduct` and `radiate` move in one step: the share `s` of what would make them equal. -/
def heat (c₁ c₂ t₁ t₂ s : K) := paired c₁ c₂*(t₁-t₂)*s

/-- The heat leaves one square and enters the other, and their difference shrinks by the factor `1 - s`.
For `s = 1 - exp(-f)` this is the solution of Newton's law for the pair, for a step of any length. -/
theorem pair_exact {c₁ c₂ t₁ t₂ s : K} (h₁ : c₁ ≠ 0) (h₂ : c₂ ≠ 0) (h : c₁+c₂ ≠ 0) :
    c₁*(t₁ - heat c₁ c₂ t₁ t₂ s/c₁) + c₂*(t₂ + heat c₁ c₂ t₁ t₂ s/c₂) = c₁*t₁ + c₂*t₂ ∧
    (t₁ - heat c₁ c₂ t₁ t₂ s/c₁) - (t₂ + heat c₁ c₂ t₁ t₂ s/c₂) = (1-s)*(t₁-t₂) := by
  unfold heat paired
  constructor <;> grind

/-- `settle` and `warm` take the temperature from `a T + b T²/2 = w` as `2w/(a+d)`, which stays accurate for small `b`. -/
theorem temperature_solves {a b w d : K} (root : d*d = a*a + 2*b*w) (h : a+d ≠ 0) (two : (2 : K) ≠ 0) :
    a*(2*w/(a+d)) + b*(2*w/(a+d))^2/2 = w := by
  have key : 2*w*b = d*d - a*a := by grind
  have den : (a+d)*(a+d) ≠ 0 := by grind
  grind

/-- At the melting point the energy alone fixes the melted part. -/
theorem melted_part {m solid latent u : K} (hm : m ≠ 0) (hl : latent ≠ 0) :
    m*(1-(u - m*solid)/(m*latent))*solid + m*((u - m*solid)/(m*latent))*(solid+latent) = u := by grind

/-- What the implicit transport leaves in a square and what crosses its faces add up to what was there and what came. -/
theorem transport_balance {m come room leaves : K} (h : room+leaves ≠ 0) :
    (m+come)/(room+leaves)*room + (m+come)/(room+leaves)*leaves = m+come := by grind

/-- The kinetic energy that a face loses is shared out by mass, all of it. -/
theorem face_warmth {q a b : K} (h : a+b ≠ 0) : q*a/(a+b) + q*b/(a+b) = q := by grind

/-- Atoms of hydrogen, ethanol and wood gas with their oxygen, whatever the atoms weigh. -/
theorem atoms (c h o : K) :
    2*(2*h) + 2*o = 2*(2*h+o) ∧
    (2*c+6*h+o) + 3*(2*o) = 3*(2*h+o) + 2*(c+2*o) ∧
    (6*c+10*h+5*o) + 6*(2*o) = 5*(2*h+o) + 6*(c+2*o) := by
  refine ⟨?_, ?_, ?_⟩ <;> grind

/-- Burning keeps `U`. So the warmth of the products is that of what burned plus the difference of the constants `e`. -/
theorem burning {before after warmBefore warmAfter : K} (same : before+warmBefore = after+warmAfter) :
    warmAfter = warmBefore + (before-after) := by grind

end Field

section Ordered
variable {K : Type} [Field K] [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]

/-- Neither square passes the other: heat runs from hot to cold and stops at equal temperatures. -/
theorem pair_between {c₁ c₂ t₁ t₂ s : K} (h₁ : 0 < c₁) (h₂ : 0 < c₂)
    (hot : t₂ ≤ t₁) (low : 0 ≤ s) (high : s ≤ 1) :
    t₂ ≤ t₂ + heat c₁ c₂ t₁ t₂ s/c₂ ∧
    t₂ + heat c₁ c₂ t₁ t₂ s/c₂ ≤ t₁ - heat c₁ c₂ t₁ t₂ s/c₁ ∧
    t₁ - heat c₁ c₂ t₁ t₂ s/c₁ ≤ t₁ := by
  have total : 0 < c₁+c₂ := by grind
  have inv := Field.IsOrdered.inv_pos_iff.mpr total
  have gap : 0 ≤ (t₁-t₂)*s := OrderedRing.mul_nonneg (by grind) low
  have left : 0 ≤ (1-s)*(t₁-t₂) := OrderedRing.mul_nonneg (by grind) (by grind)
  have a := OrderedRing.mul_nonneg (OrderedRing.mul_nonneg (show 0 ≤ c₁ by grind) (show 0 ≤ (c₁+c₂)⁻¹ by grind)) gap
  have b := OrderedRing.mul_nonneg (OrderedRing.mul_nonneg (show 0 ≤ c₂ by grind) (show 0 ≤ (c₁+c₂)⁻¹ by grind)) gap
  have e₁ : heat c₁ c₂ t₁ t₂ s/c₂ = c₁*(c₁+c₂)⁻¹*((t₁-t₂)*s) := by unfold heat paired; grind
  have e₂ : heat c₁ c₂ t₁ t₂ s/c₁ = c₂*(c₁+c₂)⁻¹*((t₁-t₂)*s) := by unfold heat paired; grind
  have e₃ := (pair_exact (t₁ := t₁) (t₂ := t₂) (s := s) (show c₁ ≠ 0 by grind) (show c₂ ≠ 0 by grind) (show c₁+c₂ ≠ 0 by grind)).2
  refine ⟨?_, ?_, ?_⟩ <;> grind

/-- For constant heat capacities the entropy grows by `c₁ ln(t₁'/t₁) + c₂ ln(t₂'/t₂)`. With `ln x ≥ 1 - 1/x` that is at least the left side here,
which is the heat times the difference of the final `1/t`, and that is not negative. -/
theorem pair_entropy {c₁ c₂ t₁ t₂ x₁ x₂ q : K} (p₁ : 0 < x₁) (p₂ : 0 < x₂)
    (first : c₁*(t₁-x₁) = q) (second : c₂*(x₂-t₂) = q) (flow : 0 ≤ q) (order : x₂ ≤ x₁) :
    c₁*(1-t₁/x₁) + c₂*(1-t₂/x₂) = q*(1/x₂-1/x₁) ∧ 0 ≤ q*(1/x₂-1/x₁) := by
  have both := OrderedRing.mul_pos p₁ p₂
  have inv := Field.IsOrdered.inv_pos_iff.mpr both
  have some : 0 ≤ (x₁-x₂)*(x₁*x₂)⁻¹ := OrderedRing.mul_nonneg (by grind) (by grind)
  have form : 1/x₂-1/x₁ = (x₁-x₂)*(x₁*x₂)⁻¹ := by grind
  refine ⟨by grind, ?_⟩
  rw [form]
  exact OrderedRing.mul_nonneg flow some

/-- Nothing is ever taken from a square that is not there, however much blows through it in a step. -/
theorem transport_positive {m come room leaves : K} (hm : 0 ≤ m) (hc : 0 ≤ come)
    (hr : 0 < room) (hl : 0 ≤ leaves) :
    0 ≤ (m+come)/(room+leaves)*room ∧ (m+come)/(room+leaves)*room ≤ m+come := by
  have inv := Field.IsOrdered.inv_pos_iff.mpr (show 0 < room+leaves by grind)
  have a := OrderedRing.mul_nonneg (OrderedRing.mul_nonneg (show 0 ≤ m+come by grind) (show 0 ≤ (room+leaves)⁻¹ by grind)) (show 0 ≤ room by grind)
  have b := OrderedRing.mul_nonneg (OrderedRing.mul_nonneg (show 0 ≤ m+come by grind) (show 0 ≤ (room+leaves)⁻¹ by grind)) hl
  have all := transport_balance (m := m) (come := come) (room := room) (leaves := leaves) (by grind)
  constructor <;> grind

/-- More energy means hotter, so one energy has one temperature. -/
theorem one_temperature {a b t s : K} (ha : 0 < a) (hb : 0 ≤ b) (ht : 0 ≤ t) (more : t < s) :
    2*(a*t) + b*(t*t) < 2*(a*s) + b*(s*s) := by
  have x := OrderedRing.mul_pos ha (show 0 < s-t by grind)
  have y := OrderedRing.mul_nonneg hb (OrderedRing.mul_nonneg (show 0 ≤ s-t by grind) (show 0 ≤ s+t by grind))
  grind

end Ordered
end ThermoKit.JouleBox
