import ThermoKit.Core

/-!
# Statistical mechanics

These are exact algebraic consequences of the models. Exponential weights,
logarithms, fluctuation laws and ensembles enter as stated hypotheses.
No approximation of a real-valued transcendental function is required.
-/

open Lean.Grind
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

end Lattice
end ThermoKit
