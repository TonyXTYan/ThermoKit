import ThermoKit.PancakeGamma
open Lean.Grind
namespace ThermoKit.PancakeGammaTwoZone

section Field
variable {K : Type} [Field K] [IsCharP K 0]

def commonPressure (vh vc th tc : K) := 1/(vh/th+vc/tc)
def hotMoles (vh vc th tc : K) := (vh/th)/(vh/th+vc/tc)
def coldMoles (vh vc th tc : K) := (vc/tc)/(vh/th+vc/tc)

theorem conserved_moles (vh vc th tc : K) (h : vh/th+vc/tc≠0) :
    hotMoles vh vc th tc+coldMoles vh vc th tc=1 := by
  unfold hotMoles coldMoles; grind

theorem hot_eos (vh vc th tc : K) (ht : th≠0) (h : vh/th+vc/tc≠0) :
    hotMoles vh vc th tc*th=commonPressure vh vc th tc*vh := by
  unfold hotMoles commonPressure; grind

theorem cold_eos (vh vc th tc : K) (ht : tc≠0) (h : vh/th+vc/tc≠0) :
    coldMoles vh vc th tc*tc=commonPressure vh vc th tc*vc := by
  unfold coldMoles commonPressure; grind

/-- Actual open-zone linear balance reference. Coefficients hh,hc are
    directional entering/leaving enthalpies from the selected branch. -/
def flowNumerator (vh vc ah ac : K) := vh*ac-vc*ah
def moleRate (vh vc ah ac hh hc : K) := flowNumerator vh vc ah ac/(vh*hc+vc*hh)
def pressureRate (cv vh vc ah ac hh hc : K) :=
  (ah+ac+(hh-hc)*moleRate vh vc ah ac hh hc)/(cv*(vh+vc))

theorem hot_balance (cv vh vc ah ac hh hc : K) (hd : vh*hc+vc*hh≠0)
    (hv : cv*(vh+vc)≠0) :
    cv*vh*pressureRate cv vh vc ah ac hh hc-hh*moleRate vh vc ah ac hh hc=ah := by
  unfold pressureRate moleRate flowNumerator
  grind

theorem cold_balance (cv vh vc ah ac hh hc : K) (hd : vh*hc+vc*hh≠0)
    (hv : cv*(vh+vc)≠0) :
    cv*vc*pressureRate cv vh vc ah ac hh hc+hc*moleRate vh vc ah ac hh hc=ac := by
  unfold pressureRate moleRate flowNumerator
  grind

def exitTemperature (source store eta : K) := source+eta*(store-source)

theorem exchange_difference (source store eta cp : K) :
    cp*(source-exitTemperature source store eta)=cp*eta*(source-store) := by
  unfold exitTemperature; grind

/-- Regenerator energy receives the net directional enthalpy difference. -/
theorem gas_store_enthalpy (hh hc flow : K) :
    hh*flow-hc*flow+(hc-hh)*flow=0 := by grind

/-- Actual summed open-zone first-law identity, including the pressure work
    from both volume derivatives and finite store energy. -/
theorem total_energy_rate (cv vh vc p dp dvh dvc Qh Qc hh hc flow regHeat : K)
    (hhbal : cv*vh*dp+(cv+1)*p*dvh=Qh+hh*flow)
    (hcbal : cv*vc*dp+(cv+1)*p*dvc=Qc-hc*flow)
    (hr : regHeat=(hc-hh)*flow) :
    cv*((vh+vc)*dp+p*(dvh+dvc))+regHeat+p*(dvh+dvc)=Qh+Qc := by grind

theorem temperature_derivative (T n p v dp dv dn : K) (hn : n≠0) (hp : p≠0) (hv : v≠0)
    (h : n*T=p*v) :
    n*(T*(dp/p+dv/v-dn/n))+T*dn=v*dp+p*dv := by grind

/-- Regenerator and downstream mixing entropy decomposition, with supplied
    exact logarithm values under additivity (not a machine log proof). -/
theorem entropy_decompose (source exit dest store l1 l2 l3 : K)
    (hl : l1+l2=l3) :
    (l1+(source-exit)/store)+(l2+exit/dest-1)=l3+exit/dest-1+(source-exit)/store := by grind

abbrev V3 := K × K × K
def add (a b : V3 (K:=K)) : V3 (K:=K) := (a.1+b.1,a.2.1+b.2.1,a.2.2+b.2.2)
def scale (a : V3 (K:=K)) (s : K) : V3 (K:=K) := (s*a.1,s*a.2.1,s*a.2.2)

