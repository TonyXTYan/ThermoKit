import ThermoKit.HardSpherePartition
/-! Exact center crossing, cross-multiplied clearance, isolated specular rim
reflection and stable finite-record retirement. No floating-point, coupled
contacts, general capsule solver or statistical equilibrium proof. -/
open Lean.Grind
namespace ThermoKit.HardSphereEffusion
variable {K : Type} [Field K] [IsCharP K 0]
abbrev V (K : Type) := K × K × K
def crossingTime (wall x vx : K) := (wall-x)/vx
def center (x v t : K) := x+v*t
theorem crossing_plane (wall x vx : K) (h : vx≠0) :
    center x vx (crossingTime wall x vx)=wall := by
  unfold center crossingTime
  grind
def clearance (y edge r side : K) := side*(y-edge)-r
def crossClearance (wall x vx y vy edge r side : K) :=
  vx*clearance y edge r side+(wall-x)*side*vy
theorem crossing_clearance_product (wall x vx y vy edge r side : K) (h : vx≠0) :
    crossClearance wall x vx y vy edge r side =
      vx*clearance (center y vy (crossingTime wall x vx)) edge r side := by
  unfold crossClearance clearance center crossingTime
  grind
def faceTime (wall x vx r : K) := (wall-r-x)/vx
theorem face_plane (wall x vx r : K) (h : vx≠0) :
    center x vx (faceTime wall x vx r)=wall-r := by
  unfold center faceTime
  grind
def crossSection (yl yh zl zh r : K) := (yh-yl-2*r)*(zh-zl-2*r)
theorem area_zero_radius (yl yh zl zh : K) :
    crossSection yl yh zl zh 0=(yh-yl)*(zh-zl) := by
  unfold crossSection
  grind
def reflect (v n : V K) : V K :=
  HardSpheres.sub v (HardSpheres.scale (2*HardSpheres.dot v n) n)
theorem reflect_normal (v n : V K) (hn : HardSpheres.dot n n=1) :
    HardSpheres.dot (reflect v n) n = -HardSpheres.dot v n := by
  unfold reflect HardSpheres.sub HardSpheres.scale HardSpheres.dot at *
  grind
theorem reflect_tangent (v n tang : V K) (ht : HardSpheres.dot n tang=0) :
    HardSpheres.dot (reflect v n) tang=HardSpheres.dot v tang := by
  unfold reflect HardSpheres.sub HardSpheres.scale HardSpheres.dot at *
  grind
theorem reflect_energy (m : K) (v n : V K) (hn : HardSpheres.dot n n=1) :
    HardSpheres.kinetic m (reflect v n)=HardSpheres.kinetic m v := by
  unfold reflect HardSpheres.kinetic HardSpheres.dot HardSpheres.sub HardSpheres.scale at *
  grind
/-- Stable single-pass split, returning survivors and retired records. -/
def retire {A : Type} (escape : A → Bool) : List A → List A × List A
  | [] => ([],[])
  | a::as =>
    let (live,out) := retire escape as
    if escape a then (live,a::out) else (a::live,out)
def ledger {A : Type} (weight : A → Rat) : List A → Rat
  | [] => 0
  | a::as => weight a+ledger weight as
theorem retire_count {A : Type} (escape : A → Bool) (as : List A) :
    (retire escape as).1.length+(retire escape as).2.length=as.length := by
  induction as with
  | nil => rfl
  | cons a as ih =>
    simp only [retire]
    cases h : retire escape as with
    | mk live out =>
      rw [h] at ih
      split <;> simp at * <;> omega
theorem retire_ledger {A : Type} (escape : A → Bool) (weight : A → Rat) (as : List A) :
    ledger weight (retire escape as).1+ledger weight (retire escape as).2=ledger weight as := by
  induction as with
  | nil => simp [retire,ledger] <;> grind
  | cons a as ih =>
    simp only [retire]
    cases h : retire escape as with
    | mk live out =>
      rw [h] at ih
      split <;> simp [ledger] at * <;> grind
theorem retire_survivors {A : Type} (escape : A → Bool) (as : List A) :
    (retire escape as).1=as.filter (fun a=> !escape a) := by
  induction as with
  | nil => rfl
  | cons a as ih =>
    simp only [retire]
    cases h : retire escape as with
    | mk live out =>
      rw [h] at ih
      simp at ih
      cases he : escape a <;> simp [he,ih]
theorem retire_escaped {A : Type} (escape : A → Bool) (as : List A) :
    (retire escape as).2=as.filter escape := by
  induction as with
  | nil => rfl
  | cons a as ih =>
    simp only [retire]
    cases h : retire escape as with
    | mk live out =>
      rw [h] at ih
      simp at ih
      cases he : escape a <;> simp [he,ih]
end ThermoKit.HardSphereEffusion
