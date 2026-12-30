import ThermoKit.Core

/-! Exact finite-rate ideal piston reference algorithms. The analytic
exponential/ODE and logarithmic entropy derivations are separately checked
in SymPy. These theorems characterize exact algebra and the finite Taylor
recurrence, not IEEE floating-point, acoustics or material properties. -/
open Lean.Grind
namespace ThermoKit.FiniteRatePiston
variable {K : Type} [Field K]

def temperature (t₀ ambient e b phi₁ : K) := t₀*e+b*ambient*phi₁
def meanTemperature (t₀ ambient b phi₁ phi₂ : K) := t₀*phi₁+b*ambient*phi₂
def deltaU (C a b t₀ ambient phi₁ : K) :=
  C*(b*(ambient-t₀)-a*t₀)*phi₁
def work (C a b t₀ ambient phi₁ phi₂ : K) :=
  C*a*meanTemperature t₀ ambient b phi₁ phi₂
def heat (C a b t₀ ambient phi₁ phi₂ : K) :=
  C*b*((ambient-t₀)*phi₁+a*ambient*phi₂)

theorem first_law (C a b t₀ ambient p₁ p₂ : K) :
    deltaU C a b t₀ ambient p₁ =
      heat C a b t₀ ambient p₁ p₂-work C a b t₀ ambient p₁ p₂ := by
  unfold deltaU heat work meanTemperature
  grind

theorem temperature_increment (a b t₀ ambient e p₁ : K)
    (phi : e+(a+b)*p₁=1) :
    temperature t₀ ambient e b p₁-t₀ =
      (b*(ambient-t₀)-a*t₀)*p₁ := by unfold temperature; grind

/-- Stable heat-rate gap, even when displayed T rounds to ambient. -/
theorem heat_gap (a b t₀ ambient e p₁ : K) (phi : e+(a+b)*p₁=1) :
    ambient-temperature t₀ ambient e b p₁ =
      (ambient-t₀)*e+a*ambient*p₁ := by unfold temperature; grind

theorem mean_gap (a b t₀ ambient p₁ p₂ : K) (phi : p₁+(a+b)*p₂=1) :
    ambient-meanTemperature t₀ ambient b p₁ p₂ =
      (ambient-t₀)*p₁+a*ambient*p₂ := by unfold meanTemperature; grind

theorem insulated (C a t₀ ambient p₁ p₂ : K) :
    heat C a 0 t₀ ambient p₁ p₂=0 ∧
    work C a 0 t₀ ambient p₁ p₂= -deltaU C a 0 t₀ ambient p₁ := by
  unfold heat work deltaU meanTemperature; grind

theorem isochoric (C b t₀ ambient p₁ p₂ : K) :
    work C 0 b t₀ ambient p₁ p₂=0 ∧
    heat C 0 b t₀ ambient p₁ p₂=deltaU C 0 b t₀ ambient p₁ := by
  unfold heat work deltaU meanTemperature; grind

/-- Exact finite Taylor terms and sums for phi1(-z), phi2(-z).
Runtime uses ten recurrence updates on the small-|z| branch. -/
def term1 (z : Rat) : Nat → Rat
  | 0 => 1
  | n+1 => term1 z n*(-z)/(n+2 : Nat)
def term2 (z : Rat) : Nat → Rat
  | 0 => 1/2
  | n+1 => term2 z n*(-z)/(n+3 : Nat)
def series1 (z : Rat) : Nat → Rat
  | 0 => 1
  | n+1 => series1 z n+term1 z (n+1)
def series2 (z : Rat) : Nat → Rat
  | 0 => 1/2
  | n+1 => series2 z n+term2 z (n+1)

theorem paired_terms (z : Rat) (n : Nat) :
    term1 z (n+1) = -z*term2 z n := by
  induction n with
  | zero => simp [term1,term2]; grind
  | succ n ih =>
    change term1 z (n+1)*(-z)/((n+1+2 : Nat):Rat) = -z*(term2 z n*(-z)/((n+3 : Nat):Rat))
    rw [ih]
    grind

theorem paired_series (z : Rat) (n : Nat) :
    series1 z n+z*series2 z n = 1+z*term2 z n := by
  induction n with
  | zero => simp [series1,series2,term2]
  | succ n ih =>
    have h := paired_terms z n
    simp [series1,series2]
    grind

theorem removable_zero (n : Nat) : series1 0 n = 1 ∧ series2 0 n = 1/2 := by
  induction n with
  | zero => simp [series1,series2]
  | succ n ih => simp [series1,series2,term1,term2,ih]; grind

def relax (t₀ ambient e : K) := e*t₀+(1-e)*ambient

