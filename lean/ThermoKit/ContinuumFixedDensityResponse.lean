import ThermoKit.Core

/-! Algebraic local ideal continuum response in reduced units. The analytic DOS
recurrences and thermodynamic scale identity are hypotheses, not FP proofs.
Let s=d/2, v=p/(n kT), r=(∂p/∂n)_T/kT >0 on a normal branch. -/
open Lean.Grind
namespace ThermoKit.ContinuumResponse
variable {K : Type} [Field K]
def pressureSlope (s v r : K) := (s+1)*v-s*r
def cv (s v r : K) := s*pressureSlope s v r
def cp (s v r : K) := cv s v r+(pressureSlope s v r)^2/r
def bulkS (s v : K) := (1+1/s)*v
def etaSlope (s r : K) := -s*r
def muSlope (s r eta : K) := eta+etaSlope s r
def helmholtz (eta v : K) := eta-v
def entropy (s eta v : K) := (s+1)*v-eta

theorem pressure_from_density_constraint (s A B R etaDot : K)
    (ha : A≠0) (hr : R≠0) (constraint : s*A+R*etaDot=0) :
    ((s+1)*B+A*etaDot)/A=pressureSlope s (B/A) (A/R) := by
  unfold pressureSlope
  grind

theorem eta_from_density_constraint (s A R etaDot : K)
    (hr : R≠0) (constraint : s*A+R*etaDot=0) :
    etaDot=etaSlope s (A/R) := by unfold etaSlope; grind
theorem helmholtz_identity (s eta v : K) :
    helmholtz eta v=s*v-entropy s eta v := by unfold helmholtz entropy; grind
theorem mu_entropy_identity (s eta v r : K) :
    muSlope s r eta=pressureSlope s v r-entropy s eta v := by
  unfold muSlope etaSlope pressureSlope entropy
  grind
theorem cv_energy_scale (s v r : K) : cv s v r=s*pressureSlope s v r := rfl
theorem cp_difference (s v r : K) : cp s v r-cv s v r=(pressureSlope s v r)^2/r := by unfold cp; grind
theorem ratio_identity (s v r : K) (hs : s≠0) (hr : r≠0)
    (hc : cv s v r≠0) : cp s v r/cv s v r=bulkS s v/r := by
  unfold cp bulkS cv pressureSlope at *
  grind
theorem classical_pressure (s : K) : pressureSlope s 1 1=1 := by unfold pressureSlope; grind
theorem classical_cv (s : K) : cv s 1 1=s := by unfold cv; rw [classical_pressure]; grind
theorem classical_cp (s : K) : cp s 1 1=s+1 := by unfold cp; rw [classical_cv,classical_pressure]; grind
theorem condensed_pressure (s v : K) : pressureSlope s v 0=(s+1)*v := by unfold pressureSlope; grind
theorem condensed_cv (s v : K) : cv s v 0=s*(s+1)*v := by unfold cv; rw [condensed_pressure]; grind
theorem condensed_eta (s : K) : etaSlope s 0=0 := by unfold etaSlope; grind
theorem condensed_helmholtz (v : K) : helmholtz 0 v= -v := by unfold helmholtz; grind
theorem condensed_mu (s : K) : muSlope s 0 0=0 := by unfold muSlope etaSlope; grind

/-- Response determinant after eliminating the density constraint: if the
positive-weight second moment satisfies Cauchy--Schwarz, Cv is nonnegative. -/
theorem cv_centered_numerator (s A B R : K) (ha : A≠0) (hr : R≠0) :
    cv s (B/A) (A/R)=(s*(s+1)*B*R-s^2*A^2)/(A*R) := by
  unfold cv pressureSlope
  grind
section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]
theorem cp_ge_cv (s v r : K) (hr : 0<r) : cv s v r≤cp s v r := by
  have nonneg : 0≤(pressureSlope s v r)^2 := by
    by_cases h : 0≤pressureSlope s v r
    · have z := OrderedRing.mul_nonneg h h
      grind
    · have h' : 0≤ -pressureSlope s v r := by grind
      have z := OrderedRing.mul_nonneg h' h'
      grind
  have hd : 0≤(pressureSlope s v r)^2/r := by
    apply Classical.byContradiction
    intro h
    have z := OrderedRing.mul_pos (show 0< -(pressureSlope s v r)^2/r by grind) hr
    have y : (-(pressureSlope s v r)^2/r)*r= -(pressureSlope s v r)^2 := by grind
    grind
  unfold cp
  grind
omit [Std.LawfulOrderLT K] in
theorem cv_positive (s v r : K) (hs : 0<s) (hp : 0<pressureSlope s v r) :
    0<cv s v r := by unfold cv; exact OrderedRing.mul_pos hs hp
end Ordered

/-- Actual branch-aware reduced response reference: no finite constant-pressure
or isothermal inverse when r=0. -/
def normalBundle [DecidableEq K] (s v r : K) : K × Option K × Option K :=
  (cv s v r, if r=0 then none else some (cp s v r),
    if r=0 then none else some (1/r))
theorem bundle_singular [DecidableEq K] (s v : K) :
    normalBundle s v 0=(s*(s+1)*v,none,none) := by simp [normalBundle,condensed_cv]
theorem bundle_normal [DecidableEq K] (s v r : K) (hr : r≠0) :
    normalBundle s v r=(cv s v r,some (cp s v r),some (1/r)) := by simp [normalBundle,hr]
end ThermoKit.ContinuumResponse
