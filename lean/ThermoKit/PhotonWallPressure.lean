import ThermoKit.Core
/-! Exact integer-grid (common dyadic unit) specular fold reference, signed
impulse ledger and conditional finite-window/mixture characteristics.
No claim of FP trigonometric, distribution sampling or physical cavity proof. -/
open Lean.Grind
namespace ThermoKit.PhotonWallPressure

structure AxisResult where
  position : Nat
  hits : Nat
  far : Nat
  near : Nat
  reversed : Bool
deriving Repr

def axisFold (length start travel : Nat) : AxisResult :=
  let q := (start+travel)/length
  let r := (start+travel)%length
  let rev := q%2=1
  ⟨if rev then length-r else r,q,(q+1)/2,q/2,rev⟩

theorem quotient_remainder (length start travel : Nat) :
    ((start+travel)/length)*length+(start+travel)%length=start+travel := by
  have h := Nat.div_add_mod (start+travel) length
  simpa [Nat.mul_comm,Nat.add_comm] using h

theorem fold_inside (length start travel : Nat) (hl : 0<length) :
    (axisFold length start travel).position≤length := by
  have hr := Nat.mod_lt (start+travel) hl
  simp [axisFold]
  split <;> omega

theorem fold_hit_split (length start travel : Nat) :
    (axisFold length start travel).far+(axisFold length start travel).near =
      (axisFold length start travel).hits := by
  simp [axisFold]
  omega

theorem fold_parity_counts (length start travel : Nat) :
    (axisFold length start travel).far-(axisFold length start travel).near =
      (axisFold length start travel).hits%2 := by
  simp [axisFold]
  omega

theorem fold_even_count (length start travel : Nat)
    (h : (axisFold length start travel).hits%2=0) :
    (axisFold length start travel).far=(axisFold length start travel).near := by
  simp [axisFold] at h ⊢
  omega

theorem fold_far_endpoint (length start travel : Nat)
    (hr : (start+travel)%length=0)
    (hq : ((start+travel)/length)%2=1) :
    (axisFold length start travel).position=length := by
  simp [axisFold,hr,hq]

theorem fold_near_endpoint (length start travel : Nat)
    (hr : (start+travel)%length=0)
    (hq : ((start+travel)/length)%2=0) :
    (axisFold length start travel).position=0 := by
  simp [axisFold,hr,hq]

theorem fold_no_hit (length start travel : Nat) (h : start+travel<length) :
    (axisFold length start travel).hits=0 ∧
    (axisFold length start travel).position=start+travel := by
  simp [axisFold,Nat.div_eq_of_lt h,Nat.mod_eq_of_lt h]

theorem fold_count_offsets (n : Nat) :
    n≤2*((n+1)/2) ∧ 2*((n+1)/2)≤n+1 ∧
    2*(n/2)≤n ∧ n≤2*(n/2)+1 := by omega

-- One axis reference, oriented toward the far wall initially.
def wallNet (energy speed : Rat) (far near : Nat) : Rat :=
    2*energy*speed*((far:Rat)-(near:Rat))
def photonChange (energy speed : Rat) (reversed : Bool) : Rat :=
    if reversed then -2*energy*speed else 0

theorem momentum_even (energy speed : Rat) (far near : Nat) (h : far=near) :
    wallNet energy speed far near+photonChange energy speed false=0 := by
  simp [wallNet,photonChange,h] <;> grind

theorem momentum_odd (energy speed : Rat) (far near : Nat) (h : far=near+1) :
    wallNet energy speed far near+photonChange energy speed true=0 := by
  simp [wallNet,photonChange,h] <;> grind

theorem finite_momentum_ledger (energy speed : Rat) (length start travel : Nat) :
    let f := axisFold length start travel
    wallNet energy speed f.far f.near+photonChange energy speed f.reversed=0 := by
  by_cases h : ((start+travel)/length)%2=1
  · have hc : ((start+travel)/length+1)/2=((start+travel)/length)/2+1 := by omega
    simpa [axisFold,h] using momentum_odd energy speed (((start+travel)/length+1)/2) (((start+travel)/length)/2) hc
  · have hc : ((start+travel)/length+1)/2=((start+travel)/length)/2 := by omega
    simpa [axisFold,h] using momentum_even energy speed (((start+travel)/length+1)/2) (((start+travel)/length)/2) hc

theorem combined_momentum (w1 p1 w2 p2 : Rat) (h1 : w1+p1=0) (h2 : w2+p2=0) :
    (w1+w2)+(p1+p2)=0 := by grind

theorem finite_window_envelope (length start residual offset : Rat)
    (hl : 0≤length) (hs : 0≤start ∧ start≤length)
    (hr : 0≤residual ∧ residual≤length)
    (ho : -1≤offset ∧ offset≤1) :
    -2*length≤offset*length+start-residual ∧
      offset*length+start-residual≤2*length := by
  have h1 : 0≤1-offset := by grind
  have h2 : 0≤offset+1 := by grind
  have h3 := Rat.mul_nonneg h1 hl
  have h4 := Rat.mul_nonneg h2 hl
  grind

theorem pressure_scale (energy speed area length : Rat)
    (ha : area≠0) (hl : length≠0) :
    (2*energy*speed)*(speed/(2*length))/area=energy*speed*speed/(area*length) := by
  simp [Rat.div_def] <;> grind

-- Conditional independent isotropic angular moment reference.
theorem isotropic_direction_variance : (1/5:Rat)-(1/3)*(1/3)=4/45 := by
  grind

def planckWeight (k : Nat) : Rat := 1/((k:Rat)*(k:Rat)*(k:Rat))
def prefixWeight (n : Nat) : Rat :=
    ((List.range n).map fun j => planckWeight (j+1)).sum

theorem planck_weight_positive (k : Nat) (h : 0<k) : 0<planckWeight k := by
  have hk : 0<(k:Rat) := by exact_mod_cast h
  have hp := Rat.mul_pos (Rat.mul_pos hk hk) hk
  simp [planckWeight,Rat.div_def] <;> exact Rat.inv_pos.mpr hp

theorem prefix_recurrence (n : Nat) :
    prefixWeight (n+1)=prefixWeight n+planckWeight (n+1) := by
  simp [prefixWeight,List.range_succ,List.map_append,List.sum_append] <;> grind

theorem prefix_grows (n : Nat) : prefixWeight n<prefixWeight (n+1) := by
  have h := planck_weight_positive (n+1) (by omega)
  rw [prefix_recurrence]
  grind

theorem conditional_gamma_mean (k : Rat) (_hk : k≠0) :
    1/k+1/k+1/k=3/k := by grind

end ThermoKit.PhotonWallPressure
