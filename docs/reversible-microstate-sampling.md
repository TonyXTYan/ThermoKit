# Reversible finite microstate sampling

This dimensionless headless #30 extension constructs a lazy reversible
Metropolis chain and compares the reachable conditional equilibrium, the
finite-time ensemble distribution, and an actual supplied-ticket walk.
It reuses the existing #55 accessibility, exact row/currents certificate
and walk backend, and #45's synthetic Gibbs reference through #55.
It is not an actual material, arbitrary physical-energy Metropolis routine,
molecular dynamics, or new RNG.

## Exact bounded construction

Let n=1..16 enumerate states, weights w_i integers in [0,10⁶].
Weight zero denotes forbidden state; positive weights specify the exact
unnormalized stationary distribution. Start must have positive weight.
The Boolean adjacency matrix is symmetric, diagonal false, with no edges
to forbidden states. A=number of allowed states, Q=2 max(1,A−1).
With probability 1/2 choose uniformly among other allowed states
(if A=1 stay put); reject absent edges. On an edge i→j accept with
min(1,w_j/w_i). Thus P_ij=(1/Q) min(1,w_j/w_i) for distinct
adjacent vertices and P_ii=1−sum(j≠i)P_ij. Every allowed self-loop
has probability at least 1/2. Forbidden rows are zero.
The implementation reduces edge ratios using gcd, builds the
least common multiple L of acceptance denominators and requires D=Q L≤10⁶.
This deliberately bounded ticket denominator convention may refuse an input
even if another representation has smaller common denominator. For an edge,
integer ticket T_ij=L when w_j≥w_i, else L (w_j/g)/(w_i/g), calculated
after the exact integer division by the reduced denominator.
Rows sum to D and detailed balance w_i T_ij=w_j T_ji follows from
symmetry, so w_i/sum(w) is globally stationary (not necessarily uniquely).
All integer sums and products fit the admitted safe JS integer range;
Rust uses checked/bounded wider intermediates for the LCM.

The actual parent #55 accessibility and balance certificate verifies
global and reachable-component weights. On the component reachable from
the initial state, normalize only its weights; this is the unique
stationary target of that closed irreducible lazy component. Other
components are inaccessible, even though their weights contribute to the
global stationary reference. The optional parent Gibbs ensemble uses
synthetic dimensionless E_i=−ln(w_i), kT=1; its transcendental computation
is rounded and illustrative, whereas the integer-ticket target is exact.
No physical energy or temperature interpretation is implied.

## Mixing versus a sampled histogram

Let h=start, d=max shortest-path distance from h over its component
(the graph is undirected), m=smallest positive transition ticket among
component rows, and α=(m/D)^d. Each vertex has a path to h of length at
most d; positive self-loops pad shorter paths to exactly d. Every step
in this path has transition probability ≥m/D, so P^d(i,h)≥α.
For d>0, each d-step row contains common mass α at h; subtract it and
normalize the residual rows. Markov kernels contract total variation
(nonexpansive), so the common part cancels and each block contracts by
at most 1−α. From any probability distribution supported in this same
component, after k steps the exact mathematical upper bound on ensemble
TV distance to its stationary distribution is (1−α)^floor(k/d).
This is a conservative path certificate, often very weak; connectivity
alone gives no good quantitative mixing time. For singleton component
d=0, TV is exactly zero even at step zero. For nonsingleton k=0 the
bound is one, not the actual initial TV.

The exact bound is specified by integer m,D,d and completed block count;
displayed exp/log1p values are rounded binary64 approximations, **not
outward-rounded floating-point certificates**. A bound may display 1
while its log remains strictly negative. The actual mathematical
probability law presumes independent uniform integer tickets; the
backend accepts supplied tickets only, and therefore makes no claim
about input randomness. Arbitrary tickets still deterministically select
the indicated history; finite-time empirical histogram TV (including
initial state) is not an ensemble-TV guarantee or sampling confidence
interval. Report raw numerical ensemble/histogram TV; tiny errors near
zero can reflect rounded parent recurrence, not a resolved exact gap.

## API and verification

JS `reversibleMicrostateKernel({weights,edges,start})` and
`reversibleMicrostateWalk(config,tickets)` return graph, parent
accessibility/certificates, conditional target, exact path certificate and,
for walks, raw TV and log/display bounds. Array input is dense.
Rust typed `ReversibleConfig` and `reversible_microstate_kernel` /
`reversible_microstate_walk` expose equivalent values (walk wraps kernel
rather than flattening it). Each supplied ticket is an integer in
[0,D−1]; ≤4096 steps per walk. Invalid inputs or over-cap common denominator
throw/Err. The exact parent API handles the transition selection; no
separate RNG or sampling adapter is created.

Python Fraction reference builds rational Metropolis probabilities before
scaling, independently uses Floyd–Warshall distances, exact matrix
propagation and exact hub minorization/TV verification. 160 deterministic
fixtures plus 3 symbolic SymPy identities. Julia BigInt/Rational
independently reproduces fixtures. Wolfram exact algebra runner is source
only; vendor runtime unrun. Lean exact rational/finite integer algorithms
and characteristics: acceptance bounds, divisible ticket balance, lazy
completed row, finite stationarity and closed conditional balance, path
product lower bound, common-mass decomposition and conditional block
contraction. Exponential display and overall host FP accuracy not proved;
conditional contraction assumes Markov nonexpansiveness and the supplied
step inequality. Bounded graph/row operations and parent scalar walk
require no new GPU/SIMD claim; no UI/Pages/build assets changed.
