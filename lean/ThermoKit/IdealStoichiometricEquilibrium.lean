import ThermoKit.ThermodynamicPotentials
/-! Exact rational reference for abstract ideal mixture stoichiometry and
certifying bracket recurrence. Logarithm/physical ideal-mixture relations
are hypotheses, not a formal real transcendental or floating-point theorem. -/
open Lean.Grind
namespace ThermoKit.IdealStoichiometricEquilibrium

def amounts (m n I y:Rat) : Rat×Rat := (I*(1-y)/n,I*y/m)
def conserved (m n a b:Rat) : Rat := n*a+m*b
def extentStep (m n a b xi:Rat) : Rat×Rat := (a-m*xi,b+n*xi)
theorem normalized_conserved (m n I y:Rat) (hm:m≠0) (hn:n≠0) :
    conserved m n (amounts m n I y).1 (amounts m n I y).2=I := by
  unfold amounts conserved
  grind
theorem extent_conserved (m n a b xi:Rat) :
    conserved m n (extentStep m n a b xi).1 (extentStep m n a b xi).2=conserved m n a b := by
  unfold extentStep conserved
  grind
theorem extent_conversion (m n I y z:Rat) (hm:m≠0) (hn:n≠0) :
    extentStep m n (amounts m n I y).1 (amounts m n I y).2 (I*(z-y)/(m*n))=amounts m n I z := by
  unfold amounts extentStep
  congr 1 <;> grind
def delta (m n muA muB:Rat) := n*muB-m*muA
def affinity (m n muA muB:Rat) := -delta m n muA muB
def deltaSlope (m n xA xB:Rat) := n*xA+m*xB
def affinitySlope (m n xA xB:Rat) := -deltaSlope m n xA xB
theorem affinity_sign (m n a b:Rat) : affinity m n a b= -delta m n a b := rfl
theorem affinity_slope_sign (m n a b:Rat) : affinitySlope m n a b= -deltaSlope m n a b := rfl
theorem monotone_delta_slope (m n a b l:Rat) (ha:0≤a) (hb:0≤b) (hs:a+b=1) (hm:l≤m) (hn:l≤n) :
    l≤deltaSlope m n a b := by
  have p:=Rat.mul_le_mul_of_nonneg_right hn ha
  have q:=Rat.mul_le_mul_of_nonneg_right hm hb
  have e:l*a+l*b=l := by grind
  unfold deltaSlope
  grind
def curvature (m n a b:Rat) := m*m/a+n*n/b-(n-m)*(n-m)/(a+b)
theorem curvature_identity (m n a b:Rat) (ha:a≠0) (hb:b≠0) (hc:a+b≠0) :
    curvature m n a b=(conserved m n a b)^2/(a*b*(a+b)) := by
  unfold curvature conserved
  grind
theorem curvature_positive (m n a b:Rat) (hm:0<m) (hn:0<n) (ha:0<a) (hb:0<b) :
    0<curvature m n a b := by
  have hia:=Rat.mul_pos hn ha
  have hib:=Rat.mul_pos hm hb
  have hi:0<conserved m n a b := by unfold conserved; grind
  have hc:0<a+b := by grind
  have hd:=Rat.mul_pos (Rat.mul_pos ha hb) hc
  have inv:=Rat.inv_pos.mpr hd
  have hsq:=Rat.mul_pos hi hi
  have p:=Rat.mul_pos hsq inv
  have eq:=curvature_identity m n a b (by grind) (by grind) (by grind)
  grind

def gibbs (a b muA muB:Rat) := a*muA+b*muB
theorem equilibrium_multiplier (m n muA muB:Rat) (hm:m≠0) (hn:n≠0) (h:delta m n muA muB=0) :
    muA/n=muB/m := by unfold delta at h; grind
theorem gap_kl_algebra (m n a b ae be a0 b0 la lb lae lbe l:Rat)
    (hA:a0+lae=n*l) (hB:b0+lbe=m*l)
    (hI:conserved m n a b=conserved m n ae be) :
    gibbs a b (a0+la) (b0+lb)-gibbs ae be (a0+lae) (b0+lbe)=a*(la-lae)+b*(lb-lbe) := by
  unfold gibbs conserved at *
  grind
theorem kl_nonnegative_given_log_bounds (a b p q lA lB:Rat)
    (ha:0<a) (hb:0<b) (hs:a+b=p+q)
    (hA:1-p/a≤lA) (hB:1-q/b≤lB) :
    0≤a*lA+b*lB := by
  have h1:=Rat.mul_le_mul_of_nonneg_left hA (show 0≤a by grind)
  have h2:=Rat.mul_le_mul_of_nonneg_left hB (show 0≤b by grind)
  have e1:a*(1-p/a)=a-p := by grind
  have e2:b*(1-q/b)=b-q := by grind
  grind

def bisectStep (f:Rat→Rat) (br:Rat×Rat) : Rat×Rat :=
  let mid:=(br.1+br.2)/2
  if f mid>0 then (br.1,mid) else if f mid<0 then (mid,br.2) else (mid,mid)
def bisect (f:Rat→Rat) (br:Rat×Rat) : Nat→Rat×Rat
  | 0 => br
  | k+1 => bisectStep f (bisect f br k)
theorem step_order (f:Rat→Rat) (br:Rat×Rat) (h:br.1≤br.2) :
    (bisectStep f br).1≤(bisectStep f br).2 := by
  dsimp [bisectStep]; split <;> (try split) <;> grind
theorem step_signs (f:Rat→Rat) (br:Rat×Rat) (ha:f br.1≤0) (hb:0≤f br.2) :
    f (bisectStep f br).1≤0 ∧ 0≤f (bisectStep f br).2 := by
  dsimp [bisectStep]; split <;> (try split) <;> grind
theorem step_width (f:Rat→Rat) (br:Rat×Rat) (h:br.1≤br.2) :
    (bisectStep f br).2-(bisectStep f br).1≤(br.2-br.1)/2 := by
  dsimp [bisectStep]; split <;> (try split) <;> grind
theorem bisect_signs (f:Rat→Rat) (br:Rat×Rat) (k:Nat) (ha:f br.1≤0) (hb:0≤f br.2) :
    f (bisect f br k).1≤0 ∧ 0≤f (bisect f br k).2 := by
  induction k with
  | zero => exact ⟨ha,hb⟩
  | succ k ih => exact step_signs f _ ih.1 ih.2
theorem bisect_order (f:Rat→Rat) (br:Rat×Rat) (k:Nat) (h:br.1≤br.2) :
    (bisect f br k).1≤(bisect f br k).2 := by
  induction k with
  | zero => exact h
  | succ k ih => exact step_order f _ ih
end ThermoKit.IdealStoichiometricEquilibrium
