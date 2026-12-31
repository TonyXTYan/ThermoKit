import ThermoKit.Core

/-! Exact algebraic reference for the pancake gamma geometry and frozen-panel
thermal update. Integration and floating-point error are separate numerical
obligations; no general dynamical engine or quadrature theorem is asserted. -/
open Lean.Grind
namespace ThermoKit.PancakeGamma
variable {K : Type} [Field K]

def hotVolume (area gap travel d : K) := area*(gap+travel*d)
def coldVolume (area gap travel d annex power : K) := area*(gap+travel*(1-d))+annex+power
theorem total_volume (a h c s d annex power : K) :
    hotVolume a h s d+coldVolume a c s d annex power = a*(h+c+s)+annex+power := by
  unfold hotVolume coldVolume
  grind

theorem derivative_volume (hot total : K) : hot+(total-hot)=total := by grind

theorem rationalized_projection (l p r : K) (h : l^2-p^2=r^2)
    (hn : l+p≠0) : l-p=r^2/(l+p) := by grind

def pressure (charge vh vc th tc : K) := charge/(vh/th+vc/tc)
theorem two_zone_inventory (n r vh vc th tc : K) (hr:r≠0) (hh:th≠0) (hc:tc≠0)
    (hd:vh/th+vc/tc≠0) :
    pressure (n*r) vh vc th tc*vh/(r*th)+pressure (n*r) vh vc th tc*vc/(r*tc)=n := by
  unfold pressure
  grind

theorem periodic_work (w qh qc s th tc : K) (hh:th≠0) (hc:tc≠0)
    (hW:w=qh+qc) (hS:s= -qh/th-qc/tc) : w=(1-tc/th)*qh-tc*s := by grind

theorem ideal_work (w qh qc th tc : K) (hh:th≠0) (hc:tc≠0)
    (hW:w=qh+qc) (hS:0= -qh/th-qc/tc) : w=(1-tc/th)*qh := by grind

def panelMean (t bh bc th tc p1 p2 : K) := t*p1+(bh*th+bc*tc)*p2
def panelWork (c a t bh bc th tc p1 p2 : K) := c*a*panelMean t bh bc th tc p1 p2
def panelHeat (c a t b other target otherTarget p1 p2 : K) :=
  c*b*((target-t)*p1+(a*target+other*(target-otherTarget))*p2)
def panelDeltaU (c a t bh bc th tc p1 : K) :=
  c*(bh*(th-t)+bc*(tc-t)-a*t)*p1
theorem panel_first_law (c a t bh bc th tc p1 p2 : K) :
    panelDeltaU c a t bh bc th tc p1 =
    panelHeat c a t bh bc th tc p1 p2+panelHeat c a t bc bh tc th p1 p2-
    panelWork c a t bh bc th tc p1 p2 := by
  unfold panelDeltaU panelHeat panelWork panelMean
  grind

theorem affine_endpoint (a t bh bc th tc e p1 : K)
    (h:e+(a+bh+bc)*p1=1) :
    e*t+(bh*th+bc*tc)*p1-t=(bh*(th-t)+bc*(tc-t)-a*t)*p1 := by grind

theorem heat_mean (a t b other target otherTarget p1 p2 : K)
    (h:p1+(a+b+other)*p2=1) :
    target-panelMean t b other target otherTarget p1 p2=
    (target-t)*p1+(a*target+other*(target-otherTarget))*p2 := by
  unfold panelMean
  grind

/-- Sequential affine recurrence; coefficient accumulator is the same finite
algorithm as direct repeated stepping, and can close a periodic orbit. -/
def affineApply (steps : List (K×K)) (t : K) : K :=
  match steps with
  | [] => t
  | s::ss => affineApply ss (s.1*t+s.2)
def affineCompose (steps : List (K×K)) : K×K :=
  match steps with
  | [] => (1,0)
  | s::ss => let f := affineCompose ss; (f.1*s.1,f.1*s.2+f.2)
theorem affine_correct (steps : List (K×K)) (t : K) :
    affineApply steps t=(affineCompose steps).1*t+(affineCompose steps).2 := by
  induction steps generalizing t with
  | nil => simp [affineApply,affineCompose] <;> grind
  | cons s ss ih =>
    simp only [affineApply,affineCompose,ih]
    grind

def periodicStart (a b : K) := b/(1-a)
theorem periodic_fixed (a b : K) (h:1-a≠0) :
    a*periodicStart a b+b=periodicStart a b := by
  unfold periodicStart
  grind

theorem periodic_unique (a b t : K) (h:1-a≠0) (hf:a*t+b=t) : t=periodicStart a b := by
  unfold periodicStart
  grind

theorem affine_difference (a b t u : K) : (a*t+b)-(a*u+b)=a*(t-u) := by grind

def entropyProduction (k t target : K) := k*(target-t)*(1/t-1/target)
theorem entropy_square (k t target : K) (ht:t≠0) (ha:target≠0) :
    entropyProduction k t target=k*(target-t)^2/(t*target) := by
  unfold entropyProduction
  grind

theorem leakage_balance (qh qc leak : K) : (qh+leak)+(qc-leak)=qh+qc := by grind

section Ordered
variable [LE K] [LT K] [Std.LawfulOrderLT K] [Std.IsLinearOrder K] [OrderedRing K]

theorem entropy_nonnegative (k t target : K) (hk:0≤k) (ht:0<t) (ha:0<target) :
    0≤entropyProduction k t target := by
  have hn : t≠0 := by grind
  have hm : target≠0 := by grind
  have id := entropy_square k t target hn hm
  have denom := OrderedRing.mul_pos ht ha
  have eq : entropyProduction k t target * (t*target)=k*((target-t)*(target-t)) := by grind
  have sq : 0≤(target-t)*(target-t) := by
    by_cases d : 0≤target-t
    · exact OrderedRing.mul_nonneg d d
    · have nd : 0≤ -(target-t) := by grind
      have a := OrderedRing.mul_nonneg nd nd
      grind
  have prod := OrderedRing.mul_nonneg hk sq
  apply Classical.byContradiction
  intro neg
  have bad := OrderedRing.mul_pos (show 0 < -entropyProduction k t target by grind) denom
  grind

theorem equal_temperature_passive (t s w : K) (ht:0<t) (hs:0≤s)
    (h:w= -t*s) : w≤0 := by
  have p := OrderedRing.mul_nonneg (show 0≤t by grind) hs
  grind

theorem positive_spaces (a h c travel d annex power : K)
    (ha:0<a) (hh:0<h) (hc:0<c) (hs:0≤travel) (hd:0≤d) (hd1:d≤1)
    (hx:0≤annex) (hp:0≤power) :
    0<hotVolume a h travel d ∧ 0<coldVolume a c travel d annex power := by
  have h0 := OrderedRing.mul_nonneg hs hd
  have c0 := OrderedRing.mul_nonneg hs (show 0≤1-d by grind)
  have h1 := OrderedRing.mul_pos ha (show 0<h+travel*d by grind)
  have c1 := OrderedRing.mul_pos ha (show 0<c+travel*(1-d) by grind)
  unfold hotVolume coldVolume
  grind
end Ordered
end ThermoKit.PancakeGamma
