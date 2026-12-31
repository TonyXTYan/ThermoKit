import ThermoKit.Core

/-! Exact reference algorithms for bounded differential thermal expansion,
density and stress-free geometry, unit-width linear elastic bilayers,
and discrete paired anharmonic coordinate weights. Exponential and
empirical material properties are analytic/model hypotheses; no IEEE
rounding or actual material-strength certification. -/
open Lean.Grind
namespace ThermoKit.ThermalExpansion
variable {K : Type} [Field K]

def logStrain (a b ref f t : K) := (t-f)*(a+b*((f+t)/2-ref))
theorem zero_change (a b ref f : K) : logStrain a b ref f f=0 := by unfold logStrain; grind
theorem reverse (a b ref f t : K) : logStrain a b ref t f = -logStrain a b ref f t := by
  unfold logStrain; grind
theorem composition (a b ref f m t : K) :
    logStrain a b ref f m+logStrain a b ref m t=logStrain a b ref f t := by
  unfold logStrain; grind
theorem constant (a ref f t : K) : logStrain a 0 ref f t = a*(t-f) := by unfold logStrain; grind

def geometry (stretch length area volume : K) :=
  (length*stretch,area*stretch^2,volume*stretch^3)
theorem geometry_compose (s t l a v : K) :
    geometry s ((geometry t l a v).1) ((geometry t l a v).2.1) ((geometry t l a v).2.2) =
      geometry (s*t) l a v := by
  unfold geometry
  apply Prod.ext
  · grind
  · apply Prod.ext <;> grind
theorem area_remainder (e : K) : (1+e)^2-1-2*e=e^2 := by grind
theorem volume_remainder (e : K) : (1+e)^3-1-3*e=3*e^2+e^3 := by grind
theorem mass_conservation (rho volume ratio : K) (h : ratio ≠ 0) :
    (rho/ratio)*(volume*ratio)=rho*volume := by grind

/-- Rational Tanaka density deficit, with constants supplied.
The empirical coefficient selection is independently source documented. -/
def deficit (t tm aa cc dd : K) := (t-tm)^2*(t+aa)/(cc*(t+dd))
def density (rho t tm aa cc dd : K) := rho*(1-deficit t tm aa cc dd)
theorem maximum_value (rho tm aa cc dd : K) :
    density rho tm tm aa cc dd=rho := by unfold density deficit; grind

/-- Factored near-maximum finite difference avoids subtracting
two almost equal density values. -/
def waterG (t aa cc dd : K) := (t+aa)/(cc*(t+dd))
theorem water_g_difference (f t aa cc dd : K)
    (hc : cc ≠ 0) (hf : f+dd ≠ 0) (ht : t+dd ≠ 0) :
    waterG t aa cc dd-waterG f aa cc dd =
      (t-f)*(dd-aa)/(cc*(t+dd)*(f+dd)) := by
  have h₁ : cc*(t+dd) ≠ 0 := by grind
  have h₂ : cc*(f+dd) ≠ 0 := by grind
  have h₃ : cc*(t+dd)*(f+dd) ≠ 0 := by grind
  unfold waterG
  grind

theorem deficit_difference (f t tm aa cc dd : K)
    (hc : cc ≠ 0) (hf : f+dd ≠ 0) (ht : t+dd ≠ 0) :
    deficit t tm aa cc dd-deficit f tm aa cc dd =
    (t-f)*((t+f-2*tm)*waterG t aa cc dd+
      (f-tm)^2*((dd-aa)/(cc*(t+dd)*(f+dd)))) := by
  have d₁ : deficit t tm aa cc dd=(t-tm)^2*waterG t aa cc dd := by unfold deficit waterG; grind
  have d₂ : deficit f tm aa cc dd=(f-tm)^2*waterG f aa cc dd := by unfold deficit waterG; grind
  have g := water_g_difference f t aa cc dd hc hf ht
  rw [d₁,d₂]
  grind

theorem water_mass (rho f t tm aa cc dd v : K)
    (h : density rho t tm aa cc dd ≠ 0) :
    density rho t tm aa cc dd*(v*density rho f tm aa cc dd/density rho t tm aa cc dd) =
      v*density rho f tm aa cc dd := by grind

theorem clearance_factored (r b sr sb : K) (h : sb ≠ 0) :
    r*sr-b*sb=sb*((r-b)+r*(sr/sb-1)) := by grind

def stress (E imposed free : K) := E*(imposed-free)
theorem stress_free (E e : K) : stress E e e=0 := by unfold stress; grind
theorem constrained (E e : K) : stress E 0 e= -E*e := by unfold stress; grind

