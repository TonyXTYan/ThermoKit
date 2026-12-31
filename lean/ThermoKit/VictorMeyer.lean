import ThermoKit.Core

/-! Exact SI ideal-gas model identities, finite independent uncertainty
accumulation and an exact bracket reference for an increasing saturation
pressure function. IAPWS coefficients/analytic derivatives are tested
separately; no empirical accuracy or floating-point theorem is implied. -/
open Lean.Grind
namespace ThermoKit.VictorMeyer
variable {K : Type} [Field K]

def dryPressure (ambient rho g h water : K) := ambient+rho*g*h-water
def observedAmount (p v r t : K) := p*v/(r*t)
def recoveredAmount (mass molar fv fc : K) := mass/molar*fv*fc
def displacedVolume (mass molar fv fc r t p : K) := recoveredAmount mass molar fv fc*r*t/p
def inferMass (mass fv fc p v r t : K) := mass*fv*fc/observedAmount p v r t

theorem pressure_difference (a rho g h water : K) :
    dryPressure a rho g h water+water=a+rho*g*h := by
  unfold dryPressure
  grind

theorem head_difference (a rho g h1 h2 w : K) :
    dryPressure a rho g h2 w-dryPressure a rho g h1 w=rho*g*(h2-h1) := by
  unfold dryPressure
  grind

theorem wet_subtraction (a rho g h w : K) :
    dryPressure a rho g h 0-dryPressure a rho g h w=w := by
  unfold dryPressure
  grind

theorem recovery_ledger (n fv fc : K) :
    n*(1-fv)+n*fv*(1-fc)+n*fv*fc=n := by grind

theorem forward_amount (m molar fv fc r t p : K) (hm:molar≠0)
    (hr:r≠0) (ht:t≠0) (hp:p≠0) :
    observedAmount p (displacedVolume m molar fv fc r t p) r t=recoveredAmount m molar fv fc := by
  unfold observedAmount displacedVolume recoveredAmount
  grind

theorem recovery_inverse (m molar fv fc r t p : K)
    (hm:m≠0) (hM:molar≠0) (hf:fv≠0) (hc:fc≠0)
    (hr:r≠0) (ht:t≠0) (hp:p≠0) :
    inferMass m fv fc p (displacedVolume m molar fv fc r t p) r t=molar := by
  unfold inferMass observedAmount displacedVolume recoveredAmount
  grind

theorem apparent_correction (mass fv fc p v r t : K) :
    inferMass mass fv fc p v r t=(mass/observedAmount p v r t)*fv*fc := by
  unfold inferMass
  grind

theorem hot_collection_ratio (n r hotT coldT hotP dryP : K)
    (hn:n≠0) (hr:r≠0) (ht:coldT≠0) (hh:hotP≠0) (hd:dryP≠0) :
    (n*r*hotT/hotP)/(n*r*coldT/dryP)=hotT*dryP/(coldT*hotP) := by grind

/-- Differential in absolute dry pressure from the supplied signed head
and saturated water partial-pressure derivative. -/
def dryDifferential (rho g h dAmbient dRho dG dH dpWater : K) :=
  dAmbient+dRho*g*h+rho*dG*h+rho*g*dH-dpWater

theorem dry_differential_linear (rho g h a dr dg dh w a2 dr2 dg2 dh2 w2 : K) :
    dryDifferential rho g h (a+a2) (dr+dr2) (dg+dg2) (dh+dh2) (w+w2)=
    dryDifferential rho g h a dr dg dh w+dryDifferential rho g h a2 dr2 dg2 dh2 w2 := by
  unfold dryDifferential
  grind

/-- Under the ideal product-rule differential, the exact log
sensitivity is the sum of the relative changes. -/
theorem inference_log_differential (m fv fc r t v p M dm df dc dt dv dp dM : K)
    (hm:m≠0) (hf:fv≠0) (hc:fc≠0) (ht:t≠0) (hv:v≠0) (hp:p≠0) (hM:M≠0)
    (law:M*v*p=m*fv*fc*r*t)
    (derivative:dM*v*p+M*dv*p+M*v*dp=dm*fv*fc*r*t+m*df*fc*r*t+m*fv*dc*r*t+m*fv*fc*r*dt) :
    dM/M=dm/m+df/fv+dc/fc+dt/t-dv/v-dp/p := by grind

theorem wet_temperature_sensitivity (t p dpWater : K) (ht:t≠0) (hp:p≠0) :
    1/t-(-dpWater)/p=1/t+dpWater/p := by grind

/-- Finite independent first-order variance accumulation, before square
root evaluation. Input weights are signed derivative-standard-deviation
contributions. -/
def varianceSum (xs : List K) : K := match xs with
  | []=>0
  | x::ys=>x*x+varianceSum ys

theorem variance_append (xs ys : List K) :
    varianceSum (xs++ys)=varianceSum xs+varianceSum ys := by
  induction xs with
  | nil=>simp [varianceSum] <;> grind
  | cons x xs ih=>simp [varianceSum,ih] <;> grind

theorem variance_scaling (xs : List K) (a : K) :
    varianceSum (xs.map (fun x=>a*x))=a*a*varianceSum xs := by
  induction xs with
  | nil=>simp [varianceSum] <;> grind
  | cons x xs ih=>simp [varianceSum,ih] <;> grind

-- Exact algebraic ancillary temperature/pressure derivative identities.
def ancillaryLogPressure (tc t f : K) := tc*f/t
def ancillaryLogSlope (tc t f df : K) := -tc*f/(t*t)-df/t

