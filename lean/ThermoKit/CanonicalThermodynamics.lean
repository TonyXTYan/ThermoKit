import ThermoKit.Core

/-! Exact finite weighted algorithms and algebraic characteristics. Analytic real
laws (Gibbs/variational free energy, oscillator and Debye limits) are covered
in the pinned Physlib statistical-mechanics companion; the FP algorithms use
those formulae but this module does not prove floating transcendental error. -/
open Lean.Grind
namespace ThermoKit.CanonicalThermodynamics

def weightSum : List Rat → Rat
  | [] => 0
  | a::as => a+weightSum as

def normalise (w : List Rat) : Option (List Rat) :=
  let z := weightSum w
  if z = 0 then none else some (w.map (fun a => a/z))

theorem weightSum_scale (w : List Rat) (c : Rat) :
    weightSum (w.map (fun a => c*a)) = c*weightSum w := by
  induction w with
  | nil => simp [weightSum] <;> grind
  | cons a w ih => simp [weightSum, ih] <;> grind

theorem weightSum_div (w : List Rat) (z : Rat) :
    weightSum (w.map (fun a => a/z)) = weightSum w/z := by
  induction w with
  | nil => simp [weightSum] <;> grind
  | cons a w ih => simp [weightSum, ih] <;> grind

theorem normalise_sum (w p : List Rat) (h : normalise w = some p) :
    weightSum p = 1 := by
  unfold normalise at h
  dsimp only at h
  split at h
  next => contradiction
  next hz =>
    injection h with hp
    subst p
    rw [weightSum_div]
    grind

theorem normalise_length (w p : List Rat) (h : normalise w = some p) :
    p.length = w.length := by
  unfold normalise at h
  dsimp only at h
  split at h
  next => contradiction
  next =>
    injection h with hp
    subst p
    simp

/-- Common energy-zero shift multiplies every unnormalised weight by c.
This proves the normalisation algebra conditional on that common factor. -/
theorem normalise_common_factor (w : List Rat) (c : Rat)
    (hc : c ≠ 0) (hz : weightSum w ≠ 0) :
    normalise (w.map (fun a => c*a)) = normalise w := by
  unfold normalise
  rw [weightSum_scale]
  have hcz : c*weightSum w ≠ 0 := by grind
  simp only [ite_eq_right hcz, ite_eq_right hz, List.map_map]
  congr 1
  apply List.map_congr_left
  intro a _
  grind

/-- Raw weighted moments are accumulated from a finite list of (weight, energy). -/
structure Moments where
  z : Rat
  first : Rat
  second : Rat
deriving DecidableEq

def moments : List (Rat × Rat) → Moments
  | [] => ⟨0,0,0⟩
  | (w,e)::xs =>
    let m := moments xs
    ⟨w+m.z,w*e+m.first,w*e^2+m.second⟩

def centered (mean : Rat) : List (Rat × Rat) → Rat
  | [] => 0
  | (w,e)::xs => w*(e-mean)^2+centered mean xs

theorem centered_moments (xs : List (Rat × Rat)) (mean : Rat) :
    centered mean xs =
      (moments xs).second - 2*mean*(moments xs).first + mean^2*(moments xs).z := by
  induction xs with
  | nil => simp [centered,moments] <;> grind
  | cons p xs ih =>
    rcases p with ⟨w,e⟩
    simp [centered,moments,ih]
    grind

theorem normalized_variance (xs : List (Rat × Rat)) (hz : (moments xs).z ≠ 0) :
    let m := moments xs
    centered (m.first/m.z) xs / m.z = m.second/m.z - (m.first/m.z)^2 := by
  dsimp only
  rw [centered_moments]
  grind

theorem shift_moment_sum (xs : List (Rat × Rat)) (c : Rat) :
    (moments (xs.map (fun p => (p.1,p.2+c)))).z = (moments xs).z := by
  induction xs with
  | nil => rfl
  | cons p xs ih =>
    rcases p with ⟨w,e⟩
    simp [moments,ih]

