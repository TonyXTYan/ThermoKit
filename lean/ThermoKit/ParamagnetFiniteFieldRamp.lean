import ThermoKit.Core

/-! Exact panel-response algebra for a prescribed linear equilibrium
target on each field-ramp panel. Exponential coefficients and continuous
interpolation bounds are explicit analytic hypotheses, not IEEE claims. -/
open Lean.Grind
namespace ThermoKit.ParamagnetFiniteFieldRamp
variable {K : Type} [Field K]

def endpoint (a b m q0 q1 : K) := (1-a)*m+(a-b)*q0+b*q1
def panelMean (b c m q0 q1 : K) := (1-b)*m+(b-c)*q0+c*q1
def run (a b : K) (m : K) : List (K×K) → K
  | [] => m
  | q::qs => run a b (endpoint a b m q.1 q.2) qs
theorem endpoint_weights (a b : K) : (1-a)+(a-b)+b=1 := by grind
theorem mean_weights (b c : K) : (1-b)+(b-c)+c=1 := by grind
theorem endpoint_increment (a b m q0 q1 : K) :
    endpoint a b m q0 q1 - m = (a-b)*(q0-m)+b*(q1-m) := by
  unfold endpoint; grind
theorem mean_increment (b c m q0 q1 : K) :
    panelMean b c m q0 q1 - m = (b-c)*(q0-m)+c*(q1-m) := by
  unfold panelMean; grind
theorem endpoint_isolated (m q0 q1 : K) : endpoint 0 0 m q0 q1=m := by
  unfold endpoint; grind
theorem mean_isolated (m q0 q1 : K) : panelMean 0 0 m q0 q1=m := by
  unfold panelMean; grind
theorem constant_target (a b m q : K) : endpoint a b m q q=(1-a)*m+a*q := by
  unfold endpoint; grind
theorem equal_target (a b q : K) : endpoint a b q q q=q := by
  unfold endpoint; grind
theorem contraction (a b m n q0 q1 : K) :
    endpoint a b m q0 q1-endpoint a b n q0 q1=(1-a)*(m-n) := by
  unfold endpoint; grind
theorem endpoint_error (a b m n q0 q1 r0 r1 : K) :
    endpoint a b m q0 q1-endpoint a b n r0 r1 =
      (1-a)*(m-n)+(a-b)*(q0-r0)+b*(q1-r1) := by
  unfold endpoint; grind
theorem mean_error (b c m n q0 q1 r0 r1 : K) :
    panelMean b c m q0 q1-panelMean b c n r0 r1 =
      (1-b)*(m-n)+(b-c)*(q0-r0)+c*(q1-r1) := by
  unfold panelMean; grind
theorem run_cons (a b m : K) (q : K×K) (qs : List (K×K)) :
    run a b m (q::qs) = run a b (endpoint a b m q.1 q.2) qs := rfl
theorem run_append (a b m : K) (qs rs : List (K×K)) :
    run a b m (qs++rs)=run a b (run a b m qs) rs := by
  induction qs generalizing m with
  | nil => rfl
  | cons q qs ih => simpa [run] using ih (endpoint a b m q.1 q.2)

/-- Exact convexity of rational endpoint weights under the analytic
coefficient inequalities. -/
theorem endpoint_range (a b m q0 q1 : Rat)
    (ha : a≤1) (hab : b≤a) (hb : 0≤b)
    (ml : -1≤m) (mu : m≤1) (l0 : -1≤q0) (u0 : q0≤1) (l1 : -1≤q1) (u1 : q1≤1) :
    -1≤endpoint a b m q0 q1 ∧ endpoint a b m q0 q1≤1 := by
  have h0 : 0≤1-a := by grind
  have h1 : 0≤a-b := by grind
  have lM := Rat.mul_le_mul_of_nonneg_left ml h0
  have uM := Rat.mul_le_mul_of_nonneg_left mu h0
  have lQ := Rat.mul_le_mul_of_nonneg_left l0 h1
  have uQ := Rat.mul_le_mul_of_nonneg_left u0 h1
  have lR := Rat.mul_le_mul_of_nonneg_left l1 hb
  have uR := Rat.mul_le_mul_of_nonneg_left u1 hb
  unfold endpoint
  grind
theorem mean_range (b c m q0 q1 : Rat)
    (hb : b≤1) (hbc : c≤b) (hc : 0≤c)
    (ml : -1≤m) (mu : m≤1) (l0 : -1≤q0) (u0 : q0≤1) (l1 : -1≤q1) (u1 : q1≤1) :
    -1≤panelMean b c m q0 q1 ∧ panelMean b c m q0 q1≤1 := by
  exact endpoint_range b c m q0 q1 hb hbc hc ml mu l0 u0 l1 u1
theorem run_range (a b m : Rat) (qs : List (Rat×Rat))
    (ha : a≤1) (hab : b≤a) (hb : 0≤b) (hm : -1≤m ∧ m≤1)
    (hq : ∀ q, q∈qs → -1≤q.1 ∧ q.1≤1 ∧ -1≤q.2 ∧ q.2≤1) :
    -1≤run a b m qs ∧ run a b m qs≤1 := by
  induction qs generalizing m with
  | nil => exact hm
  | cons q qs ih =>
    have h := hq q (by simp)
    exact ih _ (endpoint_range a b m q.1 q.2 ha hab hb hm.1 hm.2 h.1 h.2.1 h.2.2.1 h.2.2.2)
      (fun r hr => hq r (by simp [hr]))
