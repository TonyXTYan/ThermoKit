import ThermoKit.Core
open Lean.Grind
namespace ThermoKit.MoistParcelOnset
variable {K : Type} [Field K]
def mix (a b q : K) := (1-q)*a+q*b
def massHumidity (w : K) := w/(1+w)
def heatCapacityV (cp r : K) := cp-r
def density (p r t : K) := p/(r*t)
def virtualExcess (t q rd rv : K) := t*q*(rv-rd)/rd
def densityDeficit (q rd rv : K) := q*(rv-rd)/(mix rd rv q)
theorem dry_limit (a b : K) : mix a b 0=a := by unfold mix; grind
theorem humidity_relationship (w : K) (h : 1+w≠0) : (1+w)*massHumidity w=w := by unfold massHumidity; grind
theorem mixture_density (d v rd rv : K) (hd:d+v≠0) :
    mix rd rv (v/(d+v))=(d*rd+v*rv)/(d+v) := by unfold mix; grind
theorem deficit_identity (q rd rv : K) (h:mix rd rv q≠0) :
    1-rd/(mix rd rv q)=densityDeficit q rd rv := by unfold densityDeficit mix at *; grind
theorem virtual_identity (t q rd rv : K) (h:rd≠0) :
    t*mix rd rv q/rd-t=virtualExcess t q rd rv := by unfold mix virtualExcess; grind
theorem partial_pressure (p x : K) : (p-p*x)+p*x=p := by grind
theorem first_law_adiabat (cp r dt : K) :
    0-(-(heatCapacityV cp r)*dt)=heatCapacityV cp r*dt := by grind
theorem log_pressure_derivative (k dLogP dLogT : K) (hk:k≠0) (h:dLogT=k*dLogP) : dLogP=dLogT/k := by grind
section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]
theorem mixture_bound (a b q : K) (h:a≤b) (hq:0≤q) (h1:q≤1) : a≤mix a b q ∧ mix a b q≤b := by
  have p := OrderedRing.mul_nonneg hq (show 0≤b-a by grind)
  have r := OrderedRing.mul_nonneg (show 0≤1-q by grind) (show 0≤b-a by grind)
  unfold mix; grind
theorem positive_cv (r1 r2 c1 c2 q : K) (h1:r1<c1) (h2:r2<c2) (hq:0≤q) (h:q≤1) :
    0<mix c1 c2 q-mix r1 r2 q := by
  have p := OrderedRing.mul_nonneg hq (show 0≤c2-r2 by grind)
  have z := OrderedRing.mul_nonneg (show 0≤1-q by grind) (show 0≤c1-r1 by grind)
  by_cases he:q=0
  · subst q; unfold mix; grind
  by_cases he1:q=1
  · subst q; unfold mix; grind
  have pq := OrderedRing.mul_pos (show 0<q by grind) (show 0<c2-r2 by grind)
  unfold mix; grind
theorem slope_positive (d invk : K) (h1: d≥482/100) (h2:invk≤401/100) :
    d-invk≥81/100 := by grind
end Ordered
def bracketStep (f : Rat→Rat) (l h : Rat) : Rat×Rat :=
  let m:=(l+h)/2
  if f m>0 then (m,h) else (l,m)
theorem bracket_signs (f : Rat→Rat) (l h : Rat) (hl:0≤f l) (hh:f h≤0) :
    0≤f (bracketStep f l h).1 ∧ f (bracketStep f l h).2≤0 := by by_cases hm : f ((l+h)/2)>0 <;> simp [bracketStep,hm] <;> grind
theorem bracket_width (f : Rat→Rat) (l h : Rat) :
    (bracketStep f l h).2-(bracketStep f l h).1=(h-l)/2 := by by_cases hm : f ((l+h)/2)>0 <;> simp [bracketStep,hm] <;> grind
theorem bracket_nested (f : Rat→Rat) (l h : Rat) (hl:l≤h) :
    l≤(bracketStep f l h).1 ∧ (bracketStep f l h).2≤h := by by_cases hm : f ((l+h)/2)>0 <;> simp [bracketStep,hm] <;> grind
-- Exact rational constants in the idealized mixture: endpoint cp/R <4.01.
theorem dry_cp_ratio : (1005:Nat)*100*100<401*28705 := by decide
theorem vapour_cp_ratio : (1850:Nat)*100*100000<401*46151805 := by decide
end ThermoKit.MoistParcelOnset
