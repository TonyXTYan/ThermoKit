import ThermoKit.Core
open Lean.Grind
namespace ThermoKit.WaterCoexistenceQuality
variable {K : Type} [Field K]
def mix (a b x : K) := (1-x)*a+x*b
def fraction (a b v : K) := (v-a)/(b-a)
def masses (m x : K) := (m*(1-x),m*x)
def enthalpy (u p v : K) := u+p*v
def gibbs (h t s : K) := h-t*s
theorem endpoints (a b : K) : mix a b 0=a ∧ mix a b 1=b := by unfold mix; constructor <;> grind
theorem inverse (a b x : K) (h : a ≠ b) : fraction a b (mix a b x)=x := by unfold fraction mix; grind
theorem reconstruction (a b v : K) (h : a ≠ b) : mix a b (fraction a b v)=v := by unfold fraction mix; grind
theorem mass_sum (m x : K) : (masses m x).1+(masses m x).2=m := by unfold masses; grind
theorem volume_sum (m x a b : K) : (masses m x).1*a+(masses m x).2*b=m*mix a b x := by unfold masses mix; grind
theorem affine_enthalpy (u1 u2 v1 v2 p x : K) : mix (enthalpy u1 p v1) (enthalpy u2 p v2) x=enthalpy (mix u1 u2 x) p (mix v1 v2 x) := by unfold mix enthalpy; grind
theorem affine_gibbs (h1 h2 s1 s2 t x : K) : mix (gibbs h1 t s1) (gibbs h2 t s2) x=gibbs (mix h1 h2 x) t (mix s1 s2 x) := by unfold mix gibbs; grind
theorem coexistence_gibbs (h1 h2 s1 s2 t x : K) (eq : gibbs h1 t s1=gibbs h2 t s2) : gibbs (mix h1 h2 x) t (mix s1 s2 x)=gibbs h1 t s1 := by
  unfold gibbs mix at *; grind
theorem latent_identity (h1 h2 s1 s2 t : K) : h2-h1-t*(s2-s1)=gibbs h2 t s2-gibbs h1 t s1 := by unfold gibbs; grind
theorem shift_error (a b x da db : K) (h : a+da ≠ b+db) :
    fraction (a+da) (b+db) (mix a b x)-x = -mix da db x/(b+db-a-da) := by
  unfold fraction mix; grind
section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]
theorem increasing (a b x : K) (hab : a ≤ b) (hx : 0 ≤ x) (hx1 : x ≤ 1) : a ≤ mix a b x ∧ mix a b x ≤ b := by
  have p := OrderedRing.mul_nonneg hx (show 0 ≤ b-a by grind)
  have q := OrderedRing.mul_nonneg (show 0 ≤ 1-x by grind) (show 0 ≤ b-a by grind)
  unfold mix; grind
theorem decreasing (a b x : K) (hab : b ≤ a) (hx : 0 ≤ x) (hx1 : x ≤ 1) : b ≤ mix a b x ∧ mix a b x ≤ a := by
  have h := increasing b a (1-x) hab (by grind) (by grind)
  unfold mix at *; grind
theorem positive_masses (m x : K) (hm : 0 ≤ m) (hx : 0 ≤ x) (hx1 : x ≤ 1) : 0 ≤ (masses m x).1 ∧ 0 ≤ (masses m x).2 := by
  unfold masses
  exact ⟨OrderedRing.mul_nonneg hm (show 0 ≤ 1-x by grind),OrderedRing.mul_nonneg hm hx⟩
theorem bounded_shift_numerator (da db x e : K) (hx : 0 ≤ x) (hx1 : x ≤ 1)
    (ha : -e ≤ da ∧ da ≤ e) (hb : -e ≤ db ∧ db ≤ e) : -e ≤ mix da db x ∧ mix da db x ≤ e := by
  have p := OrderedRing.mul_nonneg hx (show 0 ≤ db+e by grind)
  have q := OrderedRing.mul_nonneg (show 0 ≤ 1-x by grind) (show 0 ≤ da+e by grind)
  have r := OrderedRing.mul_nonneg hx (show 0 ≤ e-db by grind)
  have s := OrderedRing.mul_nonneg (show 0 ≤ 1-x by grind) (show 0 ≤ e-da by grind)
  unfold mix; grind
end Ordered
end ThermoKit.WaterCoexistenceQuality
