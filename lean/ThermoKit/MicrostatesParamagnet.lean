import ThermoKit.CanonicalThermodynamics

/-! Exact finite graph and spin-bath algorithms. The runtime graph uses a
bounded breadth-first worklist; the finite expansion below certifies paths
by length, independently of floating probability propagation. Rational spin
transition parameters stand for supplied probabilities and relaxation factors,
not a proof of host transcendental rounding. -/
open Lean.Grind
namespace ThermoKit.MicrostatesParamagnet

def reachableStep (edge : Nat → Nat → Bool) (vertices seen : List Nat) : List Nat :=
  seen ++ vertices.filter (fun v => seen.any (fun u => edge u v))

def reachableWithin (edge : Nat → Nat → Bool) (vertices seen : List Nat) : Nat → List Nat
  | 0 => seen
  | k+1 => reachableStep edge vertices (reachableWithin edge vertices seen k)

theorem reachable_zero (edge : Nat → Nat → Bool) (vs seen : List Nat) :
    reachableWithin edge vs seen 0 = seen := rfl

theorem step_monotone (edge : Nat → Nat → Bool) (vs seen : List Nat) {v : Nat}
    (h : v ∈ seen) : v ∈ reachableStep edge vs seen := by
  simp [reachableStep, h]

theorem reach_preserves (edge : Nat → Nat → Bool) (vs seen : List Nat) (k : Nat) {v : Nat}
    (h : v ∈ seen) : v ∈ reachableWithin edge vs seen k := by
  induction k with
  | zero => exact h
  | succ k ih => exact step_monotone edge vs _ ih

theorem reach_next (edge : Nat → Nat → Bool) (vs seen : List Nat) (k : Nat) {u v : Nat}
    (hu : u ∈ reachableWithin edge vs seen k) (hv : v ∈ vs) (he : edge u v = true) :
    v ∈ reachableWithin edge vs seen (k+1) := by
  simp [reachableWithin, reachableStep, hv]
  exact Or.inr ⟨u, hu, he⟩

theorem step_sound (edge : Nat → Nat → Bool) (vs seen : List Nat) {v : Nat}
    (h : v ∈ reachableStep edge vs seen) :
    v ∈ seen ∨ (v ∈ vs ∧ ∃ u ∈ seen, edge u v = true) := by
  simpa [reachableStep] using h

def ticketSelect : List Nat → Nat → Option Nat
  | [], _ => none
  | w :: ws, t => if t < w then some 0 else (ticketSelect ws (t-w)).map Nat.succ

def countWeight : List Nat → Nat
  | [] => 0
  | w :: ws => w + countWeight ws

theorem ticket_exists (ws : List Nat) (t : Nat) (h : t < countWeight ws) :
    (ticketSelect ws t).isSome = true := by
  induction ws generalizing t with
  | nil => simp [countWeight] at h
  | cons w ws ih =>
    simp only [ticketSelect]
    split
    next => rfl
    next hn =>
      have h' : t-w < countWeight ws := by simp [countWeight] at h; omega
      have := ih (t-w) h'
      cases he : ticketSelect ws (t-w) <;> simp_all

