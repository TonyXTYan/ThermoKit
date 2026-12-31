import ThermoKit.Core

/-! Exact finite spin combinatorics and conditional canonical identities.
The logarithm/entropy convention and statistical ensemble are physical
definitions; no floating-point or unbounded negative-temperature claim. -/
open Lean.Grind
namespace ThermoKit.SpinMicrocanonicalNegativeTemperature

/-- Independent Pascal row reference for exact multiplicities. -/
def adjacent (p : Nat) : List Nat → List Nat
  | [] => [p]
  | x::xs => (p+x)::adjacent x xs
def pascal : Nat→List Nat
  | 0 => [1]
  | n+1 => adjacent 0 (pascal n)
theorem adjacent_length (p : Nat) (xs : List Nat) :
    (adjacent p xs).length=xs.length+1 := by
  induction xs generalizing p with
  | nil => rfl
  | cons x xs ih => simp [adjacent,ih]
theorem adjacent_sum (p : Nat) (xs : List Nat) :
    (adjacent p xs).sum=p+2*xs.sum := by
  induction xs generalizing p with
  | nil => simp [adjacent]
  | cons x xs ih =>
    simp [adjacent,ih]
    omega
theorem pascal_length (n : Nat) : (pascal n).length=n+1 := by
  induction n with
  | zero => rfl
  | succ n ih => simp [pascal,adjacent_length,ih]
theorem pascal_sum (n : Nat) : (pascal n).sum=2^n := by
  induction n with
  | zero => rfl
  | succ n ih =>
    simp [pascal,adjacent_sum,ih,Nat.pow_succ,Nat.mul_comm]
/-- Actual multiplicative row algorithm used in native code, including
an exact division at each admissible step. -/
def nextCount (n k c : Nat) : Nat := c*(n-k)/(k+1)
def rowAux (n k c : Nat) : Nat→List Nat
  | 0 => [c]
  | r+1 => c::rowAux n (k+1) (nextCount n k c) r
def row (n : Nat) := rowAux n 0 1 n
theorem rowAux_length (n k c r : Nat) : (rowAux n k c r).length=r+1 := by
  induction r generalizing k c with
  | zero => rfl
  | succ r ih => simp [rowAux,ih]
theorem row_length (n : Nat) : (row n).length=n+1 := by
  unfold row
  exact rowAux_length n 0 1 n
theorem exact_step (n k c d : Nat) (h : c*(n-k)=d*(k+1)) :
    nextCount n k c=d := by
  unfold nextCount
  rw [h,Nat.mul_div_cancel _ (by omega)]
theorem intermediate_bounded (n k c : Nat) (hn : n≤120) (hc : c≤2^120) :
    c*(n-k)<2^127 := by
  have hk : n-k≤120 := by omega
  have h := Nat.mul_le_mul hc hk
  exact Nat.lt_of_le_of_lt h (by decide)

/-- Conditional reference certificate: recurrence with exact first element
and exact adjacent products identifies the multiplicative row uniquely. -/
def products (n k c : Nat) : List Nat→Prop
  | [] => True
  | d::ds => c*(n-k)=d*(k+1) ∧ products n (k+1) d ds
theorem row_certificate (n k c : Nat) (xs : List Nat) (h : products n k c xs) :
    rowAux n k c xs.length=c::xs := by
  induction xs generalizing k c with
  | nil => rfl
  | cons d ds ih =>
    have hp : c*(n-k)=d*(k+1) ∧ products n (k+1) d ds := h
    simp [rowAux,exact_step n k c d hp.1,ih (k:=k+1) (c:=d) hp.2]

/-- Actual cumulative counts, preserving multiplicity increments. -/
def cumulative (acc : Nat) : List Nat→List Nat
  | [] => []
  | x::xs => (acc+x)::cumulative (acc+x) xs
theorem cumulative_length (acc : Nat) (xs : List Nat) :
    (cumulative acc xs).length=xs.length := by
  induction xs generalizing acc with
  | nil => rfl
  | cons x xs ih => simp [cumulative,ih]
theorem cumulative_increase (acc c : Nat) (hc : 0<c) : acc<acc+c := by omega
theorem cumulative_total (acc : Nat) (xs : List Nat) :
    (cumulative acc xs).getLast?=if xs.isEmpty then none else some (acc+xs.sum) := by
  induction xs generalizing acc with
  | nil => rfl
  | cons x xs ih =>
    cases xs with
    | nil => simp [cumulative]
    | cons y ys =>
      have h := ih (acc+x)
      simp [cumulative,List.sum_cons] at h
      simp [cumulative,List.sum_cons]
      rw [h]
      congr 1
      omega

