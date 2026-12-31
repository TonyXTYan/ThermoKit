import ThermoKit.Core
/-! Exact generalized-volume energy/substep reference; prescribed exponential
and adiabatic factors are thermodynamic modelling hypotheses, not proofs of
floating-point arithmetic, continuum discretization error or hardware accuracy. -/
open Lean.Grind
namespace ThermoKit.ForceDrivenIdealPiston

def kinetic (m w:Rat) := m*w*w/2
def load (p k v:Rat) := p*(v-1)+k*(v-1)^2/2
def gasEnergy (c t:Rat) := c*t
def heatStep (t ta e:Rat) := ta+(t-ta)*e
def heatLedger (c t ta e:Rat) := c*(heatStep t ta e-t)
def dampStep (w r:Rat) := r*w
def dampingLedger (m w r:Rat) := m*w*w*(1-r*r)/2
def kick (m w f h:Rat) := w+h*f/m
def drift (v w h:Rat) := v+h*w

theorem heat_balance (c t ta e:Rat) : gasEnergy c (heatStep t ta e)-gasEnergy c t=heatLedger c t ta e := by
  unfold gasEnergy heatLedger; grind
theorem heat_fixed (ta e:Rat) : heatStep ta ta e=ta := by unfold heatStep; grind
theorem heat_bounds (t ta e:Rat) (ht:0<t) (ha:0<ta) (he:0≤e) (he1:e≤1) :
    0<heatStep t ta e := by
  by_cases h:t≤ta
  · have q:=Rat.mul_nonneg (show 0≤ta-t by grind) (show 0≤1-e by grind)
    have z:heatStep t ta e=t+(ta-t)*(1-e) := by unfold heatStep; grind
    grind
  · have q:=Rat.mul_nonneg (show 0≤t-ta by grind) he
    unfold heatStep; grind
theorem damping_balance (m w r:Rat) :
    kinetic m w-kinetic m (dampStep w r)=dampingLedger m w r := by unfold kinetic dampStep dampingLedger; grind
theorem damping_nonnegative (m w r:Rat) (hm:0≤m) (hr:0≤r) (hr1:r≤1) :
    0≤dampingLedger m w r := by
  have a:=Rat.mul_nonneg (show 0≤1-r by grind) (show 0≤1+r by grind)
  have sq:=OrderedRing.sq_nonneg (a:=w)
  have c:=Rat.mul_nonneg hm sq
  have d:=Rat.mul_nonneg c a
  unfold dampingLedger
  grind
theorem kick_work (m w f h:Rat) (hm:m≠0) :
    kinetic m (kick m w f h)-kinetic m w=h*f*(w+kick m w f h)/2 := by unfold kick kinetic; grind
theorem load_difference (p k v u:Rat) :
    load p k u-load p k v=(u-v)*(p+k*(u+v-2)/2) := by unfold load; grind
theorem drift_difference (v w h:Rat) : drift v w h-v=h*w := by unfold drift; grind
theorem adiabatic_work (c t u:Rat) :
    gasEnergy c u-gasEnergy c t= -(c*(t-u)) := by unfold gasEnergy; grind

/-- Instantaneous energy cancellation in the stated ideal lumped ODE. -/
theorem ode_energy (q w d kdot pdot:Rat) (h:kdot+pdot=w-d) :
    (q-w)+kdot+pdot=q-d := by grind
theorem bath_entropy_production (v w t ta h d:Rat) (_hv:v≠0) (ht:t≠0) (ha:ta≠0) :
    (h*(ta-t)-t*w/v)/t+w/v-h*(ta-t)/ta+d*w*w/ta =
      h*(ta-t)^2/(t*ta)+d*w*w/ta := by grind

theorem entropy_production_nonnegative (w t ta h d:Rat)
    (ht:0<t) (ha:0<ta) (hh:0≤h) (hd:0≤d) :
    0≤h*(ta-t)^2/(t*ta)+d*w*w/ta := by
  have sq1:=OrderedRing.sq_nonneg (a:=ta-t)
  have sq2:=OrderedRing.sq_nonneg (a:=w)
  have h1:=Rat.mul_nonneg hh sq1
  have h2:=Rat.mul_nonneg hd sq2
  have den:=Rat.mul_pos ht ha
  have inv1:0≤(t*ta)⁻¹ := by have q:=Rat.inv_pos.mpr den; grind
  have inv2:0≤ta⁻¹ := by have q:=Rat.inv_pos.mpr ha; grind
  have p:=Rat.mul_nonneg h1 inv1
  have q:=Rat.mul_nonneg h2 inv2
  grind

/-- Aggregate raw gas/mechanical residuals add to the total energy residual. -/
def gasResidual (du q w:Rat) := du-q+w
def mechanicalResidual (dm w d:Rat) := dm-w+d
def totalResidual (du dm q d:Rat) := du+dm-q+d
theorem residual_composition (du dm q w d:Rat) :
    gasResidual du q w+mechanicalResidual dm w d=totalResidual du dm q d := by
  unfold gasResidual mechanicalResidual totalResidual; grind
structure Ledger where
  du : Rat
  dm : Rat
  q : Rat
  w : Rat
  d : Rat
def Ledger.add (a b:Ledger) : Ledger := ⟨a.du+b.du,a.dm+b.dm,a.q+b.q,a.w+b.w,a.d+b.d⟩
def accumulate : List Ledger→Ledger
  | [] => ⟨0,0,0,0,0⟩
  | a::as => a.add (accumulate as)
def total (a:Ledger) := totalResidual a.du a.dm a.q a.d
def totalList : List Ledger→Rat | []=>0 | a::as=>total a+totalList as
theorem residual_add (a b:Ledger) : total (a.add b)=total a+total b := by unfold total totalResidual Ledger.add; grind
theorem accumulation (xs:List Ledger) : total (accumulate xs)=totalList xs := by
  induction xs with
  | nil => simp [accumulate,totalList,total,totalResidual] <;> grind
  | cons a as ih => simp [accumulate,totalList,residual_add,ih]
end ThermoKit.ForceDrivenIdealPiston
