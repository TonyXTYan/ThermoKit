import ThermoKit.Core

/-!
# Propulsion and combustion

Thermal quantities in the gas turbine and ramjet are kJ per kg of air.
Both models assume constant heat capacities and neglect added fuel mass in
the flow solution. The separate combustion ledger counts every atom.
-/

open Lean.Grind
namespace ThermoKit
variable {K : Type} [Field K]

namespace Brayton

/-- The compressor outlet T₂ and burner input q give T₃ = T₂ + q/cp.
Gross expansion work less drive is net heat, independent of losses. -/
theorem net_shaft (cp t₁ t₂ t₄ q : K) (h : cp ≠ 0) :
    cp*(t₂+q/cp-t₄) - cp*(t₂-t₁) = q - cp*(t₄-t₁) := by grind

/-- At unit compressor and turbine efficiencies, use the same isentropic
temperature ratio k = (P₂/P₁)^(R/cp) on the two work legs. -/
theorem ideal_efficiency (cp k t q : K) (hc : cp ≠ 0) (hk : k ≠ 0) (hq : q ≠ 0) :
    (q - cp*((k*t+q/cp)*(1-(1-1/k)) - t))/q = 1 - 1/k := by grind

end Brayton

namespace Burner

/-- A fuel molecule C_c H_h requires c + h/4 oxygen molecules.
With excess ratio λ ≥ 1, the residual oxygen and nitrogen are unchanged.
Each atomic mass C,H,O,N is independent. This covers methane (1,4) and
hydrogen (0,2) for any dry air nitrogen/oxygen ratio k. -/
theorem complete_combustion [IsCharP K 0] (c h C H O N k lam : K) :
    let o₂ := c + h/4
    c*C + h*H + lam*o₂*(2*O+k*2*N) =
    c*(C+2*O) + h/2*(2*H+O) + (lam-1)*o₂*2*O + lam*o₂*k*2*N := by
  dsimp
  grind

/-- Normalising by one kilogram of air converts the per-kmol product
mass to the actual product mass. A is stoichiometric kg of air per kmol,
F the fuel molar mass in kg/kmol and y the fuel/air mass ratio. -/
theorem products_per_air (F A lam y : K)
    (hf : F ≠ 0) (ha : A ≠ 0) (hl : lam ≠ 0) (fuel : y = 1/(A/F*lam)) :
    y/F*(F+lam*A) = 1+y := by grind

end Burner

namespace Ramjet

/-- hₜ = h + u²/2000 for air at γ = 7/5. Velocity is in m/s,
heat capacity in kJ/(kg K) and the static temperature in K. -/
theorem stagnation [IsCharP K 0] (R T M speed : K)
    (sound : speed^2 = 1000*(7/5)*R*T*M^2) :
    (7/2)*R*T*(1+M^2/5) = (7/2)*R*T + speed^2/2000 := by grind

/-- With no shaft work, the change in total energy equals the heat input. -/
theorem heat_balance [IsCharP K 0] (cp t₀ t₁ u₀ u₁ total q : K) (hc : cp ≠ 0)
    (inlet : cp*total = cp*t₀ + u₀^2/2000)
    (outlet : cp*(total+q/cp) = cp*t₁ + u₁^2/2000) :
    cp*(t₁-t₀) + (u₁^2-u₀^2)/2000 = q := by grind

/-- Air is heated while its Mach number stays M. In one small step the momentum
equation is dP = −ρ u du, with P in kPa and u in m/s. The pressure then falls
by γM²/2 of itself for each part by which the temperature rises. Static and
total values go together, since M is fixed. -/
theorem heating_step [IsCharP K 0] (R T M P ρ u du dT dP : K)
    (gas : P = ρ*R*T)
    (sound : 2*u*du = 1000*(7/5)*R*M^2*dT)
    (momentum : 1000*dP = -(ρ*u*du)) :
    dP*T = -(7/10)*M^2*P*dT := by grind

/-- Assume the same Mach number and stagnation temperature at inlet
and exit, as in the matched lossless nozzle without heating. Then the
squared speeds agree. -/
theorem matched_cold_exit [IsCharP K 0] (m t₀ t₁ r u₀ u₁ : K)
    (factor : 1+m^2/5 ≠ 0)
    (total : t₀*(1+m^2/5) = t₁*(1+m^2/5))
    (inlet : u₀^2 = 1000*(7/5)*r*t₀*m^2) (outlet : u₁^2 = 1000*(7/5)*r*t₁*m^2) :
    u₁^2 = u₀^2 := by grind

/-- A ramjet in level flight takes in `ρ*u*A` of air each second and lets it
go at the speed `v`. Its drag is `ρ*u^2*C*A/2`. Where the two are equal, the
exhaust is faster than the flight by half of `C`. -/
theorem level_flight [IsCharP K 0] (ρ u A v C : K) (air : ρ*u*A ≠ 0)
    (level : ρ*u*A*(v-u) = ρ*u^2*C*A/2) : v = u*(1+C/2) := by grind

end Ramjet

namespace Rocket

/-- The two streams conserve total propellant for any crossfeed
fractions f and o. Zeroing either one gives the single-turbine cases. -/
theorem mass_balance (fuel oxygen f o : K) :
    ((1-f)*fuel + o*oxygen) + (f*fuel+(1-o)*oxygen) = fuel+oxygen := by grind

variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]

/-- Feed is stoichiometric. Each branch can burn the smaller fraction
of its two reactants. When f + o ≤ 1, the two small crossfeeds limit the
preburners. The remaining matched fraction burns in the main chamber.
Use feed in kg/s and energy in MJ/kg, giving power in MW. -/
theorem chamber_power [DecidableLE K] (f o feed energy : K) (small : f+o ≤ 1) :
    let upper := if o ≤ 1-f then o else 1-f
    let lower := if f ≤ 1-o then f else 1-o
    feed*energy - (upper*feed*energy + lower*feed*energy) = (1-f-o)*feed*energy := by
  dsimp
  rw [ite_eq_left (show o ≤ 1-f by grind), ite_eq_left (show f ≤ 1-o by grind)]
  grind

end Rocket

namespace Brayton

/-- Each step of a cycle that makes entropy Δs next to surroundings at T₀ loses
T₀ Δs of the work. With what the exhaust could still do, h₄ - h₁ - T₀(s₄ - s₁), the
losses and the net work are the heat of the fuel. -/
theorem lost_work (T₀ h₁ h₂ h₃ h₄ s₁ s₂ s₃ s₄ : K) :
    ((h₃-h₄)-(h₂-h₁)) + T₀*(s₂-s₁) + T₀*(s₃-s₂) + T₀*(s₄-s₃) +
      ((h₄-h₁) - T₀*(s₄-s₁)) = h₃-h₂ := by grind

/-- The head of a running compressor against its flow, `ψ₀ + H(1 + 3u/2 - u³/2)`, is 1 at
the design point `u = 3/2`. The work of its blades falls in a straight line that touches
it there. What the line lies above the head is `H(u - 3/2)²(u + 3)/2`, so no other flow
(u > -3) does better. -/
theorem compressor_best [IsCharP K 0] (u H ψ₀ : K) (design : ψ₀ + H*(25/16) = 1) :
    (1 + (15/8)*H*(3/2 - u)) - (ψ₀ + H*(1 + (3/2)*u - u^3/2)) =
      H/2*(u - 3/2)^2*(u + 3) := by grind

end Brayton
end ThermoKit
