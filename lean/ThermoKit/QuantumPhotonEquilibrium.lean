import ThermoKit.Core

/-! Exact finite fluctuation and conditional root-bracket reference.
Statistical independence, one-mode grand partition functions, continuum
photon mode density and positive temperatures are explicit model inputs.
Theorems do not prove floating-point or thermodynamic-limit BEC behaviour. -/
open Lean.Grind
namespace ThermoKit.QuantumPhotonEquilibrium
variable {K : Type} [Field K]

def boseMean (z : K) := z/(1-z)
def fermiMean (z : K) := z/(1+z)
def fermiHole (z : K) := 1/(1+z)
theorem bose_variance (z : K) (h:1-z≠0) :
    boseMean z*(1+boseMean z)=z/(1-z)^2 := by
  unfold boseMean
  grind

theorem fermi_complement (z : K) (h:1+z≠0) : fermiMean z+fermiHole z=1 := by
  unfold fermiMean fermiHole
  grind

theorem fermi_variance (z : K) (h:1+z≠0) :
    fermiMean z*fermiHole z=z/(1+z)^2 := by
  unfold fermiMean fermiHole
  grind

theorem dilute_common_factor (z : K) (h:1-z≠0) (h2:1+z≠0) :
    boseMean z-z=z*z/(1-z) ∧ z-fermiMean z=z*z/(1+z) := by
  unfold boseMean fermiMean
  grind

theorem degeneracy_split (g h n : K) : (g+h)*n=g*n+h*n := by grind

def weight (xs : List (K×K)) : K := match xs with
  | [] => 0
  | x::ys => x.1+weight ys
def first (xs : List (K×K)) : K := match xs with
  | [] => 0
  | x::ys => x.1*x.2+first ys
def second (xs : List (K×K)) : K := match xs with
  | [] => 0
  | x::ys => x.1*x.2^2+second ys
def centered (c : K) (xs : List (K×K)) : K := match xs with
  | [] => 0
  | x::ys => x.1*(x.2-c)^2+centered c ys

theorem centered_raw (xs : List (K×K)) (c : K) :
    centered c xs=second xs-2*c*first xs+c^2*weight xs := by
  induction xs with
  | nil => simp [centered,second,first,weight] <;> grind
  | cons x ys ih =>
    simp only [centered,second,first,weight,ih]
    grind

theorem weighted_mean_center (xs : List (K×K)) (h:weight xs≠0) :
    centered (first xs/weight xs) xs=second xs-first xs^2/weight xs := by
  rw [centered_raw]
  grind

/-- Pairwise fluctuation algorithm used to avoid subtracting the rounded
variance-weighted centre in the finite-gas backend. -/
def pairWith (x : K×K) (xs : List (K×K)) : K := match xs with
  | [] => 0
  | y::ys => x.1*y.1*(x.2-y.2)^2+pairWith x ys
def pairMoment (xs : List (K×K)) : K := match xs with
  | [] => 0
  | x::ys => pairWith x ys+pairMoment ys

theorem pair_with_raw (x : K×K) (xs : List (K×K)) :
    pairWith x xs=x.1*(x.2^2*weight xs-2*x.2*first xs+second xs) := by
  induction xs with
  | nil => simp [pairWith,weight,first,second] <;> grind
  | cons y ys ih =>
    simp only [pairWith,weight,first,second,ih]
    grind

theorem pair_raw (xs : List (K×K)) :
    pairMoment xs=weight xs*second xs-first xs^2 := by
  induction xs with
  | nil => simp [pairMoment,weight,first,second] <;> grind
  | cons x ys ih =>
    simp only [pairMoment,weight,first,second,ih,pair_with_raw]
    grind

theorem pair_centered_identity (xs : List (K×K)) (h:weight xs≠0) :
    pairMoment xs/weight xs=centered (first xs/weight xs) xs := by
  rw [pair_raw,weighted_mean_center xs h]
  grind

def shift (c : K) (xs : List (K×K)) := xs.map (fun x=>(x.1,x.2+c))
theorem shift_weight (xs : List (K×K)) (c : K) : weight (shift c xs)=weight xs := by
  induction xs with
  | nil => rfl
  | cons x ys ih => simp [shift,weight] at *;grind

theorem shift_pair_with (x : K×K) (xs : List (K×K)) (c : K) :
    pairWith (x.1,x.2+c) (shift c xs)=pairWith x xs := by
  induction xs with
  | nil => rfl
  | cons y ys ih => simp [shift,pairWith] at *;grind

theorem shift_pair (xs : List (K×K)) (c : K) : pairMoment (shift c xs)=pairMoment xs := by
  induction xs with
  | nil => rfl
  | cons x ys ih =>
    change pairWith (x.1,x.2+c) (shift c ys)+pairMoment (shift c ys)=pairWith x ys+pairMoment ys
    rw [shift_pair_with,ih]

def photonU (a volume t : K) := a*volume*t^4
def photonP (a t : K) := a*t^4/3
def photonS (a volume t : K) := 4*photonU a volume t/(3*t)
def photonF (a volume t : K) := -photonU a volume t/3
def photonLogXi (a volume kb t : K) := photonU a volume t/(3*kb*t)
theorem photon_energy_pressure (a v t : K) (h3:(3:K)≠0) :
    3*photonP a t*v=photonU a v t := by
  unfold photonP photonU
  grind

