import ThermoKit.ReversibleMicrostateSampling
open Lean.Grind
namespace ThermoKit.ReversibleRelaxationEntropy
/-- Exact finite accumulation, independent of floating log evaluation. -/
def sums (f : Nat → Rat) : List Nat → Rat
 | []=>0
 | i::is=>f i+sums f is
theorem sum_zero (xs : List Nat) : sums (fun _=>0) xs=0 := by induction xs <;> simp [sums, *] <;> grind
theorem sum_add (f g : Nat→Rat) (xs : List Nat) : sums (fun i=>f i+g i) xs=sums f xs+sums g xs := by induction xs <;> simp [sums, *] <;> grind
theorem sum_sub (f g : Nat→Rat) (xs : List Nat) : sums (fun i=>f i-g i) xs=sums f xs-sums g xs := by induction xs <;> simp [sums, *] <;> grind
theorem sum_scale (c : Rat) (f : Nat→Rat) (xs : List Nat) : sums (fun i=>c*f i) xs=c*sums f xs := by induction xs <;> simp [sums, *] <;> grind
theorem sum_congr (f g : Nat→Rat) (xs : List Nat) (h:∀ i∈xs,f i=g i) : sums f xs=sums g xs := by
  induction xs with
  | nil => simp [sums]
  | cons i is ih => rw [sums,sums,h i (by simp),ih (fun j hj=>h j (by simp [hj]))]
theorem sum_swap (f : Nat→Nat→Rat) (xs ys : List Nat) :
    sums (fun j=>sums (fun i=>f i j) xs) ys=sums (fun i=>sums (f i) ys) xs := by
  induction xs with
  | nil => simp [sums,sum_zero]
  | cons i is ih =>
    change sums (fun j=>f i j+sums (fun k=>f k j) is) ys=sums (f i) ys+sums (fun k=>sums (f k) ys) is
    rw [sum_add,ih]
def incoming (p : Nat→Rat) (P : Nat→Nat→Rat) (j : Nat) (xs : List Nat) := sums (fun i=>p i*P i j) xs
theorem normalization (p : Nat→Rat) (P : Nat→Nat→Rat) (xs : List Nat)
    (row : ∀ i∈xs,sums (P i) xs=1) :
    sums (fun j=>incoming p P j xs) xs=sums p xs := by
  unfold incoming
  rw [sum_swap]
  apply sum_congr
  intro i hi
  rw [sum_scale,row i hi]; grind
theorem conditional_closed (p : Nat→Rat) (P : Nat→Nat→Rat) (j : Nat) (xs : List Nat)
    (h : ∀ i∈xs,p i=0 ∨ P i j=0) : incoming p P j xs=0 := by
  unfold incoming
  rw [←sum_zero xs]
  apply sum_congr
  intro i hi
  cases h i hi <;> grind
theorem balanced_stationary (w : Nat→Rat) (P : Nat→Nat→Rat) (j : Nat) (xs : List Nat)
    (hb:∀ i∈xs,w i*P i j=w j*P j i) (hr:sums (P j) xs=1) : incoming w P j xs=w j := by
  unfold incoming
  have h := sum_congr (fun i=>w i*P i j) (fun i=>w j*P j i) xs hb
  rw [h,sum_scale,hr]; grind
def forward (p : Nat→Rat) (P : Nat→Nat→Rat) (i j : Nat) := p i*P i j
def reverse (q : Nat→Rat) (P : Nat→Nat→Rat) (i j : Nat) := q j*P j i
theorem path_ratio (p q wi wj a b : Rat) (hi:wi≠0) (hj:wj≠0) (hq:q≠0) (hb:b≠0)
    (balance : wi*a=wj*b) : (p*a)/(q*b)=(p/wi)/(q/wj) := by grind
theorem forward_marginal (p : Nat→Rat) (P : Nat→Nat→Rat) (i : Nat) (xs : List Nat)
    (row : sums (P i) xs=1) : sums (forward p P i) xs=p i := by
  unfold forward
  rw [sum_scale,row]; grind
theorem backward_column (q : Nat→Rat) (P : Nat→Nat→Rat) (j : Nat) (xs : List Nat)
    (row : sums (P j) xs=1) : sums (fun i=>reverse q P i j) xs=q j := by
  unfold reverse
  rw [sum_scale,row]; grind
/-- Path log algebra conditional on the actual detailed-balance log ratio.
    L0,L1 stand for log(p/pi), log(q/pi); no claim of a verified log library. -/
theorem path_telescope (p : Nat→Rat) (P : Nat→Nat→Rat) (L0 L1 : Nat→Rat) (xs : List Nat)
    (row : ∀ i∈xs,sums (P i) xs=1) :
    sums (fun i=>sums (fun j=>forward p P i j*(L0 i-L1 j)) xs) xs
      =sums (fun i=>p i*L0 i) xs-sums (fun j=>incoming p P j xs*L1 j) xs := by
  have h : ∀ i∈xs, sums (fun j=>forward p P i j*(L0 i-L1 j)) xs
     = sums (fun j=>L0 i*forward p P i j-L1 j*forward p P i j) xs := by
    intro i _
    apply sum_congr
    intro j _
    grind
  rw [sum_congr _ _ xs h]
  have h2 : ∀ i∈xs, sums (fun j=>L0 i*forward p P i j-L1 j*forward p P i j) xs
     = L0 i*p i - sums (fun j=>L1 j*forward p P i j) xs := by
    intro i hi
    rw [sum_sub,sum_scale,forward_marginal p P i xs (row i hi)]
  rw [sum_congr _ _ xs h2,sum_sub]
  have h3 : sums (fun i=>L0 i*p i) xs=sums (fun i=>p i*L0 i) xs := by
    apply sum_congr
    intro i _
    grind
  rw [h3]
  have h4 : sums (fun i=>sums (fun j=>L1 j*forward p P i j) xs) xs
      =sums (fun j=>incoming p P j xs*L1 j) xs := by
    rw [sum_swap (fun j i=>L1 j*forward p P i j) xs xs]
    apply sum_congr
    intro j _
    rw [sum_scale]
    unfold incoming forward
    grind
  rw [h4]
theorem generalized_kl_nonnegative (a b logRatio : Rat) (ha:0<a) (bound: -logRatio≤b/a-1) :
    0≤a*logRatio-a+b := by
  have h := Rat.mul_le_mul_of_nonneg_left bound (show 0≤a by grind)
  have e : a*(b/a-1)=b-a := by grind
  rw [e] at h
  grind
theorem zero_mass_term (b : Rat) (h:0≤b) : 0≤b := h
theorem cap_product : (2:Nat)^100*16000000<2^124 := by decide
end ThermoKit.ReversibleRelaxationEntropy
