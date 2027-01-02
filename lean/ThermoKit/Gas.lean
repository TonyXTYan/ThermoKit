import ThermoKit.Core

/-!
# Fixed samples

Use V in L and P in kPa, or area in m² and force per length in N/m in
the plane. In both conventions PV is in J, n is in mol and T is in K.
Each equation of state uses the single gas phase. The physical domain
has positive n, V and T, non-negative a and b, and V > nb. Theorems
that only need non-zero denominators use the weaker hypotheses.
-/

open Lean.Grind
namespace ThermoKit
variable {K : Type} [Field K]

namespace Gas

def ideal (n R T V : K) := n*R*T/V

/-- The displayed pressure is recovered by multiplying by size. -/
theorem pressure_size (n R T : K) {V : K} (h : V ≠ 0) : ideal n R T V * V = n*R*T :=
  Field.div_mul_cancel h

/-- Use p₀ = ρRT and x = bρ to match the pressure contributions on the plot. -/
def vdw (p₀ x a ρ : K) := p₀ + p₀*x/(1-x) - a*ρ^2
def virial (p₀ x a ρ : K) := p₀ + p₀*x - a*ρ^2 + p₀*x*x

/-- The three pressure terms satisfy the van der Waals equation. -/
theorem vdw_equation (n R T V a b : K) (size : V ≠ 0) (free : 1 - b*(n/V) ≠ 0) :
    (vdw (ideal n R T V) (b*(n/V)) a (n/V) + a*(n/V)^2)*(V-n*b) = n*R*T := by
  have h : V-n*b = V*(1-b*(n/V)) := by grind
  rw [h]
  unfold vdw ideal
  grind

/-- Second and third virial coefficients for this truncation. -/
theorem virial_coefficients (rt a b ρ : K) (h : rt ≠ 0) :
    virial (ρ*rt) (b*ρ) a ρ = ρ*rt*(1+(b-a/rt)*ρ+b^2*ρ^2) := by
  unfold virial
  grind

/-- The exact remainder vanishes through cubic order in density. -/
theorem virial_remainder (p₀ x a ρ : K) (free : 1-x ≠ 0) :
    vdw p₀ x a ρ - virial p₀ x a ρ = p₀*x^3/(1-x) := by
  unfold vdw virial
  grind

/-- For fixed volume both non-ideal pressure models have form mT − aρ².
Solving for temperature preserves the target pressure on an isobar. -/
theorem isobaric_target (m p a ρ : K) (h : m ≠ 0) :
    m*((p+a*ρ^2)/m) - a*ρ^2 = p := by grind

/-- The finite change used by the simulation equals the difference of
the state function U = Cv T − an²/V, including on an isotherm. -/
theorem internal_energy_change (cv T₀ T₁ n a V₀ V₁ : K) (h₀ : V₀ ≠ 0) (h₁ : V₁ ≠ 0) :
    (cv*T₁-a*n^2/V₁) - (cv*T₀-a*n^2/V₀) =
    cv*(T₁-T₀) + a*n^2/V₀*((V₁-V₀)/V₁) := by grind

/-- With x = nb/V the virial correction to the expansion integral is
the difference of the endpoint primitive x + x²/2. -/
theorem virial_entropy_term [IsCharP K 0] (x y : K) :
    (x-y)*(1+(x+y)/2) = (x+x^2/2) - (y+y^2/2) := by grind

/-- For E = ∫(∂P/∂T) dV/(nR), the adiabatic log-temperature ratio
−2E/d cancels the expansion entropy. Includes both d = 2 and d = 3. -/
theorem adiabatic_entropy [IsCharP K 0] (n R d E : K) (degrees : d ≠ 0) :
    n*R*(d/2*(-2*E/d)+E) = 0 := by grind

/-- If the reversible isothermal work is T ΔS − ΔU, the energy balance
requires heat transfer T ΔS. The work relation is a hypothesis. -/
theorem isothermal_heat (u₀ u₁ t s q : K)
    (energy : balance u₀ u₁ q (t*s - (u₁-u₀)) 0) : q = t*s := by
  unfold balance at energy
  grind

end Gas

namespace Temperature

