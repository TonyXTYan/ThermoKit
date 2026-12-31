import ThermoKit.Core
/-! Exact rational finite-quadrature, fugacity, bracket and SI scaling
reference. The DLMF integrals and thermodynamic-limit Bose critical density
are hypotheses/analytic references, not proofs of host exp/quadrature. -/
open Lean.Grind
namespace ThermoKit.MassiveContinuum

inductive Statistics where
  | bose | fermi | boltzmann
deriving DecidableEq, Repr

def occupation (stat : Statistics) (u : Rat) : Rat :=
  match stat with
  | .bose => u/(1-u)
  | .fermi => u/(1+u)
  | .boltzmann => u

theorem fermi_rearranged (u : Rat) (h : 1+u≠0) :
    occupation .fermi u*(1+u)=u := by
  simp [occupation] <;> grind
theorem bose_rearranged (u : Rat) (h : 1-u≠0) :
    occupation .bose u*(1-u)=u := by
  simp [occupation] <;> grind

theorem classical_occupation (u : Rat) : occupation .boltzmann u=u := rfl
theorem fermi_nonnegative (u : Rat) (h : 0≤u) : 0≤occupation .fermi u := by
  have hp : 0<1+u := by grind
  have hi := Rat.le_of_lt (Rat.inv_pos.mpr hp)
  exact Rat.mul_nonneg h hi
theorem bose_nonnegative (u : Rat) (h : 0≤u) (h1 : u<1) : 0≤occupation .bose u := by
  have hp : 0<1-u := by grind
  have hi := Rat.le_of_lt (Rat.inv_pos.mpr hp)
  exact Rat.mul_nonneg h hi

theorem fermi_cross_monotone (u v : Rat) (h : u≤v) :
    u*(1+v)≤v*(1+u) := by grind
theorem bose_cross_monotone (u v : Rat) (h : u≤v) :
    u*(1-v)≤v*(1-u) := by grind

theorem fermi_hole_positive (u : Rat) (h : 0≤u) :
    0≤occupation .fermi u ∧ occupation .fermi u<1 := by
  have h0 := fermi_nonnegative u h
  have hp : 0<1+u := by grind
  have h1 := fermi_rearranged u (by grind)
  have hinv := Rat.inv_pos.mpr hp
  have he : 1-occupation .fermi u=(1+u)⁻¹ := by
    simp [occupation,Rat.div_def] <;> grind
  grind

def finiteQuadrature (nodes : List (Rat×Rat)) : Rat :=
  (nodes.map fun p => p.1*p.2).sum

theorem quadrature_nonnegative (nodes : List (Rat×Rat))
    (h : ∀ p∈nodes,0≤p.1 ∧ 0≤p.2) :
    0≤finiteQuadrature nodes := by
  induction nodes with
  | nil => decide
  | cons p ps ih =>
    have hp := h p (by simp)
    have ht := ih (by intro q hq; exact h q (by simp [hq]))
    have hm := Rat.mul_nonneg hp.1 hp.2
    simp [finiteQuadrature] at ht ⊢
    grind

theorem quadrature_scale (nodes : List (Rat×Rat)) (c : Rat) :
    finiteQuadrature (nodes.map fun p => (c*p.1,p.2))=c*finiteQuadrature nodes := by
  induction nodes with
  | nil => simp [finiteQuadrature] <;> grind
  | cons p ps ih =>
    simp [finiteQuadrature,List.map_map,Function.comp_def] at ih ⊢
    grind

def tailPolynomial (X : Rat) : Nat → Rat
  | 0 => 1
  | n+1 => X^(n+1)+(n+1:Nat)*tailPolynomial X n

theorem tail_polynomial_zero (X : Rat) : tailPolynomial X 0=1 := rfl
theorem tail_polynomial_one (X : Rat) : tailPolynomial X 1=X+1 := by
  simp [tailPolynomial] <;> grind
theorem tail_polynomial_two (X : Rat) : tailPolynomial X 2=X*X+2*X+2 := by
  simp [tailPolynomial] <;> grind

