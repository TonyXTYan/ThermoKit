import ThermoKit.Core

/-! Exact algebraic pressure-equilibrated parcel balance and actual six-state
RK4 reference. Conditional continuum identities, not FP or global convergence. -/
open Lean.Grind
namespace ThermoKit.DynamicParcel
variable {K : Type} [Field K]

def buoyancy (g rhoRatio : K) := g*(rhoRatio-1)
def acceleration (g rhoRatio drag v : K) := buoyancy g rhoRatio-drag*v
def enthalpyRate (q g rhoRatio v : K) := q-g*rhoRatio*v
def potentialRate (g v : K) := g*v
def kineticRate (g rhoRatio drag v : K) := v*acceleration g rhoRatio drag v
def heatRate (cp lambda Ta Tp : K) := cp*lambda*(Ta-Tp)
def thermalLogRate (lambda Ta Tp : K) := lambda*(Ta/Tp-1)

theorem local_energy (q g ratio drag v : K) :
    enthalpyRate q g ratio v+potentialRate g v+kineticRate g ratio drag v=q-drag*v^2 := by
  unfold enthalpyRate potentialRate kineticRate acceleration buoyancy
  grind
theorem thermal_log_energy (cp lambda Ta Tp : K) (hp : Tp≠0) :
    cp*Tp*thermalLogRate lambda Ta Tp=heatRate cp lambda Ta Tp := by unfold thermalLogRate heatRate; grind
theorem adiabatic_log_constant (Ta Tp : K) : thermalLogRate 0 Ta Tp=0 := by unfold thermalLogRate; grind
theorem insulated_heat_zero (cp Ta Tp : K) : heatRate cp 0 Ta Tp=0 := by unfold heatRate; grind
theorem neutral_rest (g drag : K) : acceleration g 1 drag 0=0 := by unfold acceleration buoyancy; grind
theorem velocity_increment_energy (v w : K) (h2 : (2:K)≠0) :
    ((v+w)^2-v^2)/2=w*(v+w/2) := by grind

/-- Six anchored state coordinates. Q is signed heat, D positive drag
loss, G positive gross heat. -/
structure State (K : Type) where
  z : K
  w : K
  chi : K
  q : K
  d : K
  gross : K

def shift (y k : State K) (dt : K) : State K :=
  ⟨y.z+dt*k.z,y.w+dt*k.w,y.chi+dt*k.chi,y.q+dt*k.q,y.d+dt*k.d,y.gross+dt*k.gross⟩
def combine (a b c d : State K) : State K :=
  ⟨a.z+2*b.z+2*c.z+d.z,a.w+2*b.w+2*c.w+d.w,
    a.chi+2*b.chi+2*c.chi+d.chi,a.q+2*b.q+2*c.q+d.q,
    a.d+2*b.d+2*c.d+d.d,a.gross+2*b.gross+2*c.gross+d.gross⟩
def stages (f : State K → State K) (y : State K) (dt : K) : State K × State K × State K × State K :=
  let a:=f y
  let b:=f (shift y a (dt/2))
  let c:=f (shift y b (dt/2))
  let d:=f (shift y c dt)
  (a,b,c,d)
def rk4 (f : State K → State K) (y : State K) (dt : K) : State K :=
  let a:=stages f y dt
  shift y (combine a.1 a.2.1 a.2.2.1 a.2.2.2) (dt/6)
def stepDouble (f : State K → State K) (y : State K) (dt : K) : State K :=
  rk4 f (rk4 f y (dt/2)) (dt/2)

theorem rk4_constant (y k : State K) (dt : K) (h6 : (6:K)≠0) :
    rk4 (fun _=>k) y dt=shift y k dt := by
  cases y; cases k
  unfold rk4 stages combine shift
  congr <;> grind
theorem shift_twice (y k : State K) (a b : K) :
    shift (shift y k a) k b=shift y k (a+b) := by
  cases y; cases k
  simp only [shift,State.mk.injEq]
  grind
theorem double_constant (y k : State K) (dt : K) (h2 : (2:K)≠0) (h6 : (6:K)≠0) :
    stepDouble (fun _=>k) y dt=shift y k dt := by
  unfold stepDouble
  rw [rk4_constant _ _ _ h6,rk4_constant _ _ _ h6,shift_twice]
  have h : dt/2+dt/2=dt := by grind
  rw [h]
