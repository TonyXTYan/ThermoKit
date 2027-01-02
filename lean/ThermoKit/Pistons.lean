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

/-- A displacer with travel x moves air between the two spaces. Only the
power piston, with travel y, changes the total. -/
theorem displacer_total (h₀ c₀ sweep small x y : K) :
    (h₀ + sweep*x) + (c₀ + sweep*(1-x) + small*y) = h₀ + c₀ + sweep + small*y := by grind

/-- An alpha engine with equal rods has its cranks at θ+h and θ−h. The
travel is even in the crank angle, so the total volume is even in θ. -/
theorem alpha_even (travel : K → K) (even : ∀ x, travel (-x) = travel x) (θ h : K) :
    travel (-θ+h) + travel (-θ-h) = travel (θ+h) + travel (θ-h) := by
  have a : -θ+h = -(θ-h) := by grind
  have b : -θ-h = -(θ+h) := by grind
  rw [a, b, even, even]
  grind

/-- The steady pressure of the room takes no net work from a shaft that
has come back to the same volume. -/
theorem room_turn (work room v₀ v₁ : K) (period : v₁ = v₀) :
    work - room*(v₁-v₀) = work := by grind

/-- Pressure is proportional to the charge. Dividing the pressure of the room
by the mean for a unit charge gives a charge whose mean is that of the room. -/
theorem room_charge (room unit : K) (h : unit ≠ 0) : (room/unit)*unit = room := by grind

/-- With perfect recovery, P dV less the Carnot share of P dVₕ is a multiple
of dP/P, for any two varying volumes. Over a closed turn that integrates to zero. -/
theorem perfect_recovery {hot cold vh vc dvh dvc p dp gas : K} (tc : cold ≠ 0)
    (state : p*(vh/hot+vc/cold) = gas)
    (rate : dp*(vh/hot+vc/cold) + p*(dvh/hot+dvc/cold) = 0) :
    p*(p*(dvh+dvc) - (1-cold/hot)*(p*dvh)) = -(gas*cold*dp) := by grind

/-! An engine that runs by itself. All rates are per radian. The air of both
spaces has the pressure p and γ−1 = R/cᵥ. The first law of a space has the heat
q from its wall and the enthalpy h that flows in. -/

/-- A space holds p v/(γ−1). Its first law then gives the rate of its pressure. -/
theorem space_rate {γ p v dp dv q h : K} (gas : γ-1 ≠ 0)
    (law : (dp*v + p*dv)/(γ-1) = q + h - p*dv) :
    v*dp + γ*p*dv = (γ-1)*(q+h) := by grind

/-- Both spaces have the same rate of pressure, and that fixes the flow f of
enthalpy capacity from cold to hot. Air comes to the hot space at temperature a and
leaves the cold one at b. Here qₕ and q꜀ are all other energy that enters. -/
theorem shared_flow {γ p dp vh vc dvh dvc qh qc f a b : K} (gas : γ-1 ≠ 0)
    (hot : vh*dp + γ*p*dvh = (γ-1)*(qh + f*a))
    (cold : vc*dp + γ*p*dvc = (γ-1)*(qc - f*b)) :
    f*(a*vc + b*vh) = vh*qc - vc*qh - γ/(γ-1)*p*(vh*dvc - vc*dvh) := by grind

/-- Air enters a matrix with the straight profile cool + (warm−cool) x at
temperature t. The profile moves along and the entry end takes the difference
t−cool. Together they store what the air gives up. -/
theorem matrix_store (share f t cool warm : K) :
    share*f*(t-cool) - share*f*(warm-cool) = f*(t - (t + share*(warm-t))) := by grind

/-- The air of both spaces and the regenerator together gain the heat from the
walls, less the work and the enthalpy that leaks out. -/
theorem driven_energy {uh uc um qh qc p dvh dvc f a b leak : K}
    (hot : uh = qh + f*a - p*dvh) (cold : uc = qc - f*b - leak - p*dvc)
    (matrix : um = -(f*(a-b))) :
    uh + uc + um = qh + qc - p*(dvh+dvc) - leak := by grind

/-- Over a turn the wheel keeps its energy exactly when the work of the air covers
friction, electricity and the heat of the coil. The room takes no net work. -/
theorem wheel_turn {before after work room v₀ v₁ friction electric coil : K} (period : v₁ = v₀)
    (shaft : after - before = work - room*(v₁-v₀) - friction - electric - coil) :
    after = before ↔ work = friction + electric + coil := by grind

/-- With the share s of the circuit's resistance in the coil, electricity and the
heat of the coil add up to what the generator takes from the shaft. -/
theorem generator_split (grip s : K) : grip*(s*(1-s)) + grip*(s*s) = grip*s := by grind

