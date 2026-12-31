import ThermoKit.Core

/-! Exact algebraic reference for a finite heat-capacity wall. The
nonnegative shifted Taylor/squaring recurrence acts on rational matrices.
Floating-point approximation and empirical guards are separate from these
exact mathematical statements. -/
open Lean.Grind
namespace ThermoKit.FiniteCapacityPistonWall
abbrev Mat := Fin 6 → Fin 6 → Rat
def Nonnegative (a : Mat) : Prop := ∀ i j, 0 ≤ a i j
def one : Mat := fun i j => if i = j then 1 else 0
def mm (a b : Mat) : Mat := fun i j =>
  a i 0*b 0 j + a i 1*b 1 j + a i 2*b 2 j +
  a i 3*b 3 j + a i 4*b 4 j + a i 5*b 5 j
def add (a b : Mat) : Mat := fun i j => a i j + b i j
def scale (x : Rat) (a : Mat) : Mat := fun i j => x * a i j
theorem one_nonnegative : Nonnegative one := by
  intro i j
  unfold one
  split <;> decide
theorem mm_nonnegative {a b : Mat} (ha : Nonnegative a) (hb : Nonnegative b) :
    Nonnegative (mm a b) := by
  intro i j
  unfold mm
  apply Rat.add_nonneg
  · apply Rat.add_nonneg
    · apply Rat.add_nonneg
      · apply Rat.add_nonneg
        · exact Rat.add_nonneg (Rat.mul_nonneg (ha i 0) (hb 0 j))
            (Rat.mul_nonneg (ha i 1) (hb 1 j))
        · exact Rat.mul_nonneg (ha i 2) (hb 2 j)
      · exact Rat.mul_nonneg (ha i 3) (hb 3 j)
    · exact Rat.mul_nonneg (ha i 4) (hb 4 j)
  · exact Rat.mul_nonneg (ha i 5) (hb 5 j)
theorem add_nonnegative {a b : Mat} (ha : Nonnegative a) (hb : Nonnegative b) :
    Nonnegative (add a b) := fun i j => Rat.add_nonneg (ha i j) (hb i j)
theorem scale_nonnegative {a : Mat} {x : Rat} (ha : Nonnegative a) (hx : 0 ≤ x) :
    Nonnegative (scale x a) := fun i j => Rat.mul_nonneg hx (ha i j)

/-- Each coefficient is the next reciprocal integer, e.g. 1/k for the
Taylor recurrence. The recursion is bounded by the supplied list length. -/
def seriesStep (m : Mat) (p : Mat × Mat) (coefficient : Rat) : Mat × Mat :=
  let t := scale coefficient (mm p.1 m)
  (t, add p.2 t)
def series (m : Mat) (p : Mat × Mat) : List Rat → Mat × Mat
  | [] => p
  | c :: cs => series m (seriesStep m p c) cs
def taylor (m : Mat) (n : Nat) : Mat :=
  (series m (one, one) ((List.range n).map fun (j : Nat) => (1 : Rat)/((j+1 : Nat) : Rat))).2
def squareN (m : Mat) : Nat → Mat
  | 0 => m
  | n+1 => squareN (mm m m) n
theorem seriesStep_nonnegative {m : Mat} {p : Mat × Mat} {c : Rat}
    (hm : Nonnegative m) (hp : Nonnegative p.1 ∧ Nonnegative p.2) (hc : 0 ≤ c) :
    Nonnegative (seriesStep m p c).1 ∧ Nonnegative (seriesStep m p c).2 := by
  have ht := scale_nonnegative (mm_nonnegative hp.1 hm) hc
  exact ⟨ht, add_nonnegative hp.2 ht⟩
theorem series_nonnegative {m : Mat} {p : Mat × Mat} (hm : Nonnegative m)
    (hp : Nonnegative p.1 ∧ Nonnegative p.2) (cs : List Rat)
    (hc : ∀ c, c ∈ cs → 0 ≤ c) :
    Nonnegative (series m p cs).1 ∧ Nonnegative (series m p cs).2 := by
  induction cs generalizing p with
  | nil => exact hp
  | cons c cs ih =>
    exact ih (seriesStep_nonnegative hm hp (hc c (by simp))) (fun x hx => hc x (by simp [hx]))
theorem reciprocal_nonnegative (j : Nat) : 0 ≤ (1 : Rat)/((j+1 : Nat) : Rat) := by
  rw [Rat.div_def]
  exact Rat.mul_nonneg (by decide) (Rat.le_of_lt (Rat.inv_pos.mpr (Rat.natCast_pos.mpr (Nat.zero_lt_succ j))))
theorem taylor_nonnegative {m : Mat} (hm : Nonnegative m) (n : Nat) :
    Nonnegative (taylor m n) := by
  unfold taylor
  apply (series_nonnegative hm ⟨one_nonnegative, one_nonnegative⟩ _ ?_).2
  intro c hc
  rcases List.mem_map.mp hc with ⟨j, _, rfl⟩
  exact reciprocal_nonnegative j
theorem squareN_nonnegative {m : Mat} (hm : Nonnegative m) (n : Nat) :
    Nonnegative (squareN m n) := by
  induction n generalizing m with
  | zero => exact hm
  | succ n ih => exact ih (mm_nonnegative hm hm)
theorem taylor_base (m : Mat) : taylor m 0 = one := rfl
theorem seriesStep_accumulator (m : Mat) (p : Mat × Mat) (c : Rat) (i j : Fin 6) :
    (seriesStep m p c).2 i j = p.2 i j + (seriesStep m p c).1 i j := rfl

/- The exact normalized gas/wall system supplies average temperatures
and endpoint changes. These identities are conditional on the integrated
ODE, not a claim that a rounded matrix exponential exactly solves it. -/
variable {K : Type} [Field K]
theorem ledger (cg cw dg dw qg qb work : K)
    (gas : cg*dg = qg-work) (wall : cw*dw = qb-qg) :
    cg*dg+cw*dw = qb-work := by grind
theorem heat_pair (kg tg tw : K) : kg*(tw-tg)+kg*(tg-tw)=0 := by grind
theorem entropy_gas_wall [IsCharP K 0] (kg tg tw : K) (hg : tg ≠ 0) (hw : tw ≠ 0) :
    kg*(tw-tg)/tg - kg*(tw-tg)/tw = kg*(tw-tg)^2/(tg*tw) := by grind
theorem entropy_wall_bath [IsCharP K 0] (kb tw ta : K) (hw : tw ≠ 0) (ha : ta ≠ 0) :
    kb*(ta-tw)/tw - kb*(ta-tw)/ta = kb*(ta-tw)^2/(tw*ta) := by grind
theorem no_drive (cg cw : K) (hg : cg ≠ 0) (hw : cw ≠ 0) (dg dw : K)
    (gas : cg*dg=0) (wall : cw*dw=0) : dg=0 ∧ dw=0 := by grind
theorem isolated_redistribution (cg cw dg dw q : K)
    (gas : cg*dg=q) (wall : cw*dw= -q) : cg*dg+cw*dw=0 := by grind
theorem isolated_equilibrium (cg cw tg tw eq : K) (h : cg+cw ≠ 0)
    (energy : (cg+cw)*eq=cg*tg+cw*tw) : eq=(cg*tg+cw*tw)/(cg+cw) := by grind
theorem volume_work (nr a avg : K) (hz : a=0) : nr*a*avg=0 := by grind
end ThermoKit.FiniteCapacityPistonWall
