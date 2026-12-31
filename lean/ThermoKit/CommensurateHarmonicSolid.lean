import ThermoKit.Core

/-! Exact Nat coefficient recurrence for finite harmonic excitation shells.
No transcendental, IEEE, or physical continuum claims. -/
open Lean.Grind
namespace ThermoKit.CommensurateHarmonic
/-- New mode: all old-shell contributions, stepping down by its weight.
A zero weight is outside physical input; this total definition uses the
base contribution in that case. The positive-weight recursion terminates in q. -/
def addMode (prev : Nat → Nat) (w q : Nat) : Nat :=
  if _h : 0 < w ∧ w ≤ q then prev q + addMode prev w (q-w) else prev q
termination_by q
decreasing_by omega

def shellCount : List Nat → Nat → Nat
  | [], q => if q=0 then 1 else 0
  | w::ws, q => addMode (shellCount ws) w q

theorem add_mode_recurrence (prev : Nat → Nat) (w q : Nat) (hw : 0<w) (hq : w≤q) :
    addMode prev w q=prev q+addMode prev w (q-w) := by
  rw [addMode]; simp [hw,hq]
theorem add_mode_below (prev : Nat → Nat) (w q : Nat) (h : q<w) :
    addMode prev w q=prev q := by rw [addMode]; simp [show ¬w≤q by omega]
theorem add_mode_ground (prev : Nat → Nat) (w : Nat) :
    addMode prev w 0=prev 0 := by rw [addMode]; simp; omega
theorem shell_ground (ws : List Nat) : shellCount ws 0=1 := by
  induction ws with
  | nil => simp [shellCount]
  | cons w ws ih => rw [shellCount,add_mode_ground,ih]
theorem shell_empty_excited (q : Nat) (h : 0<q) : shellCount [] q=0 := by
  simp [shellCount,show q≠0 by omega]
theorem shell_recurrence (w q : Nat) (ws : List Nat) (hw : 0<w) (hq : w≤q) :
    shellCount (w::ws) q=shellCount ws q+shellCount (w::ws) (q-w) := by
  simp only [shellCount]; exact add_mode_recurrence _ _ _ hw hq
theorem shell_below_weight (w q : Nat) (ws : List Nat) (h : q<w) :
    shellCount (w::ws) q=shellCount ws q := by simp only [shellCount]; exact add_mode_below _ _ _ h

/-- Independent enumerated occupations of one mode, with exact counts of
the omitted modes. Occupation n corresponds to remaining excitation q−nw. -/
def marginal (prev : Nat → Nat) (w q : Nat) : List Nat :=
  if _h : 0 < w ∧ w ≤ q then prev q :: marginal prev w (q-w) else [prev q]
termination_by q
decreasing_by omega

theorem marginal_sum (prev : Nat → Nat) (w q : Nat) :
    (marginal prev w q).sum=addMode prev w q := by
  rw [marginal,addMode]
  split
  · rename_i h
    simp [marginal_sum prev w (q-w)]
  · rename_i h
    simp
termination_by q
decreasing_by omega

theorem shell_marginal_normalization (w q : Nat) (ws : List Nat) :
    (marginal (shellCount ws) w q).sum=shellCount (w::ws) q := by
  exact marginal_sum _ _ _

/-- Finite weighted occupation moment, exact numerator without normalization. -/
def moment (p : Nat) : List Nat → Nat → Nat
  | [], _ => 0
  | n::ns, i => i^p*n+moment p ns (i+1)
theorem moment_zero (xs : List Nat) (i : Nat) : moment 0 xs i=xs.sum := by
  induction xs generalizing i with
  | nil => simp [moment]
  | cons n ns ih => simp [moment,ih]
theorem occupation_zero_normalization (w q : Nat) (ws : List Nat) :
    moment 0 (marginal (shellCount ws) w q) 0=shellCount (w::ws) q := by
  rw [moment_zero,shell_marginal_normalization]

/-- Check an exact occupation vector's total excitation. -/
def excitation : List (Nat × Nat) → Nat
  | [] => 0
  | (w,n)::xs => w*n+excitation xs
theorem excitation_append (xs ys : List (Nat × Nat)) :
    excitation (xs++ys)=excitation xs+excitation ys := by
  induction xs with
  | nil => simp [excitation]
  | cons h xs ih => rcases h with ⟨w,n⟩; simp [excitation,ih,Nat.add_assoc]
theorem exact_exchange (a b q : Nat) (h : a+b=q) : a=q-b := by omega

#eval shellCount [1,2,3] 4
#eval shellCount [2,4] 3
#eval marginal (shellCount [2,3]) 1 4
#eval moment 1 (marginal (shellCount [2,3]) 1 4) 0

section Field
variable {K : Type} [Field K]
/-- Conditional geometric partition finite-prefix identity (exact algebra). -/
def geom : K → Nat → K
  | _,0 => 1
  | r,n+1 => 1+r*geom r n
theorem geometric_finite (r : K) (n : Nat) :
    (1-r)*geom r n=1-r^(n+1) := by
  induction n with
  | zero => simp [geom]; grind
  | succ n ih =>
    simp only [geom,Nat.add_assoc,Semiring.pow_succ] at *
    grind
theorem independent_partition (za zb : K) (ha : za≠0) (hb : zb≠0) :
    1/(za*zb)=(1/za)*(1/zb) := by grind
end Field
end ThermoKit.CommensurateHarmonic