/-- Unit-width transformed elastic section, centroid-based positive stiffness. -/
def pairWeight (w₁ w₂ : K) := w₁*w₂/(w₁+w₂)
def centroid (w₁ w₂ z₁ z₂ : K) := (w₁*z₁+w₂*z₂)/(w₁+w₂)
def stiffness (w₁ w₂ z₁ z₂ i₁ i₂ : K) :=
  i₁+i₂+pairWeight w₁ w₂*(z₂-z₁)^2
def curvature (w₁ w₂ z₁ z₂ i₁ i₂ mismatch : K) :=
  pairWeight w₁ w₂*(z₂-z₁)*mismatch/stiffness w₁ w₂ z₁ z₂ i₁ i₂

theorem centroid_left (w₁ w₂ z₁ z₂ : K) (h : w₁+w₂ ≠ 0) :
    z₁-centroid w₁ w₂ z₁ z₂ = -w₂/(w₁+w₂)*(z₂-z₁) := by unfold centroid; grind
theorem centroid_right (w₁ w₂ z₁ z₂ : K) (h : w₁+w₂ ≠ 0) :
    z₂-centroid w₁ w₂ z₁ z₂ = w₁/(w₁+w₂)*(z₂-z₁) := by unfold centroid; grind

def bottomMech (w₁ w₂ z₁ z₂ k mismatch z : K) :=
  w₂/(w₁+w₂)*mismatch+k*(z-centroid w₁ w₂ z₁ z₂)
def topMech (w₁ w₂ z₁ z₂ k mismatch z : K) :=
  -w₁/(w₁+w₂)*mismatch+k*(z-centroid w₁ w₂ z₁ z₂)
theorem zero_force (w₁ w₂ z₁ z₂ k m : K) (h : w₁+w₂ ≠ 0) :
    w₁*bottomMech w₁ w₂ z₁ z₂ k m z₁+w₂*topMech w₁ w₂ z₁ z₂ k m z₂=0 := by
  have l := centroid_left w₁ w₂ z₁ z₂ h
  have r := centroid_right w₁ w₂ z₁ z₂ h
  unfold bottomMech topMech
  grind

set_option maxRecDepth 2000 in
set_option maxHeartbeats 1000000 in
theorem moment_identity (w₁ w₂ z₁ z₂ i₁ i₂ k m : K) (h : w₁+w₂ ≠ 0) :
    w₁*bottomMech w₁ w₂ z₁ z₂ k m z₁*(z₁-centroid w₁ w₂ z₁ z₂)+
    w₂*topMech w₁ w₂ z₁ z₂ k m z₂*(z₂-centroid w₁ w₂ z₁ z₂)+
      k*(i₁+i₂)=k*stiffness w₁ w₂ z₁ z₂ i₁ i₂-pairWeight w₁ w₂*(z₂-z₁)*m := by
  have l := centroid_left w₁ w₂ z₁ z₂ h
  have r := centroid_right w₁ w₂ z₁ z₂ h
  unfold bottomMech topMech stiffness pairWeight
  grind

theorem bending_balance (w₁ w₂ z₁ z₂ i₁ i₂ m : K)
    (h : stiffness w₁ w₂ z₁ z₂ i₁ i₂ ≠ 0) :
    curvature w₁ w₂ z₁ z₂ i₁ i₂ m*stiffness w₁ w₂ z₁ z₂ i₁ i₂ =
      pairWeight w₁ w₂*(z₂-z₁)*m := by unfold curvature; grind
theorem moment_zero (w₁ w₂ z₁ z₂ i₁ i₂ m : K)
    (h : w₁+w₂ ≠ 0) (hs : stiffness w₁ w₂ z₁ z₂ i₁ i₂ ≠ 0) :
    let k := curvature w₁ w₂ z₁ z₂ i₁ i₂ m
    w₁*bottomMech w₁ w₂ z₁ z₂ k m z₁*(z₁-centroid w₁ w₂ z₁ z₂)+
    w₂*topMech w₁ w₂ z₁ z₂ k m z₂*(z₂-centroid w₁ w₂ z₁ z₂)+k*(i₁+i₂)=0 := by
  dsimp
  rw [moment_identity w₁ w₂ z₁ z₂ i₁ i₂ _ m h, bending_balance w₁ w₂ z₁ z₂ i₁ i₂ m hs]
  grind

theorem identical_layer_strain (w₁ w₂ z₁ z₂ i₁ i₂ : K) :
    curvature w₁ w₂ z₁ z₂ i₁ i₂ 0=0 := by unfold curvature; grind

