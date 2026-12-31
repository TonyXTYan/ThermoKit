import ThermoKit.OsmoticMembrane
open Lean.Grind
namespace ThermoKit.SelectiveMembrane
variable {K : Type} [Field K]
/-- Same transfer coordinates for solvent and solute, with independent totals. -/
def compartments (l r a b q s : K) := ((l-q,r+q),(a-s,b+s))
theorem solvent_conservation (l r a b q s : K) :
  (compartments l r a b q s).1.1+(compartments l r a b q s).1.2=l+r := by unfold compartments; grind
theorem solute_conservation (l r a b q s : K) :
  (compartments l r a b q s).2.1+(compartments l r a b q s).2.2=a+b := by unfold compartments; grind
def ratioNumerator (l r a b s : K) := (a-s)*r-(b+s)*l
theorem ratio_numerator_secant (l r a b x y : K) :
  ratioNumerator l r a b y-ratioNumerator l r a b x=-(y-x)*(l+r) := by unfold ratioNumerator; grind
def equalTransfer (l r a b : K) := (a*r-b*l)/(l+r)
theorem equal_transfer_root (l r a b : K) (h : l+r ≠ 0) :
  ratioNumerator l r a b (equalTransfer l r a b)=0 := by unfold ratioNumerator equalTransfer; grind
theorem mirror (l r a b s : K) :
  ratioNumerator r l b a (-s)= -ratioNumerator l r a b s := by unfold ratioNumerator; grind
def logDrive (Lg : K → K) (l r a b s : K) := Lg ((a-s)/l)-Lg ((b+s)/r)
def residual (Lg : K → K) (l r a b initial gain s : K) := s-initial-gain*logDrive Lg l r a b s
theorem residual_secant (Lg : K → K) (l r a b initial gain x y : K) :
  residual Lg l r a b initial gain y-residual Lg l r a b initial gain x =
  y-x+gain*(logDrive Lg l r a b x-logDrive Lg l r a b y) := by unfold residual; grind
theorem zero_gain (Lg : K → K) (l r a b initial s : K) :
  residual Lg l r a b initial 0 s=s-initial := by unfold residual; grind
theorem energy_telescopes (F : K → K → K) (q₀ s₀ q₁ s₁ : K) :
  F q₁ s₀-F q₀ s₀+(F q₁ s₁-F q₁ s₀)=F q₁ s₁-F q₀ s₀ := by grind
section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]
theorem positive_amount (a b s : K) (lo : -b < s) (hi : s < a) :
  0<a-s ∧ 0<b+s := by grind
/-- Under the monotone log-drive hypothesis (positive concentrations,
strictly increasing log), the actual implicit residual is increasing. -/
theorem increasing_residual (Lg : K → K) (l r a b initial gain x y : K)
    (hxy : x<y) (hg : 0≤gain)
    (hm : logDrive Lg l r a b y≤logDrive Lg l r a b x) :
  residual Lg l r a b initial gain x < residual Lg l r a b initial gain y := by
  have h := residual_secant Lg l r a b initial gain x y
  have z := OrderedRing.mul_nonneg hg (show 0≤logDrive Lg l r a b x-logDrive Lg l r a b y by grind)
  grind
/-- A convex free energy has a supporting tangent at the implicit endpoint.
For solvent and solute each drive is the negative derivative up to positive units. -/
theorem implicit_descent (F : K → K) (initial final gain drive scale : K)
    (hg : 0≤gain) (hs : 0≤scale) (step : final-initial=gain*drive)
    (tangent : F initial ≥ F final + (-scale*drive)*(initial-final)) :
  F final≤F initial := by
  have h := ThermoKit.Osmosis.flux_dissipation gain drive (final-initial) hg step
  have z := OrderedRing.mul_nonneg hs h
  have p : scale*((final-initial)*drive)=(-scale*drive)*(initial-final) := by grind
  grind
theorem split_descent (F : K → K → K) (q₀ s₀ q₁ s₁ : K)
    (h₁ : F q₁ s₀≤F q₀ s₀) (h₂ : F q₁ s₁≤F q₁ s₀) : F q₁ s₁≤F q₀ s₀ := by grind
variable [DecidableRel ((· < ·) : K → K → Prop)]
/-- Increasing residual bisection: reuse verified decreasing-sign bracket
on the negative residual. Nat fuel is a structural iteration cap. -/
def soluteBracket (f : K → K) (lo hi : K) (fuel : Nat) :=
  ThermoKit.Osmosis.bracket (fun x=> -f x) lo hi fuel
theorem solute_bracket_signs (f : K → K) (lo hi : K) (n : Nat)
    (a : f lo≤0) (b : 0≤f hi) :
  f (soluteBracket f lo hi n).1≤0 ∧ 0≤f (soluteBracket f lo hi n).2 := by
  have h := ThermoKit.Osmosis.bracket_signs (fun x=> -f x) lo hi n (by grind) (by grind)
  unfold soluteBracket
  grind
end Ordered
end ThermoKit.SelectiveMembrane
