import ThermoKit.Core

/-!
# Statistical mechanics

These are exact algebraic consequences of the models. Exponential weights,
logarithms, fluctuation laws and ensembles enter as stated hypotheses.
No approximation of a real-valued transcendental function is required.
-/

open Lean.Grind
attribute [local instance] Semiring.natCast
namespace ThermoKit
variable {K : Type} [Field K]

namespace Entropy

/-- For an Einstein solid assume the stars-and-bars recurrence for the
counts Ω(q) = w and Ω(q+1) = next. The argument of log1p in the forward
entropy difference is the fractional change in multiplicity. -/
theorem forward_difference (n q w next : K) (count : w ≠ 0) (step : q+1 ≠ 0)
    (recurrence : (q+1)*next = (n+q)*w) :
    next/w - 1 = (n-1)/(q+1) := by grind

/-- Transfer one quantum from B to A. Under the two count recurrences,
the change in joint multiplicity factors through b−a−1. For positive
counts and n > 1 the more even split wins, with a tie at b = a+1. -/
theorem neighbouring_splits (n a b wa wb va vb : K)
    (gain : (a+1)*va = (n+a)*wa) (loss : (n+b-1)*vb = b*wb) :
    (a+1)*(n+b-1)*(va*vb-wa*wb) = (n-1)*(b-a-1)*wa*wb := by
  rw [show (a+1)*(n+b-1)*(va*vb-wa*wb) =
    ((a+1)*va)*((n+b-1)*vb) - (a+1)*(n+b-1)*wa*wb by grind, gain, loss]
  grind

end Entropy

namespace Mixing

/-- Different species expand independently into the whole box. Their
per-particle log volume gains are −lx and −ly, where x and 1−x are the
starting volume fractions at the same density. Entropy is in units kB. -/
theorem separate_species (n x lx ly : K) :
    n*x*(-lx) + n*(1-x)*(-ly) = -n*(x*lx + (1-x)*ly) := by grind

/-- Without species labels, initial and final entropy per particle s is
unchanged at fixed density and temperature. The partition contributes
zero thermodynamic mixing entropy. -/
theorem identical_gas (n x s : K) :
    n*s - (n*x*s+n*(1-x)*s) = 0 := by grind

end Mixing

namespace Boltzmann

/-- Normalising a singlet ground level, a g-fold first excitation and
four more singlets with successive Boltzmann factor z. -/
theorem normalisation (g z : K) (partition : 1+g*z+z^2+z^3+z^4+z^5 ≠ 0) :
    let Z := 1+g*z+z^2+z^3+z^4+z^5
    1/Z+g*z/Z+z^2/Z+z^3/Z+z^4/Z+z^5/Z = 1 := by
  dsimp
  grind

/-- Adding a level of probability p and energy e to a normalised group
with mean m and variance v. The group retains relative weights, with
total probability 1−p. This is the variance entering heat capacity. -/
theorem mixture_variance (m v p e : K) :
    let u := (1-p)*m+p*e
    (1-p)*(v+(m-u)^2) + p*(e-u)^2 = (1-p)*v + p*(1-p)*(m-e)^2 := by
  dsimp
  grind

end Boltzmann

namespace Brownian

/-- Two observed axes. Each coordinate increment has second moment 2D dt
and zero cross moment with the previous position. Expanding the square
then increases the mean squared displacement by 4D dt. -/
theorem projected_step (xx yy xdx ydy dxx dyy D dt : K)
    (xmean : xdx = 0) (ymean : ydy = 0)
    (xvar : dxx = 2*D*dt) (yvar : dyy = 2*D*dt) :
    (xx + 2*xdx + dxx) + (yy + 2*ydy + dyy) = xx + yy + 4*D*dt := by grind

/-- For fixed bath temperature and viscosity, rescaling tracer radius
and observation time by the same factor preserves the predicted spread.
The coefficient c = kB T / (6 π η) is held fixed. -/
theorem stokes_scaling (c radius t f : K) (size : radius ≠ 0) (factor : f ≠ 0) :
    4*(c/(f*radius))*(f*t) = 4*(c/radius)*t := by grind

/-- From release at the origin, iterate the two coordinate moment laws
on a fixed grid of time intervals dt. The projected mean square displacement
depends only on elapsed time, even if earlier samples have been discarded. -/
theorem accumulated_spread (D dt : K) (xx yy xdx ydy dxx dyy : Nat → K)
    (origin : xx 0 + yy 0 = 0)
    (xstep : ∀ n, xx (n+1) = xx n + 2*xdx n + dxx n)
    (ystep : ∀ n, yy (n+1) = yy n + 2*ydy n + dyy n)
    (cross : ∀ n, xdx n = 0 ∧ ydy n = 0)
    (noise : ∀ n, dxx n = 2*D*dt ∧ dyy n = 2*D*dt) (n : Nat) :
    xx n + yy n = 4*D*((n : K)*dt) := by
  induction n with
  | zero => rw [origin, Semiring.natCast_zero]; grind
  | succ n ih =>
    rw [xstep, ystep, projected_step _ _ _ _ _ _ D dt (cross n).1 (cross n).2
      (noise n).1 (noise n).2, ih, Semiring.natCast_succ]
    grind

