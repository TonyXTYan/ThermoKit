import ThermoKit.HardSphereEffusion
/-! Exact wall heat/momentum ledger, specular limit and finite diffuse
accommodation detailed-balance algebra under the specified equilibrium flux
weights. No floating-point, random-generator or continuous thermalization proof. -/
open Lean.Grind
namespace ThermoKit.MolecularThermalWall
variable {K : Type} [Field K] [IsCharP K 0]
abbrev V (K : Type) := K × K × K
def heat (m : K) (v w : V K) : K :=
  m*((w.1-v.1)*(w.1+v.1)+(w.2.1-v.2.1)*(w.2.1+v.2.1)+(w.2.2-v.2.2)*(w.2.2+v.2.2))/2
def momentum (m : K) (v w : V K) := HardSpheres.scale m (HardSpheres.sub w v)
theorem heat_delta (m : K) (v w : V K) :
    heat m v w=HardSpheres.kinetic m w-HardSpheres.kinetic m v := by
  unfold heat HardSpheres.kinetic HardSpheres.dot
  grind
theorem heat_antisymmetric (m : K) (v w : V K) : heat m v w= -heat m w v := by unfold heat; grind
theorem momentum_delta (m : K) (v w : V K) :
    momentum m v w=HardSpheres.sub (HardSpheres.scale m w) (HardSpheres.scale m v) := by
  unfold momentum HardSpheres.sub HardSpheres.scale
  apply Prod.ext
  · grind
  · apply Prod.ext <;> grind
theorem specular_heat (m : K) (v : V K) : heat m v (HardSpheres.reflectX v)=0 := by
  rw [heat_delta,HardSpheres.reflect_energy]
  grind
theorem specular_normal_impulse (m : K) (v : V K) :
    momentum m v (HardSpheres.reflectX v)=(-2*m*v.1,0,0) := by
  rw [momentum_delta]
  exact HardSpheres.reflect_momentum m v
theorem two_heat_ledger (m : K) (u v w : V K) :
    heat m u v + heat m v w = heat m u w := by
  rw [heat_delta,heat_delta,heat_delta]
  grind
def kineticMoment (m vn2 vt12 vt22 : K) : K := m*(vn2+vt12+vt22)/2
theorem flux_mean_energy (m sigma2 kt : K) (h : m*sigma2=kt) :
    kineticMoment m (2*sigma2) sigma2 sigma2 = 2*kt := by
  unfold kineticMoment
  grind
/-- In common inward-oriented velocity coordinates, specular reflection
is identity and accommodation selects an independent draw from p. -/
def kernel (alpha : K) (p : Nat→K) (i j : Nat) : K :=
  alpha*p j+(if i=j then 1-alpha else 0)
theorem detailed_balance (alpha : K) (p : Nat→K) (i j : Nat) :
    p i*kernel alpha p i j=p j*kernel alpha p j i := by
  unfold kernel
  by_cases h : i=j
  · subst j; rfl
  · have h' : j≠i := Ne.symm h
    simp [h,h']
    grind
theorem specular_limit (p : Nat→K) (i j : Nat) :
    kernel 0 p i j=(if i=j then 1 else 0) := by
  unfold kernel
  split <;> grind
theorem diffuse_limit (p : Nat→K) (i j : Nat) : kernel 1 p i j=p j := by
  unfold kernel; split <;> grind
def sumWeights (p : Nat→K) : List Nat→K
  | [] => 0
  | a::as => p a+sumWeights p as
def countWeight (i : Nat) : List Nat→K
  | [] => 0
  | a::as => (if i=a then 1 else 0)+countWeight i as
theorem kernel_row (alpha : K) (p : Nat→K) (i : Nat) (as : List Nat) :
    sumWeights (kernel alpha p i) as=alpha*sumWeights p as+(1-alpha)*countWeight i as := by
  induction as with
  | nil => simp [sumWeights,countWeight]; grind
  | cons a as ih =>
    simp [sumWeights,countWeight,kernel] at *
    split <;> grind
theorem kernel_normalized (alpha : K) (p : Nat→K) (i : Nat) (as : List Nat)
    (hp : sumWeights p as=1) (hi : countWeight (K:=K) i as=(1:K)) :
    sumWeights (kernel alpha p i) as=1 := by
  rw [kernel_row,hp,hi]
  grind
end ThermoKit.MolecularThermalWall
