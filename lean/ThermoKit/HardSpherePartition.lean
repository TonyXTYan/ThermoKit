import ThermoKit.HardSpheres
/-! Exact finite-mass normal impulse, planar gap and resource checker.
No floating-point event scheduler, coupled contacts or equilibration theorem. -/
open Lean.Grind
namespace ThermoKit.HardSpherePartition
variable {K : Type} [Field K] [IsCharP K 0]
abbrev V (K : Type) := K × K × K
def update (m M : K) (v : V K) (q : K) : V K × K :=
  let (u,Q) := Molecular.update m M v.1 q
  ((u,v.2),Q)
def energy (m M : K) (v : V K) (q : K) : K :=
  HardSpheres.kinetic m v + M*q*q/2
theorem tangential (m M : K) (v : V K) (q : K) :
    (update m M v q).1.2=v.2 := rfl
theorem momentum (m M : K) (v : V K) (q : K) (hm : m≠0) (hM : M≠0) :
    let (w,Q) := update m M v q
    m*w.1+M*Q=m*v.1+M*q := by
  exact Molecular.momentum_preserved m M v.1 q hm hM
theorem relative_reversal (m M : K) (v : V K) (q : K) (hm : m≠0) (hM : M≠0) (hs : m+M≠0) :
    let (w,Q) := update m M v q
    w.1-Q=-(v.1-q) := by
  exact Molecular.relative_reversed m M v.1 q hm hM hs
theorem energy_preserved (m M : K) (v : V K) (q : K) (hm : m≠0) (hM : M≠0) (hs : m+M≠0) :
    let (w,Q) := update m M v q
    energy m M w Q=energy m M v q := by
  have h := Molecular.energy_preserved m M v.1 q hm hM hs
  dsimp [update,energy,HardSpheres.kinetic,HardSpheres.dot,Molecular.energy,Molecular.update] at *
  grind
theorem internal_impulse_balance (m M : K) (v : V K) (q : K) (hm : m≠0) (hM : M≠0) :
    let (w,Q) := update m M v q
    m*(w.1-v.1)+M*(Q-q)=0 := by
  have h := momentum m M v q hm hM
  dsimp [update] at *
  grind
def gap (side x q radius : K) : K := side*(x-q)-radius
def rate (side v Q : K) : K := side*(v-Q)
def drift (side x q radius v Q t : K) : K := gap side (x+v*t) (q+Q*t) radius
theorem drift_gap (side x q r v Q t : K) :
    drift side x q r v Q t=gap side x q r+rate side v Q*t := by
  unfold drift gap rate; grind
theorem contact_at_time (side x q r v Q : K) (h : rate side v Q≠0) :
    drift side x q r v Q (-(gap side x q r)/rate side v Q)=0 := by
  rw [drift_gap]; grind
theorem mirrored_gap (side x q r L : K) :
    gap (-side) (L-x) (L-q) r=gap side x q r := by
  unfold gap; grind
theorem stop_energy (M Q : K) : M*(-Q)*(-Q)/2=M*Q*Q/2 := by grind
theorem stop_impulse (M Q : K) : M*(-Q)-M*Q= -2*M*Q := by grind
def partitionResource : Nat := 0
def particleResource (id : Nat) : Nat := id+1
def pairResources (a b : Nat) := [particleResource a,particleResource b]
def planeResources (a : Nat) := [particleResource a,partitionResource]
def stopResources := [partitionResource]
def shared (a b : List Nat) : Bool := a.any (fun i=>b.contains i)
theorem partition_shared (a b : Nat) : shared (planeResources a) (planeResources b)=true := by simp [shared,planeResources,partitionResource]
theorem stop_shared (a : Nat) : shared (planeResources a) stopResources=true := by simp [shared,planeResources,stopResources,partitionResource,particleResource]
theorem pair_separate_plane (a b c : Nat) (ha : a≠c) (hb : b≠c) :
    shared (pairResources a b) (planeResources c)=false := by
  simp [shared,pairResources,planeResources,particleResource,partitionResource,ha,hb]
end ThermoKit.HardSpherePartition
