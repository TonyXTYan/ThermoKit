import ThermoKit.FiniteThermalPhotonModes
open Lean.Grind
namespace ThermoKit.FinitePhotonJoint

section Field
variable {K : Type} [Field K]
/-- Actual finite covariance entry recurrence, independent geometric mode
    weights supplied as exact variances. -/
def gram (rows : List (K × (Nat → K))) (i j : Nat) : K :=
  match rows with
  | [] => 0
  | (v,a)::rest => v*a i*a j + gram rest i j

theorem gram_symmetry (rows : List (K × (Nat → K))) (i j : Nat) :
    gram rows i j = gram rows j i := by
  induction rows with
  | nil => rfl
  | cons p rest ih => rcases p with ⟨v,a⟩; simp only [gram,ih]; grind

theorem gram_append (a b : List (K × (Nat → K))) (i j : Nat) :
    gram (a++b) i j = gram a i j + gram b i j := by
  induction a with
  | nil => simp [gram] <;> grind
  | cons p rest ih => rcases p with ⟨v,w⟩; simp only [List.cons_append,gram,ih]; grind

/-- A physical energy feature equals the sum of the three diagonal stress
    features (indices 2,3,4); no floating point assertion. -/
theorem energy_row_trace (rows : List (K × (Nat → K))) (j : Nat)
    (h : ∀ p ∈ rows, p.2 1 = p.2 2 + p.2 3 + p.2 4) :
    gram rows 1 j = gram rows 2 j + gram rows 3 j + gram rows 4 j := by
  induction rows with
  | nil => simp [gram] <;> grind
  | cons p rest ih =>
    rcases p with ⟨v,a⟩
    have hp := h (v,a) (by simp)
    have hr : ∀ p ∈ rest, p.2 1 = p.2 2 + p.2 3 + p.2 4 := by
      intro p hm
      exact h p (by simp [hm])
    simp only [gram,ih hr] at *
    grind

def linear3 (a : Nat → K) (r s t : K) := r*a 2+s*a 3+t*a 4
def quadratic3 (rows : List (K × (Nat → K))) (r s t : K) : K :=
  match rows with
  | [] => 0
  | (v,a)::rest => v*(linear3 a r s t)^2 + quadratic3 rest r s t

theorem quadratic3_expansion (rows : List (K × (Nat → K))) (r s t : K) :
    quadratic3 rows r s t =
      r*r*gram rows 2 2+s*s*gram rows 3 3+t*t*gram rows 4 4+
      2*r*s*gram rows 2 3+2*r*t*gram rows 2 4+2*s*t*gram rows 3 4 := by
  induction rows with
  | nil => simp [quadratic3,gram] <;> grind
  | cons p rest ih => rcases p with ⟨v,a⟩; simp only [quadratic3,linear3,gram,ih]; grind

/-- Full five-feature Gram quadratic form, evaluated without a matrix. -/
def linear5 (a w : Nat → K) := w 0*a 0+w 1*a 1+w 2*a 2+w 3*a 3+w 4*a 4
def quadratic5 (rows : List (K × (Nat → K))) (w : Nat → K) : K :=
  match rows with
  | [] => 0
  | (v,a)::rest => v*(linear5 a w)^2+quadratic5 rest w

theorem quadratic5_expansion (rows : List (K × (Nat → K))) (w : Nat → K) :
    quadratic5 rows w =
      w 0*w 0*gram rows 0 0+w 1*w 1*gram rows 1 1+w 2*w 2*gram rows 2 2+w 3*w 3*gram rows 3 3+w 4*w 4*gram rows 4 4+
      2*w 0*w 1*gram rows 0 1+2*w 0*w 2*gram rows 0 2+2*w 0*w 3*gram rows 0 3+2*w 0*w 4*gram rows 0 4+2*w 1*w 2*gram rows 1 2+2*w 1*w 3*gram rows 1 3+2*w 1*w 4*gram rows 1 4+2*w 2*w 3*gram rows 2 3+2*w 2*w 4*gram rows 2 4+2*w 3*w 4*gram rows 3 4 := by
  induction rows with
  | nil => simp [quadratic5,gram] <;> grind
  | cons p rest ih => rcases p with ⟨v,a⟩; simp only [quadratic5,linear5,gram,ih]; grind

theorem geometric_variance (q : K) (hq : 1-q≠0) :
    q*(1+q)/(1-q)^2-(q/(1-q))^2=q/(1-q)^2 := by grind

