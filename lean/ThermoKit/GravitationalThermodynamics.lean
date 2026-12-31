import ThermoKit.Core

/-! Exact reference algebra and finite weighted hydrostatic algorithm.
The Newtonian virial relation and dry pressure-equilibrated adiabat
are explicit modelling hypotheses. These identities are not a proof
of physical stellar stability, continuum convergence or IEEE accuracy. -/
open Lean.Grind
namespace ThermoKit.GravitationalThermodynamics
variable {K : Type} [Field K]

def spherePotential (g m r : K) := -(3*g*m*m)/(5*r)
def sphereKinetic (g m r : K) := -spherePotential g m r/2
def virialEnergy (g m r : K) := spherePotential g m r+sphereKinetic g m r

theorem virial_balance (g m r : K) (h2:(2:K)≠0) :
    2*sphereKinetic g m r+spherePotential g m r=0 := by
  unfold sphereKinetic
  grind

theorem energy_negative_kinetic (g m r : K) (h2:(2:K)≠0) :
    virialEnergy g m r= -sphereKinetic g m r := by
  unfold virialEnergy sphereKinetic
  grind

def exchangeRadius (r f : K) := r/(1+f)
theorem exchange_energy (g m r f : K) (hr:r≠0) (hf:1+f≠0) :
    virialEnergy g m (exchangeRadius r f)=virialEnergy g m r*(1+f) := by
  unfold virialEnergy sphereKinetic spherePotential exchangeRadius
  grind

theorem exchange_radius_delta (r f : K) (hf:1+f≠0) :
    exchangeRadius r f-r= -r*f/(1+f) := by
  unfold exchangeRadius
  grind

theorem exchange_ledger (e f : K) : (-e*f)+(2*e*f)=e*f := by grind

def temperature (energy capacity : K) := -energy/capacity
theorem microcanonical_heat_capacity (e1 e2 c : K) (hc:c≠0) :
    e2-e1= -c*(temperature e2 c-temperature e1 c) := by
  unfold temperature
  grind

def canonicalCapacity (variance kb t : K) := variance/(kb*t*t)
theorem canonical_variance_identity (variance kb t : K) (hk:kb≠0) (ht:t≠0) :
    canonicalCapacity variance kb t*kb*t*t=variance := by
  unfold canonicalCapacity
  grind

/-- Sequential exact accumulation of positive integrals supplied by each
linear-lapse layer, and their weighted dry-lapse departures. -/
def hydroWeight (xs : List (K×K)) : K :=
  match xs with
  | [] => 0
  | a::as => a.1+hydroWeight as
def neutralDeparture (dry : K) (xs : List (K×K)) : K :=
  match xs with
  | [] => 0
  | a::as => a.1*(a.2-dry)+neutralDeparture dry as

theorem weight_append (xs ys : List (K×K)) :
    hydroWeight (xs++ys)=hydroWeight xs+hydroWeight ys := by
  induction xs with
  | nil => simp [hydroWeight] <;> grind
  | cons x xs ih =>
    simp [hydroWeight,ih]
    grind

theorem departure_append (dry : K) (xs ys : List (K×K)) :
    neutralDeparture dry (xs++ys)=neutralDeparture dry xs+neutralDeparture dry ys := by
  induction xs with
  | nil => simp [neutralDeparture] <;> grind
  | cons x xs ih =>
    simp [neutralDeparture,ih]
    grind

theorem neutral_profile (dry : K) (xs : List (K×K))
    (h:∀ x ∈ xs, x.2=dry) : neutralDeparture dry xs=0 := by
  induction xs with
  | nil => rfl
  | cons x xs ih =>
    have hx : x.2=dry := h x (by simp)
    have hxs : ∀ y ∈ xs, y.2=dry := by intro y hy; exact h y (by simp [hy])
    simp [neutralDeparture,ih hxs,hx] <;> grind

def pressureLogDrop (k : K) (xs : List (K×K)) := -k*hydroWeight xs
theorem pressure_log_append (k : K) (xs ys : List (K×K)) :
    pressureLogDrop k (xs++ys)=pressureLogDrop k xs+pressureLogDrop k ys := by
  unfold pressureLogDrop
  rw [weight_append]
  grind

