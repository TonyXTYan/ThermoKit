import ThermoKit.Core
/-! Exact hard-wall integer mode reference and rational conditional geometric
tail comparator. No proof of transcendental evaluation or floating point
rounding; continuum integration remains an analytic reference. -/
open Lean.Grind
namespace ThermoKit.FiniteHardWall

def axisModes (cap : Nat) : List Nat := (List.range cap).map (·+1)

def modeTuples (caps : List Nat) : List (List Nat) :=
  match caps with
  | [] => [[]]
  | cap::rest => (axisModes cap).flatMap fun n =>
      (modeTuples rest).map fun ns => n::ns

def modeEnergy (weights modes : List Nat) : Nat :=
  match weights,modes with
  | w::ws,n::ns => w*n*n+modeEnergy ws ns
  | _,_ => 0

def excitationEnergy (weights modes : List Nat) : Nat :=
  match weights,modes with
  | w::ws,n::ns => w*(n*n-1)+excitationEnergy ws ns
  | _,_ => 0

def spectrum (weights caps : List Nat) : List Nat :=
  (modeTuples caps).map (modeEnergy weights)

def shellDegeneracy (weights caps : List Nat) (spin index : Nat) : Nat :=
  spin*((spectrum weights caps).filter (·==index)).length

theorem axis_mode_range (cap n : Nat) (h : n∈axisModes cap) : 1≤n ∧ n≤cap := by
  simp only [axisModes,List.mem_map,List.mem_range] at h
  obtain ⟨k,hk,rfl⟩ := h
  omega

theorem mode_length (caps : List Nat) (m : List Nat) (h : m∈modeTuples caps) :
    m.length=caps.length := by
  induction caps generalizing m with
  | nil => simp [modeTuples] at h; simp [h]
  | cons c cs ih =>
    simp only [modeTuples,List.mem_flatMap,List.mem_map] at h
    obtain ⟨n,_,ns,hns,rfl⟩ := h
    simp [ih ns hns]

def within (caps modes : List Nat) : Prop :=
  match caps,modes with
  | c::cs,n::ns => 1≤n ∧ n≤c ∧ within cs ns
  | [],[] => True
  | _,_ => False

theorem enumerated_within (caps modes : List Nat) (h : modes∈modeTuples caps) :
    within caps modes := by
  induction caps generalizing modes with
  | nil => simp [modeTuples] at h; simp [h,within]
  | cons c cs ih =>
    simp only [modeTuples,List.mem_flatMap,List.mem_map] at h
    obtain ⟨n,hn,ns,hns,rfl⟩ := h
    have hr := axis_mode_range c n hn
    exact ⟨hr.1,hr.2,ih ns hns⟩

theorem within_enumerated (caps modes : List Nat) (h : within caps modes) :
    modes∈modeTuples caps := by
  induction caps generalizing modes with
  | nil => cases modes <;> simp_all [within,modeTuples]
  | cons c cs ih =>
    cases modes with
    | nil => simp [within] at h
    | cons n ns =>
      simp only [within] at h
      simp only [modeTuples,List.mem_flatMap,List.mem_map]
      refine ⟨n,?_,ns,ih ns h.2.2,rfl⟩
      simp only [axisModes,List.mem_map,List.mem_range]
      exact ⟨n-1,by omega,by omega⟩

theorem mode_count (caps : List Nat) : (modeTuples caps).length=caps.prod := by
  induction caps with
  | nil => rfl
  | cons c cs ih =>
    simp [modeTuples,List.length_flatMap,ih,axisModes,List.map_map,Function.comp_def]
    -- A constant map over range has length-times-value sum.
    induction c with
    | zero => simp
    | succ c hc => simp [List.range_succ,List.map_append,List.sum_append,hc,Nat.succ_mul]

theorem shell_deg_bounded (weights caps : List Nat) (spin e : Nat) :
    shellDegeneracy weights caps spin e ≤ spin*caps.prod := by
  unfold shellDegeneracy
  apply Nat.mul_le_mul_left
  have h := List.length_filter_le (p := (·==e)) (l := spectrum weights caps)
  simpa [spectrum,mode_count] using h

theorem square_box_shell_example : shellDegeneracy [1,1] [2,2] 2 5=4 := by decide
theorem cubic_ground_example : shellDegeneracy [1,1,1] [3,3,3] 2 3=2 := by decide

def outside (caps modes : List Nat) : Prop :=
  match caps,modes with
  | c::cs,n::ns => c<n ∨ outside cs ns
  | _,_ => False

theorem omitted_axis_lower (w cap n : Nat) (h : cap<n) :
    w*((cap+1)*(cap+1)-1) ≤ w*(n*n-1) := by
  have hn : cap+1≤n := by omega
  exact Nat.mul_le_mul_left w (Nat.sub_le_sub_right (Nat.mul_le_mul hn hn) 1)