theorem panel_error_enclosure (a b m n q0 q1 r0 r1 e d : Rat)
    (ha : a≤1) (hab : b≤a) (hb : 0≤b)
    (hm : -e≤m-n ∧ m-n≤e)
    (h0 : -d≤q0-r0 ∧ q0-r0≤d) (h1 : -d≤q1-r1 ∧ q1-r1≤d) :
    -((1-a)*e+a*d)≤endpoint a b m q0 q1-endpoint a b n r0 r1 ∧
    endpoint a b m q0 q1-endpoint a b n r0 r1≤(1-a)*e+a*d := by
  have hA : 0≤1-a := by grind
  have hB : 0≤a-b := by grind
  have lM := Rat.mul_le_mul_of_nonneg_left hm.1 hA
  have uM := Rat.mul_le_mul_of_nonneg_left hm.2 hA
  have lQ := Rat.mul_le_mul_of_nonneg_left h0.1 hB
  have uQ := Rat.mul_le_mul_of_nonneg_left h0.2 hB
  have lR := Rat.mul_le_mul_of_nonneg_left h1.1 hb
  have uR := Rat.mul_le_mul_of_nonneg_left h1.2 hb
  rw [endpoint_error]
  grind
theorem mean_error_enclosure (b c m n q0 q1 r0 r1 e d : Rat)
    (hb : b≤1) (hbc : c≤b) (hc : 0≤c)
    (hm : -e≤m-n ∧ m-n≤e)
    (h0 : -d≤q0-r0 ∧ q0-r0≤d) (h1 : -d≤q1-r1 ∧ q1-r1≤d) :
    -((1-b)*e+b*d)≤panelMean b c m q0 q1-panelMean b c n r0 r1 ∧
    panelMean b c m q0 q1-panelMean b c n r0 r1≤(1-b)*e+b*d := by
  exact panel_error_enclosure b c m n q0 q1 r0 r1 e d hb hbc hc hm h0 h1
theorem no_amplification (a e d : Rat) (_ha : 0≤a) (ha1 : a≤1) (he : e≤d) :
    (1-a)*e+a*d≤d := by
  have h0 : 0≤1-a := by grind
  have h := Rat.mul_le_mul_of_nonneg_left he h0
  grind

/-- Propagate a uniform per-panel target interpolation bound with exact
contraction coefficients. The continuous variation-of-constants theorem
provides these coefficients and per-panel forcing bounds as hypotheses. -/
def errorEnvelope (a d : K) : Nat → K
  | 0 => 0
  | n+1 => (1-a)*errorEnvelope a d n+a*d
theorem envelope_closed (a d : K) (n : Nat) :
    errorEnvelope a d n=d*(1-(1-a)^n) := by
  induction n with
  | zero => simp [errorEnvelope] <;> grind
  | succ n ih =>
    rw [errorEnvelope,ih]
    grind
theorem envelope_bounded (a d : Rat) (n : Nat) (ha : 0≤a) (ha1 : a≤1) (hd : 0≤d) :
    errorEnvelope a d n≤d := by
  induction n with
  | zero => exact hd
  | succ n ih => exact no_amplification a (errorEnvelope a d n) d ha ha1 ih

def energyChange (x0 x1 m d : K) := -(x1-x0)*m-x1*d
def workOn (x0 x1 m i : K) := -(x1-x0)*(m+i)
def heatIn (x0 x1 d i : K) := -x1*d+(x1-x0)*i
theorem first_law (x0 x1 m d i : K) :
    energyChange x0 x1 m d=workOn x0 x1 m i+heatIn x0 x1 d i := by
  unfold energyChange workOn heatIn; grind
theorem isolated_heat (x0 x1 : K) : heatIn x0 x1 0 0=0 := by unfold heatIn; grind
theorem fixed_field_work (x m i : K) : workOn x x m i=0 := by unfold workOn; grind
theorem energy_endpoint (x0 x1 m d : K) :
    energyChange x0 x1 m d= -x1*(m+d)+x0*m := by unfold energyChange; grind
/-- Monotone target and actual inverse magnetization give same-signed
forces in the conditional reversible-bath entropy rate. -/
theorem entropy_rate_positive (rate force lag : Rat) (hr : 0≤rate)
    (h : (0≤force ∧ 0≤lag) ∨ (force≤0 ∧ lag≤0)) :
    0≤rate*force*lag := by
  rcases h with h|h
  · exact Rat.mul_nonneg (Rat.mul_nonneg hr h.1) h.2
  · have h1 : 0≤-force := by grind
    have h2 : 0≤-lag := by grind
    have hp := Rat.mul_nonneg (Rat.mul_nonneg hr h1) h2
    grind
end ThermoKit.ParamagnetFiniteFieldRamp
