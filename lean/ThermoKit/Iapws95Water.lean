import ThermoKit.Core

/-! Exact algebra of the Helmholtz derivative evaluator, density-bracket
algorithm, two-phase Newton Jacobian and Clapeyron identity. Rational jets
model supplied function/derivative values. No empirical or transcendental
floating-point claims. -/
open Lean.Grind
namespace ThermoKit.Iapws95Water

structure Jet where
  f : Rat
  d : Rat
  t : Rat
  dd : Rat
  tt : Rat
  dt : Rat
deriving Repr

def add (u v : Jet) : Jet :=
  ⟨u.f+v.f,u.d+v.d,u.t+v.t,u.dd+v.dd,u.tt+v.tt,u.dt+v.dt⟩

def zero : Jet := ⟨0,0,0,0,0,0⟩

def terms : List Jet → Jet
  | [] => zero
  | u::us => add u (terms us)

def product (u v : Jet) : Jet :=
  ⟨u.f*v.f,u.d*v.f+u.f*v.d,u.t*v.f+u.f*v.t,
  u.dd*v.f+2*u.d*v.d+u.f*v.dd,
  u.tt*v.f+2*u.t*v.t+u.f*v.tt,
  u.dt*v.f+u.d*v.t+u.t*v.d+u.f*v.dt⟩

theorem add_value (u v : Jet) : (add u v).f=u.f+v.f := rfl

theorem sum_derivative (us : List Jet) :
    (terms us).d = (us.map Jet.d).foldr (·+·) 0 := by
  induction us with
  | nil => rfl
  | cons u us ih => simp [terms,add,ih]

theorem sum_second_derivative (us : List Jet) :
    (terms us).dd = (us.map Jet.dd).foldr (·+·) 0 := by
  induction us with
  | nil => rfl
  | cons u us ih => simp [terms,add,ih]

theorem product_comm (u v : Jet) : product u v=product v u := by
  cases u;cases v;simp [product] <;> grind

theorem product_assoc (u v w : Jet) :
    product (product u v) w=product u (product v w) := by
  cases u;cases v;cases w;simp [product] <;> grind

-- Given exact logarithmic derivatives, the runtime term recurrence.
def logJet (value ld lt ldd ltt ldt : Rat) : Jet :=
  ⟨value,value*ld,value*lt,value*(ld*ld+ldd),
    value*(lt*lt+ltt),value*(ld*lt+ldt)⟩

theorem logJet_product (v w a b c d e f g h i j : Rat) :
    product (logJet v a b c d e) (logJet w f g h i j)=
      logJet (v*w) (a+f) (b+g) (c+h) (d+i) (e+j) := by
  simp [product,logJet] <;> grind

def zFactor (delta : Rat) (r : Jet) : Rat := 1+delta*r.d

def stiffness (delta : Rat) (r : Jet) : Rat := 1+2*delta*r.d+delta*delta*r.dd

theorem z_add (delta : Rat) (u v : Jet) :
    zFactor delta (add u v)=zFactor delta u+zFactor delta v-1 := by
  simp [zFactor,add] <;> grind

theorem stiffness_add (delta : Rat) (u v : Jet) :
    stiffness delta (add u v)=stiffness delta u+stiffness delta v-1 := by
  simp [stiffness,add] <;> grind

def pressure (rho rt z : Rat) : Rat := rho*rt*z
def helmholtz (rt phi : Rat) : Rat := rt*phi
def internalEnergy (rt tau pt : Rat) : Rat := rt*tau*pt
def entropy (r tau pt phi : Rat) : Rat := r*(tau*pt-phi)
def gibbs (rt phi z : Rat) : Rat := rt*(phi+z)
def enthalpy (rt tau pt z : Rat) : Rat := rt*(tau*pt+z)

theorem enthalpy_u_pv (rt tau pt z : Rat) :
    enthalpy rt tau pt z=internalEnergy rt tau pt+rt*z := by
  simp [enthalpy,internalEnergy] <;> grind

theorem gibbs_f_pv (rt phi z : Rat) :
    gibbs rt phi z=helmholtz rt phi+rt*z := by
  simp [gibbs,helmholtz] <;> grind

