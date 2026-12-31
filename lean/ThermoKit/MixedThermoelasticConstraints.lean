import ThermoKit.ThermalExpansion

/-! Exact diagonal homogeneous small-strain elastic reference under the
stated constitutive hypotheses; conditional on thermal eigenstrains supplied
by the expansion law. No floating point, material failure, or structural theorem. -/
open Lean.Grind
namespace ThermoKit.MixedThermoelasticConstraints
variable {K : Type} [Field K]

def den (nu f : K) := 1+(f-2)*nu
def freeMechanical (nu f s : K) := -nu*s/den nu f
def locked (x : Option K) (thermal : K) : K := match x with
  | none => 0
  | some imposed => imposed-thermal
def freeCount (x : Option K) : K := match x with
  | none => 1
  | some _ => 0
def axis (nu f s thermal : K) (x : Option K) : K := match x with
  | none => freeMechanical nu f s
  | some imposed => imposed-thermal
def solve (nu a b c : K) (x y z : Option K) : K × K × K :=
  let f := freeCount x+freeCount y+freeCount z
  let s := locked x a+locked y b+locked z c
  (axis nu f s a x, axis nu f s b y, axis nu f s c z)
def stress (g bulk a b c : K) : K :=
  2*g*(a-(a+b+c)/3)+bulk*(a+b+c)
def energy (g bulk a b c : K) : K :=
  g*((a-b)^2+(a-c)^2+(b-c)^2)/3 + bulk*(a+b+c)^2/2

theorem axis_locked (nu f s thermal v : K) :
    axis nu f s thermal (some v) = v-thermal := rfl
theorem axis_free (nu f s thermal : K) :
    axis nu f s thermal none = freeMechanical nu f s := rfl
theorem solve_free_free_free (nu a b c : K) :
    solve nu a b c none none none = (0,0,0) := by
  simp [solve, axis, locked, freeCount, freeMechanical, den] <;> grind
theorem axis_decompose (nu f s thermal : K) (x : Option K) :
    axis nu f s thermal x = locked x thermal + freeCount x*freeMechanical nu f s := by
  cases x <;> simp [axis, locked, freeCount] <;> grind
theorem trace_solve (nu a b c : K) (x y z : Option K) :
    let f := freeCount x+freeCount y+freeCount z
    let s := locked x a+locked y b+locked z c
    let r := solve nu a b c x y z
    r.1+r.2.1+r.2.2 = s+f*freeMechanical nu f s := by
  dsimp [solve]
  rw [axis_decompose,axis_decompose,axis_decompose]
  grind
theorem trace_eliminate (nu f s : K) (h : den nu f ≠ 0) :
    s+f*freeMechanical nu f s = s*(1-2*nu)/den nu f := by
  unfold freeMechanical den at *
  grind
theorem free_normal_traction (nu f s : K) :
    freeMechanical nu f s + nu*s/den nu f = 0 := by
  unfold freeMechanical
  grind
theorem uniaxial_free (nu s : K) : freeMechanical nu 2 s = -nu*s := by
  unfold freeMechanical den
  grind
theorem plane_stress_free (nu s : K) :
    freeMechanical nu 1 s = -nu*s/(1-nu) := by
  unfold freeMechanical den
  grind
theorem uniaxial_stress (young g nu e : K)
    (moduli : 2*g*(1+nu)=young) : 2*g*(e+nu*e)=young*e := by grind
theorem hydrostatic_clamp [IsCharP K 0] (g bulk e : K) :
    stress g bulk e e e=3*bulk*e := by unfold stress; grind
theorem pressure_trace [IsCharP K 0] (g bulk a b c : K) :
    stress g bulk a b c+stress g bulk b a c+stress g bulk c a b = 3*bulk*(a+b+c) := by
  unfold stress; grind
theorem pair_decomposition [IsCharP K 0] (a b c : K) :
    let m := (a+b+c)/3
    (a-m)^2+(b-m)^2+(c-m)^2=((a-b)^2+(a-c)^2+(b-c)^2)/3 := by
  dsimp; grind
theorem energy_stress_work [IsCharP K 0] (g bulk a b c : K) :
    energy g bulk a b c=(a*stress g bulk a b c+b*stress g bulk b a c+c*stress g bulk c a b)/2 := by
  unfold energy stress; grind
theorem energy_permute [IsCharP K 0] (g bulk a b c : K) :
    energy g bulk a b c=energy g bulk c a b := by unfold energy; grind
theorem energy_zero [IsCharP K 0] (g bulk : K) : energy g bulk 0 0 0=0 := by
  unfold energy; grind
theorem quadratic_increment [IsCharP K 0] (g bulk a b c x y z : K) :
    energy g bulk (a+x) (b+y) (c+z) =
      energy g bulk a b c + x*stress g bulk a b c + y*stress g bulk b a c + z*stress g bulk c a b +
      energy g bulk x y z := by unfold energy stress; grind
theorem stationary_increment [IsCharP K 0] (g bulk a b c x y z : K)
    (hx : x*stress g bulk a b c=0) (hy : y*stress g bulk b a c=0) (hz : z*stress g bulk c a b=0) :
    energy g bulk (a+x) (b+y) (c+z) = energy g bulk a b c + energy g bulk x y z := by
  rw [quadratic_increment,hx,hy,hz]; grind
theorem actual_free_traction [IsCharP K 0] (g bulk nu f s a b c : K)
    (hd : den nu f ≠ 0)
    (moduli : 3*bulk*(1-2*nu)=2*g*(1+nu))
    (ha : a=freeMechanical nu f s) (ht : a+b+c=s*(1-2*nu)/den nu f) :
    stress g bulk a b c=0 := by
  unfold stress freeMechanical at *
  grind
theorem denominator_positive (nu f : Rat) (hlo : -4/5 ≤ nu) (hhi : nu ≤ 49/100)
    (hf : f=0 ∨ f=1 ∨ f=2 ∨ f=3) : 0 < den nu f := by
  rcases hf with h|h|h|h <;> subst f <;> unfold den <;> grind
theorem square_nonnegative (x : Rat) : 0 ≤ x^2 := by
  rcases Rat.nonneg_total x with h|h
  · exact Rat.pow_nonneg h
  · have eq : (-x)^2=x^2 := by grind
    rw [← eq]
    exact Rat.pow_nonneg h
theorem nonnegative_energy (g bulk a b c : Rat) (hg : 0≤g) (hb : 0≤bulk) :
    0≤energy g bulk a b c := by
  unfold energy
  rw [Rat.div_def,Rat.div_def]
  exact Rat.add_nonneg
    (Rat.mul_nonneg (Rat.mul_nonneg hg (Rat.add_nonneg (Rat.add_nonneg (square_nonnegative (a-b)) (square_nonnegative (a-c))) (square_nonnegative (b-c)))) (Rat.le_of_lt (Rat.inv_pos.mpr (by decide))))
    (Rat.mul_nonneg (Rat.mul_nonneg hb (square_nonnegative (a+b+c))) (Rat.le_of_lt (Rat.inv_pos.mpr (by decide))))
theorem stationary_minimizer (g bulk a b c x y z : Rat)
    (hg : 0≤g) (hb : 0≤bulk)
    (hx : x*stress g bulk a b c=0) (hy : y*stress g bulk b a c=0) (hz : z*stress g bulk c a b=0) :
    energy g bulk a b c ≤ energy g bulk (a+x) (b+y) (c+z) := by
  rw [stationary_increment g bulk a b c x y z hx hy hz]
  have h := nonnegative_energy g bulk x y z hg hb
  grind
end ThermoKit.MixedThermoelasticConstraints