end Brownian

namespace Ising

/-- Only incident bonds and the field term contribute to a spin flip.
Here q is the sum of the four neighbouring spins and J = 1. -/
theorem single_flip (rest q s h : K) :
    (rest-(-s)*q-h*(-s)) - (rest-s*q-h*s) = 2*s*(q+h) := by grind

/-- Symmetric proposals and Metropolis acceptance balance both directions.
The weights a,b need not be normalised. The branch hypothesis states
which transition lowers the energy and hence has unit acceptance. -/
theorem detailed_balance (a b proposal fwd rev : K) (ha : a ≠ 0) (hb : b ≠ 0)
    (rules : (fwd = b/a ∧ rev = 1) ∨ (fwd = 1 ∧ rev = a/b)) :
    a*proposal*fwd = b*proposal*rev := by grind

end Ising

namespace Quantum

/-- A single orbital with z = exp((μ−E)/kBT) and 0 < z < 1. The Bose and
Fermi mean occupations differ from the classical one by quadratic terms. -/
theorem classical_corrections (z : K) (boson : 1-z ≠ 0) (fermion : 1+z ≠ 0) :
    z/(1-z)-z = z^2/(1-z) ∧ z-z/(1+z) = z^2/(1+z) := by grind

/-- Let below n be the probability of occupation strictly below n.
Starting from zero, add the probability (1−z)zⁿ at each n. The tail
used to draw a Bose occupation is exactly the complement at any cut-off. -/
theorem bose_tail (z : K) (below : Nat → K) (empty : below 0 = 0)
    (step : ∀ m, below (m+1) = below m + (1-z)*z^m) (n : Nat) :
    below n + z^n = 1 := by
  induction n with
  | zero => rw [empty]; grind
  | succ n ih =>
    rw [step, show z^(n+1) = z^n*z from Semiring.pow_succ z n]
    grind

/-- With Bose mean m = z/(1−z), the first moment below n omits the
geometric tail contribution zⁿ(n+m), for every cut-off n. -/
theorem bose_partial_mean (z : K) (weight : 1-z ≠ 0)
    (first : Nat → K) (empty : first 0 = 0)
    (step : ∀ n, first (n+1) = first n + (n : K)*(1-z)*z^n) (n : Nat) :
    first n + z^n*((n : K)+z/(1-z)) = z/(1-z) := by
  induction n with
  | zero => rw [empty]; grind
  | succ n ih =>
    rw [step, Semiring.natCast_succ, Semiring.pow_succ]
    grind

end Quantum

namespace Radiation

/-- In wavelength units let A = 2hc²/λ⁵, x = hc/(λkBT), z = exp(−x).
The stable occupation factor and the Rayleigh–Jeans radiance A/x then
recover the Planck radiance A/(exp(x)−1). -/
theorem spectral_factor (A x z : K) (gap : x ≠ 0) (weight : z ≠ 0) (limitZ : 1-z ≠ 0) :
    A/x*(x*z/(1-z)) = A/(1/z-1) := by
  have diff : 1/z-1 ≠ 0 := by grind
  grind

/-- At fixed dimensionless wavelength, scaling T by f divides the peak
wavelength by f and multiplies integrated exitance by f⁴. -/
theorem thermal_scaling (b σ T f : K) (hot : T ≠ 0) (scale : f ≠ 0) :
    b/(f*T) = (b/T)/f ∧ σ*(f*T)^4 = f^4*(σ*T^4) := by grind

end Radiation

namespace Phases

/-- The reduced van der Waals equation has a triple root at v = 1 on
the critical isotherm p = 1. The identity is given after clearing
denominators. -/
theorem critical_isotherm (v : K) :
    8*v^2 - 3*(3*v-1) - (3*v-1)*v^2 = -3*(v-1)^3 := by grind

/-- At fixed T take the integral of pressure to be the drop in molar
Helmholtz energy. Maxwell equal areas then mean exactly equal Gibbs
energies of the liquid and vapour at the common pressure p. -/
theorem maxwell (fl fg vl vg p area : K) (isotherm : area = fl-fg) :
    area - p*(vg-vl) = 0 ↔ fl+p*vl = fg+p*vg := by grind