/-- Finite exact-algebra RK4 reference for supplied vector field. -/
def rk4 (F : K → V3 (K:=K) → V3 (K:=K)) (t h : K) (x : V3 (K:=K)) : V3 (K:=K) :=
  let a:=F t x
  let b:=F (t+h/2) (add x (scale a (h/2)))
  let d:=F (t+h/2) (add x (scale b (h/2)))
  let e:=F (t+h) (add x (scale d h))
  add x (scale (add (add a (scale b 2)) (add (scale d 2) e)) (h/6))

theorem rk4_stationary (t h : K) (x : V3 (K:=K)) :
    rk4 (fun _ _ => (0,0,0)) t h x=x := by
  rcases x with ⟨a,b,c⟩; simp [rk4,add,scale] <;> grind

theorem rk4_constant (t h : K) (x a : V3 (K:=K)) :
    rk4 (fun _ _ => a) t h x=add x (scale a h) := by
  rcases x with ⟨x,y,z⟩; rcases a with ⟨a,b,c⟩; simp [rk4,add,scale] <;> grind

section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]

theorem positive_flow_denominator (vh vc hh hc : K)
    (hv : 0<vh) (hcold : 0<vc) (hhp : 0<hh) (hcp : 0<hc) :
    0<vh*hc+vc*hh := by
  have h1 := OrderedRing.mul_pos hv hcp
  have h2 := OrderedRing.mul_pos hcold hhp
  grind

theorem flow_direction (vh vc ah ac hh hc : K) (hd : 0<vh*hc+vc*hh)
    (hn : 0<flowNumerator vh vc ah ac) :
    0<moleRate vh vc ah ac hh hc := by
  have hi := Field.IsOrdered.inv_pos_iff.mpr hd
  have h := OrderedRing.mul_pos hn hi
  unfold moleRate
  grind

theorem exit_between_heating (source store eta : K) (hs : source≤store)
    (he : 0≤eta) (he1 : eta≤1) :
    source≤exitTemperature source store eta ∧ exitTemperature source store eta≤store := by
  have h1 : 0≤store-source := by grind
  have h2 : 0≤1-eta := by grind
  have ha := OrderedRing.mul_nonneg he h1
  have hb := OrderedRing.mul_nonneg h2 h1
  unfold exitTemperature; grind

theorem exit_between_cooling (source store eta : K) (hs : store≤source)
    (he : 0≤eta) (he1 : eta≤1) :
    store≤exitTemperature source store eta ∧ exitTemperature source store eta≤source := by
  have h1 : 0≤source-store := by grind
  have h2 : 0≤1-eta := by grind
  have ha := OrderedRing.mul_nonneg he h1
  have hb := OrderedRing.mul_nonneg h2 h1
  unfold exitTemperature; grind

/-- Conditional regeneration entropy inequality using ln(x)≥(x−1)/x,
    represented by supplied logRatio and the same-sign temperature differences. -/
theorem regenerator_entropy_nonnegative (source exit store logRatio : K)
    (he : 0<exit) (ht : 0<store)
    (hbetween : 0≤(exit-source)*(store-exit))
    (hlog : (exit-source)/exit≤logRatio) :
    0≤logRatio+(source-exit)/store := by
  have hp := OrderedRing.mul_pos he ht
  have hi := Field.IsOrdered.inv_pos_iff.mpr hp
  have hn : 0≤(exit*store)⁻¹ := by grind
  have hprod := OrderedRing.mul_nonneg hbetween hn
  have he0 : exit≠0 := by grind
  have ht0 : store≠0 := by grind
  have hidentity : (exit-source)/exit+(source-exit)/store =
      (exit-source)*(store-exit)/(exit*store) := by grind
  grind

/-- The downstream entropy term is x−1−ln x with x positive, so the
    supplied logarithm bound proves nonnegativity. -/
theorem mixing_entropy_nonnegative (x logx : K) (h : logx≤x-1) :
    0≤x-1-logx := by grind

theorem entropy_quadrature_nonnegative (a b d e h : K)
    (ha : 0≤a) (hb : 0≤b) (hd : 0≤d) (he : 0≤e) (hh : 0≤h) :
    0≤(a+2*b+2*d+e)*h/6 := by
  have hs : 0≤a+2*b+2*d+e := by grind
  have hp := OrderedRing.mul_nonneg hs hh
  have h6 : 0<(6:K) := by grind
  have hi := Field.IsOrdered.inv_pos_iff.mpr h6
  have hinv : 0≤(6:K)⁻¹ := by grind
  have hlast := OrderedRing.mul_nonneg hp hinv
  grind

end Ordered
end Field
#eval moleRate (1/2 : Rat) (1/2) 1 3 2 3
end ThermoKit.PancakeGammaTwoZone
