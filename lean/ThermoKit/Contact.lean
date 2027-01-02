import ThermoKit.Gas

/-!
# Heat between two bodies in time, a thermometer, and collisions

These add to the thermal contact of `Gas.lean`. Rates enter as plain symbols, and a
derivative of a temperature enters through the energy balance that gives it.
-/

open Lean.Grind
namespace ThermoKit
variable {K : Type} [Field K]

namespace Temperature

/-- A flow g (a − b) out of A and into B changes the temperatures at the rates ra and rb.
The difference then falls at a rate proportional to itself. In time it is exponential,
with the time constant ca cb / ((ca + cb) g). -/
theorem gap_rate {a b ca cb g ra rb : K} (left : ca ≠ 0) (right : cb ≠ 0)
    (out : ca*ra = -(g*(a-b))) (into : cb*rb = g*(a-b)) :
    ra - rb = -(g*(ca+cb)/(ca*cb)*(a-b)) := by grind

/-- With a thermometer of capacity ct at t₀ in contact too, the three balances fix the
temperature that all three share, whichever body it is held in. -/
theorem with_thermometer {a b t₀ ca cb ct t q p : K} (capacity : ca+cb+ct ≠ 0)
    (left : balance (ca*a) (ca*t) (-q-p) 0 0) (right : balance (cb*b) (cb*t) q 0 0)
    (probe : balance (ct*t₀) (ct*t) p 0 0) :
    t = (ca*a+cb*b+ct*t₀)/(ca+cb+ct) := by
  unfold balance at *
  grind

/-- A thermometer that has settled in A and reads the same in B says that no heat flows
when the two are joined: the zeroth law for a flow g (a − b). -/
theorem same_reading {a b t g : K} (first : a = t) (second : b = t) : g*(a-b) = 0 := by grind

/-- A head-on collision that keeps momentum and kinetic energy turns the velocities u and v
of the masses m and w into ((m−w)u + 2wv)/(m+w) and its mirror image. The first loses this
much energy. Where u and v are independent and v has no direction on average, the last
term averages to nothing, and what is left is proportional to the difference in kinetic energy. -/
theorem collision_transfer [IsCharP K 0] {m w u v : K} (total : m+w ≠ 0) :
    let u' := ((m-w)*u+2*w*v)/(m+w)
    m*u^2/2 - m*u'^2/2 =
      4*m*w/(m+w)^2*(m*u^2/2 - w*v^2/2) - 2*m*w*(m-w)/(m+w)^2*(u*v) := by
  dsimp
  grind

/-- Averages k₁ and k₂ of the two kinetic energies and zero for the cross term: no energy
passes on average exactly when the mean kinetic energies are equal, whatever the masses. -/
theorem no_transfer [IsCharP K 0] {m w k₁ k₂ cross : K} (first : m ≠ 0) (second : w ≠ 0)
    (total : m+w ≠ 0) (average : cross = 0) :
    4*m*w/(m+w)^2*(k₁-k₂) - 2*m*w*(m-w)/(m+w)^2*cross = 0 ↔ k₁ = k₂ := by
  subst average
  constructor <;> intro h <;> grind

variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]

/-- Heat that flows through a link with conductance g takes entropy from one body and
gives more to the other. The entropy made in a second is never negative. -/
theorem entropy_made {ta tb g : K} (left : 0 < ta) (right : 0 < tb) (link : 0 < g) :
    0 ≤ g*(ta-tb) * (1/tb - 1/ta) := by
  have two : 0 < 2*g := by grind
  have slope := entropy_slope (ta := ta) (tb := tb) (ca := 2*g) (cb := 2*g)
    (gap := ta-tb) (f := 0) left right two two (by grind) (by grind)
  have same : 2*g*(2*g)*(ta-tb)/(2*g+2*g) = g*(ta-tb) := by grind
  rw [same] at slope
  exact slope

end Temperature
end ThermoKit

/-! ## Heat by hand, single hits and magnets -/
namespace ThermoKit
variable {K : Type} [Field K]
namespace Temperature

/-- Heat in a head-on hit is exponential both ways, with the means p forward and q back. Their
difference is the mean heat and their product follows from the spread. Then a heat Q is less likely
backwards than forwards by the exponential of Q times this difference in 1/kT. -/
theorem backward_heat {a b s p q : K} (hot : a ≠ 0) (cold : b ≠ 0) (part : s ≠ 0) (first : p ≠ 0) (second : q ≠ 0)
    (mean : p-q = s*(a-b)) (spread : p*q = s*(a*b)) : 1/q - 1/p = 1/b - 1/a := by grind

/-- A tool at the temperature t brings a body at a closer by a part f of the difference. -/
theorem tool_gap {a t f : K} : (a+(t-a)*f) - t = (1-f)*(a-t) := by grind

variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]

/-- However long it is held, dry ice at t never cools a body below t. -/
theorem tool_limit {a t f : K} (above : t ≤ a) (part : f ≤ 1) : t ≤ a+(t-a)*f := by
  have left : 0 ≤ (1-f)*(a-t) := OrderedRing.mul_nonneg (by grind) (by grind)
  have same := tool_gap (a := a) (t := t) (f := f)
  grind

/-- With magnets the flow is g times the difference between the reciprocal temperatures x and y,
which may be negative. Entropy is still only made. -/
theorem entropy_made_by_spins {x y g : K} (link : 0 ≤ g) : 0 ≤ g*(y-x)*(y-x) := by
  have square := OrderedRing.sq_nonneg (a := y-x)
  have product := OrderedRing.mul_nonneg link square
  grind

end Temperature
end ThermoKit