theorem insulated_step (f : State K→State K) (y : State K) (dt : K)
    (h : ∀ x, (f x).chi=0 ∧ (f x).q=0 ∧ (f x).gross=0) :
    (rk4 f y dt).chi=y.chi ∧ (rk4 f y dt).q=y.q ∧ (rk4 f y dt).gross=y.gross := by
  unfold rk4 stages shift combine
  simp [(h _).1,(h _).2.1,(h _).2.2]
  grind
theorem undamped_step (f : State K→State K) (y : State K) (dt : K)
    (h : ∀ x, (f x).d=0) : (rk4 f y dt).d=y.d := by
  unfold rk4 stages shift combine
  simp [h]
  grind
theorem zero_dt_step (f : State K→State K) (y : State K) :
    rk4 f y 0=y := by
  have hz : (0:K)/6=0 := by grind
  unfold rk4
  rw [hz]
  cases y
  simp only [shift,State.mk.injEq]
  grind
section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]
theorem outward_top (top z : K) (hz : 0<z) : ¬top+z≤top := by grind
theorem outward_bottom (z : K) (hz : z<0) : ¬0≤0+z := by grind
theorem inward_top (top z : K) (hz : z≤0) (h : 0≤top+z) :
    0≤top+z ∧ top+z≤top := by grind
theorem inward_bottom (top z : K) (hz : 0≤z) (h : z≤top) :
    0≤0+z ∧ 0+z≤top := by grind
theorem rk4_drag_nonnegative (f : State K→State K) (y : State K) (dt : K)
    (hf : ∀ x, 0≤(f x).d) (hdt : 0≤dt/6) :
    y.d≤(rk4 f y dt).d := by
  let st:=stages f y dt
  have ha : 0≤st.1.d := by unfold st stages; exact hf _
  have hb : 0≤st.2.1.d := by unfold st stages; exact hf _
  have hc : 0≤st.2.2.1.d := by unfold st stages; exact hf _
  have hd : 0≤st.2.2.2.d := by unfold st stages; exact hf _
  have b2 := OrderedRing.mul_nonneg (show 0≤(2:K) by grind) hb
  have c2 := OrderedRing.mul_nonneg (show 0≤(2:K) by grind) hc
  have hs : 0≤(combine st.1 st.2.1 st.2.2.1 st.2.2.2).d := by unfold combine; grind
  have h := OrderedRing.mul_nonneg hdt hs
  change y.d≤y.d+dt/6*(combine st.1 st.2.1 st.2.2.1 st.2.2.2).d
  grind
theorem rk4_gross_nonnegative (f : State K→State K) (y : State K) (dt : K)
    (hf : ∀ x, 0≤(f x).gross) (hdt : 0≤dt/6) :
    y.gross≤(rk4 f y dt).gross := by
  let st:=stages f y dt
  have ha : 0≤st.1.gross := by unfold st stages; exact hf _
  have hb : 0≤st.2.1.gross := by unfold st stages; exact hf _
  have hc : 0≤st.2.2.1.gross := by unfold st stages; exact hf _
  have hd : 0≤st.2.2.2.gross := by unfold st stages; exact hf _
  have b2 := OrderedRing.mul_nonneg (show 0≤(2:K) by grind) hb
  have c2 := OrderedRing.mul_nonneg (show 0≤(2:K) by grind) hc
  have hs : 0≤(combine st.1 st.2.1 st.2.2.1 st.2.2.2).gross := by unfold combine; grind
  have h := OrderedRing.mul_nonneg hdt hs
  change y.gross≤y.gross+dt/6*(combine st.1 st.2.1 st.2.2.1 st.2.2.2).gross
  grind
end Ordered

/-- Structural finite fuel, no unbounded iteration. -/
def steps (f : State K→State K) (dt : K) (y : State K) : Nat→State K
  | 0 => y
  | n+1 => steps f dt (stepDouble f y dt) n
theorem zero_steps (f : State K→State K) (dt : K) (y : State K) : steps f dt y 0=y := rfl
theorem steps_zero_dt (f : State K→State K) (y : State K) (n : Nat) : steps f 0 y n=y := by
  induction n generalizing y with
  | zero => rfl
  | succ n ih =>
    have hz : (0:K)/2=0 := by grind
    simp [steps,ih,stepDouble,hz,zero_dt_step]
end ThermoKit.DynamicParcel
