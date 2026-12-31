import ThermoKit.Core
open Lean.Grind
namespace ThermoKit.FinitePhoton
/-- Number of transverse PEC polarizations for a nonnegative integer triple.
This encodes the boundary-mode classification, not a formal Maxwell PDE proof. -/
def polarizations (i j k : Nat) : Nat :=
  if i=0 then if j=0 ∨ k=0 then 0 else 1
  else if j=0 then if k=0 then 0 else 1
  else if k=0 then 1 else 2

theorem no_axes (i j k : Nat) : polarizations i 0 0=0 ∧ polarizations 0 j 0=0 ∧ polarizations 0 0 k=0 := by
  unfold polarizations
  split <;> simp_all
theorem two_positive_xy (i j : Nat) (hi : i≠0) (hj : j≠0) :
  polarizations i j 0=1 := by simp [polarizations,hi,hj]
theorem two_positive_xz (i k : Nat) (hi : i≠0) (hk : k≠0) :
  polarizations i 0 k=1 := by simp [polarizations,hi,hk]
theorem two_positive_yz (j k : Nat) (hj : j≠0) (hk : k≠0) :
  polarizations 0 j k=1 := by simp [polarizations,hj,hk]
theorem all_positive (i j k : Nat) (hi : i≠0) (hj : j≠0) (hk : k≠0) :
  polarizations i j k=2 := by simp [polarizations,hi,hj,hk]

/-- Exact bounded nested count for indices 0,...,K (same cube as JS/Rust). -/
def sumN (f : Nat → Nat) : Nat → Nat
  | 0 => f 0
  | n+1 => sumN f n+f (n+1)
theorem sumN_positive_constant (f : Nat → Nat) (K c : Nat)
    (h : ∀ i, i≠0 → f i=c) : sumN f K=f 0+K*c := by
  induction K with
  | zero => simp [sumN]
  | succ n ih => simp only [sumN,ih,h (n+1) (by omega),Nat.succ_mul]; omega

def line (K i j : Nat) := sumN (polarizations i j) K
def plane (K i : Nat) := sumN (line K i) K
def count (K : Nat) := sumN (plane K) K
theorem line_zero (K : Nat) : line K 0 0=0 := by
  unfold line
  have h : ∀ i, i≠0 → polarizations 0 0 i=0 := by intro i _; exact (no_axes 0 0 i).2.2
  rw [sumN_positive_constant _ _ 0 h]; simp [polarizations]
theorem line_one_left (K i : Nat) (hi : i≠0) : line K i 0=K := by
  unfold line
  have h : ∀ k, k≠0 → polarizations i 0 k=1 := by intro k hk; exact two_positive_xz i k hi hk
  rw [sumN_positive_constant _ _ 1 h]; simp [polarizations,hi]
theorem line_one_right (K j : Nat) (hj : j≠0) : line K 0 j=K := by
  unfold line
  have h : ∀ k, k≠0 → polarizations 0 j k=1 := by intro k hk; exact two_positive_yz j k hj hk
  rw [sumN_positive_constant _ _ 1 h]; simp [polarizations,hj]
theorem line_two (K i j : Nat) (hi : i≠0) (hj : j≠0) :
    line K i j=1+K*2 := by
  unfold line
  have h : ∀ k, k≠0 → polarizations i j k=2 := by intro k hk; exact all_positive i j k hi hj hk
  rw [sumN_positive_constant _ _ 2 h]; simp [polarizations,hi,hj]
theorem plane_zero (K : Nat) : plane K 0=K*K := by
  unfold plane
  rw [sumN_positive_constant _ _ K (fun j hj=>line_one_right K j hj),line_zero]; simp
theorem plane_positive (K i : Nat) (hi : i≠0) :
    plane K i=K+K*(1+K*2) := by
  unfold plane
  rw [sumN_positive_constant _ _ (1+K*2) (fun j hj=>line_two K i j hi hj),line_one_left _ _ hi]
theorem count_cube (K : Nat) : count K=2*K*K*K+3*K*K := by
  unfold count
  rw [sumN_positive_constant _ _ (K+K*(1+K*2)) (fun i hi=>plane_positive K i hi),plane_zero]
  grind
#eval count 2
#eval count 64

section Field
variable {K : Type} [Field K]
def normSquared (a b c : K) := a*a+b*b+c*c
def weights (a b c : K) := (a*a/normSquared a b c,b*b/normSquared a b c,c*c/normSquared a b c)
theorem direction_weight_sum (a b c : K) (h : normSquared a b c≠0) :
    (weights a b c).1+(weights a b c).2.1+(weights a b c).2.2=1 := by
  unfold weights normSquared at *
  grind
theorem stress_trace (a b c u : K) (h : normSquared a b c≠0) :
    u*(weights a b c).1+u*(weights a b c).2.1+u*(weights a b c).2.2=u := by
  have H := direction_weight_sum a b c h
  grind
theorem isotropic_cube_weights (a : K) (_h : normSquared a a a≠0) :
    (weights a a a).1=(weights a a a).2.1 ∧ (weights a a a).2.1=(weights a a a).2.2 := by simp [weights]
theorem uniform_scale_weights (a b c scale : K) (h : normSquared a b c≠0)
    (hs : scale≠0) :
    weights (a/scale) (b/scale) (c/scale)=weights a b c := by
  unfold weights normSquared at *
  grind
theorem norm_sum_difference (a b c : K) :
    3*normSquared a b c-(a+b+c)^2=(a-b)^2+(a-c)^2+(b-c)^2 := by unfold normSquared; grind
theorem sum_norm_difference (a b c : K) :
    (a+b+c)^2-normSquared a b c=2*(a*b+a*c+b*c) := by unfold normSquared; grind
section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]
private theorem square_nonnegative (x : K) : 0≤x^2 := by
  by_cases h : 0≤x
  · have q := OrderedRing.mul_nonneg h h
    grind
  · have hn : 0≤ -x := by grind
    have q := OrderedRing.mul_nonneg hn hn
    grind
theorem positive_norm_bounds (a b c : K) (ha : 0≤a) (hb : 0≤b) (hc : 0≤c) :
    normSquared a b c≤(a+b+c)^2 ∧ (a+b+c)^2≤3*normSquared a b c := by
  have ab := OrderedRing.mul_nonneg ha hb
  have ac := OrderedRing.mul_nonneg ha hc
  have bc := OrderedRing.mul_nonneg hb hc
  have h1 := sum_norm_difference a b c
  have h2 := norm_sum_difference a b c
  have sa := square_nonnegative (a-b)
  have sb := square_nonnegative (a-c)
  have sc := square_nonnegative (b-c)
  grind
end Ordered
/-- Finite geometric prefix algebra used by the tail comparator. -/
def geom (r : K) : Nat → K
  | 0 => 1
  | n+1 => 1+r*geom r n
theorem geometric_prefix (r : K) (n : Nat) :
    (1-r)*geom r n=1-r^(n+1) := by
  induction n with
  | zero => simp [geom]; grind
  | succ n ih => simp only [geom,Nat.add_assoc,Semiring.pow_succ] at *; grind
end Field
end ThermoKit.FinitePhoton
