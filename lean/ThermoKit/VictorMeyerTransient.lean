import ThermoKit.VictorMeyer
import Init.Grind.Ordered.Field
/-! Exact finite uniformization recurrence and ideal blank/recovery identities.
The Poisson initial exponential and physical rates are supplied hypotheses;
this is not a proof of numerical IEEE accuracy or a physical apparatus model. -/
open Lean.Grind
namespace ThermoKit.VictorMeyerTransient
variable {K : Type} [Field K]
structure State (K : Type) where
  condensed : K
  vapour : K
  absorbed : K

def initial : State K := ⟨1,0,0⟩
def total (s : State K) := s.condensed+s.vapour+s.absorbed
def step (a b : K) (s : State K) : State K :=
  ⟨(1-a)*s.condensed,(1-b)*s.vapour+a*s.condensed,s.absorbed+b*s.vapour⟩
def run (a b : K) : Nat → State K
  | 0 => initial
  | n+1 => step a b (run a b n)

theorem step_total (a b : K) (s : State K) : total (step a b s)=total s := by
  unfold total step
  grind

theorem run_total (a b : K) (n : Nat) : total (run a b n)=1 := by
  induction n with
  | zero => unfold run total initial; grind
  | succ n ih => rw [run,step_total,ih]

theorem step_absorption (a b : K) (s : State K) :
    (step a b s).absorbed-s.absorbed=b*s.vapour := by
  unfold step
  grind

theorem two_steps (a b : K) : (run a b 2).absorbed=a*b := by
  simp [run,step,initial]
  grind

def weightedAbsorption (a b : K) (w : Nat→K) : Nat→K
  | 0 => w 0*(run a b 0).absorbed
  | n+1 => weightedAbsorption a b w n+w (n+1)*(run a b (n+1)).absorbed

theorem weighted_prefix (a b : K) (w : Nat→K) (n : Nat) :
    weightedAbsorption a b w (n+1)-weightedAbsorption a b w n=w (n+1)*(run a b (n+1)).absorbed := by
  rw [weightedAbsorption]
  grind

theorem weighted_zero (a : K) (w : Nat→K) (n : Nat) :
    weightedAbsorption a 0 w n=0 := by
  have h : ∀ j, (run a 0 j).absorbed=0 := by
    intro j
    induction j with
    | zero => unfold run initial; rfl
    | succ j ih => rw [run]; unfold step; grind
  induction n with
  | zero => rw [weightedAbsorption,h]; grind
  | succ n ih => rw [weightedAbsorption,ih,h]; grind

def split (a c l : K) : K×K := (a*c/(c+l),a*l/(c+l))
theorem split_conservation (a c l : K) (h : c+l≠0) :
    (split a c l).1+(split a c l).2=a := by
  unfold split
  grind

def blank (n delta hot : K) := n*delta/hot
theorem blank_inventory (n cold hot : K) (h:hot≠0) :
    n*cold/hot+blank n (hot-cold) hot=n := by
  unfold blank
  grind

def measured (signal background : K) := signal+background
theorem blank_removal (signal background : K) :
    measured signal background-background=signal := by
  unfold measured
  grind

section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]

def positive (s : State K) : Prop := 0≤s.condensed ∧ 0≤s.vapour ∧ 0≤s.absorbed
theorem step_positive (a b : K) (s : State K) (ha:0≤a) (ha1:a≤1) (hb:0≤b) (hb1:b≤1) (hs:positive s) :
    positive (step a b s) := by
  unfold positive at *
  unfold step
  have h1:=OrderedRing.mul_nonneg (show 0≤1-a by grind) hs.1
  have h2:=OrderedRing.mul_nonneg (show 0≤1-b by grind) hs.2.1
  have h3:=OrderedRing.mul_nonneg ha hs.1
  have h4:=OrderedRing.mul_nonneg hb hs.2.1
  grind

theorem run_positive (a b : K) (n : Nat) (ha:0≤a) (ha1:a≤1) (hb:0≤b) (hb1:b≤1) :
    positive (run a b n) := by
  induction n with
  | zero => unfold run positive initial; grind
  | succ n ih => exact step_positive a b _ ha ha1 hb hb1 ih

theorem absorption_monotone (a b : K) (n : Nat) (ha:0≤a) (ha1:a≤1) (hb:0≤b) (hb1:b≤1) :
    (run a b n).absorbed≤(run a b (n+1)).absorbed := by
  have h:=run_positive a b n ha ha1 hb hb1
  have p:=OrderedRing.mul_nonneg hb h.2.1
  have q:=step_absorption a b (run a b n)
  rw [run]
  grind

theorem absorption_bounded (a b : K) (n : Nat) (ha:0≤a) (ha1:a≤1) (hb:0≤b) (hb1:b≤1) :
    (run a b n).absorbed≤1 := by
  have h:=run_positive a b n ha ha1 hb hb1
  have t:=run_total a b n
  unfold positive at h
  unfold total at t
  grind

theorem weighted_nonnegative (a b : K) (w : Nat→K) (n : Nat)
    (ha:0≤a) (ha1:a≤1) (hb:0≤b) (hb1:b≤1) (hw:∀ j,0≤w j) :
    0≤weightedAbsorption a b w n := by
  induction n with
  | zero => unfold weightedAbsorption run initial; grind
  | succ n ih =>
    have h:=run_positive a b (n+1) ha ha1 hb hb1
    have p:=OrderedRing.mul_nonneg (hw (n+1)) h.2.2
    rw [weightedAbsorption]
    grind

theorem blank_nonnegative (n delta hot : K) (hn:0≤n) (hd:0≤delta) (hh:0<hot) :
    0≤blank n delta hot := by
  unfold blank
  have p:=OrderedRing.mul_nonneg hn hd
  have q := Field.IsOrdered.inv_nonneg_iff.mpr (show 0≤hot by grind)
  rw [Field.div_eq_mul_inv]
  exact OrderedRing.mul_nonneg p q
end Ordered

#eval (run (1/2 : Rat) (1/2 : Rat) 2).absorbed
#eval weightedAbsorption (1/2 : Rat) (1/2 : Rat) (fun _=>1/4) 2
end ThermoKit.VictorMeyerTransient
