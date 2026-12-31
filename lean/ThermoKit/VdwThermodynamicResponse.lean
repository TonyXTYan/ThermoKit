import ThermoKit.Core

/-! Exact reduced homogeneous van der Waals thermodynamic algebra.
The chosen caloric/entropy law, differentiability and homogeneous
phase assumptions are phenomenological; no microscopic partition,
empirical water EOS or machine precision certification. -/
open Lean.Grind
namespace ThermoKit.VdwThermodynamicResponse
variable {K : Type} [Field K]
def zeta : K := 8/3
def pressure (t v : K) := 8*t/(3*v-1)-3/v^2
def pT (v : K) := 8/(3*v-1)
def pV (t v : K) := 6/v^3-24*t/(3*v-1)^2
def pVFactored (t v : K) :=
  -6*((v-1)^2*(4*v-1)+4*(t-1)*v^3)/(v^3*(3*v-1)^2)
def entropyV (v : K) := 3/(3*v-1)
def u (t v cv : K) := zeta*cv*t-3/v
def helmholtz (u t s : K) := u-zeta*t*s
def enthalpy (u p v : K) := u+p*v
def gibbs (u t s p v : K) := u-zeta*t*s+p*v
def cp (cv t sv pt pv : K) := cv-t*sv*pt/pv
def kappaT (v pv : K) := -1/(v*pv)
def expansion (v pt pv : K) := -pt/(v*pv)
theorem critical_factor (v : K) :
    (3*v-1)^2-4*v^3= -(v-1)^2*(4*v-1) := by grind
theorem subtract_denominator (a b x y : K) (hx : x≠0) (hy : y≠0) (hxy : x*y≠0) :
    a/x-b/y=(a*y-b*x)/(x*y) := by grind
theorem pv_equal (t v : K) (hv : v^3≠0) (hd : (3*v-1)^2≠0)
    (hden : v^3*(3*v-1)^2≠0) :
    pV t v=pVFactored t v := by
  unfold pV pVFactored
  rw [subtract_denominator 6 (24*t) (v^3) ((3*v-1)^2) hv hd hden]
  have h : 6*(3*v-1)^2-24*t*v^3= -6*((v-1)^2*(4*v-1)+4*(t-1)*v^3) := by grind
  rw [h]
theorem pressure_critical [IsCharP K 0] : pressure (1:K) 1=1 := by unfold pressure; grind
theorem pv_critical [IsCharP K 0] : pV (1:K) 1=0 := by unfold pV; grind
theorem pt_critical [IsCharP K 0] : pT (1:K)=4 := by unfold pT; grind
theorem entropy_maxwell [IsCharP K 0] (v : K) :
    pT v=zeta*entropyV v := by unfold pT zeta entropyV; grind
theorem gibbs_legendre (u t s p v : K) :
    gibbs u t s p v=helmholtz u t s+p*v := by unfold gibbs helmholtz; grind
theorem gibbs_enthalpy (u t s p v : K) :
    gibbs u t s p v=enthalpy u p v-zeta*t*s := by unfold gibbs enthalpy; grind
theorem euler_homogeneous (n u t s p v : K) :
    n*u=zeta*t*(n*s)-p*(n*v)+n*gibbs u t s p v := by unfold gibbs; grind
theorem cp_difference (cv t sv pt pv : K) :
    cp cv t sv pt pv-cv= -t*sv*pt/pv := by unfold cp; grind
theorem cp_response_relation (cv t v sv pt pv : K) (hv : v≠0) :
    cp cv t sv pt pv-cv=t*sv*v*expansion v pt pv := by
  unfold cp expansion; grind
theorem kappa_response (v pt pv : K) : expansion v pt pv=pt*kappaT v pv := by
  unfold expansion kappaT; grind
/-- Implicit stable-branch natural pressure response, condition on the
nonzero local derivative to exclude a spinodal/critical inverse. -/
theorem volume_t_at_pressure (pt pv vt : K) (h : pv≠0) (fixedP : pt+pv*vt=0) :
    vt= -pt/pv := by grind