theorem photon_free_energy (a v t : K) (h3:(3:K)≠0) (ht:t≠0) :
    photonF a v t+t*photonS a v t=photonU a v t := by
  unfold photonF photonS
  grind

theorem photon_log_partition (a v kb t : K) (h3:(3:K)≠0) (hk:kb≠0) (ht:t≠0) :
    -kb*t*photonLogXi a v kb t=photonF a v t := by
  unfold photonLogXi photonF
  grind

theorem photon_adiabatic_number (v t q coeff : K) (hq:q≠0) :
    coeff*(v/q^3)*(q*t)^3=coeff*v*t^3 := by grind

theorem photon_adiabatic_energy (a v t q : K) (hq:q≠0) :
    photonU a (v/q^3) (q*t)=q*photonU a v t := by
  unfold photonU
  grind

theorem photon_adiabatic_entropy (a v t q : K) (hq:q≠0) :
    photonS a (v/q^3) (q*t)=photonS a v t := by
  unfold photonS photonU
  grind

theorem photon_trace (w x y z : K) (h:x*x+y*y+z*z=1) :
    w*x*x+w*y*y+w*z*z=w := by grind

section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]

theorem centered_nonnegative (xs : List (K×K)) (c : K)
    (hw:∀ x ∈ xs,0≤x.1) : 0≤centered c xs := by
  induction xs with
  | nil => simp [centered] <;> grind
  | cons x ys ih =>
    have hx := hw x (by simp)
    have rest : ∀ y ∈ ys,0≤y.1 := by intro y hy;exact hw y (by simp [hy])
    have tail := ih rest
    have sq : 0≤(x.2-c)*(x.2-c) := by
      by_cases h:0≤x.2-c
      · exact OrderedRing.mul_nonneg h h
      · have q : 0≤ -(x.2-c) := by grind
        have p:=OrderedRing.mul_nonneg q q
        grind
    have term:=OrderedRing.mul_nonneg hx sq
    have eq : x.1*(x.2-c)^2=x.1*((x.2-c)*(x.2-c)) := by grind
    simp only [centered,eq]
    grind

theorem fixed_mean_capacity_nonnegative (xs : List (K×K)) (h:weight xs≠0)
    (hw:∀ x ∈ xs,0≤x.1) : 0≤pairMoment xs/weight xs := by
  rw [pair_centered_identity xs h]
  exact centered_nonnegative xs _ hw

/-- Finite monotone bracket algorithm. The caller supplies an increasing
metric (use sign-reversed hole or Bose pole coordinate). The theorem
certifies exact endpoint inequalities, not a binary64 root. -/
def midpoint (lo hi : K) := (lo+hi)/2
def bracketStep [DecidableRel ((· ≤ ·) : K→K→Prop)]
    (metric : K→K) (target : K) (b : K×K) : K×K :=
  let mid := midpoint b.1 b.2
  if metric mid≤target then (mid,b.2) else (b.1,mid)
def bisect [DecidableRel ((· ≤ ·) : K→K→Prop)]
    (metric : K→K) (target : K) (b : K×K) : Nat→K×K
  | 0=>b
  | n+1=>bracketStep metric target (bisect metric target b n)

theorem step_bracket [DecidableRel ((· ≤ ·) : K→K→Prop)]
    (metric : K→K) (target : K) (b : K×K)
    (hlo:metric b.1≤target) (hhi:target≤metric b.2) :
    metric (bracketStep metric target b).1≤target∧target≤metric (bracketStep metric target b).2 := by
  by_cases h : metric (midpoint b.1 b.2)≤target
  · simp [bracketStep,h] <;> grind
  · simp [bracketStep,h] <;> grind

theorem bisection_bracket [DecidableRel ((· ≤ ·) : K→K→Prop)]
    (metric : K→K) (target : K) (b : K×K) (n:Nat)
    (hlo:metric b.1≤target) (hhi:target≤metric b.2) :
    metric (bisect metric target b n).1≤target∧target≤metric (bisect metric target b n).2 := by
  induction n with
  | zero => exact ⟨hlo,hhi⟩
  | succ n ih =>
    exact step_bracket metric target (bisect metric target b n) ih.1 ih.2

theorem step_half_width [DecidableRel ((· ≤ ·) : K→K→Prop)]
    (metric : K→K) (target : K) (b : K×K) (h2:(2:K)≠0) :
    2*((bracketStep metric target b).2-(bracketStep metric target b).1)=b.2-b.1 := by
  by_cases h : metric (midpoint b.1 b.2)≤target
  · simp [bracketStep,h,midpoint] <;> grind
  · simp [bracketStep,h,midpoint] <;> grind

theorem bisection_width [DecidableRel ((· ≤ ·) : K→K→Prop)]
    (metric : K→K) (target : K) (b : K×K) (n:Nat) (h2:(2:K)≠0) :
    (2:K)^n*((bisect metric target b n).2-(bisect metric target b n).1)=b.2-b.1 := by
  induction n with
  | zero => simp [bisect] <;> grind
  | succ n ih =>
    have st := step_half_width metric target (bisect metric target b n) h2
    simp only [bisect]
    grind

end Ordered
end ThermoKit.QuantumPhotonEquilibrium
