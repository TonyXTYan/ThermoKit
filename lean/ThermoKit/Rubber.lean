import ThermoKit.Core

/-!
# A rubber band and the fridge made of them
The chains of the network are ideal: their energy doesn't depend on their shape. Then the
free energy is a + k t w, where a and the entropy s of the heat in the band depend on the
temperature t alone, and w is what one chain loses in entropy by the stretch, over k.
-/

open Lean.Grind
namespace ThermoKit
variable {K : Type} [Field K]

namespace Rubber

/-- The free energy, and the entropy it gives, of k chains that are stretched by w. -/
def free (a k t w : K) := a + k*t*w
def entropy (s k w : K) := s - k*w

/-- A stretch at one temperature leaves the internal energy as it is. So all of the work
done on the band leaves it as heat, which is t times the entropy that the shapes lose. -/
theorem stretch_heat (a s k t w₁ w₂ : K) :
    (free a k t w₂ + t*entropy s k w₂) - (free a k t w₁ + t*entropy s k w₁) = 0 ∧
    free a k t w₂ - free a k t w₁ = -(t*(entropy s k w₂ - entropy s k w₁)) := by
  unfold free entropy
  constructor <;> grind

/-- Without a flow of heat the entropy stays. So what the shapes lose the heat in the band gains. -/
theorem quick_stretch {s₁ s₂ k w₁ w₂ : K} (insulated : entropy s₁ k w₁ = entropy s₂ k w₂) :
    s₂ - s₁ = k*(w₂ - w₁) := by
  unfold entropy at insulated
  grind

/-- The Gaussian network has w = (l² + 2/l - 3)/2. Its slope between two lengths tends to
l - 1/l² as they meet, which is the pull over k t. -/
theorem gaussian_slope {l m : K} (hl : l ≠ 0) (hm : m ≠ 0) (two : (2:K) ≠ 0) (apart : m - l ≠ 0) :
    ((m^2 + 2/m - 3)/2 - (l^2 + 2/l - 3)/2)/(m - l) = (m + l)/2 - 1/(l*m) := by grind

variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]

/-- In whole turns the bands take the heat q from a box at the temperature cold, and give
q + w to the room at the temperature hot. The entropy of the two doesn't fall, so the heat
for each joule of work is at most cold/(hot - cold). -/
theorem fridge_bound {hot cold q w : K} (hotPos : 0 < hot) (coldPos : 0 < cold)
    (second : 0 ≤ (q+w)/hot - q/cold) : q*(hot-cold) ≤ cold*w := by
  have both := OrderedRing.mul_pos hotPos coldPos
  have cross := OrderedRing.mul_nonneg (show 0 ≤ hot*cold by grind) second
  have expand : hot*cold*((q+w)/hot-q/cold) = cold*(q+w)-hot*q := by grind
  grind

end Rubber
end ThermoKit
