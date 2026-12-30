import ThermoKit.Core

/-! Exact reference laws for a dilute selectively permeable membrane.
The solvent is incompressible, solute counts are fixed, and temperature is
common. This certifies algebraic algorithms, not IEEE rounding, material
parameters, or the continuum nonideal theory. -/
open Lean.Grind
namespace ThermoKit.Osmosis
variable {K : Type} [Field K]

def volumes (l r q : K) := (l-q,r+q)
def osmoticPressure (rT osmoles volume : K) := rT*osmoles/volume
def driving (l r a b rT kl kr ext q : K) :=
  ext + kl*(l-q) - kr*(r+q) -
    (osmoticPressure rT a (l-q)-osmoticPressure rT b (r+q))
def stiffness (l r a b rT kl kr q₀ q₁ : K) :=
  kl+kr+rT*(a/((l-q₀)*(l-q₁))+b/((r+q₀)*(r+q₁)))
def implicitResidual (l r a b rT kl kr ext q₀ gain q : K) :=
  q-q₀-gain*driving l r a b rT kl kr ext q

theorem volume_conservation (l r q : K) :
    (volumes l r q).1+(volumes l r q).2 = l+r := by unfold volumes; grind
theorem exchange_increment (l r q₀ q₁ : K) :
    (volumes l r q₁).1-(volumes l r q₀).1 = -((volumes l r q₁).2-(volumes l r q₀).2) := by
  unfold volumes; grind
theorem vanthoff (rT a i v : K) :
    osmoticPressure rT (i*a) v = i*osmoticPressure rT a v := by unfold osmoticPressure; grind
theorem balanced_equal (l a rT k ext : K) :
    driving l l a a rT k k ext 0 = ext := by unfold driving osmoticPressure; grind
theorem swapping (l r a b rT kl kr ext q : K) :
    driving r l b a rT kr kl (-ext) (-q) = -driving l r a b rT kl kr ext q := by
  unfold driving osmoticPressure; grind

/-- Secant identity gives strict monotonicity whenever the effective
stiffness is positive; all denominators must be nonzero. -/
theorem secant (l r a b rT kl kr ext q₀ q₁ : K)
    (hl₀ : l-q₀ ≠ 0) (hl₁ : l-q₁ ≠ 0) (hr₀ : r+q₀ ≠ 0) (hr₁ : r+q₁ ≠ 0) :
    driving l r a b rT kl kr ext q₁ - driving l r a b rT kl kr ext q₀ =
    -(q₁-q₀)*stiffness l r a b rT kl kr q₀ q₁ := by
  unfold driving osmoticPressure stiffness
  grind
theorem implicit_secant (l r a b rT kl kr ext q₀ gain x y : K)
    (hl₀ : l-x ≠ 0) (hl₁ : l-y ≠ 0) (hr₀ : r+x ≠ 0) (hr₁ : r+y ≠ 0) :
    implicitResidual l r a b rT kl kr ext q₀ gain y -
      implicitResidual l r a b rT kl kr ext q₀ gain x =
    (y-x)*(1+gain*stiffness l r a b rT kl kr x y) := by
  have h := secant l r a b rT kl kr ext x y hl₀ hl₁ hr₀ hr₁
  unfold implicitResidual
  grind

section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]

theorem positive_volume {l r q : K} (lo : -r < q) (hi : q < l) :
    0 < (volumes l r q).1 ∧ 0 < (volumes l r q).2 := by unfold volumes; grind

/-- On the physical domain each reciprocal-volume contribution is
nonnegative, hence the effective stiffness is nonnegative. -/
theorem stiffness_nonnegative (l r a b rT kl kr x y : K)
    (a₀ : 0 ≤ a) (b₀ : 0 ≤ b) (t₀ : 0 ≤ rT) (kl₀ : 0 ≤ kl) (kr₀ : 0 ≤ kr)
    (lx : 0 < l-x) (ly : 0 < l-y) (rx : 0 < r+x) (ry : 0 < r+y) :
    0 ≤ stiffness l r a b rT kl kr x y := by
  have ld := OrderedRing.mul_pos lx ly
  have rd := OrderedRing.mul_pos rx ry
  have al : 0 ≤ a/((l-x)*(l-y)) := by
    apply Classical.byContradiction
    intro h
    have ne : (l-x)*(l-y) ≠ 0 := by grind
    have neg := OrderedRing.mul_pos (show 0 < -(a/((l-x)*(l-y))) by grind) ld
    have eq : -(a/((l-x)*(l-y)))*((l-x)*(l-y)) = -a := by grind
    grind
  have br : 0 ≤ b/((r+x)*(r+y)) := by
    apply Classical.byContradiction
    intro h
    have ne : (r+x)*(r+y) ≠ 0 := by grind
    have neg := OrderedRing.mul_pos (show 0 < -(b/((r+x)*(r+y))) by grind) rd
    have eq : -(b/((r+x)*(r+y)))*((r+x)*(r+y)) = -b := by grind
    grind
  have tot := OrderedRing.mul_nonneg t₀ (show 0 ≤ a/((l-x)*(l-y))+b/((r+x)*(r+y)) by grind)
  unfold stiffness
  grind

