import ThermoKit.Molecular
/-! Exact three-dimensional isolated-contact algebra and finite record
selection. No IEEE-754, coupled-contact, or equilibrium/mixing theorem. -/
open Lean.Grind
namespace ThermoKit.HardSpheres
variable {K : Type} [Field K] [IsCharP K 0]
abbrev V (K : Type) := K × K × K
def dot (a b : V K) : K := a.1*b.1+a.2.1*b.2.1+a.2.2*b.2.2
def add (a b : V K) : V K := (a.1+b.1,a.2.1+b.2.1,a.2.2+b.2.2)
def sub (a b : V K) : V K := (a.1-b.1,a.2.1-b.2.1,a.2.2-b.2.2)
def scale (c : K) (a : V K) : V K := (c*a.1,c*a.2.1,c*a.2.2)
def collide (ma mb : K) (u v n : V K) : V K × V K :=
  let j := Molecular.impulse ma mb (dot (sub u v) n)
  (add u (scale (j/ma) n),sub v (scale (j/mb) n))
def kinetic (m : K) (u : V K) : K := m * dot u u / 2
theorem momentum (ma mb : K) (u v n : V K) (ha : ma ≠ 0) (hb : mb ≠ 0) :
    let (a,b) := collide ma mb u v n
    add (scale ma a) (scale mb b) = add (scale ma u) (scale mb v) := by
  simp only [collide, add, sub, scale]
  apply Prod.ext
  · grind
  · apply Prod.ext <;> grind
theorem normal_reversal (ma mb : K) (u v n : V K)
    (ha : ma ≠ 0) (hb : mb ≠ 0) (hs : ma+mb ≠ 0) (hn : dot n n = 1) :
    let (a,b) := collide ma mb u v n
    dot (sub a b) n = -dot (sub u v) n := by
  have hi := Molecular.impulse_identity ma mb (dot (sub u v) n)
    (Molecular.inverseMass_nonzero ma mb ha hb hs)
  dsimp [collide, dot, sub, add, scale] at *
  grind
theorem tangent_preserved (ma mb : K) (u v n t : V K) (hn : dot n t = 0) :
    let (a,b) := collide ma mb u v n
    dot a t = dot u t ∧ dot b t = dot v t := by
  dsimp [collide,dot,sub,add,scale] at *
  grind
theorem energy (ma mb : K) (u v n : V K)
    (ha : ma ≠ 0) (hb : mb ≠ 0) (hs : ma+mb ≠ 0) (hn : dot n n = 1) :
    let (a,b) := collide ma mb u v n
    kinetic ma a + kinetic mb b = kinetic ma u + kinetic mb v := by
  let j := Molecular.impulse ma mb (dot (sub u v) n)
  have hj := Molecular.impulse_identity ma mb (dot (sub u v) n)
    (Molecular.inverseMass_nonzero ma mb ha hb hs)
  have hj2 : j*j*(1/ma+1/mb) = -2*j*dot (sub u v) n := by
    dsimp [j]
    grind
  change kinetic ma (add u (scale (j/ma) n)) + kinetic mb (sub v (scale (j/mb) n)) = _
  unfold kinetic dot add scale sub at *
  grind
def squaredDistance (x v : V K) (t : K) : K := dot (add x (scale t v)) (add x (scale t v))
theorem swept_quadratic (x v : V K) (t : K) :
    squaredDistance x v t = dot x x + 2*t*dot x v + t*t*dot v v := by
  unfold squaredDistance dot add scale
  grind
def wallGap (first width speed elapsed hits : K) : K :=
  first + hits*width - speed*elapsed
theorem wall_gap_successor (first width speed elapsed : K) (hits : K) :
    wallGap first width speed elapsed (hits+1) = wallGap first width speed elapsed hits + width := by
  unfold wallGap
  grind
def reflectX (v : V K) : V K := (-v.1,v.2)
theorem reflect_energy (m : K) (v : V K) : kinetic m (reflectX v) = kinetic m v := by
  unfold kinetic reflectX dot
  grind
theorem reflect_momentum (m : K) (v : V K) :
    sub (scale m (reflectX v)) (scale m v) = (-2*m*v.1,0,0) := by
  unfold sub scale reflectX
  apply Prod.ext
  · grind
  · apply Prod.ext <;> grind
structure Flight where
  length : Nat
  completed : Bool
def completedLength : List Flight → Nat
  | [] => 0
  | f::fs => (if f.completed then f.length else 0) + completedLength fs
def completedCount : List Flight → Nat
  | [] => 0
  | f::fs => (if f.completed then 1 else 0) + completedCount fs
theorem censored_length (f : Flight) (fs : List Flight) (h : f.completed = false) :
    completedLength (f::fs) = completedLength fs := by simp [completedLength,h]
theorem censored_count (f : Flight) (fs : List Flight) (h : f.completed = false) :
    completedCount (f::fs) = completedCount fs := by simp [completedCount,h]
theorem completed_count_le (fs : List Flight) : completedCount fs ≤ fs.length := by
  induction fs with
  | nil => simp [completedCount]
  | cons f fs ih =>
    simp [completedCount]
    split <;> omega
theorem count_append (a b : List Flight) :
    completedCount (a++b) = completedCount a + completedCount b := by
  induction a with
  | nil => simp [completedCount]
  | cons f fs ih =>
    simp only [List.cons_append,completedCount,ih]
    omega
theorem length_append (a b : List Flight) :
    completedLength (a++b) = completedLength a + completedLength b := by
  induction a with
  | nil => simp [completedLength]
  | cons f fs ih =>
    simp only [List.cons_append,completedLength,ih]
    omega
end ThermoKit.HardSpheres
