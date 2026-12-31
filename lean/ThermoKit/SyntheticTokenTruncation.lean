import ThermoKit.CanonicalThermodynamics
/-! Finite exact ranking and minimum-prefix algorithm on integer weights.
Conditional normalisation/log identity under explicit hypotheses, not
floating logsumexp/threshold or statistical RNG accuracy. -/
open Lean.Grind
namespace ThermoKit.SyntheticTokenTruncation
abbrev Token := Int × Nat
def before (a b : Token) : Bool :=
  decide (a.1 > b.1 ∨ a.1 = b.1 ∧ a.2 ≤ b.2)
def insert (a : Token) : List Token → List Token
  | [] => [a]
  | b::bs => if before a b then a::b::bs else b::insert a bs
def rank : List Token → List Token
  | [] => []
  | a::as => insert a (rank as)
theorem insert_length (a : Token) (as : List Token) :
    (insert a as).length = as.length+1 := by
  induction as with
  | nil => simp [insert]
  | cons b bs ih => simp [insert]; split <;> simp [ih] <;> omega
theorem rank_length (as : List Token) : (rank as).length = as.length := by
  induction as with
  | nil => simp [rank]
  | cons a as ih => simp [rank, insert_length, ih]
theorem insert_membership (a b : Token) (as : List Token) :
    b ∈ insert a as ↔ b=a ∨ b∈as := by
  induction as with
  | nil => simp [insert]
  | cons c cs ih =>
    simp only [insert]
    split <;> simp [ih] <;> grind
theorem rank_membership (a : Token) (as : List Token) :
    a ∈ rank as ↔ a ∈ as := by
  induction as with
  | nil => simp [rank]
  | cons b bs ih => simp [rank,insert_membership,ih]
theorem ties_index (a b : Token) (h : a.1=b.1) :
    before a b = true ↔ a.2 ≤ b.2 := by simp [before,h]
theorem score_priority (a b : Token) (h : a.1>b.1) :
    before a b = true := by simp [before,h]
theorem before_trans (a b c : Token) (hab : before a b=true) (hbc : before b c=true) :
    before a c=true := by
  simp [before] at *
  omega
theorem before_total (a b : Token) (h : before a b=false) :
    before b a=true := by
  simp [before] at *
  omega
theorem insert_sorted (a : Token) (as : List Token)
    (h : as.Pairwise (fun b c => before b c=true)) :
    (insert a as).Pairwise (fun b c => before b c=true) := by
  induction as with
  | nil => simp [insert]
  | cons b bs ih =>
    rw [List.pairwise_cons] at h
    simp only [insert]
    split
    next hab =>
      rw [List.pairwise_cons]
      constructor
      · intro c hc
        simp only [List.mem_cons] at hc
        rcases hc with rfl | hc
        · exact hab
        · exact before_trans a b c hab (h.1 c hc)
      · exact List.pairwise_cons.mpr h
    next hab =>
      rw [List.pairwise_cons]
      constructor
      · intro c hc
        rw [insert_membership] at hc
        rcases hc with rfl | hc
        · exact before_total _ _ (Bool.eq_false_iff.mpr hab)
        · exact h.1 c hc
      · exact ih h.2
theorem rank_sorted (as : List Token) : (rank as).Pairwise (fun a b => before a b=true) := by
  induction as with
  | nil => simp [rank]
  | cons a as ih => exact insert_sorted a (rank as) ih
def topK (as : List Token) (k : Nat) := (rank as).take k
theorem topK_length (as : List Token) (k : Nat) (h : k ≤ as.length) :
    (topK as k).length = k := by simp [topK,rank_length,Nat.min_eq_left h]
def mass : List Nat → Nat
  | [] => 0
  | a::as => a+mass as
/-- Smallest positive prefix attaining an integer target. -/
def select (target : Nat) : List Nat → Option Nat
  | [] => none
  | w::ws => if target ≤ w then some 1
             else (select (target-w) ws).map Nat.succ
theorem select_bound (w : List Nat) (target k : Nat)
    (h : select target w = some k) : 0 < k ∧ k ≤ w.length := by
  induction w generalizing target k with
  | nil => simp [select] at h
  | cons a w ih =>
    simp only [select] at h
    split at h
    next => injection h with hk; subst k; simp
    next hgt =>
      cases hs : select (target-a) w with
      | none => simp [hs] at h
      | some j =>
        simp [hs] at h
        subst k
        have hb := ih (target-a) j hs
        simp; omega
theorem select_attains (w : List Nat) (target k : Nat)
    (h : select target w = some k) : target ≤ mass (w.take k) := by
  induction w generalizing target k with
  | nil => simp [select] at h
  | cons a w ih =>
    simp only [select] at h
    split at h
    next hle => injection h with hk; subst k; simp [mass]; omega
    next hgt =>
      cases hs : select (target-a) w with
      | none => simp [hs] at h
      | some j =>
        simp [hs] at h
        subst k
        have hb := ih (target-a) j hs
        simp [mass]; omega
theorem select_previous (w : List Nat) (target k : Nat) (ht : target>0)
    (h : select target w = some k) : mass (w.take (k-1)) < target := by
  induction w generalizing target k with
  | nil => simp [select] at h
  | cons a w ih =>
    simp only [select] at h
    split at h
    next hle => injection h with hk; subst k; simp [mass]; omega
    next hgt =>
      cases hs : select (target-a) w with
      | none => simp [hs] at h
      | some j =>
        simp [hs] at h
        subst k
        have hpos : target-a>0 := by omega
        have hb := ih (target-a) j hpos hs
        have hj := select_bound w (target-a) j hs
        cases j with
        | zero => omega
        | succ j => simp [mass] at *; omega
theorem selected_exists (w : List Nat) (target : Nat) (h : 0<target)
    (hm : target≤mass w) : ∃ k, select target w = some k := by
  induction w generalizing target with
  | nil => simp [mass] at hm; omega
  | cons a w ih =>
    simp only [select]
    split
    next => exact ⟨1,rfl⟩
    next hgt =>
      have hpos : 0<target-a := by omega
      have hmass : target-a≤mass w := by simp [mass] at hm; omega
      obtain ⟨k,hk⟩ := ih (target-a) hpos hmass
      exact ⟨k+1,by simp [hk]⟩


open ThermoKit.CanonicalThermodynamics
theorem conditional_normalised (w p : List Rat) (h : normalise w = some p) :
    weightSum p = 1 := normalise_sum w p h
variable {K : Type} [Field K] [IsCharP K 0]
theorem conditional_ratio (w kept total : K)
    (hw : w≠0) (hk : kept≠0) (ht : total≠0) :
    (w/kept)/(w/total)=total/kept := by grind
theorem conditional_log_gap (q : List Rat) (logRatio : Rat)
    (hq : weightSum q=1) :
    weightSum (q.map (fun a => logRatio*a)) = logRatio := by
  rw [weightSum_scale,hq]
  grind
end ThermoKit.SyntheticTokenTruncation