/-- In reduced units write x = 3vₗ−1 and y = 3vᵥ−1. The coexistence
parametrisation uses xy = r² and x+y = 2r cosh u. Its temperature and
pressure satisfy the van der Waals equation at both endpoints. -/
theorem coexistence_pressures (x y t p D : K)
    (left : x ≠ 0) (right : y ≠ 0)
    (den : D ≠ 0) (volumes : D = (1+x)^2*(1+y)^2)
    (temp : 8*t*D = 27*x*y*(2+x+y))
    (sat : p*D = 27*(x*y-1)) :
    8*t/x-27/(1+x)^2 = p ∧ 8*t/y-27/(1+y)^2 = p := by
  have cancel (a b : K) (ha : a ≠ 0) (eq : 8*t*D = a*(b*D+p*D)) : 8*t/a-b = p := by
    clear volumes temp sat left right
    grind
  have vl : (1+x)^2 ≠ 0 := by grind
  have vg : (1+y)^2 ≠ 0 := by grind
  have a : 8*t*D = x*(27*(1+y)^2+p*D) := by rw [temp,sat]; grind
  have b : 8*t*D = y*(27*(1+x)^2+p*D) := by rw [temp,sat]; grind
  have u : 27/(1+x)^2*D = 27*(1+y)^2 := by
    rw [volumes, ← Semiring.mul_assoc, Field.div_mul_cancel vl]
  have v : 27/(1+y)^2*D = 27*(1+x)^2 := by
    rw [volumes, CommSemiring.mul_comm ((1+x)^2), ← Semiring.mul_assoc, Field.div_mul_cancel vg]
  rw [← u] at a
  rw [← v] at b
  exact ⟨cancel x _ left a, cancel y _ right b⟩

/-- A two-phase mixture has reduced molar volume v between the saturated
liquid and vapour values l and g. The vapour mole fraction x reconstructs
v. The second identity gives the excess of volume fraction over x. -/
theorem lever_rule (l g v : K) (distinct : g-l ≠ 0) (volume : v ≠ 0) :
    let x := (v-l)/(g-l)
    (1-x)*l+x*g = v ∧ x*g/v-x = x*(1-x)*(g-l)/v := by
  intro x
  have balance : (1-x)*l+x*g = v := by grind
  grind

end Phases

namespace Lattice

/-- Each endpoint contributes a quarter of its chemical term to a bond.
With spins 2n−1, the grand energy of the bond in units J = ε/4 equals
the Ising energy at h/J = 2(μ+2) up to a constant. Here μ is in ε units. -/
theorem ising_bond [IsCharP K 0] (a b μ : K) :
    let s := 2*a-1
    let t := 2*b-1
    let field := 2*(μ+2)
    4*(-a*b-μ*(a+b)/4) = -s*t-field*(s+t)/4-(1+μ) := by
  dsimp
  grind

/-- A periodic square lattice of L sites has 2L bonds. With N particles and B occupied
bonds, the number of empty bonds is 2L−4N+B by inclusion and exclusion.
Swapping particles and holes and reflecting μ about −2 shifts every grand
energy by the same amount, which vanishes at the symmetry point. -/
theorem particle_hole (L N B μ : K) :
    -(2*L-4*N+B)-(-4-μ)*(L-N) = (-B-μ*N)+(μ+2)*L := by grind

/-- At fixed neighbours, let z = exp(−(m+μ)/t) be the ratio of empty to
occupied weights. Here m is the occupied neighbour count, μ is in ε units
and t = kBT/ε. A conditional draw gives equal currents in both directions. -/
theorem detailed_balance (empty occupied z : K)
    (ratio : empty = z*occupied) (partition : 1+z ≠ 0) :
    let fill := 1/(1+z)
    empty*fill = occupied*(1-fill) := by
  dsimp
  grind

/-- Number of uniform integer outcomes assigned to a rational probability
n/d. Natural division rounds down after the half-bin offset, so ties go up. -/
def threshold (bins n d : Nat) := (2*bins*n+d)/(2*d)

/-- Rounding keeps the cut in range. Its distance from bins·n/d is at most
one half, with ties rounded upwards. The inequalities clear denominators. -/
theorem threshold_error (bins n d : Nat) (prob : n ≤ d) (den : 0 < d) :
    let cut := threshold bins n d
    cut ≤ bins ∧ 2*(cut*d) ≤ 2*(bins*n)+d ∧ 2*(bins*n) < 2*(cut*d)+d := by
  intro cut
  have h : 0 < 2*d := by omega
  have lo : cut*(2*d) ≤ 2*bins*n+d :=
    (Nat.le_div_iff_mul_le h).mp (Nat.le_refl _)
  have hi : 2*bins*n+d < (cut+1)*(2*d) :=
    (Nat.div_lt_iff_lt_mul h).mp (Nat.lt_succ_self _)
  have order := Nat.mul_le_mul_left bins prob
  have bound : cut ≤ bins := by
    apply Nat.lt_add_one_iff.mp
    apply (Nat.div_lt_iff_lt_mul h).mpr
    grind
  grind