theorem relaxation_compose (t₀ ambient e f : K) :
    relax (relax t₀ ambient e) ambient f = relax t₀ ambient (e*f) := by
  unfold relax; grind
theorem relaxation_gap (t₀ ambient e : K) :
    relax t₀ ambient e-ambient = e*(t₀-ambient) := by unfold relax; grind
theorem relaxation_endpoints (t₀ ambient : K) :
    relax t₀ ambient 0=ambient ∧ relax t₀ ambient 1=t₀ := by unfold relax; grind

section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]

theorem relaxation_between (t₀ ambient e : K) (lo : t₀ ≤ ambient)
    (e₀ : 0 ≤ e) (e₁ : e ≤ 1) : t₀ ≤ relax t₀ ambient e ∧ relax t₀ ambient e ≤ ambient := by
  have a := OrderedRing.mul_nonneg e₀ (show 0 ≤ ambient-t₀ by grind)
  have b := OrderedRing.mul_nonneg (show 0 ≤ 1-e by grind) (show 0 ≤ ambient-t₀ by grind)
  unfold relax; grind

theorem relaxation_between_reversed (t₀ ambient e : K) (lo : ambient ≤ t₀)
    (e₀ : 0 ≤ e) (e₁ : e ≤ 1) : ambient ≤ relax t₀ ambient e ∧ relax t₀ ambient e ≤ t₀ := by
  have a := OrderedRing.mul_nonneg e₀ (show 0 ≤ t₀-ambient by grind)
  have b := OrderedRing.mul_nonneg (show 0 ≤ 1-e by grind) (show 0 ≤ t₀-ambient by grind)
  unfold relax; grind

theorem temperature_positive (t₀ ambient e b p₁ : K)
    (tpos : 0 < t₀) (apos : 0 < ambient) (epos : 0 < e)
    (bn : 0 ≤ b) (pn : 0 ≤ p₁) :
    0 < temperature t₀ ambient e b p₁ := by
  have a := OrderedRing.mul_pos tpos epos
  have b₁ := OrderedRing.mul_nonneg bn (show 0 ≤ ambient by grind)
  have c := OrderedRing.mul_nonneg b₁ pn
  unfold temperature; grind

theorem positive_mean (t₀ ambient b p₁ p₂ : K)
    (tpos : 0 < t₀) (apos : 0 < ambient) (p₁pos : 0 < p₁)
    (bn : 0 ≤ b) (p₂n : 0 ≤ p₂) :
    0 < meanTemperature t₀ ambient b p₁ p₂ := by
  have a := OrderedRing.mul_pos tpos p₁pos
  have b₁ := OrderedRing.mul_nonneg bn (show 0 ≤ ambient by grind)
  have c := OrderedRing.mul_nonneg b₁ p₂n
  unfold meanTemperature; grind

/-- Newton heat flux entropy production of gas plus fixed bath. -/
def entropyProduction (k t ambient : K) := k*(ambient-t)*(1/t-1/ambient)
theorem entropy_identity (k t ambient : K) (ht : t ≠ 0) (ha : ambient ≠ 0) :
    entropyProduction k t ambient * (t*ambient) = k*(ambient-t)^2 := by
  unfold entropyProduction; grind
theorem entropy_nonnegative (k t ambient : K) (kn : 0 ≤ k) (ht : 0 < t) (ha : 0 < ambient) :
    0 ≤ entropyProduction k t ambient := by
  have h := entropy_identity k t ambient (by grind) (by grind)
  have denom := OrderedRing.mul_pos ht ha
  have sq : 0 ≤ (ambient-t)*(ambient-t) := by
    by_cases d : 0 ≤ ambient-t
    · exact OrderedRing.mul_nonneg d d
    · have nd : 0 ≤ -(ambient-t) := by grind
      have a := OrderedRing.mul_nonneg nd nd
      grind
  have prod := OrderedRing.mul_nonneg kn sq
  apply Classical.byContradiction
  intro neg
  have bad := OrderedRing.mul_pos (show 0 < -entropyProduction k t ambient by grind) denom
  grind
/-- Exact reference for positive quadrature-weight accumulation. This is a
nonnegative-sum property, not a guarantee of quadrature accuracy. -/
def weightedSum (w f : Nat → K) : Nat → K
  | 0 => 0
  | n+1 => weightedSum w f n+w n*f n
theorem weighted_sum_nonnegative (w f : Nat → K) (n : Nat)
    (hw : ∀ i, 0 ≤ w i) (hf : ∀ i, 0 ≤ f i) :
    0 ≤ weightedSum w f n := by
  induction n with
  | zero => simp [weightedSum]
  | succ n ih =>
    have c := OrderedRing.mul_nonneg (hw n) (hf n)
    simp [weightedSum]
    grind
end Ordered
end ThermoKit.FiniteRatePiston
