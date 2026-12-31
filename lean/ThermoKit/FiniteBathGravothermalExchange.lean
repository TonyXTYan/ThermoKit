import ThermoKit.Core

/-! Exact normalized two-bath reference algorithm. The analytic exponential
factor and physical constant-capacity laws are model hypotheses; the
following theorems do not certify floating-point evaluation or a real star. -/
open Lean.Grind
namespace ThermoKit.FiniteBathGravothermalExchange
variable {K : Type} [Field K]

def transfer (delta rate duration phi : K) := delta*rate*duration*phi
def starT (s j : K) := 1-s*j
def bathT (c b j : K) := b+j/c
def kappa (s c : K) := -s-1/c
def starQ (scale j : K) := -scale*j
def bathQ (scale j : K) := scale*j
def entropySlope (ts tb : K) := (ts-tb)/(ts*tb)
def production (rate ts tb : K) := rate*(ts-tb)*(ts-tb)/(ts*tb)

theorem zero_rate (d t p:K) : transfer d 0 t p=0 := by unfold transfer; grind
theorem zero_duration (d r p:K) : transfer d r 0 p=0 := by unfold transfer; grind
theorem equal_temperature (r t p:K) : transfer 0 r t p=0 := by unfold transfer; grind
theorem ledger (scale j:K) : starQ scale j+bathQ scale j=0 := by unfold starQ bathQ; grind
theorem contrast (s c b j:K) : starT s j-bathT c b j=1-b+kappa s c*j := by unfold starT bathT kappa; grind
theorem temperature_energy (s c b j:K) (hs:s*s=1) (hc:c≠0) :
    s*(starT s j-1)+c*(bathT c b j-b)=0 := by unfold starT bathT; grind
theorem virial_marginal : kappa (-1:K) 1=0 := by unfold kappa; grind
theorem virial_kappa (c:K) (hc:c≠0) : kappa (-1:K) c=(c-1)/c := by unfold kappa; grind
theorem analytic_factor (s c b r t p e:K)
    (h : kappa s c*r*t*p=e-1) :
    starT s (transfer (1-b) r t p)-bathT c b (transfer (1-b) r t p)=(1-b)*e := by
  rw [contrast]
  unfold transfer
  grind
theorem marginal_transfer (d r t:K) : transfer d r t 1=d*r*t := by unfold transfer; grind
theorem entropy_slope_identity (ts tb:K) (ht:ts≠0) (hb:tb≠0) :
    entropySlope ts tb=1/tb-1/ts := by unfold entropySlope; grind
theorem production_identity (r ts tb:K) : production r ts tb=r*(ts-tb)*entropySlope ts tb := by unfold production entropySlope; grind

/-- Exact supplied-factor reference for nonmarginal steps. -/
def step (d k e:K) : K×K := (d*e,d*(e-1)/k)
def run (d k:K) (es:List K) : K×K :=
  match es with
  | [] => (d,0)
  | e::rest => let z:=step d k e; let q:=run z.1 k rest; (q.1,z.2+q.2)
def factors (es:List K) : K :=
  match es with
  | [] => 1
  | e::rest => e*factors rest
theorem run_contrast (d k:K) (es:List K) : (run d k es).1=d*factors es := by
  induction es generalizing d with
  | nil => simp [run,factors] <;> grind
  | cons e es ih =>
    simp [run,step,factors,ih]
    grind
theorem run_ledger (d k:K) (es:List K) (hk:k≠0) :
    (run d k es).1=d+k*(run d k es).2 := by
  induction es generalizing d with
  | nil => simp [run] <;> grind
  | cons e es ih =>
    simp [run,step]
    have h:=ih (d*e)
    grind
theorem run_transfer (d k:K) (es:List K) (hk:k≠0) :
    (run d k es).2=d*(factors es-1)/k := by
  have h1:=run_contrast d k es
  have h2:=run_ledger d k es hk
  grind
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]
theorem production_nonnegative (r ts tb:K) (hr:0≤r) (ht:0<ts) (hb:0<tb) :
    0≤production r ts tb := by
  have hsq := OrderedRing.sq_nonneg (a := ts-tb)
  have hnum := OrderedRing.mul_nonneg hr hsq
  have hden : 0<ts*tb := OrderedRing.mul_pos ht hb
  have eq : (ts*tb)*production r ts tb=r*(ts-tb)^2 := by unfold production; grind
  apply Classical.byContradiction
  intro h
  have neg : 0 < -production r ts tb := by grind
  have violation := OrderedRing.mul_pos hden neg
  grind
theorem stable_virial (c:K) (hc:0<c) (hl:c<1) : kappa (-1:K) c<0 := by
  have he : c*kappa (-1:K) c=c-1 := by grind [kappa]
  apply Classical.byContradiction
  intro h
  have p := OrderedRing.mul_nonneg (show 0≤c by grind) (show 0≤kappa (-1:K) c by grind)
  grind
theorem unstable_virial (c:K) (hc:1<c) : 0<kappa (-1:K) c := by
  have he : c*kappa (-1:K) c=c-1 := by grind [kappa]
  apply Classical.byContradiction
  intro h
  have p := OrderedRing.mul_nonneg (show 0≤c by grind) (show 0≤ -kappa (-1:K) c by grind)
  grind
theorem stable_confined (c:K) (hc:0<c) : kappa (1:K) c<0 := by
  have he : c*kappa (1:K) c= -c-1 := by grind [kappa]
  apply Classical.byContradiction
  intro h
  have p := OrderedRing.mul_nonneg (show 0≤c by grind) (show 0≤kappa (1:K) c by grind)
  grind
end ThermoKit.FiniteBathGravothermalExchange
