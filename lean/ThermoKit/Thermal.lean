import ThermoKit.Core

/-!
# Steam, refrigeration and flow separation

These steady-flow balances neglect gravity and account for specific
energy in kJ/kg. Pressure in kPa times specific volume in m³/kg uses
the same unit. Saturation temperatures and vortex temperatures are in K.
-/

open Lean.Grind
namespace ThermoKit
variable {K : Type} [Field K]

namespace Fluid

/-- The four interpolation weights of the property table reproduce
every cubic in the local row coordinate. This does not bound the error
for a non-polynomial fluid property. -/
theorem interpolate_cubic [IsCharP K 0] (a b c d x : K) :
    let p := fun z : K => a + b*z + c*z^2 + d*z^3
    (-(x-1)*(x-2)*(x-3)/6*p 0 + x*(x-2)*(x-3)/2*p 1
      - x*(x-1)*(x-3)/2*p 2 + x*(x-1)*(x-2)/6*p 3) = p x := by
  dsimp
  grind

/-- Equal specific Gibbs energy fixes the entropy jump at saturation. -/
theorem saturation {hf hg sf sg t : K} (ht : t ≠ 0) (equilibrium : hf-t*sf = hg-t*sg) :
    sg = sf + (hg-hf)/t := by grind

/-- Using the same vapour quality x for h and s preserves the specific
Gibbs energy through the two-phase region. -/
theorem wet_mixture (hf hg sf sg t x : K) (equilibrium : hf-t*sf = hg-t*sg) :
    hf+x*(hg-hf)-t*(sf+x*(sg-sf)) = hf-t*sf := by grind

end Fluid

namespace Rankine

/-- Integrating the model's linear specific volume by the trapezium
rule gives the pump work formula. dp is the pressure rise. -/
theorem pump_work [IsCharP K 0] (vf κ dp : K) :
    let v₂ := vf*(1-κ*dp)
    (vf+v₂)/2*dp = vf*dp*(1-κ*dp/2) := by
  dsimp
  grind

/-- Net heat equals the turbine work less pump input, with signed
changes computed from the four station enthalpies. -/
theorem cycle_energy (h₁ h₂ h₃ h₄ : K) :
    (h₃-h₂) - (h₄-h₁) = (h₃-h₄) - (h₂-h₁) := by grind

/-- The turbine efficiency multiplies the ideal enthalpy drop. -/
theorem efficiency (h₁ h₂ h₃ h₄s η : K) (boiler : h₃-h₂ ≠ 0) :
    let h₄ := h₃-η*(h₃-h₄s)
    1 - (h₄-h₁)/(h₃-h₂) = (η*(h₃-h₄s)-(h₂-h₁))/(h₃-h₂) := by
  dsimp
  grind

end Rankine

namespace Refrigeration

/-- Compressor input and cold-side heating of the flowing refrigerant
equal the heat rejected to the room when the valve is isenthalpic. -/
theorem energy {h₁ h₂ h₃ h₄ : K} (throttle : h₄ = h₃) :
    (h₂-h₁) + (h₁-h₄) = h₂-h₃ := by grind

/-- Coefficients of performance defined using the same work input. -/
theorem cop {h₁ h₂ h₃ h₄ : K} (throttle : h₄ = h₃) (work : h₂-h₁ ≠ 0) :
    (h₂-h₃)/(h₂-h₁) = 1 + (h₁-h₄)/(h₂-h₁) := by grind

/-- Refrigeration COP is proportional to compressor efficiency when
the inlet, isentropic outlet and evaporator inlet enthalpies stay fixed. -/
theorem compressor (h₁ h₂s h₄ η : K) (eff : η ≠ 0) (rise : h₂s-h₁ ≠ 0) :
    (h₁-h₄)/((h₁+(h₂s-h₁)/η)-h₁) = η*((h₁-h₄)/(h₂s-h₁)) := by grind

end Refrigeration

namespace Vortex

def cold (t f span : K) := t - (1-f)*span
def hot (t f span : K) := t + f*span
def cooling (cp f span : K) := cp*f*(1-f)*span

/-- Both outlets carry the entire incoming stagnation enthalpy. -/
theorem separation (t f span cp : K) :
    f*cp*cold t f span + (1-f)*cp*hot t f span = cp*t := by
  unfold cold hot
  grind

/-- Each outlet accounts for the same heat transfer per kg of supplied air. -/
theorem transfer (t f span cp : K) :
    f*cp*(t-cold t f span) = cooling cp f span ∧
    (1-f)*cp*(hot t f span-t) = cooling cp f span := by
  unfold cold hot cooling
  grind

/-- The model fixes the temperature separation independently of f. Under
that assumption the 50/50 split maximises cooling, even at zero span. -/
theorem maximum [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]
    (cp span f : K) (specificHeat : 0 ≤ cp) (gap : 0 ≤ span) :
    cooling cp f span ≤ cooling cp (1/2) span := by
  have square := OrderedRing.sq_nonneg (a := f-1/2)
  have pos := OrderedRing.mul_nonneg (OrderedRing.mul_nonneg specificHeat gap) square
  have identity : cooling cp (1/2) span - cooling cp f span = cp*span*(f-1/2)^2 := by
    unfold cooling
    grind
  grind

end Vortex

namespace Refrigeration

/-- A refrigerator whose valve keeps h and whose evaporator boils at the temperature Tc.
The work that its cold is worth, and T₀ times the entropy made in the compressor, the
condenser and the valve, are the work that it takes. -/
theorem lost_work (T₀ Tc h₁ h₂ h₃ h₄ s₁ s₂ s₃ s₄ : K) (hc : Tc ≠ 0)
    (valve : h₄ = h₃) (boiling : Tc*(s₁-s₄) = h₁-h₄) :
    (h₁-h₄)*(T₀/Tc-1) + T₀*(s₂-s₁) + ((h₂-h₃) - T₀*(s₂-s₃)) + T₀*(s₄-s₃) =
      h₂-h₁ := by grind

end Refrigeration

namespace Race

/-- Any engine that takes the heat Q from Th and leaves Q - W at Tc makes the entropy
(Q - W)/Tc - Q/Th. Tc times that is how far its work stays below the Carnot limit. -/
theorem missed_work (Q W Th Tc : K) (hh : Th ≠ 0) (hc : Tc ≠ 0) :
    Tc*((Q-W)/Tc - Q/Th) = Q*(1-Tc/Th) - W := by grind

/-- Compression multiplies the absolute temperature by u. The Otto and Brayton cycles then
have the efficiency 1 - 1/u, and reach the limit where the air is as hot as the flame. -/
theorem squeezed (Th Tc u : K) (hh : Th ≠ 0) (hu : u ≠ 0) :
    (1-Tc/Th) - (1-1/u) = (Th-Tc*u)/(Th*u) := by grind

end Race
end ThermoKit
