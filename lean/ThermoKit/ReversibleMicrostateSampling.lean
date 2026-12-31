import ThermoKit.MicrostatesParamagnet
/-! Exact rational lazy Metropolis reference and conditional path and
minorization properties. Not a proof of floating-point exp/log or iid tickets. -/
open Lean.Grind
namespace ThermoKit.ReversibleMicrostateSampling

def proposal (q a b:Rat) : Rat := if b≤a then q*b/a else q

theorem pair_balance (q a b:Rat) (ha:a≠0) (hb:b≠0) :
    a*proposal q a b=b*proposal q b a := by
  unfold proposal
  split <;> split <;> grind

theorem proposal_bounds (q a b:Rat) (ha:0<a) (hb:0<b) (hq:0≤q) :
    0≤proposal q a b ∧ proposal q a b≤q := by
  unfold proposal
  split
  next h =>
    have p:=Rat.mul_nonneg hq (show 0≤b by grind)
    have u:=Rat.mul_le_mul_of_nonneg_left h hq
    have hi : 0≤a⁻¹ := by have z:=Rat.inv_pos.mpr ha; grind
    have v:=Rat.mul_nonneg p hi
    have z:=Rat.mul_le_mul_of_nonneg_right u hi
    have eq : q*a*a⁻¹=q := by grind
    rw [eq] at z
    exact ⟨v,z⟩
  next => grind

def tickets (scale wi wj:Nat) : Nat := if wj≥wi then scale else scale*wj/wi

theorem tickets_up (s wi wj:Nat) (h:wi≤wj) : tickets s wi wj=s := by simp [tickets,h]
theorem tickets_down_exact (s wi wj:Nat) (h:wj<wi) (hd:wi∣s*wj) :
    tickets s wi wj*wi=s*wj := by
  simp [tickets,show ¬wi≤wj by omega]
  exact Nat.div_mul_cancel hd

theorem tickets_pair (s a b:Nat) (ha:a∣s*b) (hb:b∣s*a) :
    a*tickets s a b=b*tickets s b a := by
  by_cases h:a=b
  · simp [h]
  by_cases h':a<b
  · rw [tickets_up s a b (by omega)]
    have e:=tickets_down_exact s b a h' hb
    rw [Nat.mul_comm b (tickets s b a),e,Nat.mul_comm s a]
  · have h'' : b<a := by omega
    rw [tickets_up s b a (by omega)]
    have e:=tickets_down_exact s a b h'' ha
    rw [Nat.mul_comm a (tickets s a b),e,Nat.mul_comm s b]

def completeRow (D:Nat) (off:List Nat) : List Nat :=
    (D-ThermoKit.MicrostatesParamagnet.countWeight off)::off
theorem completed_row (D:Nat) (off:List Nat) (h:ThermoKit.MicrostatesParamagnet.countWeight off≤D) :
    ThermoKit.MicrostatesParamagnet.countWeight (completeRow D off)=D := by
  simp [completeRow,ThermoKit.MicrostatesParamagnet.countWeight]
  omega
theorem lazy_row (D:Nat) (off:List Nat) (h:2*ThermoKit.MicrostatesParamagnet.countWeight off≤D) :
    2*(completeRow D off).head!≥D := by
  change 2*(D-ThermoKit.MicrostatesParamagnet.countWeight off)≥D
  omega

/-- Exact finite accumulation for a supplied row/column certificate. -/
def rowSum (P:Nat→Nat→Rat) (i:Nat) : List Nat→Rat
  | [] => 0
  | j::js => P i j + rowSum P i js
def incoming (w:Nat→Rat) (P:Nat→Nat→Rat) (j:Nat) : List Nat→Rat
  | [] => 0
  | i::is => w i*P i j + incoming w P j is
theorem balanced_incoming (w:Nat→Rat) (P:Nat→Nat→Rat) (j:Nat) (vs:List Nat)
    (h:∀ i∈vs,w i*P i j=w j*P j i) :
    incoming w P j vs=w j*rowSum P j vs := by
  induction vs with
  | nil => simp [incoming,rowSum] <;> grind
  | cons i is ih =>
    have a:=h i (by simp)
    have b:=ih (fun k hk => h k (by simp [hk]))
    simp [incoming,rowSum,a,b]
    grind
theorem stationary_from_balance (w:Nat→Rat) (P:Nat→Nat→Rat) (j:Nat) (vs:List Nat)
    (h:∀ i∈vs,w i*P i j=w j*P j i) (hr:rowSum P j vs=1) :
    incoming w P j vs=w j := by rw [balanced_incoming w P j vs h,hr]; grind
def restrictedWeights (w:Nat→Rat) (inside:Nat→Bool) (i:Nat) : Rat :=
    if inside i then w i else 0
theorem restricted_balance (w:Nat→Rat) (P:Nat→Nat→Rat) (inside:Nat→Bool) (i j:Nat)
    (h:w i*P i j=w j*P j i)
    (closed:inside i≠inside j → P i j=0 ∧ P j i=0) :
    restrictedWeights w inside i*P i j=restrictedWeights w inside j*P j i := by
  unfold restrictedWeights
  split <;> split <;> grind

def pathProduct : List Rat → Rat
  | [] => 1
  | p::ps => p*pathProduct ps
theorem path_lower (a:Rat) (ps:List Rat) (ha:0≤a)
    (h:∀ p ∈ ps, a≤p) : a^ps.length≤pathProduct ps := by
  induction ps with
  | nil => simp [pathProduct]
  | cons p ps ih =>
    have hp : a≤p := h p (by simp)
    have hpn : 0≤p := by grind
    have htail := ih (fun x hx => h x (by simp [hx]))
    have hpow : 0≤a^ps.length := Rat.pow_nonneg ha
    have h1:=Rat.mul_le_mul_of_nonneg_right hp hpow
    have h2:=Rat.mul_le_mul_of_nonneg_left htail hpn
    simp [pathProduct,Rat.pow_succ]
    grind

def residual (a h p:Rat) := (p-a*h)/(1-a)
theorem minorization_decomposition (a h p:Rat) (ha:a≠1) :
    p=a*h+(1-a)*residual a h p := by unfold residual; grind
theorem residual_nonnegative (a h p:Rat) (ha:a<1) (hp:a*h≤p) :
    0≤residual a h p := by
  unfold residual
  have h1 : 0<1-a := by grind
  have hi : 0≤(1-a)⁻¹ := by have z:=Rat.inv_pos.mpr h1; grind
  exact Rat.mul_nonneg (show 0≤p-a*h by grind) hi
theorem shared_hub_difference (a p q h:Rat) :
    (a*h+(1-a)*p)-(a*h+(1-a)*q)=(1-a)*(p-q) := by grind

def blockBound (a:Rat) : Nat → Rat
  | 0 => 1
  | n+1 => (1-a)*blockBound a n
theorem block_formula (a:Rat) (n:Nat) : blockBound a n=(1-a)^n := by
  induction n with
  | zero => simp [blockBound]
  | succ n ih => simp [blockBound,ih,Rat.pow_succ] <;> grind
theorem conditional_contraction (a:Rat) (ds:Nat→Rat) (n:Nat)
    (ha:a≤1) (h0:ds 0≤1) (h:∀ i,ds (i+1)≤(1-a)*ds i) :
    ds n≤blockBound a n := by
  induction n with
  | zero => exact h0
  | succ n ih =>
    have b:=Rat.mul_le_mul_of_nonneg_left ih (show 0≤1-a by grind)
    simp [blockBound]
    grind [h n]
end ThermoKit.ReversibleMicrostateSampling
