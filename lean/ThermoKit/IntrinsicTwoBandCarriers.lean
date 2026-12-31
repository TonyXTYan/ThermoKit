import ThermoKit.Core
open Lean.Grind
namespace ThermoKit.IntrinsicTwoBandCarriers
variable {K : Type} [Field K]
def prefactorSquared (g m : K) := g^2*m^3
def occupancy (z : K) := z/(1+z)
def complement (z : K) := 1/(1+z)
def electronEta (z gap : K) := z-gap/2
def holeEta (z gap : K) := -z-gap/2
theorem eta_sum [IsCharP K 0] (z gap : K) : electronEta z gap+holeEta z gap= -gap := by unfold electronEta holeEta; grind
theorem eta_mirror (z gap : K) : electronEta (-z) gap=holeEta z gap := by unfold electronEta holeEta; grind
theorem occupancy_complement (z : K) (h:1+z≠0) : occupancy z+complement z=1 := by unfold occupancy complement; grind
theorem prefactor_product (g m s : K) (h:s*s=m^3) : (g*s)^2=prefactorSquared g m := by unfold prefactorSquared; grind
theorem log_slope_mirror (rc rh : K) : rc+rh=rh+rc := by grind
section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]
theorem square_positive_unique (a b : K) (ha:0<a) (hb:0<b) (h:a^2=b^2) : a=b := by
  have f : (a-b)*(a+b)=0 := by grind
  have p : a+b≠0 := by grind
  grind
theorem positive_inverse (d : K) (hd:0<d) : 0<d⁻¹ := by
  by_cases h:0<d⁻¹
  · exact h
  · have q : 0≤ -(d⁻¹) := by grind
    have p := OrderedRing.mul_nonneg (show 0≤d by grind) q
    have e : d*d⁻¹=1 := by grind
    grind
theorem slope_positive (dc dh rc rh : K) (hc:0<dc) (hh:0<dh) (h1:0<rc) (h2:0<rh) :
    0<rc/dc+rh/dh := by
  have p := OrderedRing.mul_pos h1 (positive_inverse dc hc)
  have q := OrderedRing.mul_pos h2 (positive_inverse dh hh)
  grind
def neutrality (n p : K→K) (z : K) := n z-p z
theorem monotone_neutrality (n p : K→K) (a b : K) (h:a<b) (hn:n a<n b) (hp:p b<p a) :
    neutrality n p a<neutrality n p b := by unfold neutrality; grind
theorem unique_neutrality (n p : K→K) (mono:∀ a b,a<b→neutrality n p a<neutrality n p b) (a b : K)
    (ha:neutrality n p a=0) (hb:neutrality n p b=0) : a=b := by
  by_cases e:a=b
  · exact e
  by_cases h:a<b
  · have q := mono a b h
    grind
  · have h' : b<a := by grind
    have q := mono b a h'
    grind
theorem mirror_zero (n p : K→K) (z : K) (h:neutrality n p z=0) :
  neutrality (fun a=>p (-a)) (fun a=>n (-a)) (-z)=0 := by unfold neutrality at *; grind
theorem exact_symmetry (f : K→K) : neutrality (fun z=>f z) (fun z=>f (-z)) 0=0 := by unfold neutrality; grind
end Ordered
/-- Actual rational bracket update for a supplied monotone residual. -/
def bracketStep (f : Rat→Rat) (l h : Rat) : Rat×Rat :=
 let m:=(l+h)/2
 if f m<0 then (m,h) else (l,m)
def steps (f : Rat→Rat) : Nat→Rat×Rat→Rat×Rat
 | 0,p=>p
 | n+1,p=>steps f n (bracketStep f p.1 p.2)
theorem bracket_signs (f : Rat→Rat) (l h : Rat) (hl:f l≤0) (hh:0≤f h) :
    f (bracketStep f l h).1≤0 ∧ 0≤f (bracketStep f l h).2 := by
  by_cases hm:f ((l+h)/2)<0 <;> simp [bracketStep,hm] <;> grind
theorem bracket_width (f : Rat→Rat) (l h : Rat) :
    (bracketStep f l h).2-(bracketStep f l h).1=(h-l)/2 := by
  by_cases hm:f ((l+h)/2)<0 <;> simp [bracketStep,hm] <;> grind
theorem bracket_nested (f : Rat→Rat) (l h : Rat) (hl:l≤h) :
    l≤(bracketStep f l h).1 ∧ (bracketStep f l h).2≤h := by
  by_cases hm:f ((l+h)/2)<0 <;> simp [bracketStep,hm] <;> grind
theorem iterate_width (f : Rat→Rat) (n : Nat) (p : Rat×Rat) :
    (steps f n p).2-(steps f n p).1=(p.2-p.1)/2^n := by
  induction n generalizing p with
  | zero => simp [steps] <;> grind
  | succ n ih =>
    simp [steps,ih,bracket_width]
    grind
def cancelFactor (a b : Nat) : Nat×Nat := (a/Nat.gcd a b,b/Nat.gcd a b)
theorem cancelFactor_equal (a b : Nat) : (cancelFactor a b).1=(cancelFactor a b).2 ↔ a=b := by
  unfold cancelFactor
  constructor
  · intro h
    have ha := Nat.div_mul_cancel (Nat.gcd_dvd_left a b)
    have hb := Nat.div_mul_cancel (Nat.gcd_dvd_right a b)
    grind
  · intro h
    simp [h]
def naturalSquaredPrefactor (g m : Nat) := g^2*m^3
theorem unequal_exact_symmetry : naturalSquaredPrefactor 1 4=naturalSquaredPrefactor 8 1 := by decide
theorem unequal_second_symmetry : 8^2*9^3=(27:Nat)^2*4^3 := by decide
end ThermoKit.IntrinsicTwoBandCarriers
