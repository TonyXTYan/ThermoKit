import ThermoKit.Iapws95Water

/-! Exact real-pair complex algebra used by the Ice Ih Gibbs kernel, exact
thermodynamic property identities and conditional phase-boundary brackets.
This formalises rational operations and comparison logic, not the empirical
EOS, complex-log approximation, or floating-point root error. -/
open Lean.Grind
namespace ThermoKit.IceIh

structure Pair where
  re : Rat
  im : Rat
deriving Repr

def add (a b : Pair) : Pair := ⟨a.re+b.re,a.im+b.im⟩
def mul (a b : Pair) : Pair := ⟨a.re*b.re-a.im*b.im,a.re*b.im+a.im*b.re⟩
def scale (a : Pair) (x : Rat) : Pair := ⟨x*a.re,x*a.im⟩
def normSq (a : Pair) : Rat := a.re*a.re+a.im*a.im
def inv (a : Pair) : Pair := ⟨a.re/normSq a,-a.im/normSq a⟩
def one : Pair := ⟨1,0⟩

theorem real_mul (a b : Pair) : (mul a b).re=a.re*b.re-a.im*b.im := rfl

theorem mul_comm (a b : Pair) : mul a b=mul b a := by
  cases a;cases b;simp [mul] <;> grind

theorem mul_assoc (a b c : Pair) : mul (mul a b) c=mul a (mul b c) := by
  cases a;cases b;cases c;simp [mul] <;> grind

theorem mul_add (a b c : Pair) : mul a (add b c)=add (mul a b) (mul a c) := by
  cases a;cases b;cases c;simp [mul,add] <;> grind

theorem scale_mul (x : Rat) (a b : Pair) : mul (scale a x) b=scale (mul a b) x := by
  cases a;cases b;simp [mul,scale] <;> grind

theorem norm_mul (a b : Pair) : normSq (mul a b)=normSq a*normSq b := by
  cases a;cases b;simp [normSq,mul] <;> grind

theorem inv_mul (a : Pair) (h : normSq a≠0) : mul a (inv a)=one := by
  cases a;simp [normSq] at h;simp [mul,inv,normSq,one] <;> grind

-- Exact polynomial recurrence for the pressure-only part.
def horner : List Rat → Rat → Rat
  | [], _ => 0
  | a::as,x => a+x*horner as x

theorem horner_quad (a b c x : Rat) : horner [a,b,c] x = a+b*x+c*x*x := by
  simp [horner] <;> grind

theorem horner_scale (as : List Rat) (x k : Rat) :
    horner (as.map (fun a=>k*a)) x=k*horner as x := by
  induction as with
  | nil => simp [horner] <;> grind
  | cons a as ih => simp [horner,ih] <;> grind

def entropy (gt : Rat) : Rat := -gt
def volume (gp : Rat) : Rat := gp
def enthalpy (g t gt : Rat) : Rat := g-t*gt
def helmholtz (g p gp : Rat) : Rat := g-p*gp
def internal (g t gt p gp : Rat) : Rat := enthalpy g t gt-p*gp
def capacity (t gtt : Rat) : Rat := -t*gtt

theorem enthalpy_identity (g t gt : Rat) :
    enthalpy g t gt=g+t*entropy gt := by simp [enthalpy,entropy] <;> grind

theorem internal_identity (g t gt p gp : Rat) :
    internal g t gt p gp=helmholtz g p gp+t*entropy gt := by
  simp [internal,helmholtz,enthalpy,entropy] <;> grind

theorem enthalpy_internal_pv (g t gt p gp : Rat) :
    enthalpy g t gt=internal g t gt p gp+p*volume gp := by
  simp [internal,volume] <;> grind

theorem capacity_positive (t gtt : Rat) (ht : 0<t) (hg : gtt<0) :
    0<capacity t gtt := by
  have h : 0 < -gtt := by grind
  have a := Rat.mul_pos ht h
  simp [capacity] <;> grind

theorem latent_identity (gi gf t gti gtf : Rat) (h : gi=gf) :
    enthalpy gf t gtf-enthalpy gi t gti=t*(entropy gtf-entropy gti) := by
  simp [enthalpy,entropy] <;> grind

-- Bisection uses increasing oriented differences (negated for melting).
def oriented (melting : Bool) (delta : Rat) : Rat :=
  if melting then -delta else delta

def gibbsRefine (melting : Bool) (difference : Rat → Rat) (lo hi : Rat) (n : Nat) : Rat × Rat :=
  Iapws95Water.refine (fun p=>oriented melting (difference p)) 0 lo hi n

theorem oriented_melting (d : Rat) : oriented true d = -d := rfl
theorem oriented_sublimation (d : Rat) : oriented false d = d := rfl

theorem gibbs_refine_sign (melting : Bool) (difference : Rat → Rat) (lo hi : Rat) (n : Nat)
    (hlo : oriented melting (difference lo) ≤ 0) (hhi : 0 ≤ oriented melting (difference hi)) :
    oriented melting (difference (gibbsRefine melting difference lo hi n).1)≤0 ∧
    0≤oriented melting (difference (gibbsRefine melting difference lo hi n).2) :=
  Iapws95Water.refine_sign (fun p=>oriented melting (difference p)) 0 lo hi n hlo hhi

-- At fixed pressure, d(Δg)/dT = -Δs < 0; the actual temperature
-- inverse uses the same oriented rational bracket recurrence.
theorem temperature_refine_sign (difference : Rat → Rat) (lo hi : Rat) (n : Nat)
    (hlo : 0 ≤ difference lo) (hhi : difference hi ≤ 0) :
    0 ≤ difference (gibbsRefine true difference lo hi n).1 ∧
    difference (gibbsRefine true difference lo hi n).2 ≤ 0 := by
  have h1 : oriented true (difference lo)≤0 := by simp [oriented];grind
  have h2 : 0≤oriented true (difference hi) := by simp [oriented];grind
  have hr := gibbs_refine_sign true difference lo hi n h1 h2
  simp [oriented] at hr
  grind

theorem melt_slope_sign (ds dv : Rat) (hs : 0<ds) (hv : dv<0) : ds/dv<0 := by
  have h : 0< -dv := by grind
  have h2 : 0 < ds/(-dv) := (Rat.lt_div_iff h).2 (by grind)
  have he : ds/dv = -(ds/(-dv)) := by grind
  rw [he]; grind

theorem sublimation_slope_sign (ds dv : Rat) (hs : 0<ds) (hv : 0<dv) : 0<ds/dv :=
  (Rat.lt_div_iff hv).2 (by grind)

-- A discrete reference-band comparison, not a thermodynamic phase proof.
inductive BandClass where
  | below | within | above
deriving DecidableEq, Repr

def classifyBand (p center band : Rat) : BandClass :=
  if p<center-band then .below else if center+band<p then .above else .within

theorem classify_below (p c b : Rat) (h : p<c-b) : classifyBand p c b = .below := by
  simp [classifyBand,h]

theorem classify_above (p c b : Rat) (h : c+b<p) (hb : 0≤b) :
    classifyBand p c b=.above := by
  have hl : ¬ p<c-b := by grind
  simp [classifyBand,hl,h]

theorem classify_inside (p c b : Rat) (hl : c-b≤p) (hh : p≤c+b) :
    classifyBand p c b=.within := by
  have h1 : ¬p<c-b := by grind
  have h2 : ¬c+b<p := by grind
  simp [classifyBand,h1,h2]

end ThermoKit.IceIh