/-- Exact finite shell multiplicity ratio sign conditions. -/
theorem forward_positive (n k : Nat) (h : k≤n) : k+1<n-k ↔ 2*k+1<n := by omega
theorem forward_equal (n k : Nat) (h : k≤n) : k+1=n-k ↔ 2*k+1=n := by omega
theorem forward_negative (n k : Nat) (h : k≤n) : n-k<k+1 ↔ n<2*k+1 := by omega
variable {K : Type} [Field K]
theorem centered_ratio_difference (n k : K) :
    (n-k)*(n-k+1)-k*(k+1)=(n+1)*(n-2*k) := by grind
theorem centered_mirror (n k : K) :
    (n-(n-k))*(n-(n-k)+1)=k*(k+1) := by grind

/-- Exact equal-gap exchange support and product-weight algorithm. -/
def exchangeWeights (n m k : Nat) : List Nat :=
  let lo := k-m
  let hi := min n k
  let a := row n
  let b := row m
  (List.range (hi-lo+1)).map fun i =>
    (a[lo+i]?.getD 0)*(b[k-(lo+i)]?.getD 0)
theorem exchange_length (n m k : Nat) :
    (exchangeWeights n m k).length=min n k-(k-m)+1 := by
  simp [exchangeWeights]
theorem exchange_support (n m k j : Nat) (hl : k-m≤j) (hu : j≤min n k) :
    j≤n ∧ k-j≤m ∧ j+(k-j)=k := by
  have hn := Nat.le_trans hu (Nat.min_le_left n k)
  have hk := Nat.le_trans hu (Nat.min_le_right n k)
  omega
theorem exchange_product_bounded (n m a b : Nat) (hn : n+m≤120)
    (ha : a≤2^n) (hb : b≤2^m) : a*b≤2^120 := by
  have h := Nat.mul_le_mul ha hb
  rw [←Nat.pow_add] at h
  exact Nat.le_trans h (Nat.pow_le_pow_right (by decide) hn)

/-- Equal-gap excitation exchange preserves exact total energy index. -/
theorem exchange_toward_a (a b : Nat) (h : 0<b) : (a+1)+(b-1)=a+b := by omega
theorem exchange_toward_b (a b : Nat) (h : 0<a) : (a-1)+(b+1)=a+b := by omega
theorem exchange_product_successor (wa wb na nb ka kb : K)
    (ha : na=wa*(ka+1)) (hb : nb=wb*(kb+1)) :
    na*nb=(wa*wb)*(ka+1)*(kb+1) := by grind
def rationalSum : List Rat→Rat
  | [] => 0
  | x::xs => x+rationalSum xs
theorem normalized_sum (ws : List Rat) (z : Rat) :
    rationalSum (ws.map (fun w=>w/z))=rationalSum ws/z := by
  induction ws with
  | nil => simp [rationalSum] <;> grind
  | cons w ws ih => simp [rationalSum,ih] <;> grind
theorem normalized_probability (ws : List Rat) (z : Rat) (hz : z≠0)
    (total : rationalSum ws=z) :
    rationalSum (ws.map (fun w=>w/z))=1 := by rw [normalized_sum,total]; grind
/-- The canonical identities hold for any *bounded* two-state distribution
with p+q=1. Beta of either sign is admissible in this finite ensemble. -/
theorem energy_mirror [IsCharP K 0] (n p q : K) (h : p+q=1) :
    n*(q-1/2)= -n*(p-1/2) := by grind
theorem variance_mirror (n p q : K) : n*p*q=n*q*p := by grind
theorem heat_capacity_mirror (n beta p q : K) :
    beta^2*n*p*q=(-beta)^2*n*q*p := by grind
theorem variance_nonnegative (n p q : Rat) (hn : 0≤n) (hp : 0≤p) (hq : 0≤q) :
    0≤n*p*q := Rat.mul_nonneg (Rat.mul_nonneg hn hp) hq
theorem heat_capacity_nonnegative (n beta p q : Rat) (hn : 0≤n) (hp : 0≤p) (hq : 0≤q) :
    0≤beta^2*n*p*q := by
  have h : 0≤beta^2 := by
    rcases Rat.nonneg_total beta with h|h
    · exact Rat.pow_nonneg h
    · have eq : (-beta)^2=beta^2 := by grind
      rw [←eq]; exact Rat.pow_nonneg h
  exact Rat.mul_nonneg (Rat.mul_nonneg (Rat.mul_nonneg h hn) hp) hq
end ThermoKit.SpinMicrocanonicalNegativeTemperature