theorem volume_p_at_temperature (pv vp : K) (h : pv≠0) (diff : pv*vp=1) :
    vp=1/pv := by grind
theorem temperature_s_response (t n cv dt : K) (ht : t≠0) (hn : n≠0) (hc : cv≠0)
    (diff : n*cv*dt/t=1) : dt=t/(n*cv) := by grind
theorem temperature_v_at_entropy (t cv sv dt : K) (ht : t≠0) (hc : cv≠0)
    (diff : cv*dt/t+sv=0) : dt= -t*sv/cv := by grind
theorem entropy_pressure_maxwell [IsCharP K 0] (sv pt pv : K)
    (h : pt=zeta*sv) : -zeta*sv/pv= -pt/pv := by grind
theorem stable_enthalpy_hessian (n t cv sv pt pv : K)
    (hp : pv≠0) (hc : cp cv t sv pt pv≠0) :
    n/pv+n*t*sv*pt/(cp cv t sv pt pv*pv^2)= n*cv/(cp cv t sv pt pv*pv) := by
  unfold cp at *
  grind
/-- Schur complement of the Hessian when replacing V by P=-F_V. -/
def schurXX (fxx fxv fvv : K) := fxx-fxv^2/fvv
def schurXP (fxv fvv : K) := -fxv/fvv
def schurPP (fvv : K) := -1/fvv
theorem schur_xp (fxv fvv vp : K) (h : fvv≠0) (hv : fvv*vp= -1) :
    schurXP fxv fvv=fxv*vp := by unfold schurXP; grind
theorem schur_xx (fxx fxv fvv vx : K) (h : fvv≠0) (hv : fxv+fvv*vx=0) :
    schurXX fxx fxv fvv=fxx+fxv*vx := by unfold schurXX; grind
theorem schur_pp (fvv vp : K) (h : fvv≠0) (hv : fvv*vp= -1) :
    schurPP fvv=vp := by unfold schurPP; grind
/-- Equal-Gibbs conditional coexistence latent heat and Clapeyron relation. -/
theorem latent (ul ur t sl sr p vl vr : K)
    (eq : gibbs ul t sl p vl=gibbs ur t sr p vr) :
    enthalpy ur p vr-enthalpy ul p vl=zeta*t*(sr-sl) := by
  unfold enthalpy gibbs at *; grind
theorem coexistence_area (fL fR p vL vR : K)
    (eq : fL+p*vL=fR+p*vR) :
    fR-fL= -p*(vR-vL) := by grind
theorem clapeyron (sl sr vl vr dt dp : K) (hd : vr-vl≠0) (ht : dt≠0)
    (eq : -zeta*sl*dt+vl*dp= -zeta*sr*dt+vr*dp) :
    dp/dt=zeta*(sr-sl)/(vr-vl) := by grind
theorem critical_clapeyron_limit [IsCharP K 0] :
    zeta*entropyV (1:K)=4 := by unfold zeta entropyV; grind
theorem stable_cp_positive_difference (cv t sv pt pv : Rat)
    (ht : 0<t) (hs : 0<sv) (hp : 0<pt) (hv : pv<0) :
    cv<cp cv t sv pt pv := by
  have hn : 0 < -pv := by grind
  have positive := Rat.mul_pos (Rat.mul_pos (Rat.mul_pos ht hs) hp) (Rat.inv_pos.mpr hn)
  have eq : cp cv t sv pt pv=cv+t*sv*pt*(-pv)⁻¹ := by unfold cp; grind
  rw [eq]
  grind
theorem clapeyron_positive (sL sR vL vR : Rat) (hs : sL<sR) (hv : vL<vR) :
    0<zeta*(sR-sL)/(vR-vL) := by
  unfold zeta
  have h1 : 0<sR-sL := by grind
  have h2 : 0<vR-vL := by grind
  have hz : 0<(8/3:Rat) := by
    rw [Rat.div_def]
    exact Rat.mul_pos (by decide) (Rat.inv_pos.mpr (by decide))
  rw [Rat.div_def]
  exact Rat.mul_pos (Rat.mul_pos hz h1) (Rat.inv_pos.mpr h2)
end ThermoKit.VdwThermodynamicResponse
