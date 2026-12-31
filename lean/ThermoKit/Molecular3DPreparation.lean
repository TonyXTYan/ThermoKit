import ThermoKit.MolecularThermalWall
open Lean.Grind
namespace ThermoKit.Molecular3DPreparation

/-- Exact 32-bit xorshift recurrence actually reused by the native sampler.
No assertion of independent randomness. -/
def seedStep (s : BitVec 32) : BitVec 32 :=
  let a:=s ^^^ (s <<< 13)
  let b:=a ^^^ (a >>> 17)
  b ^^^ (b <<< 5)

/-- A positive logical shift repeated 32 times is zero. Thus x xor
shift(x) cannot be zero unless x is zero. Kernel proof, no native decision axiom. -/
theorem left_fixed_zero (x : BitVec 32) (n : Nat) (hn : 0<n)
    (h : x=x <<< n) : x=0 := by
  have H : ∀ k : Nat, x=x <<< (k*n) := by
    intro k
    induction k with
    | zero => simp [BitVec.shiftLeft_zero]
    | succ k ih =>
      calc
        x = x <<< n := h
        _ = (x <<< (k*n)) <<< n := congrArg (fun v : BitVec 32 => v <<< n) ih
        _ = x <<< ((k+1)*n) := by rw [← BitVec.shiftLeft_add,Nat.succ_mul]
  have b : 32≤32*n := by simpa using Nat.mul_le_mul_left 32 (show 1≤n by omega)
  exact (H 32).trans (BitVec.shiftLeft_eq_zero b)

theorem right_fixed_zero (x : BitVec 32) (n : Nat) (hn : 0<n)
    (h : x=x >>> n) : x=0 := by
  have H : ∀ k : Nat, x=x >>> (k*n) := by
    intro k
    induction k with
    | zero => simp [BitVec.ushiftRight_zero]
    | succ k ih =>
      calc
        x = x >>> n := h
        _ = (x >>> (k*n)) >>> n := congrArg (fun v : BitVec 32 => v >>> n) ih
        _ = x >>> ((k+1)*n) := by rw [← BitVec.shiftRight_add,Nat.succ_mul]
  have b : 32≤32*n := by simpa using Nat.mul_le_mul_left 32 (show 1≤n by omega)
  exact (H 32).trans (BitVec.ushiftRight_eq_zero b)

theorem left_xor_nonzero (x : BitVec 32) (n : Nat) (hn : 0<n)
    (h : x≠0) : x ^^^ (x <<< n)≠0 := by
  intro hz
  exact h (left_fixed_zero x n hn (BitVec.xor_eq_zero_iff.mp hz))

theorem right_xor_nonzero (x : BitVec 32) (n : Nat) (hn : 0<n)
    (h : x≠0) : x ^^^ (x >>> n)≠0 := by
  intro hz
  exact h (right_fixed_zero x n hn (BitVec.xor_eq_zero_iff.mp hz))

theorem seed_nonzero (s : BitVec 32) (h : s≠0) : seedStep s≠0 := by
  unfold seedStep
  exact left_xor_nonzero _ 5 (by decide)
    (right_xor_nonzero _ 17 (by decide) (left_xor_nonzero _ 13 (by decide) h))

def block (s : BitVec 32) : List (BitVec 32) × BitVec 32 :=
  let a:=seedStep s
  let b:=seedStep a
  let c:=seedStep b
  let d:=seedStep c
  ([a,b,c,d],d)

theorem block_length (s : BitVec 32) : (block s).1.length=4 := by rfl
theorem block_nonzero (s : BitVec 32) (h : s≠0) : (block s).2≠0 := by
  exact seed_nonzero _ (seed_nonzero _ (seed_nonzero _ (seed_nonzero _ h)))

def advanceBlocks (s : BitVec 32) : Nat → BitVec 32
  | 0 => s
  | n+1 => (block (advanceBlocks s n)).2

theorem advance_nonzero (s : BitVec 32) (h : s≠0) (n : Nat) :
    advanceBlocks s n≠0 := by
  induction n with
  | zero => exact h
  | succ n ih => exact block_nonzero _ ih

#eval (block 1).1.map BitVec.toNat

/-- Exact rational candidate margin checker, with same squared-distance
comparison as the native stored-coordinate expansion. -/
structure Ball where
  x : Rat
  y : Rat
  z : Rat
  r : Rat
  deriving DecidableEq, Repr

def distance2 (a b : Ball) : Rat :=
  (a.x-b.x)^2+(a.y-b.y)^2+(a.z-b.z)^2

def separated (a b : Ball) (margin : Rat) : Bool :=
  decide (distance2 a b>(a.r+b.r+margin)^2)

def clearAll (a : Ball) (placed : List Ball) (margin : Rat) : Bool :=
  placed.all (fun b=>separated a b margin)

theorem clearAll_sound (a : Ball) (placed : List Ball) (m : Rat)
    (h : clearAll a placed m=true) :
    ∀ b ∈ placed, distance2 a b>(a.r+b.r+m)^2 := by
  induction placed with
  | nil => simp
  | cons b rest ih =>
    simp [clearAll,List.all,separated] at h
    intro c hc
    rcases List.mem_cons.mp hc with hc|hc
    · subst c; exact h.1
    · exact h.2 c hc

