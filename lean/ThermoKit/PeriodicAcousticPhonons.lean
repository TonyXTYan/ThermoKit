import ThermoKit.Core
open Lean.Grind
namespace ThermoKit.PeriodicAcousticPhonons
def axisMultiplicity (n j : Nat) : Nat :=
  if j=0 ∨ 2*j=n then 1 else 2
def axialTotal (n : Nat) : Nat := 1+2*(n/2)-(if n%2=0 then 1 else 0)
def group1 (n a : Nat) : Nat := axisMultiplicity n a
def group2 (n a b : Nat) : Nat := (if a=b then 1 else 2)*axisMultiplicity n a*axisMultiplicity n b
def group3 (n a b c : Nat) : Nat :=
  (if a=b ∧ b=c then 1 else if a=b ∨ b=c ∨ a=c then 3 else 6)*axisMultiplicity n a*axisMultiplicity n b*axisMultiplicity n c
def folded (n : Nat) : List Nat := List.range (n/2+1)
def count1 (n : Nat) : Nat := ((folded n).map (group1 n)).sum
def count2 (n : Nat) : Nat := ((folded n).flatMap fun a => ((folded n).filter (a≤·)).map (group2 n a)).sum
def count3 (n : Nat) : Nat := ((folded n).flatMap fun a => ((folded n).filter (a≤·)).flatMap fun b => ((folded n).filter (b≤·)).map (group3 n a b)).sum
theorem axis_zero (n : Nat) : axisMultiplicity n 0=1 := by simp [axisMultiplicity]
theorem axis_nyquist (j : Nat) : axisMultiplicity (2*j) j=1 := by simp [axisMultiplicity]
theorem axis_interior (n j : Nat) (a : 0<j) (b : 2*j<n) : axisMultiplicity n j=2 := by
  unfold axisMultiplicity; split <;> omega
theorem axial_count (n : Nat) (h : 2≤n) : axialTotal n=n := by unfold axialTotal; split <;> omega
theorem group2_distinct (n a b : Nat) (h : a≠b) : group2 n a b=2*axisMultiplicity n a*axisMultiplicity n b := by simp [group2,h]
theorem group3_all_same (n a : Nat) : group3 n a a a=axisMultiplicity n a*axisMultiplicity n a*axisMultiplicity n a := by simp [group3]
theorem group3_two_same (n a b : Nat) (h : a≠b) : group3 n a a b=3*axisMultiplicity n a*axisMultiplicity n a*axisMultiplicity n b := by simp [group3,h]
theorem group3_distinct (n a b c : Nat) (h1 : a≠b) (h2 : b≠c) (h3 : a≠c) : group3 n a b c=6*axisMultiplicity n a*axisMultiplicity n b*axisMultiplicity n c := by simp [group3,h1,h2,h3]
theorem unique_zero1 (n : Nat) : group1 n 0=1 := by simp [group1,axisMultiplicity]
theorem unique_zero2 (n : Nat) : group2 n 0 0=1 := by simp [group2,axisMultiplicity]
theorem unique_zero3 (n : Nat) : group3 n 0 0 0=1 := by simp [group3,axisMultiplicity]
theorem small_counts : count1 2=2 ∧ count2 3=9 ∧ count3 4=64 := by decide
theorem odd_counts : count1 7=7 ∧ count2 5=25 ∧ count3 5=125 := by decide
-- Exact recurrence for the weighted sorted-prefix degeneracy counts:
-- adding a new folded index of weight w yields 2 or 3 placement choices
-- for distinct previous indices, one for all-equal.
variable {K : Type} [Field K]
def append2 (s p w : K) := p+2*s*w+w^2
def append3 (s p r w : K) := r+3*p*w+3*s*w^2+w^3
theorem pair_count_identity (s w : K) : append2 s (s^2) w=(s+w)^2 := by unfold append2; grind
theorem triple_count_identity (s w : K) : append3 s (s^2) (s^3) w=(s+w)^3 := by unfold append3; grind
def thermalSum (f : Nat → K) : Nat → K
 | 0=>0
 | n+1=>thermalSum f n+f n
theorem thermal_sum_add (f g : Nat → K) (n : Nat) : thermalSum (fun i=>f i+g i) n=thermalSum f n+thermalSum g n := by
  induction n with
  | zero => simp [thermalSum]; grind
  | succ n ih => simp [thermalSum,ih]; grind
theorem zero_point_independent (f g : K) : (f+g)-g=f := by grind
end ThermoKit.PeriodicAcousticPhonons
