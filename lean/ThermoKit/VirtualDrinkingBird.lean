import ThermoKit.Core

/-! Exact rational submodel and discrete event accounting for the virtual
evaporative engine. Positivity and conservation under explicit hypotheses;
no proof of empirical material properties, exp/log implementation, real
mechanical dynamics or host floating-point error. -/
open Lean.Grind
namespace ThermoKit.VirtualDrinkingBird

def wetUse (wet rate time : Rat) : Rat :=
  if rate*time ≤ wet then rate*time else wet

def wetAfter (wet rate time : Rat) : Rat := wet-wetUse wet rate time

theorem wet_use_bounds (wet rate time : Rat) (hw : 0≤wet) (hr : 0≤rate) (ht : 0≤time) :
    0≤wetUse wet rate time ∧ wetUse wet rate time≤wet := by
  have h := Rat.mul_nonneg hr ht
  unfold wetUse
  split <;> grind

theorem wet_nonnegative (wet rate time : Rat) (hw : 0≤wet) (hr : 0≤rate) (ht : 0≤time) :
    0≤wetAfter wet rate time := by
  have h := (wet_use_bounds wet rate time hw hr ht).2
  simp [wetAfter] <;> grind

theorem wet_conservation (wet rate time : Rat) :
    wetAfter wet rate time+wetUse wet rate time=wet := by
  simp [wetAfter] <;> grind

theorem dry_limit (rate time : Rat) (hr : 0≤rate) (ht : 0≤time) :
    wetUse 0 rate time=0 := by
  have h := Rat.mul_nonneg hr ht
  unfold wetUse
  split <;> grind

theorem no_evaporation (wet time : Rat) (hw : 0≤wet) :
    wetUse wet 0 time=0 := by simp [wetUse] <;> grind

theorem exhausting (wet rate time : Rat) (h : wet≤rate*time) :
    wetAfter wet rate time=0 := by
  simp [wetAfter,wetUse]
  split <;> grind

def thermalDelta (capacity temp next : Rat) : Rat := capacity*(next-temp)

def latentOut (cost amount : Rat) : Rat := cost*amount

def ambientFromDelta (capacity temp next cost amount : Rat) : Rat :=
  thermalDelta capacity temp next+latentOut cost amount

theorem thermal_balance (capacity temp next cost amount : Rat) :
    ambientFromDelta capacity temp next cost amount-latentOut cost amount =
      thermalDelta capacity temp next := by simp [ambientFromDelta] <;> grind

theorem latent_nonnegative (cost amount : Rat) (hc : 0≤cost) (ha : 0≤amount) :
    0≤latentOut cost amount := Rat.mul_nonneg hc ha

def pressureLogRatio (s head body : Rat) : Rat := s*(body-head)

theorem pressure_no_gradient (s t : Rat) : pressureLogRatio s t t=0 := by
  simp [pressureLogRatio] <;> grind

theorem pressure_gradient_positive (s head body : Rat) (hs : 0<s) (h : head<body) :
    0<pressureLogRatio s head body := by
  have h' : 0<body-head := by grind
  exact Rat.mul_pos hs h'

def sensibleEntropyDensity (k A T : Rat) : Rat := k*(A-T)*(A-T)/(A*T)

theorem sensible_entropy_nonnegative (k A T : Rat) (hk : 0≤k) (ha : 0<A) (ht : 0<T) :
    0≤sensibleEntropyDensity k A T := by
  have hp := Rat.mul_pos ha ht
  have hsq : 0≤(A-T)*(A-T) := by
    by_cases h : 0≤A-T
    · exact Rat.mul_nonneg h h
    · have hn : 0≤ -(A-T) := by grind
      have hr := Rat.mul_nonneg hn hn
      grind
  have h := Rat.mul_nonneg hk hsq
  have h2 := Rat.mul_nonneg h (Rat.le_of_lt (Rat.inv_pos.mpr hp))
  simp [sensibleEntropyDensity,Rat.div_def] <;> grind

theorem sensible_at_equilibrium (k A : Rat) : sensibleEntropyDensity k A A=0 := by
  simp [sensibleEntropyDensity] <;> grind

def reversibleWork (ch cb h0 b0 h1 b1 : Rat) : Rat :=
  -ch*(h1-h0)-cb*(b1-b0)

theorem work_funds_thermal_loss (ch cb h0 b0 h1 b1 : Rat) :
    thermalDelta ch h0 h1+thermalDelta cb b0 b1+reversibleWork ch cb h0 b0 h1 b1=0 := by
  simp [thermalDelta,reversibleWork] <;> grind

theorem no_change_no_work (ch cb h b : Rat) :
    reversibleWork ch cb h b h b=0 := by
  simp [reversibleWork] <;> grind

inductive Phase where
  | upright | tipped
deriving DecidableEq, Repr

structure EventLedger where
  potential : Rat
  workOut : Rat
  dampingOut : Rat
  phase : Phase
deriving Repr

def threshold (old work tip damping : Rat) : EventLedger :=
  let raised := old+work
  if tip≤raised then ⟨0,raised*(1-damping),raised*damping,.tipped⟩
  else ⟨raised,0,0,.upright⟩

theorem event_energy (old work tip damping : Rat) :
    let e := threshold old work tip damping
    e.potential-old+e.workOut+e.dampingOut=work := by
  by_cases h : tip≤old+work <;> simp [threshold,h] <;> grind

theorem event_nonnegative (old work tip damping : Rat) (ho : 0≤old) (hw : 0≤work)
    (hd : 0≤damping) (hd1 : damping≤1) :
    let e := threshold old work tip damping
    0≤e.potential ∧ 0≤e.workOut ∧ 0≤e.dampingOut := by
  have hr : 0≤old+work := by grind
  have hd' : 0≤1-damping := by grind
  have h1 := Rat.mul_nonneg hr hd'
  have h2 := Rat.mul_nonneg hr hd
  by_cases h : tip≤old+work <;> simp [threshold,h] <;> grind

theorem no_drive_no_tip (old tip damping : Rat) (h : old<tip) :
    (threshold old 0 tip damping).phase=.upright := by
  have hn : ¬tip≤old := by grind
  simp [threshold,hn] <;> grind

theorem raised_crossing (old work tip damping : Rat) (h : tip≤old+work) :
    (threshold old work tip damping).phase=.tipped ∧
    (threshold old work tip damping).potential=0 := by
  simp [threshold,h]

def reset : EventLedger := ⟨0,0,0,.upright⟩

theorem reset_no_free_energy : reset.potential=0 ∧ reset.workOut=0 ∧ reset.dampingOut=0 := by
  simp [reset]

theorem whole_step_energy (ch cb h0 b0 h1 b1 old tip damp qa qb qe work : Rat)
    (h : thermalDelta ch h0 h1+thermalDelta cb b0 b1=qa+qb-qe-work) :
    let e := threshold old work tip damp
    thermalDelta ch h0 h1+thermalDelta cb b0 b1+e.potential-old =
      qa+qb-qe-e.workOut-e.dampingOut := by
  have he := event_energy old work tip damp
  dsimp only at he ⊢
  grind

end ThermoKit.VirtualDrinkingBird