-- If every possible first omitted axis costs at least threshold, every
-- omitted mode costs at least threshold, independently of the other axes.
theorem outside_excitation_lower (weights caps modes : List Nat) (threshold : Nat)
    (hl : weights.length=caps.length) (hm : caps.length=modes.length)
    (h : ∀ pair∈weights.zip caps, threshold≤pair.1*((pair.2+1)*(pair.2+1)-1))
    (ho : outside caps modes) : threshold≤excitationEnergy weights modes := by
  induction weights generalizing caps modes with
  | nil =>
    cases caps with
    | nil => simp [outside] at ho
    | cons c cs => simp at hl
  | cons w ws ih =>
    cases caps with
    | nil => simp at hl
    | cons c cs =>
      cases modes with
      | nil => simp at hm
      | cons n ns =>
        simp only [outside] at ho
        simp only [List.length_cons] at hl hm
        have hl' : ws.length=cs.length := by omega
        have hm' : cs.length=ns.length := by omega
        simp only [excitationEnergy]
        rcases ho with hnc|ht
        · have h1 := h (w,c) (by simp)
          have h2 := omitted_axis_lower w c n hnc
          exact Nat.le_trans h1 (Nat.le_trans h2 (Nat.le_add_right ..))
        · have h1 := ih cs ns hl' hm' (by intro pair hp; exact h pair (by simp [hp])) ht
          exact Nat.le_trans h1 (Nat.le_add_left ..)

theorem ground_axis_identity (w n : Nat) (hn : 1≤n) :
    w*n*n = w+w*(n*n-1) := by
  have h : 1≤n*n := Nat.mul_le_mul hn hn
  have h' : n*n=1+(n*n-1) := by omega
  calc
    w*n*n = w*(n*n) := Nat.mul_assoc w n n
    _ = w*(1+(n*n-1)) := congrArg (fun v => w*v) h'
    _ = w+w*(n*n-1) := by simp [Nat.mul_add]

theorem square_gap (n : Nat) : (n+1)*(n+1)=n*n+2*n+1 := by simp [Nat.add_mul,Nat.mul_add] <;> omega

def geomSum (r : Rat) : Nat → Rat
  | 0 => 0
  | n+1 => 1+r*geomSum r n

def ratPower (r : Rat) : Nat → Rat
  | 0 => 1
  | n+1 => r*ratPower r n

theorem finite_geometric_identity (r : Rat) (n : Nat) :
    (1-r)*geomSum r n = 1-ratPower r n := by
  induction n with
  | zero => simp [geomSum,ratPower] <;> grind
  | succ n ih => simp [geomSum,ratPower] <;> grind

theorem power_nonnegative (r : Rat) (hr : 0≤r) (n : Nat) : 0≤ratPower r n := by
  induction n with
  | zero => simp [ratPower] <;> decide
  | succ n ih => exact Rat.mul_nonneg hr ih

theorem finite_geometric_tail_bound (first r : Rat) (n : Nat)
    (hf : 0≤first) (hr : 0≤r) :
    (1-r)*(first*geomSum r n)≤first := by
  have h := finite_geometric_identity r n
  have h1 := power_nonnegative r hr n
  have h2 := Rat.mul_nonneg hf h1
  have h3 : (1-r)*(first*geomSum r n)=first*((1-r)*geomSum r n) := by grind
  rw [h3,h]
  grind

def boundedTerms (first r : Rat) : List Rat → Prop
  | [] => True
  | x::xs => x≤first ∧ boundedTerms (first*r) r xs

theorem bounded_tail_sum (xs : List Rat) (first r : Rat)
    (h : boundedTerms first r xs) :
    xs.sum≤first*geomSum r xs.length := by
  induction xs generalizing first with
  | nil => simp [geomSum] <;> grind
  | cons x xs ih =>
    simp only [boundedTerms] at h
    have h1 := ih (first*r) h.2
    simp only [List.sum_cons,List.length_cons,geomSum]
    grind

theorem finite_dominated_tail_bound (xs : List Rat) (first r : Rat)
    (hf : 0≤first) (hr : 0≤r) (hr1 : r≤1)
    (h : boundedTerms first r xs) :
    (1-r)*xs.sum≤first := by
  have h1 := bounded_tail_sum xs first r h
  have h2 : 0≤1-r := by grind
  have h3 : 0≤first*geomSum r xs.length-xs.sum := by grind
  have h4 := Rat.mul_nonneg h2 h3
  have h5 := finite_geometric_tail_bound first r xs.length hf hr
  grind

theorem omitted_two_axes (a b : Rat) :
    (1+a)*(1+b)-1=a+b+a*b := by grind

theorem omitted_three_axes (a b c : Rat) :
    (1+a)*(1+b)*(1+c)-1=a+b+c+a*b+a*c+b*c+a*b*c := by grind

theorem omitted_two_monotone (a b A B : Rat)
    (ha : 0≤a) (hb : 0≤b) (hA : a≤A) (hB : b≤B) :
    (1+a)*(1+b)-1≤(1+A)*(1+B)-1 := by
  have h1 : 0≤1+a := by grind
  have h2 : 0≤1+B := by grind
  have h3 : 0≤B-b := by grind
  have h4 : 0≤A-a := by grind
  have h5 := Rat.mul_nonneg h1 h3
  have h6 := Rat.mul_nonneg h2 h4
  grind

theorem variance_pair_two (p q a b : Rat) (h : p+q=1) :
    p*a*a+q*b*b-(p*a+q*b)*(p*a+q*b)=p*q*(a-b)*(a-b) := by grind

end ThermoKit.FiniteHardWall
