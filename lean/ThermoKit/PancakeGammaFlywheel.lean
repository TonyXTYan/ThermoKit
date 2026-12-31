import ThermoKit.PancakeGamma

/-! Exact normalized bulk/rotor algebra and RK4 scalar/quadrature
characteristics. The fixed geometry/contact and ideal-gas law are modelling
hypotheses. No proof of host FP, global integration error, periodic engine
operation, or real apparatus. -/
open Lean.Grind
namespace ThermoKit.PancakeGammaFlywheel

def torque (p pe dv:Rat) := (p-pe)*dv
def gasWorkRate (p dv w:Rat) := p*dv*w
def loadPotentialRate (pe dv w:Rat) := pe*dv*w
def passivePower (c w:Rat) := c*w*w
def rotorEnergyRate (p pe dv w f l:Rat) := (torque p pe dv-(f+l)*w)*w
def gasEnergyRate (qh qc work:Rat) := qh+qc-work

theorem torque_stall (p pe:Rat) : torque p pe 0=0 := by unfold torque; grind
theorem rotor_at_stall (p pe dv f l:Rat) : rotorEnergyRate p pe dv 0 f l=0 := by unfold rotorEnergyRate; grind
theorem passive_zero (c:Rat) : passivePower c 0=0 := by unfold passivePower; grind
theorem passive_nonnegative (c w:Rat) (hc:0≤c) : 0≤passivePower c w := by
  have q:=OrderedRing.sq_nonneg (a:=w)
  have p:=Rat.mul_nonneg hc q
  unfold passivePower
  grind
theorem mechanical_energy (p pe dv w f l:Rat) :
    rotorEnergyRate p pe dv w f l+loadPotentialRate pe dv w=
    gasWorkRate p dv w-passivePower f w-passivePower l w := by
  unfold rotorEnergyRate loadPotentialRate torque gasWorkRate passivePower
  grind
theorem combined_energy (p pe dv w f l qh qc:Rat) :
    gasEnergyRate qh qc (gasWorkRate p dv w)+rotorEnergyRate p pe dv w f l+loadPotentialRate pe dv w=
    qh+qc-passivePower f w-passivePower l w := by
  unfold gasEnergyRate
  have q:=mechanical_energy p pe dv w f l
  grind

def heatRate (c ta t:Rat) := c*(ta-t)
def entropyProduction (h k th tc t d w:Rat) :=
    h*(th-t)^2/(th*t)+k*(tc-t)^2/(tc*t)+passivePower d w/tc
theorem entropy_identity (h k th tc t v dv w d:Rat) (_hv:v≠0) (ht:t≠0) (hh:th≠0) (hc:tc≠0) :
    gasEnergyRate (heatRate h th t) (heatRate k tc t) (gasWorkRate (t/v) dv w)/t+
    dv*w/v-heatRate h th t/th-heatRate k tc t/tc+passivePower d w/tc =
    entropyProduction h k th tc t d w := by
  unfold gasEnergyRate heatRate gasWorkRate entropyProduction
  grind
theorem entropy_nonnegative (h k th tc t d w:Rat) (ht:0<t) (hh:0<th) (hc:0<tc)
    (hH:0≤h) (hK:0≤k) (hD:0≤d) : 0≤entropyProduction h k th tc t d w := by
  have a:=Rat.mul_nonneg hH (OrderedRing.sq_nonneg (a:=th-t))
  have b:=Rat.mul_nonneg hK (OrderedRing.sq_nonneg (a:=tc-t))
  have c:=passive_nonnegative d w hD
  have i1:0≤(th*t)⁻¹ := by have q:=Rat.inv_pos.mpr (Rat.mul_pos hh ht);grind
  have i2:0≤(tc*t)⁻¹ := by have q:=Rat.inv_pos.mpr (Rat.mul_pos hc ht);grind
  have i3:0≤tc⁻¹ := by have q:=Rat.inv_pos.mpr hc;grind
  have p:=Rat.mul_nonneg a i1
  have q:=Rat.mul_nonneg b i2
  have r:=Rat.mul_nonneg c i3
  unfold entropyProduction
  grind

def weighted (h a b c d:Rat) := h*(a+2*b+2*c+d)/6
def rk4 (f:Rat→Rat) (x h:Rat) : Rat :=
  let a:=f x
  let b:=f (x+h*a/2)
  let c:=f (x+h*b/2)
  let d:=f (x+h*c)
  x+weighted h a b c d
theorem rk4_stationary (f:Rat→Rat) (x h:Rat) (hf:f x=0) :
    rk4 f x h=x := by simp [rk4,weighted,hf] <;> grind
theorem rk4_constant (x h c:Rat) : rk4 (fun _=>c) x h=x+h*c := by
  simp [rk4,weighted] <;> grind
theorem weighted_nonnegative (h a b c d:Rat) (hh:0≤h) (ha:0≤a) (hb:0≤b) (hc:0≤c) (hd:0≤d) :
    0≤weighted h a b c d := by
  have s:0≤a+2*b+2*c+d := by grind
  have p:=Rat.mul_nonneg hh s
  unfold weighted
  grind
theorem weighted_add (h a b c d u v w x:Rat) :
    weighted h (a+u) (b+v) (c+w) (d+x)=weighted h a b c d+weighted h u v w x := by unfold weighted;grind
theorem weighted_sub (h a b c d u v w x:Rat) :
    weighted h (a-u) (b-v) (c-w) (d-x)=weighted h a b c d-weighted h u v w x := by unfold weighted;grind
/-- Conditional linear ledger closure through the same RK4 quadrature.
This concerns integrating energy rates, not exact endpoint Hamiltonians. -/
theorem weighted_balance (h u1 u2 u3 u4 q1 q2 q3 q4 w1 w2 w3 w4:Rat)
    (h1:u1=q1-w1) (h2:u2=q2-w2) (h3:u3=q3-w3) (h4:u4=q4-w4) :
    weighted h u1 u2 u3 u4=weighted h q1 q2 q3 q4-weighted h w1 w2 w3 w4 := by
  rw [h1,h2,h3,h4,weighted_sub]
theorem residual_add (u k p qh qc W D L:Rat) :
    (u-qh-qc+W)+(k+p-W+D+L)=u+k+p-qh-qc+D+L := by grind
end ThermoKit.PancakeGammaFlywheel