/-- The samples are rigid, sealed and exchange heat only with one another.
For constant heat capacities ca and cb in J/K the balances fix both the
common temperature and the signed heat q in J from A to B. -/
theorem equilibrium {a b ca cb t q : K} (capacity : ca+cb ≠ 0)
    (left : balance (ca*a) (ca*t) (-q) 0 0)
    (right : balance (cb*b) (cb*t) q 0 0) :
    t = (ca*a+cb*b)/(ca+cb) ∧ q = ca*cb*(a-b)/(ca+cb) := by
  unfold balance at *
  grind

/-- In d = 2 or 3 dimensions each mole of monatomic ideal gas has
capacity c = d R / 2 at fixed area or volume. This common factor cancels
from the equilibrium temperature but scales the signed heat from A to B. -/
theorem dimensional_scaling (a b na nb d R : K) (amount : na+nb ≠ 0)
    (capacity : d*R/2 ≠ 0) :
    let c := d*R/2
    let ca := c*na
    let cb := c*nb
    (ca*a+cb*b)/(ca+cb) = (na*a+nb*b)/(na+nb) ∧
    ca*cb*(a-b)/(ca+cb) = c*(na*nb*(a-b)/(na+nb)) := by
  dsimp
  have total : d*R/2*na + d*R/2*nb ≠ 0 := by
    rw [show d*R/2*na + d*R/2*nb = d*R/2*(na+nb) by grind]
    grind
  grind

/-- Under the ideal gas mean-square speed law, summing the mean kinetic
energy of N atoms gives the same U as the molar heat capacity model.
The molar and particle constants satisfy n R = N kB. -/
theorem kinetic_energy [IsCharP K 0] {n R N kB m d t v₂ : K}
    (mass : m ≠ 0) (constants : n*R = N*kB) (speed : v₂ = d*kB*t/m) :
    m*v₂/2 = d*kB*t/2 ∧ N*(m*v₂/2) = d*n*R*t/2 := by grind

/-- Transfer a fraction f of the signed equilibrium heat. The initial
temperature difference shrinks in the same proportion in either direction. -/
theorem residual_gap (a b ca cb f : K) (left : ca ≠ 0) (right : cb ≠ 0)
    (capacity : ca+cb ≠ 0) :
    let q := f*(ca*cb*(a-b)/(ca+cb))
    (a-q/ca) - (b+q/cb) = (1-f)*(a-b) := by
  dsimp
  grind

/-- At fixed area or volume and particle count we take ∂S/∂U = 1/T as given.
For an infinitesimal transfer from A to B, the total entropy slope
with respect to that heat vanishes precisely at equal temperatures. -/
theorem stationary {ta tb : K} (left : ta ≠ 0) (right : tb ≠ 0) :
    1/tb - 1/ta = 0 ↔ ta = tb := by grind

variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]

/-- The entropy slope with respect to progress f is non-negative, even
when B starts hotter. The current temperatures ta and tb are positive.
Here gap is the initial temperature difference a − b. -/
theorem entropy_slope {ta tb ca cb gap f : K} (left : 0 < ta) (right : 0 < tb)
    (capA : 0 < ca) (capB : 0 < cb) (progress : f ≤ 1)
    (current : ta-tb = (1-f)*gap) :
    0 ≤ ca*cb*gap/(ca+cb) * (1/tb - 1/ta) := by
  have total : 0 < ca+cb := by grind
  have denom := OrderedRing.mul_pos total (OrderedRing.mul_pos left right)
  have square := OrderedRing.sq_nonneg (a := gap)
  have product := OrderedRing.mul_pos capA capB
  have pos := OrderedRing.mul_nonneg (show 0 ≤ ca*cb by grind)
    (OrderedRing.mul_nonneg (show 0 ≤ 1-f by grind) square)
  have expand : (ca+cb)*(ta*tb) * (ca*cb*gap/(ca+cb) * (1/tb - 1/ta)) =
      ca*cb*((1-f)*gap^2) := by grind
  apply Classical.byContradiction
  intro h
  have neg : 0 < -(ca*cb*gap/(ca+cb) * (1/tb - 1/ta)) := by grind
  have violation := OrderedRing.mul_pos denom neg
  grind

end Temperature

namespace FirstLaw

