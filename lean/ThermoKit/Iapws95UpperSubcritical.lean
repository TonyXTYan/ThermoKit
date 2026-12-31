import ThermoKit.Iapws95Water

/-! Additional exact algebra of the bounded separated corridor and inverse
Jacobian comparison indicator. Inputs to these algorithms are supplied exact
rational seeds/derivatives/residual limits; no rigorous EOS evaluation error,
empirical density interval or critical singular-limit theorem is claimed. -/
open Lean.Grind
namespace ThermoKit.Iapws95UpperSubcritical

def liquidLower (rc seed gap:Rat) : Rat :=
  if rc+gap/20≥seed-3*gap/20 then rc+gap/20 else seed-3*gap/20
def vapourUpper (rc seed gap:Rat) : Rat :=
  if rc-gap/20≤seed+3*gap/20 then rc-gap/20 else seed+3*gap/20

theorem liquid_above_critical (rc seed gap:Rat) (h:0<gap) :
    rc<liquidLower rc seed gap := by
  unfold liquidLower;split <;> grind
theorem vapour_below_critical (rc seed gap:Rat) (h:0<gap) :
    vapourUpper rc seed gap<rc := by
  unfold vapourUpper;split <;> grind
theorem separated_bands (rc l0 v0 gap l v:Rat) (h:0<gap)
    (hl:liquidLower rc l0 gap≤l) (hv:v≤vapourUpper rc v0 gap) :
    v<rc ∧ rc<l ∧ gap/10≤l-v := by
  have a:rc+gap/20≤liquidLower rc l0 gap := by unfold liquidLower;split <;> grind
  have b:vapourUpper rc v0 gap≤rc-gap/20 := by unfold vapourUpper;split <;> grind
  grind

def acceptedSeparation (rc seedGap l v kl kv:Rat) : Bool :=
  decide (seedGap/2<l-v ∧ v<rc ∧ rc<l ∧ 0<kl ∧ 0<kv)
theorem accepted_positive_gap (rc sg l v kl kv:Rat) (h:acceptedSeparation rc sg l v kl kv=true) :
    v<l := by simp [acceptedSeparation] at h; grind
theorem accepted_stiffness (rc sg l v kl kv:Rat) (h:acceptedSeparation rc sg l v kl kv=true) :
    0<kl ∧ 0<kv := by simp [acceptedSeparation] at h; grind

def indicator (delta gap stiffness ps gs:Rat) : Rat :=
  (ps+delta*gs)/(gap*stiffness)
theorem inverse_component_bound (delta den ps gs fp fg:Rat)
    (hd:0<den) (hdelta:0≤delta)
    (hp1:-ps≤fp) (hp2:fp≤ps) (hg1:-gs≤fg) (hg2:fg≤gs) :
    -(ps+delta*gs)/den≤(-fp+delta*fg)/den ∧
    (-fp+delta*fg)/den≤(ps+delta*gs)/den := by
  have l:=Rat.mul_le_mul_of_nonneg_left hg1 hdelta
  have u:=Rat.mul_le_mul_of_nonneg_left hg2 hdelta
  have lo:-(ps+delta*gs)≤-fp+delta*fg := by grind
  have hi:-fp+delta*fg≤ps+delta*gs := by grind
  have inv : 0≤den⁻¹ := by have h:=Rat.inv_pos.mpr hd; grind
  exact ⟨Rat.mul_le_mul_of_nonneg_right lo inv,Rat.mul_le_mul_of_nonneg_right hi inv⟩
theorem newton_indicator_bound (l v kl kv ps gs fp fg:Rat)
    (hgap:v<l) (hv:0≤v) (hl:0≤l) (hkl:0<kl) (hkv:0<kv)
    (hp1:-ps≤fp) (hp2:fp≤ps) (hg1:-gs≤fg) (hg2:fg≤gs) :
    -(indicator v (l-v) kl ps gs)≤(Iapws95Water.newtonPair l v kl kv fp fg).1 ∧
    (Iapws95Water.newtonPair l v kl kv fp fg).1≤indicator v (l-v) kl ps gs ∧
    -(indicator l (l-v) kv ps gs)≤(Iapws95Water.newtonPair l v kl kv fp fg).2 ∧
    (Iapws95Water.newtonPair l v kl kv fp fg).2≤indicator l (l-v) kv ps gs := by
  have g:0<l-v := by grind
  have a:=inverse_component_bound v ((l-v)*kl) ps gs fp fg (Rat.mul_pos g hkl) hv hp1 hp2 hg1 hg2
  have b:=inverse_component_bound l ((l-v)*kv) ps gs fp fg (Rat.mul_pos g hkv) hl hp1 hp2 hg1 hg2
  unfold indicator Iapws95Water.newtonPair
  have e1:-(ps+v*gs)/((l-v)*kl)= -((ps+v*gs)/((l-v)*kl)) := by grind
  have e2:-(ps+l*gs)/((l-v)*kv)= -((ps+l*gs)/((l-v)*kv)) := by grind
  exact ⟨e1 ▸ a.1,a.2,e2 ▸ b.1,b.2⟩

theorem latent_residual_is_gibbs_difference (hl hv sl sv t gl gv:Rat)
    (h1:hl=gl+t*sl) (h2:hv=gv+t*sv) :
    hv-hl-t*(sv-sl)=gv-gl := by grind
theorem positive_clapeyron (sl sv vl vv:Rat) (hs:sl<sv) (hv:vl<vv) :
    0<Iapws95Water.clapeyron sl sv vl vv := by
  unfold Iapws95Water.clapeyron
  have h1:0<sv-sl := by grind
  have h2:0<vv-vl := by grind
  exact Rat.mul_pos h1 (Rat.inv_pos.mpr h2)
end ThermoKit.Iapws95UpperSubcritical