def countScale (a : K) : Nat → K
  | 0 => 0
  | n+1 => a+countScale a n

theorem countScale_add (a b c : K) (n : Nat) : countScale (a+b+c) n = countScale a n+countScale b n+countScale c n := by
  induction n with
  | zero => simp [countScale] <;> grind
  | succ n ih => simp only [countScale, ih]; grind

def sampleSum (rows : List (Nat × (Nat → K))) (i : Nat) : K :=
  match rows with
  | [] => 0
  | (n,a)::rest => countScale (a i) n+sampleSum rest i

theorem sample_energy_trace (rows : List (Nat × (Nat → K)))
    (h : ∀ p ∈ rows, p.2 1 = p.2 2 + p.2 3 + p.2 4) :
    sampleSum rows 1 = sampleSum rows 2 + sampleSum rows 3 + sampleSum rows 4 := by
  induction rows with
  | nil => simp [sampleSum] <;> grind
  | cons p rest ih =>
    rcases p with ⟨n,a⟩
    have hp := h (n,a) (by simp)
    have hr : ∀ p ∈ rest, p.2 1 = p.2 2 + p.2 3 + p.2 4 := by
      intro p hm
      exact h p (by simp [hm])
    simp only [sampleSum,ih hr]
    change a 1 = a 2 + a 3 + a 4 at hp
    rw [hp,countScale_add]
    grind

section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]
private theorem sq_nonneg (x : K) : 0≤x^2 := by
  by_cases h : 0≤x
  · have q := OrderedRing.mul_nonneg h h
    grind
  · have hn : 0≤ -x := by grind
    have q := OrderedRing.mul_nonneg hn hn
    grind

theorem quadratic3_nonnegative (rows : List (K × (Nat → K))) (r s t : K)
    (h : ∀ p ∈ rows, 0≤p.1) : 0≤quadratic3 rows r s t := by
  induction rows with
  | nil => simp [quadratic3]
  | cons p rest ih =>
    rcases p with ⟨v,a⟩
    have hv := h (v,a) (by simp)
    have hr : ∀ p ∈ rest, 0≤p.1 := by intro p hm; exact h p (by simp [hm])
    have hp := OrderedRing.mul_nonneg hv (sq_nonneg (linear3 a r s t))
    have h2 := ih hr
    simp only [quadratic3]
    grind
theorem quadratic5_nonnegative (rows : List (K × (Nat → K))) (w : Nat → K)
    (h : ∀ p ∈ rows, 0≤p.1) : 0≤quadratic5 rows w := by
  induction rows with
  | nil => simp [quadratic5]
  | cons p rest ih =>
    rcases p with ⟨v,a⟩
    have hv := h (v,a) (by simp)
    have hr : ∀ p ∈ rest, 0≤p.1 := by intro p hm; exact h p (by simp [hm])
    have hp := OrderedRing.mul_nonneg hv (sq_nonneg (linear5 a w))
    have h2 := ih hr
    simp only [quadratic5]
    grind
end Ordered
end Field

/-- Bounded exact reference to inverse geometric CDF; q is the supplied
    Boltzmann ratio, not a theorem about approximate exp/log. -/
def bin (q u : Rat) (start : Nat) : Nat → Option Nat
  | 0 => none
  | n+1 => if 1-q^start ≤ u ∧ u < 1-q^(start+1)
      then some start else bin q u (start+1) n

theorem bin_sound (q u : Rat) (start fuel k : Nat)
    (h : bin q u start fuel=some k) :
    start≤k ∧ k<start+fuel ∧ 1-q^k≤u ∧ u<1-q^(k+1) := by
  induction fuel generalizing start with
  | zero => simp [bin] at h
  | succ n ih =>
    simp only [bin] at h
    split at h
    · rename_i hb
      have hk : start=k := by simpa using h
      subst k
      exact ⟨by omega,by omega,hb.1,hb.2⟩
    · have hb := ih (start+1) h
      exact ⟨by omega,by omega,hb.2.2.1,hb.2.2.2⟩

theorem bin_at_start (q u : Rat) (start fuel : Nat)
    (h : 1-q^start≤u ∧ u<1-q^(start+1)) :
    bin q u start (fuel+1)=some start := by simp [bin,h]

#eval bin (1/2) 0 0 4
#eval bin (1/2) (1/2) 0 4
#eval bin (1/2) (15/16) 0 4
#eval bin (1/2) (3/4) 0 8
end ThermoKit.FinitePhotonJoint