theorem shift_moment_first (xs : List (Rat × Rat)) (c : Rat) :
    (moments (xs.map (fun p => (p.1,p.2+c)))).first =
      (moments xs).first+c*(moments xs).z := by
  induction xs with
  | nil => simp [moments] <;> grind
  | cons p xs ih =>
    rcases p with ⟨w,e⟩
    simp [moments,ih]
    grind

theorem centered_shift (xs : List (Rat × Rat)) (mean c : Rat) :
    centered (mean+c) (xs.map (fun p => (p.1,p.2+c))) = centered mean xs := by
  induction xs with
  | nil => rfl
  | cons p xs ih =>
    rcases p with ⟨w,e⟩
    simp [centered,ih]
    grind

/-- Select the first interval whose cumulative upper endpoint exceeds u. -/
def selectIndex (u : Rat) : List Rat → Option Nat
  | [] => none
  | p::ps => if u < p then some 0 else (selectIndex (u-p) ps).map Nat.succ

theorem selectIndex_in_range (u : Rat) (p : List Rat) (i : Nat)
    (h : selectIndex u p = some i) : i < p.length := by
  induction p generalizing u i with
  | nil => simp [selectIndex] at h
  | cons a ps ih =>
    simp only [selectIndex] at h
    split at h
    · injection h with hi
      subst i
      simp
    · cases hs : selectIndex (u-a) ps with
      | none => simp [hs] at h
      | some j =>
        simp [hs] at h
        subst i
        have hj := ih (u-a) j hs
        simp
        omega

/-- Finite geometric probabilities plus the unrepresented upper tail. -/
def geometric (q : Rat) : Nat → List Rat
  | 0 => []
  | n+1 => (1-q)::(geometric q n).map (fun p => q*p)

theorem geometric_tail (q : Rat) (n : Nat) :
    weightSum (geometric q n)+q^n=1 := by
  induction n with
  | zero => simp [geometric,weightSum] <;> grind
  | succ n ih =>
    simp only [geometric,weightSum,weightSum_scale,Semiring.pow_succ]
    grind

theorem geometric_length (q : Rat) (n : Nat) : (geometric q n).length=n := by
  induction n with
  | zero => rfl
  | succ n ih => simp [geometric,ih]

/-- Exact two-state canonical weights and spin moment/variance algebra. -/
def spinMean (a b : Rat) : Rat := (a-b)/(a+b)
theorem spin_variance (a b : Rat) (hz : a+b ≠ 0) :
    let m := spinMean a b
    a/(a+b)*(1-m)^2+b/(a+b)*(-1-m)^2 = 4*a*b/(a+b)^2 := by
  dsimp [spinMean]
  grind

theorem spin_inversion (a b : Rat) :
    spinMean a b = -spinMean b a := by
  unfold spinMean
  grind

theorem oscillator_fluctuation (q : Rat) (hz : 1-q ≠ 0) :
    let n := q/(1-q)
    n*(1+n)=q/(1-q)^2 := by
  dsimp
  grind

/-- One Simpson cell. Exactness for quadratic mode density under the
classical mode-capacity limit explains the high-temperature mode count.
It is not an error bound for the finite-temperature Debye integrand. -/
def simpsonCell (a b fa fm fb : Rat) : Rat := (b-a)/6*(fa+4*fm+fb)
theorem simpson_constant (a b f : Rat) :
    simpsonCell a b f f f = (b-a)*f := by
  unfold simpsonCell
  grind

theorem simpson_quadratic (a b : Rat) :
    simpsonCell a b (a^2) (((a+b)/2)^2) (b^2)=(b^3-a^3)/3 := by
  unfold simpsonCell
  grind

theorem debye_classical_mode_count : 9*simpsonCell 0 1 0 (1/4) 1=3 := by
  unfold simpsonCell
  grind

end ThermoKit.CanonicalThermodynamics
