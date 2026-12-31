import ThermoKit.Core

/-! Exact algebraic reference for a bounded asymmetric binary regular
solution. Calculus, logarithms and global supporting-line conditions are
analytic/model hypotheses; no numerical root or IEEE certificate. -/
open Lean.Grind
namespace ThermoKit.AsymmetricBinaryMixture
variable {K : Type} [Field K]
def asym (a x : K) := a*x*(1-x)*(2*x-1)
def asymSlope (a x : K) := a*(6*x*(1-x)-1)
def asymMuA (a x : K) := a*(1-x)^2*(4*x-1)
def asymMuB (a x : K) := a*x^2*(4*x-3)
def muA (x g s : K) := g+(1-x)*s
def muB (x g s : K) := g-x*s
def fraction (l r x : K) := (x-l)/(r-l)
def chord (f gl gr : K) := (1-f)*gl+f*gr
theorem asym_mu_a (a x : K) : muA x (asym a x) (asymSlope a x)=asymMuA a x := by
  unfold muA asym asymSlope asymMuA; grind
theorem asym_mu_b (a x : K) : muB x (asym a x) (asymSlope a x)=asymMuB a x := by
  unfold muB asym asymSlope asymMuB; grind
theorem asym_mirror (a x : K) : asym (-a) (1-x)=asym a x := by unfold asym; grind
theorem asym_mu_mirror (a x : K) : asymMuA (-a) (1-x)=asymMuB a x := by
  unfold asymMuA asymMuB; grind
theorem asym_zero (x : K) : asym 0 x=0 := by unfold asym; grind
theorem euler (x g s : K) : x*muA x g s+(1-x)*muB x g s=g := by
  unfold muA muB; grind
theorem slope_difference (x g s : K) : muA x g s-muB x g s=s := by
  unfold muA muB; grind
theorem gibbs_duhem (x curvature : K) : x*((1-x)*curvature)+(1-x)*(-x*curvature)=0 := by grind
theorem lever (l r x : K) (h : r-l ≠ 0) :
    chord (fraction l r x) l r = x := by unfold chord fraction; grind
theorem lever_left (l r : K) (_h : r-l≠0) : fraction l r l=0 := by unfold fraction; grind
theorem lever_right (l r : K) (h : r-l≠0) : fraction l r r=1 := by unfold fraction; grind
theorem chord_tangent (l r gl gr s : K) (h : muB l gl s=muB r gr s) :
    gr-gl=s*(r-l) := by unfold muB at h; grind
theorem both_chemical_potentials (l r gl gr s : K) (h : muB l gl s=muB r gr s) :
    muA l gl s=muA r gr s := by unfold muA muB at *; grind
theorem tangent_lever (l r x gl gr s : K) (h : r-l≠0) (eq : muB l gl s=muB r gr s) :
    chord (fraction l r x) gl gr=gl+s*(x-l) := by
  have ht := chord_tangent l r gl gr s eq
  unfold chord fraction
  grind
theorem lever_mirror (l r x : K) (h : r-l ≠ 0) :
    fraction (1-r) (1-l) (1-x)=1-fraction l r x := by unfold fraction; grind

/-- Exact rational bisection reference, increasing residual; decreasing
residual is handled by negation. -/
def step (f : Rat→Rat) (l r : Rat) : Rat×Rat :=
  let m := (l+r)/2
  if 0 < f m then (l,m) else (m,r)
def bisect (f : Rat→Rat) (l r : Rat) : Nat→Rat×Rat
  | 0 => (l,r)
  | n+1 => let p := step f l r; bisect f p.1 p.2 n
theorem step_width (f : Rat→Rat) (l r : Rat) :
    (step f l r).2-(step f l r).1=(r-l)/2 := by
  by_cases h : 0 < f ((l+r)/2) <;> simp [step,h] <;> grind
theorem step_inside (f : Rat→Rat) (l r : Rat) (h : l≤r) :
    l≤(step f l r).1 ∧ (step f l r).2≤r ∧ (step f l r).1≤(step f l r).2 := by
  by_cases hm : 0 < f ((l+r)/2) <;> simp [step,hm] <;> grind
theorem step_contains (f : Rat→Rat) (l r x : Rat)
    (hl : l≤x) (hr : x≤r) (hx : f x = 0)
    (strict : ∀ a b, a<b → f a<f b) :
    (step f l r).1≤x ∧ x≤(step f l r).2 := by
  by_cases h : 0 < f ((l+r)/2)
  · simp [step,h]
    apply And.intro hl
    by_cases ht : (l+r)/2 < x
    · have hv := strict ((l+r)/2) x ht
      grind
    · grind
  · simp [step,h]
    apply And.intro _ hr
    by_cases ht : x < (l+r)/2
    · have hv := strict x ((l+r)/2) ht
      grind
    · grind
theorem bisect_contains (f : Rat→Rat) (l r x : Rat) (n : Nat)
    (hl : l≤x) (hr : x≤r) (hx : f x=0)
    (strict : ∀ a b, a<b → f a<f b) :
    (bisect f l r n).1≤x ∧ x≤(bisect f l r n).2 := by
  induction n generalizing l r with
  | zero => exact ⟨hl,hr⟩
  | succ n ih =>
    have h:=step_contains f l r x hl hr hx strict
    exact ih _ _ h.1 h.2
theorem bisect_width (f : Rat→Rat) (l r : Rat) (n : Nat) :
    (bisect f l r n).2-(bisect f l r n).1=(r-l)/(2^n : Rat) := by
  induction n generalizing l r with
  | zero => simp [bisect] <;> grind
  | succ n ih =>
    unfold bisect
    rw [ih,step_width]
    grind
theorem strict_root_unique (f : Rat→Rat) (x y : Rat) (hx : f x=0) (hy : f y=0)
    (strict : ∀ a b, a<b → f a<f b) : x=y := by
  by_cases h : x<y
  · have hh := strict x y h
    grind
  · by_cases h2 : y<x
    · have hh := strict y x h2
      grind
    · grind
/-- Analytic fourth derivative of the model free energy, positive in
the open composition interval, hence strict convexity of curvature. -/
def fourth (x : Rat) := 2/x^3+2/(1-x)^3
theorem fourth_positive (x : Rat) (hx : 0<x) (hy : x<1) : 0<fourth x := by
  have h1 : 0<1-x := by grind
  rw [fourth,Rat.div_def,Rat.div_def]
  have a := Rat.mul_pos (by decide : (0:Rat)<2) (Rat.inv_pos.mpr (Rat.pow_pos (n:=3) hx))
  have b := Rat.mul_pos (by decide : (0:Rat)<2) (Rat.inv_pos.mpr (Rat.pow_pos (n:=3) h1))
  grind
/-- Conditional supporting-line criterion: any 2-phase mixture formed
at fixed composition from states above the line cannot beat the chord.
This theorem does not turn a floating-point root into a global certificate. -/
theorem chord_support (l r f gl gr intercept slope : Rat)
    (hf : 0≤f) (hf1 : f≤1)
    (hl : intercept+slope*l≤gl) (hr : intercept+slope*r≤gr) :
    intercept+slope*chord f l r≤chord f gl gr := by
  have h0 : 0≤1-f := by grind
  have h1 := Rat.mul_le_mul_of_nonneg_left hl h0
  have h2 := Rat.mul_le_mul_of_nonneg_left hr hf
  unfold chord; grind
theorem chord_support_equal (l r f intercept slope : K) :
    chord f (intercept+slope*l) (intercept+slope*r)=intercept+slope*chord f l r := by
  unfold chord; grind
end ThermoKit.AsymmetricBinaryMixture
