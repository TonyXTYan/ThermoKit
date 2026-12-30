import ThermoKit.Core
/-! Exact isolated contact and drift; no floating-point or coupled-impact solver theorem. -/
open Lean.Grind
namespace ThermoKit.Molecular
variable {K : Type} [Field K] [IsCharP K 0]
def impulse (ma mb relative : K) : K := -2 * relative / (1/ma + 1/mb)
def update (ma mb u v : K) : K × K :=
  let j := impulse ma mb (u-v)
  (u+j/ma,v-j/mb)
def momentum (ma mb u v : K) : K := ma*u+mb*v
def energy (ma mb u v : K) : K := (ma*u^2+mb*v^2)/2
theorem inverseMass_nonzero (ma mb : K) (ha : ma ≠ 0) (hb : mb ≠ 0) (hs : ma+mb ≠ 0) :
    1/ma+1/mb ≠ 0 := by grind
theorem impulse_identity (ma mb relative : K) (h : 1/ma+1/mb ≠ 0) :
    impulse ma mb relative * (1/ma+1/mb) = -2*relative := by
  unfold impulse
  grind
theorem momentum_preserved (ma mb u v : K) (ha : ma ≠ 0) (hb : mb ≠ 0) :
    let (u',v') := update ma mb u v
    momentum ma mb u' v' = momentum ma mb u v := by
  dsimp [update,momentum]
  grind
theorem relative_reversed (ma mb u v : K) (ha : ma ≠ 0) (hb : mb ≠ 0) (hs : ma+mb ≠ 0) :
    let (u',v') := update ma mb u v
    u'-v' = -(u-v) := by
  have h := impulse_identity ma mb (u-v) (inverseMass_nonzero ma mb ha hb hs)
  dsimp [update]
  grind
theorem energy_preserved (ma mb u v : K) (ha : ma ≠ 0) (hb : mb ≠ 0) (hs : ma+mb ≠ 0) :
    let (u',v') := update ma mb u v
    energy ma mb u' v' = energy ma mb u v := by
  let j := impulse ma mb (u-v)
  have hj : j*(1/ma+1/mb) = -2*(u-v) := impulse_identity ma mb (u-v) (inverseMass_nonzero ma mb ha hb hs)
  have hj2 : j*j*(1/ma+1/mb) = -2*j*(u-v) := by grind
  change energy ma mb (u+j/ma) (v-j/mb) = energy ma mb u v
  unfold energy
  grind
theorem impulse_share (ma mb u v : K) (ha : ma ≠ 0) (hb : mb ≠ 0) (hs : ma+mb ≠ 0) :
    impulse ma mb (u-v)/ma = -2*(u-v)*(mb/(ma+mb)) ∧
    -impulse ma mb (u-v)/mb = 2*(u-v)*(ma/(ma+mb)) := by
  have h := inverseMass_nonzero ma mb ha hb hs
  unfold impulse
  grind
abbrev Vec (K : Type) := K × K
def dot (a b : Vec K) : K := a.1*b.1 + a.2*b.2
def add (a b : Vec K) : Vec K := (a.1+b.1,a.2+b.2)
def sub (a b : Vec K) : Vec K := (a.1-b.1,a.2-b.2)
def scale (s : K) (v : Vec K) : Vec K := (s*v.1,s*v.2)
def collide (ma mb : K) (u v n : Vec K) : Vec K × Vec K :=
  let j := impulse ma mb (dot (sub u v) n)
  (add u (scale (j/ma) n),sub v (scale (j/mb) n))
def tangent (n : Vec K) : Vec K := (-n.2,n.1)
def kinetic (m : K) (v : Vec K) : K := m*dot v v/2
theorem vector_momentum (ma mb : K) (u v n : Vec K) (ha : ma ≠ 0) (hb : mb ≠ 0) :
    let (u',v') := collide ma mb u v n
    add (scale ma u') (scale mb v') = add (scale ma u) (scale mb v) := by
  simp only [collide, add, sub, scale]
  apply Prod.ext <;> grind
omit [IsCharP K 0] in
theorem tangent_unchanged (ma mb : K) (u v n : Vec K) :
    let (u',v') := collide ma mb u v n
    dot u' (tangent n) = dot u (tangent n) ∧
    dot v' (tangent n) = dot v (tangent n) := by
  simp only [collide,add,sub,scale,dot,tangent]
  grind
theorem normal_reversed (ma mb : K) (u v n : Vec K)
    (ha : ma ≠ 0) (hb : mb ≠ 0) (hs : ma+mb ≠ 0) (hn : dot n n=1) :
    let (u',v') := collide ma mb u v n
    dot (sub u' v') n = -dot (sub u v) n := by
  have h := impulse_identity ma mb (dot (sub u v) n) (inverseMass_nonzero ma mb ha hb hs)
  simp only [collide,add,sub,scale,dot] at *
  grind