theorem ancillary_derivative (tc t f df dTau dL : K) (ht:t≠0)
    (hTc:tc≠0) (tauRule:dTau= -1/tc)
    (quotientRule:t*t*dL=tc*(df*dTau*t-f)) :
    dL=ancillaryLogSlope tc t f df := by
  unfold ancillaryLogSlope
  grind

def latentEntropy (dpdt vl vv : K) := dpdt*(vv-vl)
def latentEnthalpy (t dpdt vl vv : K) := t*latentEntropy dpdt vl vv

theorem clapeyron (t dpdt vl vv : K) :
    latentEnthalpy t dpdt vl vv=t*dpdt*(vv-vl) := by
  unfold latentEnthalpy latentEntropy
  grind

theorem critical_latent (t dpdt v : K) :
    latentEntropy dpdt v v=0 ∧ latentEnthalpy t dpdt v v=0 := by
  unfold latentEnthalpy latentEntropy
  grind

/-- Finite exact sum of monomials, a distinct reference for the
half-integer/cube-root ancillary basis (supply the transformed variable). -/
def powerSum (q : K) (terms : List (K×Nat)) : K :=
  match terms with
  | []=>0
  | a::as=>a.1*q^a.2+powerSum q as

theorem powers_append (q : K) (xs ys : List (K×Nat)) :
    powerSum q (xs++ys)=powerSum q xs+powerSum q ys := by
  induction xs with
  | nil=>simp [powerSum] <;> grind
  | cons x xs ih=>simp [powerSum,ih] <;> grind

theorem powers_negate (q : K) (xs : List (K×Nat)) :
    powerSum q (xs.map (fun x=>(-x.1,x.2)))= -powerSum q xs := by
  induction xs with
  | nil=>simp [powerSum] <;> grind
  | cons x xs ih=>simp [powerSum,ih] <;> grind

section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]

theorem variance_nonnegative (xs : List K) : 0≤varianceSum xs := by
  induction xs with
  | nil=>simp [varianceSum] <;> grind
  | cons x xs ih=>
    have sq : 0≤x*x := by
      by_cases h:0≤x
      · exact OrderedRing.mul_nonneg h h
      · have q : 0≤ -x := by grind
        have p := OrderedRing.mul_nonneg q q
        grind
    simp [varianceSum]
    grind

theorem head_monotone (a rho g h1 h2 w : K) (hr:0≤rho) (hg:0≤g) (hh:h1≤h2) :
    dryPressure a rho g h1 w≤dryPressure a rho g h2 w := by
  have p:=OrderedRing.mul_nonneg (OrderedRing.mul_nonneg hr hg) (show 0≤h2-h1 by grind)
  have id:=head_difference a rho g h1 h2 w
  grind

theorem wet_reduces_dry (a rho g h w : K) (hw:0≤w) :
    dryPressure a rho g h w≤dryPressure a rho g h 0 := by
  have id:=wet_subtraction a rho g h w
  grind

theorem positive_latent (t dpdt vl vv : K) (ht:0≤t) (hd:0≤dpdt) (hv:vl≤vv) :
    0≤latentEnthalpy t dpdt vl vv := by
  have p:=OrderedRing.mul_nonneg ht (OrderedRing.mul_nonneg hd (show 0≤vv-vl by grind))
  unfold latentEnthalpy latentEntropy
  grind

/-- Numerically the saturation inverse bisects a supplied pressure curve.
This exact reference step preserves established endpoint inequalities;
monotonicity is the physical/numerical precondition. -/
def saturationStep [DecidableRel ((· ≤ ·) : K→K→Prop)]
    (pressure : K→K) (target : K) (b : K×K) : K×K :=
  if pressure ((b.1+b.2)/2)≤target then ((b.1+b.2)/2,b.2) else (b.1,(b.1+b.2)/2)
def saturationBisect [DecidableRel ((· ≤ ·) : K→K→Prop)]
    (pressure : K→K) (target : K) (b : K×K) : Nat→K×K
  | 0=>b
  | n+1=>saturationStep pressure target (saturationBisect pressure target b n)

theorem saturation_step_bracket [DecidableRel ((· ≤ ·) : K→K→Prop)]
    (pressure : K→K) (target : K) (b : K×K)
    (hlo:pressure b.1≤target) (hhi:target≤pressure b.2) :
    pressure (saturationStep pressure target b).1≤target∧target≤pressure (saturationStep pressure target b).2 := by
  unfold saturationStep
  split <;> grind

theorem saturation_bisect_bracket [DecidableRel ((· ≤ ·) : K→K→Prop)]
    (pressure : K→K) (target : K) (b : K×K) (n : Nat)
    (hlo:pressure b.1≤target) (hhi:target≤pressure b.2) :
    pressure (saturationBisect pressure target b n).1≤target∧target≤pressure (saturationBisect pressure target b n).2 := by
  induction n with
  | zero=>exact ⟨hlo,hhi⟩
  | succ n ih=>exact saturation_step_bracket pressure target (saturationBisect pressure target b n) ih.1 ih.2

theorem saturation_step_width [DecidableRel ((· ≤ ·) : K→K→Prop)]
    (pressure : K→K) (target : K) (b : K×K) :
    2*((saturationStep pressure target b).2-(saturationStep pressure target b).1)=b.2-b.1 := by
  unfold saturationStep
  split <;> grind

end Ordered
end ThermoKit.VictorMeyer