theorem margin_implies_no_overlap (a b : Ball) (m : Rat)
    (ha : 0≤a.r) (hb : 0≤b.r) (hm : 0≤m)
    (h : separated a b m=true) : (a.r+b.r)^2<distance2 a b := by
  have h0 : 0≤2*(a.r+b.r)+m := by grind
  have h1 := OrderedRing.mul_nonneg hm h0
  have h2 : (a.r+b.r)^2≤(a.r+b.r+m)^2 := by grind
  simp [separated] at h
  grind

/-- Atomic first accepted candidate with explicit finite attempt budget.
The caller supplies candidate list; no claim of optimal packing. -/
def firstFit (placed : List Ball) (m : Rat) : List Ball → Nat → Option Ball
  | [],_ => none
  | _,0 => none
  | a::rest,n+1 => if clearAll a placed m then some a else firstFit placed m rest n

theorem firstFit_sound (placed : List Ball) (m : Rat) (candidates : List Ball)
    (fuel : Nat) (a : Ball) (h : firstFit placed m candidates fuel=some a) :
    a∈candidates ∧ ∀ b∈placed,distance2 a b>(a.r+b.r+m)^2 := by
  induction fuel generalizing candidates with
  | zero => cases candidates <;> simp [firstFit] at h
  | succ n ih =>
    cases candidates with
    | nil => simp [firstFit] at h
    | cons b rest =>
      simp only [firstFit] at h
      split at h
      · rename_i hb
        have hba : b=a := by simpa using h
        subst a
        exact ⟨by simp,clearAll_sound b placed m hb⟩
      · have hr := ih rest h
        exact ⟨by simp [hr.1],hr.2⟩

theorem firstFit_zero (placed : List Ball) (m : Rat) (candidates : List Ball) :
    firstFit placed m candidates 0=none := by cases candidates <;> rfl

theorem firstFit_accepts_head (placed : List Ball) (m : Rat) (a : Ball)
    (rest : List Ball) (fuel : Nat) (h : clearAll a placed m=true) :
    firstFit placed m (a::rest) (fuel+1)=some a := by simp [firstFit,h]

section Field
variable {K : Type} [Field K]
/-- One Cartesian component of exact mass-weighted centering. -/
def totalMass (ps : List (K × K)) : K :=
  match ps with
  | [] => 0
  | (m,_)::rest => m+totalMass rest

def totalMomentum (ps : List (K × K)) : K :=
  match ps with
  | [] => 0
  | (m,v)::rest => m*v+totalMomentum rest

def energy2 (ps : List (K × K)) : K :=
  match ps with
  | [] => 0
  | (m,v)::rest => m*v*v+energy2 rest

def subtractCenter (ps : List (K × K)) (w : K) : List (K × K) :=
  ps.map (fun p=>(p.1,p.2-w))

theorem center_mass (ps : List (K × K)) (w : K) :
    totalMass (subtractCenter ps w)=totalMass ps := by
  induction ps with
  | nil => rfl
  | cons p rest ih => rcases p with ⟨m,v⟩; simp only [subtractCenter,List.map_cons,totalMass] at *; grind

theorem center_momentum (ps : List (K × K)) (w : K) :
    totalMomentum (subtractCenter ps w)=totalMomentum ps-totalMass ps*w := by
  induction ps with
  | nil => simp [subtractCenter,totalMomentum,totalMass] <;> grind
  | cons p rest ih => rcases p with ⟨m,v⟩; simp only [subtractCenter,List.map_cons,totalMomentum,totalMass] at *; grind

theorem center_zero (ps : List (K × K)) (h : totalMass ps≠0) :
    totalMomentum (subtractCenter ps (totalMomentum ps/totalMass ps))=0 := by
  rw [center_momentum]
  grind

theorem center_energy (ps : List (K × K)) (w : K) :
    energy2 (subtractCenter ps w)=energy2 ps-2*w*totalMomentum ps+w*w*totalMass ps := by
  induction ps with
  | nil => simp [subtractCenter,energy2,totalMomentum,totalMass] <;> grind
  | cons p rest ih =>
    rcases p with ⟨m,v⟩
    simp only [subtractCenter,List.map_cons,energy2,totalMomentum,totalMass] at *
    grind

theorem drift_energy (ps : List (K × K)) (h : totalMass ps≠0) :
    energy2 ps-energy2 (subtractCenter ps (totalMomentum ps/totalMass ps)) =
      (totalMomentum ps/totalMass ps)^2*totalMass ps := by
  rw [center_energy]
  grind

section Ordered
variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]
theorem accessible_center (lo hi u : K) (h : lo<hi) (h1 : 0<u) (h2 : u<1) :
    lo<lo+(hi-lo)*u ∧ lo+(hi-lo)*u<hi := by
  have d : 0<hi-lo := by grind
  have d2 : 0<1-u := by grind
  have p := OrderedRing.mul_pos d h1
  have q := OrderedRing.mul_pos d d2
  grind
end Ordered
end Field
end ThermoKit.Molecular3DPreparation