theorem vector_energy (ma mb : K) (u v n : Vec K)
    (ha : ma ≠ 0) (hb : mb ≠ 0) (hs : ma+mb ≠ 0) (hn : dot n n=1) :
    let (u',v') := collide ma mb u v n
    kinetic ma u'+kinetic mb v' = kinetic ma u+kinetic mb v := by
  let rel := dot (sub u v) n
  let j := impulse ma mb rel
  have h : j*(1/ma+1/mb) = -2*rel := impulse_identity ma mb rel (inverseMass_nonzero ma mb ha hb hs)
  have h2 : j*j*(1/ma+1/mb) = -2*j*rel := by grind
  change kinetic ma (add u (scale (j/ma) n))+kinetic mb (sub v (scale (j/mb) n)) = _
  simp only [kinetic,add,sub,scale,dot] at *
  dsimp [rel,sub,dot] at h2
  grind
def reflect (v n : Vec K) : Vec K := sub v (scale (2*dot v n) n)
theorem wall_energy (m : K) (v n : Vec K) (hn : dot n n=1) :
    kinetic m (reflect v n) = kinetic m v := by
  simp only [kinetic,reflect,sub,scale,dot] at *
  grind
theorem wall_normal_reversed (v n : Vec K) (hn : dot n n=1) :
    dot (reflect v n) n = -dot v n := by
  simp only [reflect,sub,scale,dot] at *
  grind
omit [IsCharP K 0] in
theorem partition_transverse (ma mb : K) (u : Vec K) (v : K) (sign : K) :
    (collide ma mb u (v,0) (sign,0)).1.2 = u.2 ∧
    (collide ma mb u (v,0) (sign,0)).2.2 = 0 := by
  simp only [collide,add,sub,scale]
  grind
def drift (x v : Vec K) (t : K) : Vec K := add x (scale t v)
omit [IsCharP K 0] in
theorem drift_split (x v : Vec K) (s t : K) :
    drift (drift x v s) v t = drift x v (s+t) := by
  simp only [drift,add,scale]
  apply Prod.ext <;> grind
omit [IsCharP K 0] in
theorem swept_distance_quadratic (x v : Vec K) (t r : K) :
    dot (drift x v t) (drift x v t)-r^2 =
      dot v v*t^2 + 2*dot x v*t + dot x x-r^2 := by
  simp only [drift,add,scale,dot]
  grind
theorem plane_impact_time (gap closing : K) (hn : closing ≠ 0) :
    gap-closing*(gap/closing)=0 := by grind
omit [IsCharP K 0] in
theorem impulse_ledger (m : K) (old new : Vec K) :
    add (scale m old) (scale m (sub new old)) = scale m new := by
  simp only [add,sub,scale]
  apply Prod.ext <;> grind
/-- Exact nonempty-list minimum time. Independent of runtime float sorting. -/
def earliest (a : Rat) : List Rat → Rat
  | [] => a
  | b::bs => if a ≤ b then earliest a bs else earliest b bs
theorem earliest_le_input (a : Rat) (xs : List Rat) : earliest a xs ≤ a := by
  induction xs generalizing a with
  | nil => exact Rat.le_refl
  | cons b xs ih =>
    simp only [earliest]
    split
    · exact ih a
    · have h : b ≤ a := by grind
      exact Rat.le_trans (ih b) h
theorem earliest_le_every (a : Rat) (xs : List Rat) (b : Rat) (hb : b ∈ xs) :
    earliest a xs ≤ b := by
  induction xs generalizing a with
  | nil => simp at hb
  | cons c xs ih =>
    simp only [List.mem_cons] at hb
    simp only [earliest]
    split
    · cases hb with
      | inl h => subst b; exact Rat.le_trans (earliest_le_input a xs) (by assumption)
      | inr h => exact ih a h
    · cases hb with
      | inl h => subst b; exact earliest_le_input c xs
      | inr h => exact ih c h
theorem earliest_member (a : Rat) (xs : List Rat) : earliest a xs ∈ a::xs := by
  induction xs generalizing a with
  | nil => simp [earliest]
  | cons b xs ih =>
    simp only [earliest]
    split
    · have h := ih a
      simp only [List.mem_cons] at *
      grind
    · have h := ih b
      simp only [List.mem_cons] at *
      grind
/-- At most one isolated impulse per unit of event fuel. -/
def boundedImpulses : Nat → List Rat → List Rat
  | 0, _ => []
  | _+1, [] => []
  | n+1, x::xs => x :: boundedImpulses n xs
theorem bounded_impulses_length (n : Nat) (xs : List Rat) :
    (boundedImpulses n xs).length ≤ n := by
  induction n generalizing xs with
  | zero => simp [boundedImpulses]
  | succ n ih =>
    cases xs with
    | nil => simp [boundedImpulses]
    | cons x xs => simp only [boundedImpulses,List.length_cons]; exact Nat.succ_le_succ (ih xs)
