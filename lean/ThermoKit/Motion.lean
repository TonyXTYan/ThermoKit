import ThermoKit.Core

/-!
# Statistics over time in the mixing lab

The algebra behind the plots of fluctuations, collisions, diffusion and returns.
Chances, mean speeds and powers enter as plain symbols or through the relation
that defines them. Here f is half the mean speed along the box, so that f over a
width is the rate at which one particle leaves it.
-/

open Lean.Grind
attribute [local instance] Semiring.natCast
namespace ThermoKit
variable {K : Type} [Field K]

namespace Mixing

/-- Each particle is on the left with chance x, whatever the others do. Adding one
changes the mean number there by x and the mean square by 2mx + x. From an empty
box the variance of n particles is then nx(1−x). -/
theorem count_variance (x : K) (m s : Nat → K) (m0 : m 0 = 0) (s0 : s 0 = 0)
    (mean : ∀ n, m (n+1) = m n + x) (square : ∀ n, s (n+1) = s n + 2*m n*x + x) (n : Nat) :
    m n = (n : K)*x ∧ s n - (m n)^2 = (n : K)*(x*(1-x)) := by
  induction n with
  | zero => rw [m0, s0, Semiring.natCast_zero]; constructor <;> grind
  | succ n ih =>
    obtain ⟨first, second⟩ := ih
    rw [mean, square, Semiring.natCast_succ]
    constructor <;> grind

/-- The pressure of hard discs, Z = 1+2ηg, gives the density g at contact that
sets Enskog's collision rate. -/
theorem disc_contact [IsCharP K 0] (e : K) (free : 1-e ≠ 0) :
    1 + 2*e*((1-7*e/16)/(1-e)^2) = (1+e^2/8)/(1-e)^2 := by grind

/-- The same for hard spheres, where Z = 1+4ηg. -/
theorem sphere_contact [IsCharP K 0] (e : K) (free : 1-e ≠ 0) :
    1 + 4*e*((1-e/2)/(1-e)^3) = (1+e+e^2-e^3)/(1-e)^3 := by grind

/-- A particle from v, at last anywhere between two walls a unit apart with mean
place 1/2 and mean square 1/3, is at a mean square distance (v−1/2)²+1/12. -/
theorem wall_limit [IsCharP K 0] (v mean square : K) (centre : mean = 1/2) (even : square = 1/3) :
    square - 2*v*mean + v^2 = (v-1/2)^2 + 1/12 := by grind

/-- Averaged over an even start as well, that is 1/6. Between walls half a box
width apart it is 1/24 of the width squared. -/
theorem even_limit [IsCharP K 0] (mean square : K) (centre : mean = 1/2) (even : square = 1/3) :
    (square - 2*mean*mean + square) = 1/6 ∧
    (1/2)^2*(square - 2*mean*mean + square) = 1/24 := by grind

/-- Two gases at equal density, n x particles of one on the left and n(1−x) of the
other on the right, with half mean speeds f and g. Each offers n crossings per unit
of speed, so the two speeds count equally at any x. -/
theorem species_rate (n x f g : K) (left : x ≠ 0) (right : 1-x ≠ 0) :
    n*x*(f/x) + n*(1-x)*(g/(1-x)) = n*(f+g) := by grind

/-- All n particles are on the left with chance x·p, where p is that of n−1. They
leave at the rate n f/x, so the mean time between returns is 1/(n f p). -/
theorem vacuum_return (n x f p : K) (left : x ≠ 0) :
    1/((x*p)*(n*(f/x))) = 1/(n*f*p) := by grind

/-- One more particle makes the wait longer by the factor n/((n+1)x). -/
theorem longer_wait (n x f p : K) (size : n ≠ 0) (more : n+1 ≠ 0) (left : x ≠ 0)
    (speed : f ≠ 0) (chance : p ≠ 0) :
    1/((n+1)*f*(x*p)) = 1/(n*f*p) * (n/((n+1)*x)) := by grind

/-- One gas. Successive binomial chances q of k and p of k+1 on the left obey
p(k+1)(1−x) = q(n−k)x. Crossings between the two numbers are then as frequent in
both directions, whatever the speed. -/
theorem crossing_balance (n k x f p q : K) (left : x ≠ 0) (right : 1-x ≠ 0)
    (binomial : p*(k+1)*(1-x) = q*(n-k)*x) :
    p*((k+1)*(f/x)) = q*((n-k)*(f/(1-x))) := by grind

/-- At the starting number n x the gas leaves equally often both ways, 2 n f in all. -/
theorem same_rate [IsCharP K 0] (n x f : K) (left : x ≠ 0) (right : 1-x ≠ 0) :
    n*x*(f/x) + (n-n*x)*(f/(1-x)) = 2*n*f := by grind

end Mixing
end ThermoKit
