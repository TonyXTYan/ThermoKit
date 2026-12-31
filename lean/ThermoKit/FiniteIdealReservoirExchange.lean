import ThermoKit.Core
open Lean.Grind
namespace ThermoKit.FiniteIdealReservoirExchange

section Field
variable {K : Type} [Field K]

/-- Exact polynomial coefficient recurrence for independent Bernoulli
allocation; adding one particle multiplies by r+p*x. -/
def addLists (a b : List K) : List K :=
  match a,b with
  | [],ys => ys
  | xs,[] => xs
  | x::xs,y::ys => (x+y)::addLists xs ys

def total : List K → K
  | [] => 0
  | a::as => a+total as

def scale (c : K) (a : List K) : List K := a.map (fun x=>c*x)

theorem total_addLists (a b : List K) :
    total (addLists a b)=total a+total b := by
  induction a generalizing b with
  | nil => simp [addLists,total] <;> grind
  | cons x xs ih =>
    cases b with
    | nil => simp [addLists,total] <;> grind
    | cons y ys => simp only [addLists,total,ih]; grind

theorem length_addLists (a b : List K) :
    (addLists a b).length=max a.length b.length := by
  induction a generalizing b with
  | nil => simp [addLists]
  | cons x xs ih =>
    cases b with
    | nil => simp [addLists]
    | cons y ys => simp [addLists,ih,Nat.succ_max_succ]

theorem total_scale (c : K) (a : List K) : total (scale c a)=c*total a := by
  induction a with
  | nil => simp [scale,total] <;> grind
  | cons x xs ih => simp only [scale,List.map_cons,total] at *; grind

def allocation (p r : K) : Nat → List K
  | 0 => [1]
  | n+1 => let prev:=allocation p r n
           addLists (scale r prev) (0::scale p prev)

theorem allocation_length (p r : K) (n : Nat) : (allocation p r n).length=n+1 := by
  induction n with
  | zero => rfl
  | succ n ih => simp [allocation,length_addLists,scale,ih]

theorem allocation_total (p r : K) (n : Nat) : total (allocation p r n)=(p+r)^n := by
  induction n with
  | zero => simp [allocation,total] <;> grind
  | succ n ih => simp only [allocation,total_addLists,total,total_scale,ih,Semiring.pow_succ]; grind

theorem allocation_normalized (p r : K) (h : p+r=1) (n : Nat) :
    total (allocation p r n)=1 := by
  rw [allocation_total,h]
  induction n with
  | zero => exact Semiring.pow_zero 1
  | succ n ih => rw [Semiring.pow_succ,ih]; grind

/-- Relaxation with a supplied exact survival factor d, not a formal proof
of exp or a floating point ODE solver. -/
def relax (p q d : K) := p*d+q*(1-d)

theorem relax_offset (p q d : K) : relax p q d-q=(p-q)*d := by unfold relax; grind
theorem relax_stationary (q d : K) : relax q q d=q := by unfold relax; grind
theorem relax_zero_time (p q : K) : relax p q 1=p := by unfold relax; grind
theorem relax_composition (p q d e : K) : relax (relax p q d) q e=relax p q (d*e) := by unfold relax; grind
theorem complementary_relax (p q d : K) : relax p q d+relax (1-p) (1-q) d=1 := by unfold relax; grind
theorem conserved_mean (n p q d : K) : n*relax p q d+n*relax (1-p) (1-q) d=n := by
  have h := complementary_relax p q d
  grind
theorem detailed_balance (q rate : K) : q*(rate*(1-q))=(1-q)*(rate*q) := by grind
theorem integrated_transfer (n p q d : K) : n*relax p q d-n*p = n*(q-p)*(1-d) := by unfold relax; grind
theorem equilibrium_partition_split (zL zR : K) (n : Nat) :
    total (allocation zL zR n)=(zL+zR)^n := allocation_total _ _ _

/-- Bregman decomposition with logarithms represented by their supplied
values. This is algebra of the log terms, not a theorem about numerical log. -/
def divergence (p lp lr lq lqr : K) := p*(lp-lq)+(1-p)*(lr-lqr)
theorem bregman_loss (p u lp lr lu lur lq lqr : K) :
    divergence p lp lr lq lqr-divergence u lu lur lq lqr =
    divergence p lp lr lu lur+(p-u)*(lu-lq-lur+lqr) := by unfold divergence; grind

section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]

theorem relax_positive (p q d : K) (hp : 0≤p) (hq : 0≤q) (hd : 0≤d) (hd1 : d≤1) :
    0≤relax p q d := by
  have hd2 : 0≤1-d := by grind
  have h1 := OrderedRing.mul_nonneg hp hd
  have h2 := OrderedRing.mul_nonneg hq hd2
  unfold relax; grind

theorem relax_unit_interval (p q d : K) (hp : 0≤p) (hp1 : p≤1)
    (hq : 0≤q) (hq1 : q≤1) (hd : 0≤d) (hd1 : d≤1) :
    0≤relax p q d ∧ relax p q d≤1 := by
  have hp2 : 0≤1-p := by grind
  have hq2 : 0≤1-q := by grind
  have ha := relax_positive p q d hp hq hd hd1
  have hb := relax_positive (1-p) (1-q) d hp2 hq2 hd hd1
  have hc := complementary_relax p q d
  grind

theorem offset_direction (p q d : K) (h : q≤p) (hd : 0≤d) :
    q≤relax p q d := by
  have h1 : 0≤p-q := by grind
  have h2 := OrderedRing.mul_nonneg h1 hd
  have h3 := relax_offset p q d
  grind

theorem contraction_positive_offset (p q d : K) (h : q≤p) (hd : 0≤d) (hd1 : d≤1) :
    0≤relax p q d-q ∧ relax p q d-q≤p-q := by
  have h1 : 0≤p-q := by grind
  have h2 : 0≤1-d := by grind
  have h3 := OrderedRing.mul_nonneg h1 hd
  have h4 := OrderedRing.mul_nonneg h1 h2
  have h5 := relax_offset p q d
  grind

/-- Conditional nonnegative Bregman loss from nonnegative relative entropy
and monotone affinity along the segment; no FP or logarithm claim. -/
theorem bregman_nonnegative (relativeEntropy step affinity : K)
    (h : 0≤relativeEntropy) (h2 : 0≤step*affinity) :
    0≤relativeEntropy+step*affinity := by grind

end Ordered
end Field

#eval allocation (1/4 : Rat) (3/4) 3
#eval relax (3/4 : Rat) (1/4) (1/2)
end ThermoKit.FiniteIdealReservoirExchange
