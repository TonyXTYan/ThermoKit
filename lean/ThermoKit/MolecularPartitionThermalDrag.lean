import ThermoKit.Core
/-! Exact normal relative-coordinate encounter and drag split algebra.
The thermal variate and continuous drag exponential factor are supplied
model values, not formal random/IEEE/contact-timing guarantees. -/
open Lean.Grind
namespace ThermoKit.MolecularPartitionThermalDrag
variable {K : Type} [Field K]

def normalExchange (m M v q r : K) : K×K :=
  (v+(r-(v-q))*M/(m+M), q-(r-(v-q))*m/(m+M))
def momentum (m M v q : K) := m*v+M*q
def energy (m M v q : K) := (m*v*v+M*q*q)/2
def reduced (m M : K) := m*M/(m+M)
theorem outgoing_relative (m M v q r : K) (h:m+M≠0) :
    (normalExchange m M v q r).1-(normalExchange m M v q r).2=r := by
  unfold normalExchange
  grind

theorem momentum_preserved (m M v q r : K) (h:m+M≠0) :
    momentum m M (normalExchange m M v q r).1 (normalExchange m M v q r).2=momentum m M v q := by
  unfold momentum normalExchange
  grind

theorem relative_energy (m M v q r : K) (h:m+M≠0) :
    energy m M (normalExchange m M v q r).1 (normalExchange m M v q r).2-energy m M v q =
      reduced m M*(r*r-(v-q)*(v-q))/2 := by
  unfold energy normalExchange reduced
  grind

theorem elastic_relative (m M v q : K) (h:m+M≠0) :
    energy m M (normalExchange m M v q (-(v-q))).1 (normalExchange m M v q (-(v-q))).2=energy m M v q := by
  have e:=relative_energy m M v q (-(v-q)) h
  grind

theorem impulse_pair (m M v q r : K) (h:m+M≠0) :
    m*((normalExchange m M v q r).1-v)+M*((normalExchange m M v q r).2-q)=0 := by
  have e:=momentum_preserved m M v q r h
  unfold momentum at e
  grind

def kick (v f : K) := v*f
def dissipated (m v f : K) := m*v*v*(1-f*f)/2
def externalImpulse (m v f : K) := m*v*(f-1)
theorem kick_energy (m v f : K) : m*(kick v f)*(kick v f)/2+dissipated m v f=m*v*v/2 := by
  unfold kick dissipated
  grind

theorem kick_impulse (m v f : K) : m*(kick v f-v)=externalImpulse m v f := by
  unfold kick externalImpulse
  grind

theorem kick_identity (v : K) : kick v 1=v := by
  unfold kick
  grind

theorem kick_compose (v f g : K) : kick (kick v f) g=kick v (f*g) := by
  unfold kick
  grind

theorem dissipation_compose (m v f g : K) :
    dissipated m v f+dissipated m (kick v f) g=dissipated m v (f*g) := by
  unfold dissipated kick
  grind

def splitFree (x v h f : K) : K×K :=
  (x+h*kick v f,kick (kick v f) f)
def iterateFree (h f : K) : Nat→K×K→K×K
  | 0,s=>s
  | n+1,s=>let p:=iterateFree h f n s
           splitFree p.1 p.2 h f

theorem split_position (x v h f : K) : (splitFree x v h f).1-x=h*v*f := by
  unfold splitFree kick
  grind

theorem split_velocity (x v h f : K) : (splitFree x v h f).2=v*f*f := by
  unfold splitFree kick
  grind

theorem split_energy (m x v h f : K) :
    m*(splitFree x v h f).2*(splitFree x v h f).2/2+
      dissipated m v f+dissipated m (kick v f) f=m*v*v/2 := by
  unfold splitFree kick dissipated
  grind

theorem iterate_stationary (x h f : K) (n : Nat) : iterateFree h f n (x,0)=(x,0) := by
  induction n with
  | zero=>rfl
  | succ n ih=>rw [iterateFree,ih];simp [splitFree,kick] <;> grind

def splitWithElastic (m M v q f r : K) : K×K :=
  let s:=normalExchange m M v (kick q f) r
  (s.1,kick s.2 f)

theorem split_elastic_energy (m M v q f : K) (h:m+M≠0) :
    let r := -(v-kick q f)
    let s:=normalExchange m M v (kick q f) r
    energy m M (splitWithElastic m M v q f r).1 (splitWithElastic m M v q f r).2+
      dissipated M q f+dissipated M s.2 f=energy m M v q := by
  dsimp
  have e:=elastic_relative m M v (kick q f) h
  unfold splitWithElastic
  dsimp
  unfold energy at *
  have k1:=kick_energy M q f
  have k2:=kick_energy M (normalExchange m M v (kick q f) (-(v-kick q f))).2 f
  grind

section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]
theorem dissipated_nonnegative (m v f : K) (hm:0≤m) (hf:0≤f) (hf1:f≤1) :
    0≤dissipated m v f := by
  have f2:=OrderedRing.mul_le_mul_of_nonneg_right hf1 hf
  have hh:0≤1-f*f:=by grind
  have vv:0≤v*v:=by
    by_cases hv:0≤v
    · exact OrderedRing.mul_nonneg hv hv
    · have hn:0≤-v:=by grind
      have h:=OrderedRing.mul_nonneg hn hn
      grind
  have p:=OrderedRing.mul_nonneg hm vv
  have z:=OrderedRing.mul_nonneg p hh
  unfold dissipated
  grind
end Ordered
#eval normalExchange (1:Rat) 2 2 0 (-2)
#eval iterateFree (1:Rat) (1/2) 2 (0,1)
end ThermoKit.MolecularPartitionThermalDrag