/-- Two routes between the same endpoints. Isochoric legs do no work.
The result is independent of the choice of internal energy model. -/
theorem path_difference {u₀ u₁ u₂ u₃ p₀ p₁ v₀ v₁ q₁ q₂ q₃ q₄ : K}
    (heat : balance u₀ u₁ q₁ 0 0)
    (expand : balance u₁ u₃ q₂ (p₁*(v₁-v₀)) 0)
    (expandFirst : balance u₀ u₂ q₃ (p₀*(v₁-v₀)) 0)
    (heatLast : balance u₂ u₃ q₄ 0 0) :
    (q₁+q₂)-(q₃+q₄) = (p₁-p₀)*(v₁-v₀) := by
  have a := compose heat expand
  have b := compose expandFirst heatLast
  unfold balance at a b
  grind

/-- Any two routes between the same states differ as much in heat as in work. -/
theorem same_ends {u₀ u₁ q q' w w' : K}
    (one : balance u₀ u₁ q w 0) (other : balance u₀ u₁ q' w' 0) :
    q - q' = w - w' := by
  unfold balance at *
  grind

/-- An insulated push gives work alone, and a locked piston heat alone. Together they
change the energy by the heat less the work, whatever the state between them was. -/
theorem insulated_then_locked {u₀ u₁ u₂ q w : K}
    (push : balance u₀ u₁ 0 w 0) (warm : balance u₁ u₂ q 0 0) :
    u₂ - u₀ = q - w := by
  unfold balance at *
  grind

/-- Back at the first state, what went in as heat and stayed is what came out as work. -/
theorem round_trip {u₀ u₁ q₁ q₂ w₁ w₂ : K}
    (out : balance u₀ u₁ q₁ w₁ 0) (back : balance u₁ u₀ q₂ w₂ 0) :
    q₁ + q₂ = w₁ + w₂ := by
  unfold balance at *
  grind

/-- An insulated ideal gas whose load changes to P at once. With heat capacity c, and
r = nR, the work against the new load and PV₂ = rT₂ leave one last temperature. -/
theorem sudden_load {c r P T₁ T₂ V₁ V₂ : K} (total : c + r ≠ 0)
    (pushed : balance (c*T₁) (c*T₂) 0 (P*(V₂-V₁)) 0) (rest : P*V₂ = r*T₂) :
    T₂ = (c*T₁ + P*V₁)/(c+r) := by
  unfold balance at pushed
  have h : T₂*(c+r) = c*T₁ + P*V₁ := by grind
  grind

/-- While the piston stands still, leaking walls shrink the difference from the room by
the factor e, however large it is. Here s stands for (1 − e)/x, so that x s = 1 − e. -/
theorem leak_gap {T₁ T₂ room e x s : K} (shrink : x*s = 1 - e)
    (last : T₂ = T₁*e + x*room*s) : T₂ - room = e*(T₁ - room) := by grind

/-- A stroke between leaking walls. In time the temperature goes from T₁ to T₂ with the
mean m, and x is the sum of what the piston and the walls do. The closed forms keep the
books: the gas gains the heat through the walls less the work of its thermal pressure. -/
theorem leaky_stroke {c T₁ T₂ room e push pull s₁ s₂ m : K}
    (first : (push+pull)*s₁ = 1 - e) (second : (push+pull)*s₂ = 1 - s₁)
    (last : T₂ = T₁*e + pull*room*s₁) (mean : m = T₁*s₁ + pull*room*s₂) :
    balance (c*T₁) (c*T₂) (c*(pull*(room-m))) (c*(push*m)) 0 := by
  unfold balance
  grind

variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]

/-- Changing the load by x and then by y leaves the gas colder than changing it by xy at
once, if both make it lighter or both make it heavier. So more steps give more work in
an expansion, and take less in a compression. The shares p and q are c/(c+r) and r/(c+r). -/
theorem smaller_steps {p q x y : K} (shares : p + q = 1) (hp : 0 ≤ p) (hq : 0 ≤ q)
    (same : 0 ≤ (1-x)*(1-y)) :
    (p+q*x)*(p+q*y) ≤ p+q*(x*y) := by
  have gain := OrderedRing.mul_nonneg (OrderedRing.mul_nonneg hp hq) same
  have split : p+q*(x*y) - (p+q*x)*(p+q*y) = p*q*((1-x)*(1-y)) := by grind
  grind

end FirstLaw
end ThermoKit