theorem ticket_outside (ws : List Nat) (t : Nat) (h : countWeight ws ≤ t) :
    ticketSelect ws t = none := by
  induction ws generalizing t with
  | nil => rfl
  | cons w ws ih =>
    simp only [ticketSelect]
    split
    next hh => simp [countWeight] at h; omega
    next =>
      have h' : countWeight ws ≤ t-w := by simp [countWeight] at h; omega
      simp [ih (t-w) h']

theorem ticket_index_bound (ws : List Nat) (t i : Nat)
    (h : ticketSelect ws t = some i) : i < ws.length := by
  induction ws generalizing t i with
  | nil => simp [ticketSelect] at h
  | cons w ws ih =>
    simp only [ticketSelect] at h
    split at h
    next => injection h with hi; subst i; simp
    next =>
      cases he : ticketSelect ws (t-w) with
      | none => simp [he] at h
      | some j =>
        simp [he] at h
        subst i
        have := ih (t-w) j he
        simp; omega

def transition (p a : Rat) : Rat × Rat × Rat × Rat :=
  (1-a*p,a*p,a*(1-p),1-a*(1-p))

theorem transition_rows (p a : Rat) :
    (transition p a).1+(transition p a).2.1=1 ∧
    (transition p a).2.2.1+(transition p a).2.2.2=1 := by
  simp [transition] <;> grind

theorem detailed_balance (p a : Rat) :
    (1-p)*(transition p a).2.1 = p*(transition p a).2.2.1 := by
  simp [transition] <;> grind

def advance (p a q : Rat) : Rat := q+a*(p-q)

theorem transition_advance (p a q : Rat) :
    (1-q)*(transition p a).2.1+q*(transition p a).2.2.2=advance p a q := by
  simp [transition, advance] <;> grind

theorem stationary (p a : Rat) : advance p a p = p := by simp [advance] <;> grind

theorem isolated (p q : Rat) : advance p 0 q = q := by simp [advance] <;> grind

theorem complete_relaxation (p q : Rat) : advance p 1 q = p := by
  simp [advance] <;> grind

theorem contraction (p a q : Rat) :
    advance p a q-p = (1-a)*(q-p) := by
  simp [advance] <;> grind

theorem composition (p a b q : Rat) :
    advance p b (advance p a q)=advance p (a+b-a*b) q := by
  simp [advance] <;> grind

theorem transition_nonnegative (p a : Rat) (hp : 0 ≤ p) (hp1 : p ≤ 1)
    (ha : 0 ≤ a) (ha1 : a ≤ 1) :
    0 ≤ (transition p a).1 ∧ 0 ≤ (transition p a).2.1 ∧
    0 ≤ (transition p a).2.2.1 ∧ 0 ≤ (transition p a).2.2.2 := by
  have hp' : 0 ≤ 1-p := by grind
  have hb : 1-p ≤ 1 := by grind
  have h1 := Rat.mul_nonneg ha hp
  have h2 := Rat.mul_nonneg ha hp'
  have h3 := Rat.mul_le_mul_of_nonneg_left hp1 ha
  have h4 := Rat.mul_le_mul_of_nonneg_left hb ha
  simp [transition] <;> grind

theorem advance_bounds (p a q : Rat) (hp : 0 ≤ p) (hp1 : p ≤ 1)
    (ha : 0 ≤ a) (ha1 : a ≤ 1) (hq : 0 ≤ q) (hq1 : q ≤ 1) :
    0 ≤ advance p a q ∧ advance p a q ≤ 1 := by
  have hr : 0 ≤ 1-a := by grind
  have h1 := Rat.mul_nonneg ha hp
  have h2 := Rat.mul_nonneg hr hq
  have h3 := Rat.mul_le_mul_of_nonneg_left hp1 ha
  have h4 := Rat.mul_le_mul_of_nonneg_left hq1 hr
  simp [advance] <;> grind

def energy (h m n : Rat) : Rat := -h*m*n
def workOn (h0 h1 m n : Rat) : Rat := -(h1-h0)*m*n
def heatIn (h m0 m1 n : Rat) : Rat := -h*(m1-m0)*n

theorem quench_ledger (h0 h1 m n : Rat) :
    energy h1 m n-energy h0 m n=workOn h0 h1 m n := by
  simp [energy,workOn] <;> grind

theorem heat_ledger (h m0 m1 n : Rat) :
    energy h m1 n-energy h m0 n=heatIn h m0 m1 n := by
  simp [energy,heatIn] <;> grind

theorem full_ledger (h0 h1 m0 m1 n : Rat) :
    energy h1 m1 n-energy h0 m0 n=workOn h0 h1 m0 n+heatIn h1 m0 m1 n := by
  simp [energy,workOn,heatIn] <;> grind

theorem quench_example (h : Rat) :
    workOn h (-h) (3/5) 1 = (6/5)*h ∧ heatIn (-h) (3/5) (-3/5) 1= -(6/5)*h := by
  simp [workOn,heatIn] <;> grind

end ThermoKit.MicrostatesParamagnet
