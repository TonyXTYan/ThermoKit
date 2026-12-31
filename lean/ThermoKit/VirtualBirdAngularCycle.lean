import ThermoKit.VirtualDrinkingBird
open Lean.Grind
namespace ThermoKit.VirtualBirdAngularCycle

section Field
variable {K : Type} [Field K] [IsCharP K 0]

/-- Actual finite iteration used for the implicit angular displacement,
    with an exact supplied discrete-gradient function. -/
def motionMap (dt w factor denominator : K) (gradient : K → K) (d : K) : K :=
  (dt*w-factor*gradient d)/denominator

def iterate (F : K → K) (x : K) : Nat → K
  | 0 => x
  | n+1 => F (iterate F x n)

theorem iterate_zero (F : K → K) (x : K) : iterate F x 0=x := by rfl

theorem iterate_append (F : K → K) (x : K) (n m : Nat) :
    iterate F (iterate F x n) m=iterate F x (n+m) := by
  induction m with
  | zero => simp [iterate]
  | succ m ih => simp [iterate,ih,Nat.add_succ]

theorem stationary_iteration (F : K → K) (x : K) (h : F x=x) (n : Nat) :
    iterate F x n=x := by
  induction n with
  | zero => rfl
  | succ n ih => simp [iterate,ih,h]

theorem affine_iteration_error (a b x p : K)
    (h : a*p+b=p) (n : Nat) :
    iterate (fun y=>a*y+b) x n-p=a^n*(x-p) := by
  induction n with
  | zero => simp [iterate] <;> grind
  | succ n ih => simp only [iterate,Semiring.pow_succ]; grind

/-- Fixed-point equation for the actual map implies the displacement relation.
    The nonzero denominator and inertia are explicit input conditions. -/
theorem fixed_point_relation (dt w I c d : K) (G : K → K)
    (hI : I≠0) (hden : 1+c*dt/(2*I)≠0)
    (h : motionMap dt w (dt*dt/(2*I)) (1+c*dt/(2*I)) G d=d) :
    (1+c*dt/(2*I))*d=dt*w-dt*dt/(2*I)*G d := by
  unfold motionMap at h
  grind

def kinetic (I w : K) := I*w*w/2

theorem kinetic_difference (I w z : K) :
    kinetic I z-kinetic I w=I*(z-w)*(z+w)/2 := by unfold kinetic; grind

/-- Exact mechanical work ledger under midpoint kinematics, momentum step
and a discrete gradient satisfying G*d=ΔU. No floating point or trig oracle claim. -/
theorem discrete_gradient_energy (I w z dt G c d mid deltaU : K)
    (hm : mid=(w+z)/2) (hd : d=dt*mid)
    (hp : I*(z-w)= -dt*(G+c*mid))
    (hg : deltaU=G*d) :
    kinetic I z-kinetic I w+deltaU+c*dt*mid*mid=0 := by
  have h := kinetic_difference I w z
  grind

theorem split_damping_ledger (I w z dt G c load d mid deltaU : K)
    (hm : mid=(w+z)/2) (hd : d=dt*mid)
    (hp : I*(z-w)= -dt*(G+(c+load)*mid))
    (hg : deltaU=G*d) :
    kinetic I z-kinetic I w+deltaU+c*dt*mid*mid+load*dt*mid*mid=0 := by
  have h := discrete_gradient_energy I w z dt G (c+load) d mid deltaU hm hd hp hg
  grind

/-- At fixed angle the abstract redistribution potential is linear in f.
    gravityTerm and price are supplied exact potential coefficients. -/
def potentialAt (gravityTerm price f : K) := gravityTerm+price*f

theorem paid_potential_change (g price f0 f1 paid : K)
    (hp : paid=price*(f1-f0)) :
    potentialAt g price f1-potentialAt g price f0=paid := by unfold potentialAt; grind