/-- A kick is an impulse j. It adds j/i to the speed of a wheel of inertia i, and
twice its energy i w² grows by 2 j w + j²/i, so a heavy wheel gains less at rest. -/
theorem kick_energy {i w j : K} (wheel : i ≠ 0) :
    i*(w + j/i)^2 - i*w^2 = 2*j*w + j^2/i := by grind

/-- A pad or a bulb goes towards the temperature e by a factor a in one step and b in
the next. That is the same as one step by a b, so the steps of a picture do not matter. -/
theorem relaxation (e t a b : K) :
    e + ((e + (t-e)*a) - e)*b = e + (t-e)*(a*b) := by grind

/-- From du = T ds − p dv: the enthalpy u + p v goes with the heat and v dp. -/
theorem enthalpy_rate {u t ds p dv v dp dh : K} (energy : u = t*ds - p*dv)
    (rule : dh = u + p*dv + v*dp) : dh = t*ds + v*dp := by grind

/-- The Helmholtz energy u − T s falls by the work at a constant temperature. -/
theorem helmholtz_rate {u t ds p dv s dt df : K} (energy : u = t*ds - p*dv)
    (rule : df = u - t*ds - s*dt) : df = -(s*dt) - p*dv := by grind

/-- The Gibbs energy u + p v − T s depends on the temperature and the pressure. -/
theorem gibbs_rate {u t ds p dv v dp s dt dg : K} (energy : u = t*ds - p*dv)
    (rule : dg = u + p*dv + v*dp - t*ds - s*dt) : dg = -(s*dt) + v*dp := by grind

/-- Over a steady turn all the heat from the hot wall leaves as electricity, as heat of
friction and of the coil, or at the cold wall. -/
theorem turn_heat {heat rejected work friction electric coil : K}
    (air : heat - rejected = work) (wheel : work = friction + electric + coil) :
    heat = electric + (friction + coil) + rejected := by grind

/-- Light of a power p thins out as 1/r². With k² times the power the same picture is k
times as large. -/
theorem glare_scale {p r k : K} (far : r ≠ 0) (size : k ≠ 0) :
    (k^2*p)/(k*r)^2 = p/r^2 := by grind

/-- Backwards, a displacer that leads by φ trails by φ: a slider is even in the angle. -/
theorem displacer_backwards (travel : K → K) (even : ∀ x, travel (-x) = travel x) (θ φ : K) :
    travel (-θ + φ) = travel (θ - φ) := by
  rw [show -θ + φ = -(θ - φ) by grind, even]

/-- With the hot space at the power piston the leak is on its side, and the energies add
up as before. -/
theorem driven_energy_near {uh uc um qh qc p dvh dvc f a b leak : K}
    (hot : uh = qh + f*a - leak - p*dvh) (cold : uc = qc - f*b - p*dvc)
    (matrix : um = -(f*(a-b))) :
    uh + uc + um = qh + qc - p*(dvh+dvc) - leak := by grind

section Ordered
variable [LE K] [LT K] [Std.LawfulOrderLT K] [Std.IsLinearOrder K] [OrderedRing K]

/-- At a given speed the generator gives at most a quarter of its grip. -/
theorem generator_quarter {grip s : K} (positive : 0 ≤ grip) :
    4*(grip*(s*(1-s))) ≤ grip := by
  have square := OrderedRing.sq_nonneg (a := 2*s-1)
  have := OrderedRing.mul_nonneg positive square
  grind

/-- Friction and the coil give the room heat, so its entropy does not fall. Here
`inverse` is one over the temperature of the room. -/
theorem lost_entropy {friction coil inverse : K} (one : 0 ≤ friction) (two : 0 ≤ coil)
    (positive : 0 < inverse) : 0 ≤ (friction+coil)*inverse := by
  have first := OrderedRing.mul_nonneg one (show 0 ≤ inverse by grind)
  have second := OrderedRing.mul_nonneg two (show 0 ≤ inverse by grind)
  grind

/-- On the branch of the equations for either direction the same drive sets the
flow, over a divisor made of temperatures and volumes. So both agree on which way
the air goes, and the choice of a branch does not depend on the branch. -/
theorem flow_direction {drive f₁ f₂ w₁ w₂ : K} (one : 0 < w₁) (two : 0 < w₂)
    (first : f₁*w₁ = drive) (second : f₂*w₂ = drive) (towards : 0 < f₁) : 0 < f₂ := by
  have push := OrderedRing.mul_pos towards one
  apply Classical.byContradiction
  intro h
  have back := OrderedRing.mul_nonneg (show 0 ≤ -f₂ by grind) (show 0 ≤ w₂ by grind)
  grind

end Ordered

end Stirling
end ThermoKit
