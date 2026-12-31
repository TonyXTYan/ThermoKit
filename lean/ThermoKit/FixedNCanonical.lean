import ThermoKit.Core
/-! Exact rational fixed-sector coefficient reference. Per-level coefficient
rows may be BE/FD/MB weights with nonnegative rational fugacity factors.
The reference illustrates the same coefficient recurrence, not a proof of
host exp/log or floating point implementation. -/
open Lean.Grind
namespace ThermoKit.FixedNCanonical

def coefficient (row : List Rat) (n : Nat) : Rat := row[n]?.getD 0

def partition (rows : List (List Rat)) (n : Nat) : Rat :=
  match rows with
  | [] => if n=0 then 1 else 0
  | row::rest => ((List.range (n+1)).map fun k =>
      coefficient row k * partition rest (n-k)).sum

theorem empty_partition_zero : partition [] 0=1 := by decide
theorem empty_partition_positive (n : Nat) (h : n>0) : partition [] n=0 := by
  simp [partition,show n≠0 by omega]
theorem coefficient_recurrence (row : List Rat) (rest : List (List Rat)) (n : Nat) :
    partition (row::rest) n =
      ((List.range (n+1)).map fun k => coefficient row k * partition rest (n-k)).sum := rfl
theorem partition_vacuum (rows : List (List Rat)) :
    partition rows 0 = (rows.map fun r => coefficient r 0).prod := by
  induction rows with
  | nil => simp [partition]
  | cons r rs ih => simp [partition,ih] <;> grind

theorem nonnegative_sum (xs : List Rat) (h : ∀ x∈xs,0≤x) : 0≤xs.sum := by
  induction xs with
  | nil => decide
  | cons x xs ih =>
    have hx := h x (by simp)
    have ht := ih (by intro y hy; exact h y (by simp [hy]))
    simp <;> grind

theorem partition_nonnegative (rows : List (List Rat)) (n : Nat)
    (h : ∀ row∈rows, ∀ k, 0≤coefficient row k) : 0≤partition rows n := by
  induction rows generalizing n with
  | nil =>
    unfold partition
    split <;> decide
  | cons r rs ih =>
    unfold partition
    apply nonnegative_sum
    intro v hv
    obtain ⟨k,hk,rfl⟩ := List.mem_map.mp hv
    have h1 := h r (by simp) k
    have h2 := ih (n-k) (by intro row hrow j; exact h row (by simp [hrow]) j)
    exact Rat.mul_nonneg h1 h2

structure RatedOccupation where
  counts : List Nat
  weight : Rat
deriving Repr

def sector (rows : List (List Rat)) (n : Nat) : List RatedOccupation :=
  match rows with
  | [] => if n=0 then [⟨[],1⟩] else []
  | row::rest => (List.range (n+1)).flatMap fun k =>
      (sector rest (n-k)).map fun e => ⟨k::e.counts,coefficient row k * e.weight⟩

theorem sector_fixed_number (rows : List (List Rat)) (n : Nat)
    (e : RatedOccupation) (h : e∈sector rows n) : e.counts.sum=n := by
  induction rows generalizing n e with
  | nil =>
    simp [sector] at h
    obtain ⟨h0,rfl⟩ := h
    simp [h0]
  | cons r rs ih =>
    simp only [sector,List.mem_flatMap,List.mem_map] at h
    obtain ⟨k,hk,e',he, rfl⟩ := h
    have hk' := List.mem_range.mp hk
    have hsum := ih (n-k) e' he
    simp only [List.sum_cons]
    omega