theorem internal_f_ts (r t tau pt phi : Rat) :
    internalEnergy (r*t) tau pt=helmholtz (r*t) phi+t*entropy r tau pt phi := by
  simp [internalEnergy,helmholtz,entropy] <;> grind

theorem enthalpy_g_ts (r t tau pt phi z : Rat) :
    enthalpy (r*t) tau pt z=gibbs (r*t) phi z+t*entropy r tau pt phi := by
  simp [enthalpy,gibbs,entropy] <;> grind

theorem pressure_specific_volume (rho rt z : Rat) (h : rho≠0) :
    pressure rho rt z/rho=rt*z := by
  simp [pressure] <;> grind

-- Numerical root certification is conditional on true sign/bracket evaluations.
def bisect (p : Rat → Rat) (target lo hi : Rat) : Rat × Rat :=
  let mid := (lo+hi)/2
  if p mid ≤ target then (mid,hi) else (lo,mid)

theorem bracket_halves (p : Rat → Rat) (q lo hi : Rat) :
    (bisect p q lo hi).2-(bisect p q lo hi).1=(hi-lo)/2 := by
  by_cases h : p ((lo+hi)/2) ≤ q <;> simp [bisect,h] <;> grind

theorem bracket_preserves_sign (p : Rat → Rat) (q lo hi : Rat)
    (hl : p lo≤q) (hh : q≤p hi) :
    p (bisect p q lo hi).1≤q ∧ q≤p (bisect p q lo hi).2 := by
  by_cases h : p ((lo+hi)/2) ≤ q <;> simp [bisect,h,hl,hh] <;> grind

def refine (p : Rat → Rat) (q lo hi : Rat) : Nat → Rat × Rat
  | 0 => (lo,hi)
  | n+1 =>
    let r := refine p q lo hi n
    bisect p q r.1 r.2

theorem refine_sign (p : Rat → Rat) (q lo hi : Rat) (n : Nat)
    (hl : p lo ≤ q) (hh : q ≤ p hi) :
    p (refine p q lo hi n).1≤q ∧ q≤p (refine p q lo hi n).2 := by
  induction n with
  | zero => exact ⟨hl,hh⟩
  | succ n ih => exact bracket_preserves_sign p q _ _ ih.1 ih.2

-- Reduced pressure p/(rho_c R T) and g/(R T), log density coordinates.
def newtonPair (l v dl dv fp fg : Rat) : Rat × Rat :=
  ((-fp+v*fg)/((l-v)*dl),(-fp+l*fg)/((l-v)*dv))

theorem newton_pressure (l v dl dv fp fg : Rat)
    (h1 : l-v≠0) (h2 : dl≠0) (h3 : dv≠0) :
    l*dl*(newtonPair l v dl dv fp fg).1-v*dv*(newtonPair l v dl dv fp fg).2 = -fp := by
  simp [newtonPair] <;> grind

theorem newton_gibbs (l v dl dv fp fg : Rat)
    (h1 : l-v≠0) (h2 : dl≠0) (h3 : dv≠0) :
    dl*(newtonPair l v dl dv fp fg).1-dv*(newtonPair l v dl dv fp fg).2 = -fg := by
  simp [newtonPair] <;> grind

-- Identity of latent quantities under equality of Gibbs on both phases.
theorem latent_at_equal_g (hl hv sl sv t gl gv : Rat)
    (h1 : hl=gl+t*sl) (h2 : hv=gv+t*sv) (hg : gl=gv) :
    hv-hl=t*(sv-sl) := by grind

def clapeyron (sl sv vl vv : Rat) : Rat := (sv-sl)/(vv-vl)

theorem clapeyron_from_dg (sl sv vl vv slope : Rat)
    (h : -sl+vl*slope = -sv+vv*slope) (hd : vv-vl≠0) :
    slope=clapeyron sl sv vl vv := by
  simp [clapeyron] <;> grind

theorem clapeyron_latent (sl sv vl vv t latent : Rat)
    (h : latent=t*(sv-sl)) (ht : t≠0) (hd : vv-vl≠0) :
    clapeyron sl sv vl vv=latent/(t*(vv-vl)) := by
  simp [clapeyron] <;> grind

end ThermoKit.Iapws95Water