structure Bracket where
  lo : Rat
  hi : Rat
deriving Repr

def bracketStep (f : Rat→Rat) (target : Rat) (b : Bracket) : Bracket :=
  let m := (b.lo+b.hi)/2
  if f m<target then ⟨m,b.hi⟩ else ⟨b.lo,m⟩

theorem bracket_step_width (f : Rat→Rat) (target : Rat) (b : Bracket) :
    (bracketStep f target b).hi-(bracketStep f target b).lo=(b.hi-b.lo)/2 := by
  by_cases hb : f ((b.lo+b.hi)/2)<target <;> simp [bracketStep,hb] <;> grind

theorem bracket_step_order (f : Rat→Rat) (target : Rat) (b : Bracket)
    (h : b.lo≤b.hi) : (bracketStep f target b).lo≤(bracketStep f target b).hi := by
  by_cases hb : f ((b.lo+b.hi)/2)<target <;> simp [bracketStep,hb] <;> grind

theorem bracket_step_inside (f : Rat→Rat) (target : Rat) (b : Bracket)
    (h : b.lo≤b.hi) :
    b.lo≤(bracketStep f target b).lo ∧ (bracketStep f target b).hi≤b.hi := by
  by_cases hb : f ((b.lo+b.hi)/2)<target <;> simp [bracketStep,hb] <;> grind

theorem bracket_step_density (f : Rat→Rat) (target : Rat) (b : Bracket)
    (hlo : f b.lo≤target) (hhi : target≤f b.hi) :
    f (bracketStep f target b).lo≤target ∧ target≤f (bracketStep f target b).hi := by
  by_cases hb : f ((b.lo+b.hi)/2)<target <;> simp [bracketStep,hb] <;> grind

def bracketIterate (f : Rat→Rat) (target : Rat) (b : Bracket) : Nat→Bracket
  | 0 => b
  | n+1 => bracketStep f target (bracketIterate f target b n)

theorem iterate_density (f : Rat→Rat) (target : Rat) (b : Bracket) (n : Nat)
    (hlo : f b.lo≤target) (hhi : target≤f b.hi) :
    f (bracketIterate f target b n).lo≤target ∧ target≤f (bracketIterate f target b n).hi := by
  induction n with
  | zero => exact ⟨hlo,hhi⟩
  | succ n ih => exact bracket_step_density f target _ ih.1 ih.2

def halvingFactor : Nat → Rat
  | 0 => 1
  | n+1 => halvingFactor n/2

theorem iterate_width (f : Rat→Rat) (target : Rat) (b : Bracket) (n : Nat) :
    (bracketIterate f target b n).hi-(bracketIterate f target b n).lo =
      (b.hi-b.lo)*halvingFactor n := by
  induction n with
  | zero => simp [bracketIterate,halvingFactor] <;> grind
  | succ n ih =>
    simp only [bracketIterate,bracket_step_width,ih,halvingFactor]
    grind

def boseThermal (target critical : Rat) : Rat := if target≤critical then target else critical
def boseCondensed (target critical : Rat) : Rat := target-boseThermal target critical

theorem bose_split (target critical : Rat) :
    boseThermal target critical+boseCondensed target critical=target := by
  simp [boseCondensed] <;> grind
theorem bose_excess_nonnegative (target critical : Rat) :
    0≤boseCondensed target critical := by
  simp [boseCondensed,boseThermal]
  split <;> grind
theorem bose_saturated (target critical : Rat) (h : critical≤target) :
    boseThermal target critical=critical := by
  simp [boseThermal] <;> grind

def energyReduced (s p : Rat) := s*p
def entropyReduced (s p eta n : Rat) := (s+1)*p-eta*n

theorem pressure_energy_projection (s p scale kt : Rat) :
    scale*kt*energyReduced s p=s*(scale*kt*p) := by
  simp [energyReduced] <;> grind
theorem entropy_potential_identity (s p eta n : Rat) :
    entropyReduced s p eta n = energyReduced s p+p-eta*n := by
  simp [entropyReduced,energyReduced] <;> grind

end ThermoKit.MassiveContinuum
