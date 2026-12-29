import ThermoKit.Core

/-!
# Finite statistical experiments
The entropy and Gibbs laws enter as hypotheses. These identities concern
the exact probabilities, before evaluation with floating point numbers.
-/

open Lean.Grind
namespace ThermoKit
variable {K : Type} [Field K]

namespace Feedback

/-- A noisy readout reports an excited system as excited with probability
1−e and a ground state as excited with probability e. Swapping the levels
on an excited report gives the following mean work, positive outwards. -/
theorem swap_work (gap p e : K) :
    gap * (p * (1-e) - (1-p) * e) = gap * (p-e) := by grind

/-- For each report, a permutation preserves the posterior entropy s.
Given the Gibbs expressions for the mean relative entropies before and
after feedback, the drop is precisely the reduced extracted work. The
initial divergence equals the information for a thermal preparation. -/
theorem work_balance (x p q s logZ info residual : K)
    (before : info = x*p + logZ - s) (after : residual = x*q + logZ - s) :
    info = x*(p-q) + residual := by grind

end Feedback

namespace Bosons

/-- The Boltzmann weight per state w is constant on an energy shell with
g states. Selecting the c states with a given occupation cancels w. -/
theorem shell_conditioning (c g w : K) (states : g ≠ 0) (weight : w ≠ 0) :
    c*w / (g*w) = c/g := by grind

/-- Mixing two groups of energy shells. The total variance has both the
mean of the within-group variances and a between-group contribution. -/
theorem total_variance (p a b v u : K) :
    let m := p*a + (1-p)*b
    p*(v+a^2) + (1-p)*(u+b^2) - m^2 =
      p*v + (1-p)*u + p*(1-p)*(a-b)^2 := by
  dsimp
  grind

end Bosons
end ThermoKit
