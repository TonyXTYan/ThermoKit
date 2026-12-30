import ThermoKit.Core

/-! Algebraic reference algorithms behind the extensive ideal gas and finite
mixture models. Logarithms and real differentiability are separate analytic
hypotheses. The theorems do not certify IEEE arithmetic or numerical roots. -/
open Lean.Grind
namespace ThermoKit.Potentials
variable {K : Type} [Field K]

def ideal (c n t s : K) : K × K × K × K × K :=
  (c*n*t,(c+1)*n*t,(c-s)*n*t,(c+1-s)*n*t,(c+1-s)*t)

theorem enthalpy (c n t s : K) :
    (ideal c n t s).2.1 = (ideal c n t s).1+n*t := by unfold ideal; grind
theorem helmholtz (c n t s : K) :
    (ideal c n t s).2.2.1 = (ideal c n t s).1-t*(n*s) := by unfold ideal; grind
theorem gibbs (c n t s : K) :
    (ideal c n t s).2.2.2.1 = (ideal c n t s).2.1-t*(n*s) := by unfold ideal; grind
theorem euler (c n t s : K) :
    (ideal c n t s).2.2.2.1 = n*(ideal c n t s).2.2.2.2 := by unfold ideal; grind
theorem extensive (c n t s a : K) :
    (ideal c (a*n) t s).2.2.2.1 = a*(ideal c n t s).2.2.2.1 := by unfold ideal; grind
theorem intensive (c n t s a : K) :
    (ideal c (a*n) t s).2.2.2.2 = (ideal c n t s).2.2.2.2 := rfl

def differential (a b c u v w : K) : K := a*u+b*v+c*w
theorem differential_add (a b c u v w x y z : K) :
    differential a b c (u+x) (v+y) (w+z) =
      differential a b c u v w + differential a b c x y z := by unfold differential; grind

/-- Both routes use the same state change, and their heat difference matches
their work difference. The work formula is rectangular area in P,V. -/
def route (du p v₀ v₁ : K) : K × K := (p*(v₁-v₀),du+p*(v₁-v₀))
theorem route_first_law (du p v₀ v₁ : K) :
    (route du p v₀ v₁).2 - (route du p v₀ v₁).1 = du := by unfold route; grind
theorem route_work_difference (du p q v₀ v₁ : K) :
    (route du p v₀ v₁).1 - (route du q v₀ v₁).1 = (p-q)*(v₁-v₀) := by unfold route; grind
theorem route_heat_difference (du p q v₀ v₁ : K) :
    (route du p v₀ v₁).2 - (route du q v₀ v₁).2 =
    (route du p v₀ v₁).1 - (route du q v₀ v₁).1 := by unfold route; grind

/-- Exact symmetric regular-solution potential algorithm, with supplied logs.
Derivative interpretation needs ln(x),ln(1−x), x in (0,1). -/
def components (x t omega a b la lb : K) : K × K :=
  (a+t*la+omega*(1-x)^2,b+t*lb+omega*x^2)
def mixingG (x t omega a b la lb : K) : K :=
  x*a+(1-x)*b+t*(x*la+(1-x)*lb)+omega*x*(1-x)
theorem component_euler (x t omega a b la lb : K) :
   x*(components x t omega a b la lb).1 +
     (1-x)*(components x t omega a b la lb).2 =
     mixingG x t omega a b la lb := by unfold components mixingG; grind
theorem component_difference (x t omega a b la lb : K) :
    (components x t omega a b la lb).1 - (components x t omega a b la lb).2 =
      a-b+t*(la-lb)+omega*(1-2*x) := by unfold components; grind
theorem symmetry (x t omega la lb : K) :
    mixingG x t omega 0 0 la lb =
      mixingG (1-x) t omega 0 0 lb la := by unfold mixingG; grind
def curvature (x t omega : K) : K := t/(x*(1-x))-2*omega
theorem spinodal_certificate (x t omega : K) (h : x*(1-x) ≠ 0) :
    curvature x t omega * (x*(1-x)) = t-2*omega*x*(1-x) := by unfold curvature; grind
theorem spinodal_zero (x t omega : K) (h : x*(1-x) ≠ 0)
    (root : t = 2*omega*x*(1-x)) : curvature x t omega = 0 := by unfold curvature; grind

/-- Bounded recursive exact partition algorithm in supplied single-particle
weight z. No fabricated microscopic EOS partition is inferred. -/
def mbWeight (z : Rat) : Nat → Rat
  | 0 => 1
  | n+1 => mbWeight z n * z / (n+1 : Nat)

theorem mb_base (z : Rat) : mbWeight z 0 = 1 := rfl
theorem mb_add (z : Rat) (n : Nat) :
    mbWeight z (n+1) = mbWeight z n * z / (n+1 : Nat) := rfl
def mbMixture (za zb : Rat) (a b : Nat) := mbWeight za a * mbWeight zb b
theorem mb_swap (za zb : Rat) (a b : Nat) :
    mbMixture za zb a b = mbMixture zb za b a := by unfold mbMixture; grind
theorem mb_add_component (za zb : Rat) (a b : Nat) :
    mbMixture za zb (a+1) b = (mbMixture za zb a b)*za/(a+1 : Nat) := by
  simp [mbMixture,mbWeight]; grind

/-- Exact independent-site polynomial recurrence. p and v are the per-site
mean and variance from a normalized Bernoulli weight. -/
def site (z : Rat) : Nat → Rat
  | 0 => 1
  | n+1 => site z n * (1+z)
theorem site_step (z : Rat) (n : Nat) : site z (n+1) = site z n*(1+z) := rfl
theorem site_power (z : Rat) (n : Nat) : site z n = (1+z)^n := by
  induction n with
  | zero => simp [site]
  | succ n ih => simp [site,ih,Rat.pow_succ]
def bernoulli (p : K) := p*(1-p)
theorem bernoulli_moment (p : K) : bernoulli p = p-p^2 := by unfold bernoulli; grind
def moments (p : Rat) : Nat → Rat × Rat
  | 0 => (0,0)
  | n+1 => ((moments p n).1+p,(moments p n).2+bernoulli p)
theorem moments_step (p : Rat) (n : Nat) :
    moments p (n+1) = ((moments p n).1+p,(moments p n).2+bernoulli p) := rfl
theorem moments_mean (p : Rat) (n : Nat) : (moments p n).1 = (n : Rat)*p := by
  induction n with
  | zero => simp [moments]
  | succ n ih => simp [moments,ih]; grind
theorem moments_variance (p : Rat) (n : Nat) :
    (moments p n).2 = (n : Rat)*bernoulli p := by
  induction n with
  | zero => simp [moments]
  | succ n ih => simp [moments,ih]; grind
end ThermoKit.Potentials