/-- For integer empty and occupied weights, the ideal conditional fill
probability is occupied/(empty+occupied). With 2³¹ uniform outcomes, the
normalised currents differ by at most 2⁻³². Both currents here are scaled
by (empty+occupied)·2³¹. This bounds threshold rounding alone. -/
theorem rounded_balance (empty occupied : Nat) (positive : 0 < empty+occupied) :
    let cut := threshold (2^31) occupied (empty+occupied)
    let fill := empty*cut
    let clear := occupied*(2^31-cut)
    2*fill ≤ 2*clear + (empty+occupied) ∧ 2*clear < 2*fill + (empty+occupied) := by
  have h := threshold_error (2^31) occupied (empty+occupied) (by omega) positive
  dsimp at *
  rw [Nat.mul_sub]
  grind

/-- In either coordinate of an even periodic square, both neighbours
have the opposite colour, including across the seam. Each heat bath
therefore depends only on neighbours of the other colour. -/
theorem checkerboard (size i j : Nat) (even : size%2 = 0) (site : i < size) :
    let next := if i+1 < size then i+1 else 0
    let prev := if i = 0 then size-1 else i-1
    (next+j)%2 ≠ (i+j)%2 ∧ (prev+j)%2 ≠ (i+j)%2 := by
  dsimp
  split <;> split <;> omega

/-- Both endpoints of a translated pair have mean occupancy ρ. If pair
is their mean product, the mean spin product is 4·pair−4ρ+1. The two
representations give the same normalised connected correlation. -/
theorem spin_correlation [IsCharP K 0] (ρ pair : K) (mixed : ρ*(1-ρ) ≠ 0) :
    let m := 2*ρ-1
    let spins := 4*pair-4*ρ+1
    (spins-m^2)/(1-m^2) = (pair-ρ^2)/(ρ*(1-ρ)) := by
  dsimp
  have scale : 1-(2*ρ-1)^2 = 4*(ρ*(1-ρ)) := by grind
  have nonzero : 1-(2*ρ-1)^2 ≠ 0 := by rw [scale]; grind
  grind

variable [LE K] [LT K] [Std.IsLinearOrder K] [Std.LawfulOrderLT K] [OrderedRing K]

/-- For a non-uniform grid, the probabilities of two occupied sites,
two vacancies and either mixed pair are non-negative. These constraints
alone keep the normalised correlation within the plot limits. -/
theorem correlation_bounds (ρ pair : K) (mixed : 0 < ρ) (vacancy : ρ < 1)
    (full : 0 ≤ pair) (empty : 0 ≤ 1-2*ρ+pair) (cross : pair ≤ ρ) :
    let c := (pair-ρ^2)/(ρ*(1-ρ))
    (-1) ≤ c ∧ c ≤ 1 := by
  intro c
  have variance := OrderedRing.mul_pos mixed (show 0 < 1-ρ by grind)
  have cov : c*(ρ*(1-ρ)) = pair-ρ^2 := Field.div_mul_cancel (by grind)
  have lower : 0 ≤ pair+ρ-2*ρ^2 := by
    have a := OrderedRing.mul_nonneg (show 0 ≤ 1-ρ by grind) full
    have b := OrderedRing.mul_nonneg (show 0 ≤ ρ by grind) empty
    grind
  constructor
  · apply Classical.byContradiction
    intro h
    have neg := OrderedRing.mul_pos (show 0 < -1-c by grind) variance
    grind
  · apply Classical.byContradiction
    intro h
    have pos := OrderedRing.mul_pos (show 0 < c-1 by grind) variance
    grind

/-- A descending crossing between adjacent samples gives an
interpolated point within that interval. The Range plot takes target = 1/e. -/
theorem interpolated_range (a b target : K) (before : target < a) (after : b ≤ target) :
    let f := (a-target)/(a-b)
    0 < f ∧ f ≤ 1 ∧ (1-f)*a+f*b = target := by
  intro f
  have gap : 0 < a-b := by grind
  have step : f*(a-b) = a-target := Field.div_mul_cancel (by grind)
  refine ⟨?_, ?_, by grind⟩
  · apply Classical.byContradiction
    intro h
    have neg := OrderedRing.mul_nonneg (show 0 ≤ -f by grind) (show 0 ≤ a-b by grind)
    grind
  · apply Classical.byContradiction
    intro h
    have pos := OrderedRing.mul_pos (show 0 < f-1 by grind) gap
    grind

end Lattice
end ThermoKit