theorem interval_reversal (a b : K) : a*b+(-a)*b=0 := by grind

theorem dry_lapse_identity (gOverR k weight lapse : K) :
    k*(-gOverR*weight)-(-lapse*weight)=(lapse-k*gOverR)*weight := by grind

/-- Configurational height factor f(h) and endpoint factor f(L)
are supplied exact exponential values. -/
def heightNormalizer (hscale endpointFactor : K) := hscale*(1-endpointFactor)
def heightCDF (factor endpointFactor : K) := (1-factor)/(1-endpointFactor)

theorem height_cdf_start (f : K) : heightCDF 1 f=0 := by
  unfold heightCDF
  grind

theorem height_cdf_end (f : K) (h:1-f≠0) : heightCDF f f=1 := by
  unfold heightCDF
  grind

theorem height_normalized (h f : K) (hh:h≠0) (hf:1-f≠0) :
    h*(1-f)/heightNormalizer h f=1 := by
  unfold heightNormalizer
  grind

section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]

theorem weight_nonnegative (xs : List (K×K)) (h:∀ x ∈ xs, 0≤x.1) :
    0≤hydroWeight xs := by
  induction xs with
  | nil => simp [hydroWeight] <;> grind
  | cons x xs ih =>
    have hx := h x (by simp)
    have hxs : ∀ y ∈ xs, 0≤y.1 := by intro y hy;exact h y (by simp [hy])
    have tail := ih hxs
    simp [hydroWeight]
    grind

theorem pressure_decreasing (k : K) (xs : List (K×K)) (hk:0≤k)
    (h:∀ x ∈ xs,0≤x.1) : pressureLogDrop k xs≤0 := by
  have hw := weight_nonnegative xs h
  have p := OrderedRing.mul_nonneg hk hw
  unfold pressureLogDrop
  grind

theorem superadiabatic_departure (dry : K) (xs : List (K×K))
    (h:∀ x ∈ xs,0≤x.1∧dry≤x.2) : 0≤neutralDeparture dry xs := by
  induction xs with
  | nil => simp [neutralDeparture] <;> grind
  | cons x xs ih =>
    have hx := h x (by simp)
    have p := OrderedRing.mul_nonneg hx.1 (show 0≤x.2-dry by grind)
    have hxs : ∀ y ∈ xs,0≤y.1∧dry≤y.2 := by intro y hy;exact h y (by simp [hy])
    have tail := ih hxs
    simp [neutralDeparture]
    grind

theorem subadiabatic_departure (dry : K) (xs : List (K×K))
    (h:∀ x ∈ xs,0≤x.1∧x.2≤dry) : neutralDeparture dry xs≤0 := by
  induction xs with
  | nil => simp [neutralDeparture] <;> grind
  | cons x xs ih =>
    have hx := h x (by simp)
    have p := OrderedRing.mul_nonneg hx.1 (show 0≤dry-x.2 by grind)
    have hxs : ∀ y ∈ xs,0≤y.1∧y.2≤dry := by intro y hy;exact h y (by simp [hy])
    have tail := ih hxs
    simp [neutralDeparture]
    grind

theorem canonical_nonnegative (v kb t : K) (hv:0≤v) (hk:0<kb) (ht:0<t) :
    0≤canonicalCapacity v kb t := by
  have den := OrderedRing.mul_pos (OrderedRing.mul_pos hk ht) ht
  have id := canonical_variance_identity v kb t (show kb≠0 by grind) (show t≠0 by grind)
  apply Classical.byContradiction
  intro neg
  have bad := OrderedRing.mul_pos (show 0< -canonicalCapacity v kb t by grind) den
  have exactId : canonicalCapacity v kb t*(kb*t*t)=v := by grind
  grind

theorem extracted_energy_heats (e1 e2 c : K) (hc:0<c) (he:e2<e1) :
    temperature e1 c<temperature e2 c := by
  have id := microcanonical_heat_capacity e1 e2 c (show c≠0 by grind)
  apply Classical.byContradiction
  intro hn
  have p := OrderedRing.mul_nonneg (show 0≤c by grind) (show 0≤temperature e1 c-temperature e2 c by grind)
  grind

end Ordered
end ThermoKit.GravitationalThermodynamics
