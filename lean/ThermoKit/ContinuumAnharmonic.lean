import ThermoKit.Core
open Lean.Grind
namespace ThermoKit.ContinuumAnharmonic
variable {K : Type} [Field K]
def potential (a b c y : K) := a*y^2+b*y^3+c*y^4
def paired (y l r : K) := y*(r-l)
def energyPair (e o l r : K) := (e-o)*l+(e+o)*r
def covPair (y e o u l r : K) := y*((e-u)*(r-l)+o*(l+r))
def sumPair (y l r : Nat → K) : Nat → K
  | 0 => 0
  | n+1 => sumPair y l r n+paired (y n) (l n) (r n)
theorem even_odd (a b c y : K) : potential a b c y-potential a b c (-y)=2*b*y^3 := by unfold potential; grind
theorem reversal (y l r : K) : paired y l r = -paired y r l := by unfold paired; grind
theorem energy_pair (e o l r : K) : energyPair e o l r=e*(l+r)+o*(r-l) := by unfold energyPair; grind
theorem covariance_pair (y e o u l r : K) : covPair y e o u l r=y*((e+o-u)*r-(e-o-u)*l) := by unfold covPair; grind
theorem sum_symmetry (y w : Nat → K) (n : Nat) : sumPair y w w n=0 := by induction n <;> simp [sumPair, paired, *] <;> grind
theorem sum_reverse (y l r : Nat → K) (n : Nat) : sumPair y l r n= -sumPair y r l n := by
  induction n with
  | zero => simp [sumPair]; grind
  | succ n ih => simp [sumPair,ih]; unfold paired; grind
theorem centered (v m z : K) : (v-m)^2*z=v^2*z-2*m*v*z+m^2*z := by grind
theorem normalize_covariance (z y u yu : K) (hz : z ≠ 0) : (yu-u*y/z)/z=yu/z-(u/z)*(y/z) := by grind
theorem square_decomposition (a b c y d : K) :
  potential (d^2*a) b c y = (d^2*a*y^2)+b*y^3+c*y^4 := by unfold potential; grind
section Ordered
variable [LE K] [LT K] [Std.LawfulOrderLT K] [Std.IsLinearOrder K] [OrderedRing K] [IsCharP K 0]
theorem paired_nonpositive (y l r : K) (hy : 0 ≤ y) (h : r ≤ l) : paired y l r ≤ 0 := by
  have h1 := OrderedRing.mul_nonneg hy (show 0 ≤ l-r by grind)
  unfold paired; grind
theorem quadratic_pair_identity (a c y : K) : (a*y^2+c*y^4)^2-4*a*c*y^6=(a*y^2-c*y^4)^2 := by grind
theorem tail_lower (e o d y2 : K) (h0 : y2 ≤ e) (h1 : 0 ≤ d) (h2 : o ≥ -(1-d)*e) : d*y2 ≤ e+o := by
  have h3 := OrderedRing.mul_nonneg h1 (show 0 ≤ e-y2 by grind)
  grind
theorem tail_two_signs (e o d y2 : K) (h0 : y2 ≤ e) (h1 : 0 ≤ d)
    (h2 : -(1-d)*e ≤ o) (h3 : o ≤ (1-d)*e) : d*y2 ≤ e+o ∧ d*y2 ≤ e-o := by
  constructor
  · exact tail_lower e o d y2 h0 h1 h2
  · have h := tail_lower e (-o) d y2 h0 h1 (by grind); grind
theorem positive_variance_term (x m w : K) (hw : 0 ≤ w) : 0 ≤ w*(x-m)^2 := by
  have sq : 0 ≤ (x-m)*(x-m) := by
    by_cases h : 0 ≤ x-m
    · exact OrderedRing.mul_nonneg h h
    · have h' : 0 ≤ -(x-m) := by grind
      have p := OrderedRing.mul_nonneg h' h'
      grind
  have p := OrderedRing.mul_nonneg hw sq
  grind
end Ordered
def tailStep (edge inverse : K) (k previous : K) := edge + k*inverse*previous
theorem tail_recurrence (edge inverse previous : K) : tailStep edge inverse 0 previous=edge := by unfold tailStep; grind
end ThermoKit.ContinuumAnharmonic