/-- Exact algebraic completion of square for the anharmonic well. -/
def potential (a b c x : K) := a*x^2+b*x^3+c*x^4
theorem completed_square [IsCharP K 0] (a b c x : K) (h : c ≠ 0) :
    potential a b c x = x^2*(c*(x+b/(2*c))^2+a-b^2/(4*c)) := by
  unfold potential
  grind
theorem stationary_factor [IsCharP K 0] (a b c x : K) (h : c ≠ 0) :
    2*a+3*b*x+4*c*x^2 = 4*c*(x+3*b/(8*c))^2+2*a-9*b^2/(16*c) := by grind

def oddMoment (x wm wp : Nat → K) : Nat → K
  | 0 => 0
  | n+1 => oddMoment x wm wp n+x n*(wp n-wm n)
theorem mirror_moment (x wm wp : Nat → K) (n : Nat) :
    oddMoment x wp wm n= -oddMoment x wm wp n := by
  induction n with
  | zero => simp [oddMoment]; grind
  | succ n ih => simp [oddMoment,ih]; grind
theorem symmetric_moment (x w : Nat → K) (n : Nat) :
    oddMoment x w w n=0 := by
  induction n with
  | zero => simp [oddMoment]
  | succ n ih => simp [oddMoment,ih]; grind

section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]

theorem square_nonnegative (x : K) : 0 ≤ x*x := by
  by_cases h : 0 ≤ x
  · exact OrderedRing.mul_nonneg h h
  · have hn : 0 ≤ -x := by grind
    have p := OrderedRing.mul_nonneg hn hn
    grind

theorem div_nonnegative (x y : K) (hx : 0 ≤ x) (hy : 0 < y) : 0 ≤ x/y := by
  have h : y ≠ 0 := by grind
  have eq : (x/y)*y=x := Field.div_mul_cancel h
  apply Classical.byContradiction
  intro neg
  have p := OrderedRing.mul_pos (show 0 < -(x/y) by grind) hy
  grind

theorem density_bounded (rho t tm aa cc dd : K) (hr : 0 ≤ rho)
    (ha : 0 ≤ t+aa) (hc : 0 < cc) (hd : 0 < t+dd) :
    density rho t tm aa cc dd ≤ rho := by
  have num := OrderedRing.mul_nonneg (square_nonnegative (t-tm)) ha
  have den := OrderedRing.mul_pos hc hd
  have d : 0 ≤ deficit t tm aa cc dd := by
    unfold deficit
    have h := div_nonnegative ((t-tm)*(t-tm)*(t+aa)) (cc*(t+dd)) num den
    grind
  have p := OrderedRing.mul_nonneg hr d
  unfold density; grind

theorem pair_nonnegative (w₁ w₂ : K) (h₁ : 0 < w₁) (h₂ : 0 < w₂) :
    0 ≤ pairWeight w₁ w₂ := by
  unfold pairWeight
  exact div_nonnegative _ _ (OrderedRing.mul_nonneg (by grind) (by grind)) (by grind)

theorem stationary_only_zero [IsCharP K 0] (a b c x : K) (hc : 0 < c)
    (gap : 0 < 2*a-9*b^2/(16*c)) (root : x*(2*a+3*b*x+4*c*x^2)=0) : x=0 := by
  have ident := stationary_factor a b c x (by grind)
  have sq := square_nonnegative (x+3*b/(8*c))
  have p := OrderedRing.mul_nonneg (show 0 ≤ 4*c by grind) sq
  have positive : 0 < 2*a+3*b*x+4*c*x^2 := by grind
  grind

theorem sign_moment (x wm wp : Nat → K) (n : Nat)
    (hx : ∀ j, 0 ≤ x j) (hw : ∀ j, wp j ≤ wm j) : oddMoment x wm wp n ≤ 0 := by
  induction n with
  | zero => simp [oddMoment]
  | succ n ih =>
    have v := OrderedRing.mul_nonneg (hx n) (show 0 ≤ wm n-wp n by grind [hw n])
    simp [oddMoment]; grind

theorem positive_stiffness (w₁ w₂ z₁ z₂ i₁ i₂ : K)
    (hp : 0 ≤ pairWeight w₁ w₂) (hi : 0 < i₁) (hj : 0 ≤ i₂) :
    0 < stiffness w₁ w₂ z₁ z₂ i₁ i₂ := by
  have sq : 0 ≤ (z₂-z₁)*(z₂-z₁) := by
    by_cases h : 0 ≤ z₂-z₁
    · exact OrderedRing.mul_nonneg h h
    · have m : 0 ≤ -(z₂-z₁) := by grind
      have p := OrderedRing.mul_nonneg m m
      grind
  have p := OrderedRing.mul_nonneg hp sq
  unfold stiffness; grind
end Ordered
end ThermoKit.ThermalExpansion