theorem paid_transfer_conservation (g price f0 f1 thermal0 thermal1 paid : K)
    (hp : paid=price*(f1-f0)) (ht : thermal1-thermal0= -paid) :
    thermal1+potentialAt g price f1=thermal0+potentialAt g price f0 := by
  have h := paid_potential_change g price f0 f1 paid hp
  grind

inductive Phase where | upright | returning deriving DecidableEq, Repr
structure MechanicalState where
  angle : K
  velocity : K
  fluid : K
  phase : Phase

/-- Exact event reference: paid removal of fluid fraction on tipping,
    and return changes only the label. No artificial velocity reset. -/
def eventUpdate (s : MechanicalState (K:=K)) (tip reset : Bool) (price : K) :
    MechanicalState (K:=K) × K :=
  match s.phase with
  | .upright => if tip then ({s with fluid:=0,phase:=.returning},price*s.fluid) else (s,0)
  | .returning => if reset then ({s with phase:=.upright},0) else (s,0)

theorem event_keeps_angle_velocity (s : MechanicalState (K:=K)) (tip reset : Bool) (price : K) :
    (eventUpdate s tip reset price).1.angle=s.angle ∧ (eventUpdate s tip reset price).1.velocity=s.velocity := by
  cases s with
  | mk angle velocity fluid phase =>
    cases phase <;> cases tip <;> cases reset <;> simp [eventUpdate]

theorem tip_release (s : MechanicalState (K:=K)) (g price : K) (h : s.phase=.upright) :
    potentialAt g price (eventUpdate s true false price).1.fluid+
      (eventUpdate s true false price).2=potentialAt g price s.fluid := by
  simp [eventUpdate,h,potentialAt] <;> grind

theorem return_no_release (s : MechanicalState (K:=K)) (price : K) (h : s.phase=.returning) :
    (eventUpdate s false true price).2=0 ∧ (eventUpdate s false true price).1.fluid=s.fluid := by
  simp [eventUpdate,h]

theorem combined_ledger (thermal0 thermal1 mech0 mech1 Q evap paid damp work release : K)
    (ht : thermal1-thermal0=Q-evap-paid)
    (hm : mech1-mech0=paid-damp-work-release) :
    thermal1+mech1-(thermal0+mech0)=Q-evap-damp-work-release := by grind

section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]
/-- Conditional squared-error contraction for the actual finite iteration.
    The supplied gradient map's Lipschitz/rounding hypotheses are not inferred. -/
theorem contraction_squared_error (F : K → K) (x p q : K)
    (hq : 0≤q) (fixed : F p=p)
    (contract : ∀ u v, (F u-F v)^2≤q*(u-v)^2) (n : Nat) :
    (iterate F x n-p)^2≤q^n*(x-p)^2 := by
  induction n with
  | zero => simp [iterate] <;> grind
  | succ n ih =>
    have hc := contract (iterate F x n) p
    rw [fixed] at hc
    have hh := OrderedRing.mul_le_mul_of_nonneg_left ih hq
    simp only [iterate,Semiring.pow_succ]
    grind

private theorem square_nonnegative (x : K) : 0≤x*x := by
  by_cases h : 0≤x
  · exact OrderedRing.mul_nonneg h h
  · have hn : 0≤ -x := by grind
    have h2 := OrderedRing.mul_nonneg hn hn
    grind

theorem damping_nonnegative (dt c mid : K) (ht : 0≤dt) (hc : 0≤c) :
    0≤c*dt*mid*mid := by
  have h1 := OrderedRing.mul_nonneg hc ht
  have h2 := OrderedRing.mul_nonneg h1 (square_nonnegative mid)
  grind

theorem paid_release_nonnegative (price f : K) (hp : 0≤price) (hf : 0≤f) : 0≤price*f :=
  OrderedRing.mul_nonneg hp hf
end Ordered
end Field

#eval iterate (fun (x : Rat)=>x/2+1) 0 4
end ThermoKit.VirtualBirdAngularCycle