theorem sector_length (rows : List (List Rat)) (n : Nat)
    (e : RatedOccupation) (h : e∈sector rows n) : e.counts.length=rows.length := by
  induction rows generalizing n e with
  | nil =>
    simp [sector] at h
    obtain ⟨_,rfl⟩ := h
    rfl
  | cons r rs ih =>
    simp only [sector,List.mem_flatMap,List.mem_map] at h
    obtain ⟨k,_,e',he,rfl⟩ := h
    simp [ih (n-k) e' he]

theorem sector_nonnegative (rows : List (List Rat)) (n : Nat)
    (h : ∀ row∈rows, ∀ k, 0≤coefficient row k)
    (e : RatedOccupation) (he : e∈sector rows n) : 0≤e.weight := by
  induction rows generalizing n e with
  | nil =>
    simp [sector] at he
    obtain ⟨_,rfl⟩ := he
    decide
  | cons r rs ih =>
    simp only [sector,List.mem_flatMap,List.mem_map] at he
    obtain ⟨k,_,e',he',rfl⟩ := he
    exact Rat.mul_nonneg (h r (by simp) k) (ih (n-k) (by intro row hr j; exact h row (by simp [hr]) j) e' he')

theorem sum_scaled (xs : List Rat) (c : Rat) :
    (xs.map fun x => c*x).sum = c*xs.sum := by
  induction xs with
  | nil => simp <;> grind
  | cons x xs ih => simp [ih] <;> grind

theorem sum_concat (xs ys : List Rat) : (xs++ys).sum=xs.sum+ys.sum := by
  induction xs with
  | nil => simp <;> grind
  | cons x xs ih => simp [ih] <;> grind

theorem sum_flatMap_weights (xs : List Nat) (f : Nat → List RatedOccupation) :
    ((xs.flatMap f).map RatedOccupation.weight).sum =
      (xs.map fun k => ((f k).map RatedOccupation.weight).sum).sum := by
  induction xs with
  | nil => rfl
  | cons x xs ih =>
    simp [List.flatMap_cons,List.map_append,ih]

theorem sector_partition (rows : List (List Rat)) (n : Nat) :
    ((sector rows n).map RatedOccupation.weight).sum = partition rows n := by
  induction rows generalizing n with
  | nil =>
    unfold sector partition
    split <;> simp <;> grind
  | cons r rs ih =>
    simp only [sector,partition,sum_flatMap_weights,List.map_map]
    congr 1
    apply List.map_congr_left
    intro k _
    simp only [Function.comp_def]
    rw [← ih (n-k)]
    rw [← sum_scaled]
    simp [List.map_map,Function.comp_def]

def boseCoefficient (g n : Nat) : Rat :=
  ((List.range n).map fun (j : Nat) => ((g+j:Nat):Rat)/((j+1:Nat):Rat)).prod
def fermiCoefficient (g n : Nat) : Rat :=
  if n>g then 0 else ((List.range n).map fun (j : Nat) => ((g-j:Nat):Rat)/((j+1:Nat):Rat)).prod
def mbCoefficient (g n : Nat) : Rat :=
  ((List.range n).map fun (j : Nat) => (g:Rat)/((j+1:Nat):Rat)).prod

theorem bose_two_groups : partition [[1,1,1],[1,2,3]] 2=6 := by simp [partition,coefficient,List.range_succ] <;> grind
theorem fermi_two_groups : partition [[1,1,0],[1,2,1]] 2=3 := by simp [partition,coefficient,List.range_succ] <;> grind
theorem mb_two_groups : partition [[1,1,1/2],[1,2,2]] 2=9/2 := by simp [partition,coefficient,List.range_succ] <;> grind
theorem bose_reference : boseCoefficient 3 4=15 := by simp [boseCoefficient,List.range_succ] <;> grind
theorem fermi_reference : fermiCoefficient 5 3=10 := by simp [fermiCoefficient,List.range_succ] <;> grind
theorem fermi_capacity : fermiCoefficient 2 3=0 := by decide
theorem mb_reference : mbCoefficient 3 4=81/24 := by simp [mbCoefficient,List.range_succ] <;> grind

def mixtureMean (p q a b : Rat) := p*a+q*b
def mixtureVariance (p q a b va vb : Rat) := p*va+q*vb+p*q*(a-b)*(a-b)

theorem mixture_variance_identity (p q a b va vb : Rat) (h:p+q=1) :
    mixtureVariance p q a b va vb =
      p*(va+(a-mixtureMean p q a b)*(a-mixtureMean p q a b))+
      q*(vb+(b-mixtureMean p q a b)*(b-mixtureMean p q a b)) := by
  simp [mixtureVariance,mixtureMean] <;> grind

theorem mixture_variance_nonnegative (p q a b va vb : Rat)
    (hp : 0≤p) (hq : 0≤q) (ha : 0≤va) (hb : 0≤vb) :
    0≤mixtureVariance p q a b va vb := by
  have h1 := Rat.mul_nonneg hp ha
  have h2 := Rat.mul_nonneg hq hb
  have h3 := Rat.mul_nonneg hp hq
  have hsq : 0≤(a-b)*(a-b) := by
    by_cases h : 0≤a-b
    · exact Rat.mul_nonneg h h
    · have hn : 0≤ -(a-b) := by grind
      have hr := Rat.mul_nonneg hn hn
      grind
  have h4 := Rat.mul_nonneg h3 hsq
  simp [mixtureVariance] <;> grind

theorem fixed_total_two (a b total w : Rat) (h : a+b=total) :
    w*a+w*b=w*total := by grind
theorem covariance_fixed_two (a b u v total w : Rat)
    (h : a+b=total) (hm : u+v=total) :
    w*(a-u)*(b-v)= -w*(a-u)*(a-u) := by grind
theorem shift_fixed_energy (a b shift n : Rat) (h : a+b=n) :
    shift*a+shift*b=shift*n := by grind

-- Exact centered pair-product identity underlying the conditional marginals.
theorem covariance_center_invariance (ex ey exy a b : Rat) :
    (exy-a*ey-b*ex+a*b)-(ex-a)*(ey-b)=exy-ex*ey := by grind

theorem variance_center_invariance (ex ex2 a : Rat) :
    (ex2-2*a*ex+a*a)-(ex-a)*(ex-a)=ex2-ex*ex := by grind

theorem energy_difference_gauge (x y a b c d shift : Rat) (h : a+b=c+d) :
    (x-shift)*a+(y-shift)*b-((x-shift)*c+(y-shift)*d) =
      x*a+y*b-(x*c+y*d) := by grind

theorem conditional_entropy_accounting (p q sa sb da db mix : Rat) :
    p*(sa+da)+q*(sb+db)+mix=p*sa+q*sb+p*da+q*db+mix := by grind

end ThermoKit.FixedNCanonical