theorem monotone_driving (l r a b rT kl kr ext x y : K)
    (hxy : x ≤ y) (lx : 0 < l-x) (ly : 0 < l-y) (rx : 0 < r+x) (ry : 0 < r+y)
    (nonneg : 0 ≤ stiffness l r a b rT kl kr x y) :
    driving l r a b rT kl kr ext y ≤ driving l r a b rT kl kr ext x := by
  have h := secant l r a b rT kl kr ext x y (by grind) (by grind) (by grind) (by grind)
  have z := OrderedRing.mul_nonneg (show 0 ≤ y-x by grind) nonneg
  grind
theorem increasing_implicit (l r a b rT kl kr ext q₀ gain x y : K)
    (hxy : x < y) (lx : 0 < l-x) (ly : 0 < l-y) (rx : 0 < r+x) (ry : 0 < r+y)
    (nonneg : 0 ≤ stiffness l r a b rT kl kr x y) (g : 0 ≤ gain) :
    implicitResidual l r a b rT kl kr ext q₀ gain x <
      implicitResidual l r a b rT kl kr ext q₀ gain y := by
  have h := implicit_secant l r a b rT kl kr ext q₀ gain x y (by grind) (by grind) (by grind) (by grind)
  have z := OrderedRing.mul_nonneg g nonneg
  have k := OrderedRing.mul_pos (show 0 < y-x by grind) (show 0 < 1+gain*stiffness l r a b rT kl kr x y by grind)
  grind

theorem flux_dissipation (gain d dq : K) (g : 0 ≤ gain) (step : dq = gain*d) :
    0 ≤ dq*d := by
  have sq : 0 ≤ d*d := by
    by_cases hd : 0 ≤ d
    · exact OrderedRing.mul_nonneg hd hd
    · have hn : 0 ≤ -d := by grind
      have h := OrderedRing.mul_nonneg hn hn
      grind
  have z := OrderedRing.mul_nonneg g sq
  grind

variable [DecidableRel ((· < ·) : K → K → Prop)]

/-- Exact midpoint for decreasing-function bisection. -/
def midpoint (lo hi : K) := (lo+hi)/2
def bracketStep (f : K → K) (lo hi : K) : K × K :=
  if 0 < f (midpoint lo hi) then (midpoint lo hi,hi) else (lo,midpoint lo hi)
def bracket (f : K → K) (lo hi : K) : Nat → K × K
  | 0 => (lo,hi)
  | n+1 => let p := bracketStep f lo hi; bracket f p.1 p.2 n

theorem bracket_step_signs (f : K → K) (lo hi : K) (a : 0 ≤ f lo) (b : f hi ≤ 0) :
    0 ≤ f (bracketStep f lo hi).1 ∧ f (bracketStep f lo hi).2 ≤ 0 := by
  unfold bracketStep
  split <;> grind
theorem bracket_signs (f : K → K) (lo hi : K) (n : Nat) (a : 0 ≤ f lo) (b : f hi ≤ 0) :
    0 ≤ f (bracket f lo hi n).1 ∧ f (bracket f lo hi n).2 ≤ 0 := by
  induction n generalizing lo hi with
  | zero => simp [bracket,a,b]
  | succ n ih =>
    have h := bracket_step_signs f lo hi a b
    exact ih _ _ h.1 h.2

theorem bracket_step_width (f : K → K) (lo hi : K) (_two : (2:K) ≠ 0) :
    (bracketStep f lo hi).2-(bracketStep f lo hi).1 = (hi-lo)/2 := by
  unfold bracketStep midpoint
  split <;> grind

theorem bracket_step_inside (f : K → K) (lo hi : K) (h : lo ≤ hi) :
    lo ≤ (bracketStep f lo hi).1 ∧ (bracketStep f lo hi).2 ≤ hi ∧
      (bracketStep f lo hi).1 ≤ (bracketStep f lo hi).2 := by
  have hm : 2*midpoint lo hi = lo+hi := by unfold midpoint; grind
  have bounds : lo ≤ midpoint lo hi ∧ midpoint lo hi ≤ hi := by grind
  unfold bracketStep
  split <;> grind

end Ordered

/-- Exact contraction in the hydro-only linear test case. -/
def linearStep (star q gain k : K) := (q+gain*k*star)/(1+gain*k)
theorem linear_step_residual (star q gain k : K) (h : 1+gain*k ≠ 0) :
    linearStep star q gain k - q = gain*k*(star-linearStep star q gain k) := by
  unfold linearStep; grind
theorem linear_step_error (star q gain k : K) (h : 1+gain*k ≠ 0) :
    linearStep star q gain k-star = (q-star)/(1+gain*k) := by
  unfold linearStep; grind
end ThermoKit.Osmosis