/-- Exact discrete contact-graph guard. Each resource list contains the moving
bodies (the fixed container is not a shared resource); others have already
passed the contact predicate. This guard is independent of step length. -/
def sharedTouch (active : List Nat) (others : List (List Nat)) : Bool :=
  others.any (fun contact => active.any (fun body => contact.contains body))
theorem sharedTouch_exact (active : List Nat) (others : List (List Nat)) :
    sharedTouch active others = true ↔ ∃ c ∈ others, ∃ b ∈ active, b ∈ c := by
  simp [sharedTouch, List.any_eq_true]
theorem sharedTouch_disjoint (active : List Nat) (others : List (List Nat))
    (h : ∀ c ∈ others, ∀ b ∈ active, b ∉ c) : sharedTouch active others = false := by
  cases hs : sharedTouch active others with
  | false => rfl
  | true =>
    obtain ⟨c, hc, b, hb, hbc⟩ := (sharedTouch_exact active others).mp hs
    exact False.elim (h c hc b hb hbc)
theorem dormant_chain_guard : sharedTouch [0,1] [[1,2]] = true := by decide
theorem disjoint_contact_guard : sharedTouch [0,1] [[2,3],[4]] = false := by decide
/-- The unnormalised transverse determinant avoids division by the speed
in the exact discriminant predicate. This is an exact algebra identity,
not a theorem about the host's floating-point projection error bound. -/
def cross (x v : Vec K) : K := x.1*v.2-x.2*v.1
omit [IsCharP K 0] in
theorem cross_dot_identity (x v : Vec K) :
    cross x v ^ 2 + dot x v ^ 2 = dot x x * dot v v := by
  simp only [cross,dot]
  grind
theorem discriminant_cross (x v : Vec K) (r : K) :
    r^2 * dot v v - cross x v ^ 2 =
      dot x v ^ 2 - dot v v * (dot x x-r^2) := by
  have h := cross_dot_identity x v
  grind
/-- Exact clear centre-plane crossing reference for a resolved, isolated
particle. The runtime additionally checks solid-segment/rim/particle contacts. -/
def escapeTime (x y vx vy width lo hi r dt : Rat) : Option Rat :=
  if vx > 0 ∧ x ≤ width then
    let t := (width-x)/vx
    if 0 ≤ t ∧ t ≤ dt ∧ lo+r < y+vy*t ∧ y+vy*t < hi-r then some t else none
  else none

theorem escapeTime_clear (x y vx vy width lo hi r dt t : Rat)
    (h : escapeTime x y vx vy width lo hi r dt = some t) :
    vx > 0 ∧ 0 ≤ t ∧ t ≤ dt ∧ lo+r < y+vy*t ∧ y+vy*t < hi-r ∧ x+vx*t=width := by
  unfold escapeTime at h
  split at h
  next hv =>
    dsimp only at h
    split at h
    next hc =>
      injection h with ht
      subst t
      have hn : vx ≠ 0 := by grind
      have he := plane_impact_time (width-x) vx hn
      grind
    next => contradiction
  next => contradiction

/-- Stable-order extraction of marked escaping records. The flag is a checked
crossing event; the value can be energy or either momentum component. -/
def splitEscapes : List (Bool × Rat) → List Rat × List Rat
  | [] => ([],[])
  | (b,e)::xs =>
    let (remain,escaped) := splitEscapes xs
    if b then (remain,e::escaped) else (e::remain,escaped)

theorem splitEscapes_count (xs : List (Bool × Rat)) :
    (splitEscapes xs).1.length + (splitEscapes xs).2.length = xs.length := by
  induction xs with
  | nil => rfl
  | cons x xs ih =>
    rcases x with ⟨b,e⟩
    cases b <;> simp [splitEscapes] <;> grind

theorem splitEscapes_ledger (xs : List (Bool × Rat)) :
    (splitEscapes xs).1.sum + (splitEscapes xs).2.sum = (xs.map Prod.snd).sum := by
  induction xs with
  | nil => simp [splitEscapes] <;> grind
  | cons x xs ih =>
    rcases x with ⟨b,e⟩
    cases b <;> simp [splitEscapes] <;> grind

theorem splitEscapes_example : splitEscapes [(true,2),(false,3),(true,5)] = ([3],[2,5]) := by decide

theorem escape_example : escapeTime 8 5 2 0 10 4 6 (1/2) 1 = some 1 := by simp [escapeTime] <;> grind

theorem rim_tangent_not_clear : escapeTime 8 (9/2) 2 0 10 4 6 (1/2) 1 = none := by simp [escapeTime] <;> grind
end ThermoKit.Molecular
