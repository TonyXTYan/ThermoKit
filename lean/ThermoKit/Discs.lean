import ThermoKit.Core

/-!
# Collisions and attraction in the mixing lab

Equal discs of unit mass. The square roots that give the speed after an event
and the logarithms of the free energy enter as hypotheses or as plain symbols.
-/

open Lean.Grind
attribute [local instance] Semiring.natCast
namespace ThermoKit
variable {K : Type} [Field K]

namespace Mixing

/-- An event at a core or at the edge of a well changes only the relative
velocity along the unit normal (p, q), from v to w. Each disc takes half, with
opposite signs. Momentum is kept and the kinetic energy changes by (w²−v²)/4. -/
theorem pair_event [IsCharP K 0] (ax ay bx b_y p q v w : K) (unit : p^2+q^2 = 1)
    (normal : v = (bx-ax)*p + (b_y-ay)*q) :
    let h := (w-v)/2
    (ax-h*p) + (bx+h*p) = ax+bx ∧ (ay-h*q) + (b_y+h*q) = ay+b_y ∧
    ((ax-h*p)^2+(ay-h*q)^2+(bx+h*p)^2+(b_y+h*q)^2)/2 - (ax^2+ay^2+bx^2+b_y^2)/2 =
      (w^2-v^2)/4 := by
  dsimp
  refine ⟨by grind, by grind, ?_⟩
  have square : ((w-v)/2)^2*(p^2+q^2) = ((w-v)/2)^2 := by rw [unit]; grind
  grind

/-- Entering a well of depth e sets w² = v² + 4e, so the kinetic energy gained
is the potential energy lost. Leaving has the opposite sign, and a bounce e = 0. -/
theorem well_energy [IsCharP K 0] (v w e u : K) (speed : w^2 = v^2+4*e) :
    (w^2-v^2)/4 + (u-e) = u := by grind

/-- The integrand (Z−1)/η of the disc free energy, for
Z = (1+η²/8)/(1−η)², is the sum of two simple derivatives. -/
theorem disc_pressure [IsCharP K 0] (x : K) (occupied : x ≠ 0) (free : 1-x ≠ 0) :
    ((1+x^2/8)/(1-x)^2-1)/x = 9/8/(1-x)^2 + 7/8/(1-x) := by grind

/-- Two gases of equal discs start and end at one density, with the same
excess free energy f per disc. Only the ideal gains lx and ly are left. -/
theorem equal_discs (n x lx ly f : K) :
    n*x*(-lx) + n*(1-x)*(-ly) + (n*x*f+n*(1-x)*f - n*f) =
    -n*(x*lx + (1-x)*ly) := by grind

/-- The same event between two spheres, along the unit normal (p, q, r). -/
theorem sphere_event [IsCharP K 0] (ax ay az bx b_y bz p q r v w : K)
    (unit : p^2+q^2+r^2 = 1) (normal : v = (bx-ax)*p + (b_y-ay)*q + (bz-az)*r) :
    let h := (w-v)/2
    (ax-h*p) + (bx+h*p) = ax+bx ∧ (ay-h*q) + (b_y+h*q) = ay+b_y ∧
    (az-h*r) + (bz+h*r) = az+bz ∧
    ((ax-h*p)^2+(ay-h*q)^2+(az-h*r)^2+(bx+h*p)^2+(b_y+h*q)^2+(bz+h*r)^2)/2
      - (ax^2+ay^2+az^2+bx^2+b_y^2+bz^2)/2 = (w^2-v^2)/4 := by
  dsimp
  refine ⟨by grind, by grind, by grind, ?_⟩
  have square : ((w-v)/2)^2*(p^2+q^2+r^2) = ((w-v)/2)^2 := by rw [unit]; grind
  have cross : (w-v)/2*((bx-ax)*p + (b_y-ay)*q + (bz-az)*r) = (w-v)/2*v := by rw [normal]
  grind

/-- The integrand (Z−1)/η of the sphere free energy η(4−3η)/(1−η)², for
Z = (1+η+η²−η³)/(1−η)³. -/
theorem sphere_pressure (x : K) (occupied : x ≠ 0) (free : 1-x ≠ 0) :
    ((1+x+x^2-x^3)/(1-x)^3-1)/x = (4-2*x)/(1-x)^3 := by grind

end Mixing
end ThermoKit
