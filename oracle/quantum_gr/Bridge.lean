import PhyslibStatisticalMechanics.Relativistic.RadiativeTransfer
import PhyslibStatisticalMechanics.Relativistic.Equilibrium
import PhysLibRelativity.GR.SchwarzschildRadialNull
import Lean.Util.CollectAxioms

/-!
# Supported thermometers and radiation in the same static geometry

Downstream integration check for R2 and R4. The Schwarzschild library uses
geometrised units and calls the metric coefficient f the lapse. The ratio
of proper time to static coordinate time is √f. Assume the same positive
coordinate interval at both ends of the ray. Use consistent units for both
thermal spectra. Propagation without absorption or emission is an input.
-/

namespace ThermoKit.StaticBath

open PhyslibStatisticalMechanics PhysLibRelativity Real Set
open Tolman RadiativeTransfer

variable {M r s Δ k h c T T' U V : ℝ} {S R : ℝ → ℝ}

/-- The frequency ratio between static observers also converts the
temperature read at emission into the temperature read at reception. -/
theorem ratio_iff (hm : 0 ≤ M) (_hr : 2*M < r) (hs : 2*M < s)
    (hΔ : 0 < Δ) (hT : 0 < T) :
    (√(GR.lapse M r) * Δ) / (√(GR.lapse M s) * Δ) = T'/T ↔
    clockRate M r * T = clockRate M s * T' := by
  rw [GR.redshift_ratio hm hs hΔ, sqrt_div' _ (GR.lapse_pos hm hs).le]
  change clockRate M r / clockRate M s = T'/T ↔ _
  rw [div_eq_div_iff (clockRate_pos hm hs).ne' hT.ne', mul_comm T']

/-- The two Planck spectra match under the static-observer redshift iff
the two supported reservoirs maximise entropy at fixed Killing energy. -/
theorem ray_iff_equilibrium (hm : 0 ≤ M) (hr : 2*M < r) (hs : 2*M < s)
    (hk : 0 < k) (hh : 0 < h) (hc : 0 < c) (hT : 0 < T) (hT' : 0 < T')
    (hU : 0 < U) (hV : 0 < V) (cS : StrictConcaveOn ℝ (Ioi 0) S)
    (cR : StrictConcaveOn ℝ (Ioi 0) R) (dS : HasDerivAt S (1/T) U)
    (dR : HasDerivAt R (1/T') V) :
    AlongRay (√(GR.lapse M r / GR.lapse M s)) (planck k h c T) (planck k h c T') ↔
    InEquilibrium S R (clockRate M r) (clockRate M s) U V := by
  have hA := clockRate_pos hm hr
  have hB := clockRate_pos hm hs
  rw [sqrt_div' _ (GR.lapse_pos hm hs).le]
  change AlongRay (clockRate M r / clockRate M s) (planck k h c T) (planck k h c T') ↔ _
  rw [planck_iff hk hh hc hT hT' (div_pos hA hB),
    equilibrium_iff hA hB hU hV hT hT' cS cR dS dR]
  rw [div_mul_eq_mul_div, eq_div_iff hB.ne', mul_comm T', eq_comm]

/-- Redshift the probe gap with the ray. Its local thermal excitation
probability is then identical at both ends. -/
theorem equal_readings (hm : 0 ≤ M) (hr : 2*M < r) (hs : 2*M < s)
    (hk : 0 < k) (hh : 0 < h) (hc : 0 < c) (hT : 0 < T) (hT' : 0 < T')
    (ray : AlongRay (√(GR.lapse M r / GR.lapse M s)) (planck k h c T) (planck k h c T'))
    (gap : ℝ) :
    excited gap T = excited (√(GR.lapse M r / GR.lapse M s) * gap) T' := by
  have hA := clockRate_pos hm hr
  have hB := clockRate_pos hm hs
  rw [sqrt_div' _ (GR.lapse_pos hm hs).le] at ray ⊢
  have ht := (planck_iff hk hh hc hT hT' (div_pos hA hB)).mp ray
  change T' = clockRate M r / clockRate M s * T at ht
  rw [div_mul_eq_mul_div, eq_div_iff hB.ne', mul_comm T'] at ht
  rw [excited_eq_iff hA hB hT' ht.symm]
  change _ = clockRate M s * (clockRate M r / clockRate M s * gap)
  field_simp

-- A log-entropy reservoir at each radius supplies a concrete equilibrium.
private theorem observed :
    clockRate 1 3 * 450 = clockRate 1 8 * 300 := by
  simpa using (supported_pair (M := 1) zero_lt_one).1.trans
    (supported_pair (M := 1) zero_lt_one).2.1.symm

private theorem dlog (x : ℝ) (hx : 0 < x) : HasDerivAt log (1/x) x := by
  rw [one_div]
  exact hasDerivAt_log hx.ne'

private theorem shape {k h c : ℝ} (hk : 0 < k) (hh : 0 < h) (hc : 0 < c) :
    AlongRay (√(GR.lapse 1 3 / GR.lapse 1 8)) (planck k h c 450) (planck k h c 300) := by
  have hA := clockRate_pos (M := 1) (r := 3) (by norm_num) (by norm_num)
  have hB := clockRate_pos (M := 1) (r := 8) (by norm_num) (by norm_num)
  exact (ray_iff_equilibrium (by norm_num) (by norm_num) (by norm_num) hk hh hc
    (by norm_num) (by norm_num) (by norm_num : (0:ℝ) < 450) (by norm_num : (0:ℝ) < 300)
    strictConcaveOn_log_Ioi strictConcaveOn_log_Ioi
    (dlog 450 (by norm_num)) (dlog 300 (by norm_num))).mpr
    ((equilibrium_iff hA hB (by norm_num) (by norm_num) (by norm_num) (by norm_num)
      strictConcaveOn_log_Ioi strictConcaveOn_log_Ioi
      (dlog 450 (by norm_num)) (dlog 300 (by norm_num))).mpr observed)

theorem matched_probes :
    excited (900*log 2) 450 = excited (600*log 2) 300 := by
  have w := equal_readings (by norm_num) (by norm_num) (by norm_num)
    zero_lt_one zero_lt_one zero_lt_one (by norm_num) (by norm_num)
    (shape zero_lt_one zero_lt_one zero_lt_one) (900*log 2)
  have hl : √(GR.lapse 1 3 / GR.lapse 1 8) = (2:ℝ)/3 := by
    apply (sqrt_eq_iff_eq_sq (by norm_num [GR.lapse]) (by norm_num)).mpr
    norm_num [GR.lapse]
  rwa [hl, show (2:ℝ) / 3 * (900*log 2) = 600*log 2 by ring] at w

open Lean in
run_cmd
  for name in [``ratio_iff, ``ray_iff_equilibrium, ``equal_readings, ``matched_probes] do
    for ax in ← collectAxioms name do
      unless [``propext, ``Classical.choice, ``Quot.sound].contains ax do
        throwError "Unexpected axiom in {name}: {ax}"

end ThermoKit.StaticBath
