import Std

/-!
# Thermodynamic balances

Heat enters the system and work leaves it. All quantities in a balance use
the same units and the same basis (a fixed sample or one unit of mass).
The first law and the entropy inequality are physical hypotheses.
-/

open Lean.Grind
namespace ThermoKit

variable {K : Type} [Field K]

/-- Net transported enthalpy is positive on inflow. Set it to zero for a closed system. -/
def balance (u₀ u₁ q w transport : K) : Prop :=
  u₁ - u₀ = q + transport - w

/-- Adjacent legs compose, cancelling the intermediate internal energy. -/
theorem compose {a b c q r w v h k : K}
    (ab : balance a b q w h) (bc : balance b c r v k) :
    balance a c (q+r) (w+v) (h+k) := by
  unfold balance at *
  grind

/-- The working fluid returns to its initial state, with zero net transport. -/
theorem closed_cycle {u q w : K} (cycle : balance u u q w 0) : q = w := by
  unfold balance at cycle
  grind

/-- Fixed-composition potentials. -/
def enthalpy (u p v : K) := u + p*v
def helmholtz (u t s : K) := u - t*s
def gibbs (u p v t s : K) := enthalpy u p v - t*s

/-- Total work and non-expansion work at constant temperature and pressure.
Here `w` includes boundary work and `irr` is generated entropy. -/
theorem constant_tp_work {u₀ u₁ s₀ s₁ v₀ v₁ p t q w irr : K}
    (energy : balance u₀ u₁ q w 0) (entropy : t*(s₁-s₀) = q + t*irr) :
    w = helmholtz u₀ t s₀ - helmholtz u₁ t s₁ - t*irr ∧
    w - p*(v₁-v₀) = gibbs u₀ p v₀ t s₀ - gibbs u₁ p v₁ t s₁ - t*irr := by
  unfold balance at energy
  unfold helmholtz gibbs enthalpy
  grind

namespace Carnot

/-- A reversible cycle with signed entropy transport `s`. Reversing the cycle
negates both heats and the work. -/
theorem reversible_heats (hot cold s : K) :
    hot*s + (-cold*s) = (hot-cold)*s := by grind

/-- The entropy transfer cancels from the efficiency. -/
theorem efficiency {hot cold s : K} (th : hot ≠ 0) (ds : s ≠ 0) :
    (hot*s - cold*s)/(hot*s) = 1 - cold/hot := by grind

/-- The work input of the reversed engine accounts for the difference. -/
theorem reversed_cop {hot cold : K} (gap : hot - cold ≠ 0) :
    hot/(hot-cold) = 1 + cold/(hot-cold) := by grind

variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]

/-- A cyclic engine absorbs `qIn` and rejects `qOut`, both magnitudes.
The second law applied to the two reservoirs bounds the work fraction. -/
theorem second_law_bound {hot cold qIn qOut work : K}
    (hotPos : 0 < hot) (coldPos : 0 < cold) (inPos : 0 < qIn)
    (energy : work = qIn - qOut) (second : 0 ≤ qOut/cold - qIn/hot) :
    work/qIn ≤ 1 - cold/hot := by
  have reservoirs := OrderedRing.mul_pos hotPos coldPos
  have cross := OrderedRing.mul_nonneg (show 0 ≤ hot*cold by grind) second
  have expand : hot*cold*(qOut/cold-qIn/hot) = hot*qOut-cold*qIn := by grind
  have norm := OrderedRing.mul_pos hotPos inPos
  have diff : hot*qIn*(1-cold/hot-work/qIn) = hot*qOut-cold*qIn := by grind
  apply Classical.byContradiction
  intro h
  have neg : 0 < -(1-cold/hot-work/qIn) := by grind
  have violation := OrderedRing.mul_pos norm neg
  grind

end Carnot
end ThermoKit
