import PhyslibQuantumMechanics.ManyParticles.ThermalState
import PhysLibRelativity.GR.SchwarzschildRadialNull
import PhyslibStatisticalMechanics.Fields.Propagator
import PhyslibStatisticalMechanics.Relativistic.Hawking
import PhyslibStatisticalMechanics.Relativistic.QuantumGas
import Lean.Util.CollectAxioms

/-!
# From Fock means to the static thermal bath

A downstream check against the three libraries. Work with a fixed free
mode in an equilibrium state. The Fock model can have infinitely many
discrete modes if the Boltzmann factors are summable. The finite example
constructs all its hypotheses. The geometric redshift concerns two static
observers on a prescribed Schwarzschild exterior. It gives no greybody
factor or particle-creation calculation.
-/

namespace ThermoKit.FieldBridge

open PhyslibQuantumMechanics.ManyParticles PhyslibStatisticalMechanics
open PhysLibRelativity Real QuantumModes

noncomputable section

variable {B F : Type*}
variable {x : B → ℝ} {y : F → ℝ} {β ω ξ M r r' E : ℝ}

/-- A Gibbs weight for each mode suffices. No chemical potential restriction
is needed for the fermion, even for ξ < 0. -/
theorem finite_weights [Finite B] [Finite F] (ω : B → ℝ) (ξ : F → ℝ)
    (hb : 0 < β) (hw : ∀ i, 0 < ω i) :
    Fock.IsBoltzmann (fun i => exp (-(β * ω i))) (fun j => exp (-(β * ξ j))) := by
  exact ⟨fun _ => (exp_pos _).le, fun i => exp_lt_one_iff.mpr (neg_neg_of_pos (mul_pos hb (hw i))),
    Summable.of_finite, fun _ => (exp_pos _).le, Summable.of_finite⟩

variable [DecidableEq B] [LinearOrder F]

/-- The Bose occupation is a diagonal Fock expectation. -/
theorem bosonic (h : Fock.IsBoltzmann x y) (i : B) {z : ℝ} (hx : x i = exp (-z)) :
    Fock.thermalMean x y (Fock.raise i * Fock.lower i) = (bose z : ℂ) := by
  rw [Fock.thermalMean_number_bose h, ite_eq_left (by rfl), hx, exp_neg, bose]
  have hz : 0 < z := by
    have hl := h.bose_lt_one i
    rw [hx, exp_lt_one_iff] at hl
    linarith
  have h1 := sub_pos.mpr (one_lt_exp_iff.mpr hz)
  have h2 : 0 < 1 - (exp z)⁻¹ := by
    rw [← exp_neg, sub_pos, exp_lt_one_iff]
    linarith
  congr 1
  field_simp

/-- The Fermi probability is a diagonal Fock expectation. -/
theorem fermionic (h : Fock.IsBoltzmann x y) (j : F) {z : ℝ} (hy : y j = exp (-z)) :
    Fock.thermalMean x y (Fock.fill j * Fock.empty j) = (fermi z : ℂ) := by
  rw [Fock.thermalMean_number_fermi h, ite_eq_left (by rfl), hy, exp_neg, fermi]
  congr 1
  field_simp

/-- The relativistic per-mode occupation factors have a common Fock
realisation at arbitrary admissible energy costs, including fermion levels
below the chemical potential. For a particle moving in a bath use β(p·u − μ). -/
theorem gas (h : Fock.IsBoltzmann x y) (i : B) (j : F)
    {c d : ℝ} (hx : x i = exp (-c)) (hy : y j = exp (-d)) :
    Fock.thermalMean x y (Fock.raise i * Fock.lower i) =
      (QuantumGas.occupation .boson c : ℂ) ∧
    Fock.thermalMean x y (Fock.fill j * Fock.empty j) =
      (QuantumGas.occupation .fermion d : ℂ) := by
  rw [QuantumGas.occupation_boson, QuantumGas.occupation_fermion]
  exact ⟨bosonic h i hx, fermionic h j hy⟩

/-- Both imaginary-time propagators use these same Fock averages, with a
zero-point term in the boson coordinate and a Pauli hole in the fermion. -/
theorem fields (h : Fock.IsBoltzmann x y) (i : B) (j : F)
    (hx : x i = exp (-(β*ω))) (hy : y j = exp (-(β*ξ))) (τ : ℝ) :
    let nb := (Fock.thermalMean x y (Fock.raise i * Fock.lower i)).re
    let nf := (Fock.thermalMean x y (Fock.fill j * Fock.empty j)).re
    Propagator.boson β ω τ =
      ((1 + nb) * exp (-ω*τ) + nb * exp (ω*τ)) / (2*ω) ∧
    Propagator.fermion β ξ τ = -(1 - nf) * exp (-ξ*τ) := by
  simp only [bosonic h i hx, fermionic h j hy, Complex.ofReal_re,
    Propagator.boson, Propagator.fermion, and_self]

/-- The frequency ratio from two successive radial rays is also the
temperature ratio of supported observers in the regular equilibrium bath. -/
theorem rays (hm : 0 < M) (hr : 2*M < r) (hout : r < r')
    {te ta te' ta' : ℝ} (ht : te < te')
    (one : ta - te = GR.travelTime M r r') (two : ta' - te' = GR.travelTime M r r') :
    (√(GR.lapse M r) * (te'-te)) / (√(GR.lapse M r') * (ta'-ta)) =
      Hawking.localTemperature M r' / Hawking.localTemperature M r := by
  have hs := hr.trans hout
  have h1 := Tolman.clockRate_pos hm.le hr
  have h2 := Tolman.clockRate_pos hm.le hs
  have ht' := Hawking.positive hm
  rw [GR.arrival_sub_arrival one two, GR.redshift_ratio hm.le hs (sub_pos.mpr ht),
      sqrt_div' _ (GR.lapse_pos hm.le hs).le]
  change Tolman.clockRate M r / Tolman.clockRate M r' = _
  unfold Hawking.localTemperature
  field_simp

/-- Observers who assign the same Killing energy to a mode agree on its
occupation. Use an actual one-mode Fock state with no fermions. -/
theorem static_mode (hm : 0 < M) (hr : 2*M < r) (he : 0 < E) :
    let β := 1 / Hawking.localTemperature M r
    let ω := E / √(GR.lapse M r)
    let X := fun _ : Unit => exp (-(β*ω))
    let Y := fun _ : Fin 0 => exp (-(β*0))
    Fock.IsBoltzmann X Y ∧ Fock.thermalMean X Y (Fock.raise () * Fock.lower ()) =
      (bose (E / Hawking.temperature M) : ℂ) := by
  have ht : 0 < Hawking.localTemperature M r :=
    div_pos (Hawking.positive hm) (Tolman.clockRate_pos hm.le hr)
  have hw : 0 < E / √(GR.lapse M r) :=
    div_pos he (Real.sqrt_pos.mpr (GR.lapse_pos hm.le hr))
  have h := finite_weights (fun _ : Unit => E / √(GR.lapse M r)) (fun _ : Fin 0 => 0)
    (one_div_pos.mpr ht) (fun _ => hw)
  refine ⟨h, ?_⟩
  rw [bosonic h () (z := 1 / Hawking.localTemperature M r * (E / √(GR.lapse M r))) rfl,
      one_div, inv_mul_eq_div]
  exact congrArg Complex.ofReal (Hawking.occupation hm hr he).2.1

end
open Lean in
run_cmd
  let proofs := [``finite_weights, ``bosonic, ``fermionic, ``gas, ``fields, ``rays, ``static_mode]
  for proof in proofs do
    for ax in ← collectAxioms proof do
      unless [``propext, ``Classical.choice, ``Quot.sound].contains ax do
        throwError "{proof} uses {ax}"
  logInfo m!"Checked {proofs.length} three-library results"

end ThermoKit.FieldBridge
