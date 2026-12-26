import ThermoKit.Core

/-!
# Piston machines

The air-standard and four-stroke machines use kPa, L and J for one charge.
Stirling uses kPa, m³/kg and kJ/kg. The flywheel balance uses J, matching
the latter numbers for a charge of 1 g. Ratios of positive temperatures
and volumes are dimensionless.
-/

open Lean.Grind
namespace ThermoKit
variable {K : Type} [Field K]

namespace AirStandard

/-- For Otto, k = compression^(γ−1). Constant-volume heat addition is
followed by expansion reversing the isentropic temperature factor k. -/
theorem otto_efficiency (cv k t q : K) (hc : cv ≠ 0) (hk : k ≠ 0) (hq : q ≠ 0) :
    (q - cv*((k*t+q/cv)/k - t))/q = 1 - 1/k := by grind

/-- For Diesel, let c = V₃/V₂ be the cut-off ratio and s = c^(γ−1).
Constant-pressure heat input is γ Cv k T₁ (c−1).
After expansion T₄ = (k T₁ c) s / k. -/
theorem diesel_rejection (cv k t c s γ : K) (hc : cv ≠ 0) (hk : k ≠ 0)
    (ht : t ≠ 0) (hg : γ ≠ 0) (cutoff : c-1 ≠ 0) :
    cv*(k*t*c*s/k - t) / (γ*cv*k*t*(c-1)) = (c*s-1)/(γ*k*(c-1)) := by grind

/-- On return to initial volume, constant resisting torque delivering
the net work over one turn restores the initial wheel energy. -/
theorem wheel_cycle (initial net turn p v : K) (ht : turn ≠ 0) :
    initial + (net - (net/turn)*turn - p*(v-v)) = initial := by grind

end AirStandard

namespace FourStroke

/-- While both valves are shut, F = (V/V_BDC)^(γ−1) and U' = Q' − P V'.
Assume the power rule for F. Then the product rule for (FU)' leaves
only the weighted heat input FQ'. -/
theorem integrating_factor {f df γ v dv u du dq : K} (size : v ≠ 0)
    (powerRule : v*df = f*(γ-1)*dv)
    (energy : du = dq - (γ-1)*u/v*dv) :
    df*u + f*du = f*dq := by grind

/-- The exhaust residual temperature closes the intake mixing equation.
x is clearance/full, z is the blowdown pressure ratio raised to 1/γ.
Normalise trapped mR by ambient pressure times full volume. -/
theorem periodic_intake (x z supply residual : K)
    (hs : supply ≠ 0) (hr : residual ≠ 0) (hx : 1-x ≠ 0)
    (temperature : residual = supply*(z-x)/(1-x)) :
    x/residual + (1-x)/supply = z/residual := by grind

/-- During intake at ambient pressure, transported enthalpy includes
displacement work. There is no combustion heat on this stroke. -/
theorem intake_work {u₀ u₁ γ p v₀ v₁ w : K}
    (state : (γ-1)*(u₁-u₀) = p*(v₁-v₀))
    (energy : balance u₀ u₁ 0 w (γ*(u₁-u₀))) :
    w = p*(v₁-v₀) := by
  unfold balance at energy
  grind

/-- After exhaust, net transported enthalpy is negative rejected energy. -/
theorem cycle_work {u q w rejected : K} (period : balance u u q w (-rejected)) :
    w = q-rejected := by
  unfold balance at period
  grind

end FourStroke

namespace Stirling

/-- The shared crank gives a rigid connecting rod when its prescribed
axial displacement is the projection with the indicated squared length. -/
theorem rigid_rod {pin projection transverse length wrist : K}
    (rod : projection^2 = length^2 - transverse^2) (slider : wrist = pin - projection) :
    (wrist-pin)^2 + transverse^2 = length^2 := by grind

/-- Gamma engine at one angle. The two gas spaces have a common pressure
and together contain one unit of mass. -/
theorem gamma_spaces {hot cold vh vc R p : K} (th : hot ≠ 0) (tc : cold ≠ 0) (gas : R ≠ 0)
    (size : vh/hot + vc/cold ≠ 0) (pressure : p = R/(vh/hot+vc/cold)) :
    p*vh/(R*hot) + p*vc/(R*cold) = 1 ∧
    cold+(hot-cold)*(p*vh/(R*hot)) = p*(vh+vc)/R := by grind

/-- Inventory lost by the regenerator is the heat recovered by the gas.
The hot space gains mass m₁−m₀ across the temperature gap. -/
theorem gamma_storage (eff transfer high m₀ m₁ : K) :
    eff*transfer*(high-m₁) - eff*transfer*(high-m₀) = -eff*transfer*(m₁-m₀) := by grind

/-- In the ideal two-isotherm cycle, unrecovered heat is added to both
external transfers. Here s = R log(vmax/vmin). -/
theorem regenerator_work (hot cold s loss : K) :
    (hot*s+loss)-(cold*s+loss) = (hot-cold)*s := by grind

/-- Unrecovered heat also contributes exactly this reservoir entropy
production. It vanishes at full recovery. -/
theorem reservoir_entropy (hot cold s loss : K) (th : hot ≠ 0) (tc : cold ≠ 0) :
    (cold*s+loss)/cold - (hot*s+loss)/hot = loss*(hot-cold)/(hot*cold) := by grind

end Stirling
end ThermoKit
