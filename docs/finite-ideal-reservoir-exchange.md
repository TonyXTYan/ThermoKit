# Finite ideal reservoir exchange at common temperature

Issue #36, distinct from [thermodynamic potentials and mixture equilibrium](thermodynamic-potentials.md),
nonideal phase separation, stoichiometric reactions, and osmotic membrane dynamics.
This idealized reference is a finite canonical allocation of two independently
conserved species between two fixed-volume reservoirs at the same positive
thermal energy kT. It is not a real material, chemical recipe, membrane,
apparatus, microscopic collision trajectory or general transport law.

## Exact model and units

For each species N (integer 0–128) the dimensionless single-particle weights
are zL = VL and zR = VR exp(−b), where volumes are expressed relative to a
common reference volume and b = (ER−EL)/kT is a **synthetic standard-state
energy bias**. A common species-dependent single-particle factor cancels in
the allocation; setting it to one defines the displayed absolute partition
reference. The parent classical partition contract is actually called with
log(zL+zR) for each species, including its N! factors, not an invented EOS
partition. The two species are independent, with a shared T and volumes.
Their total particle numbers do not change.

The canonical allocation probability for j particles in the left reservoir
is binomial C(N,j) q^j (1−q)^(N−j), q=zL/(zL+zR). The finite partition
convolution is (zL+zR)^N / N!. Mean density on each side is its mean count
divided by that side's volume. With b=0 equal equilibrium density follows;
with nonzero b the equal chemical potential equilibrium can have unequal
density. The displayed reduced mean-field ideal potentials are
μL/kT=log(meanLeft/zL), μR/kT=log(meanRight/zR). They are the derivative
of the chosen continuous ideal allocation/free-energy functional, **not**
the exact finite count insertion/removal differences (the parent partition
contract provides those separately). At an empty side the one-sided
ideal chemical potential diverges; null represents this limiting value,
and the known direction is explicitly marked one-sided. A species with
N=0 has absent chemical potential. The actual parent common-temperature
exchange criterion receives the resolved relative chemical potential in a
common gauge.

## Conditional finite-time relaxation

Each particle independently follows a continuous-time two-state Markov
model, with left-to-right rate γ(1−q) and right-to-left γq. The rates are
chosen phenomenological parameters, not derived from molecular laws.
Detailed balance q γ(1−q)=(1−q)γq holds. The initial ensemble has a
fixed N but independent Bernoulli allocations of parameter p0 (a binomial
distribution), **not** a deterministic initial count. This assumption
makes the finite-time marginal allocation binomial with
p(t)=q+(p0−q)exp(−γt). Counts remain conserved realization by realization;
the displayed mean, variance, distribution, transfer and flux are ensemble
quantities. Positive mean transfer/flux is **to** the left. Positive
μL−μR drives left-to-right transfer. No equilibration claim for correlated
particles, arbitrary aggregates, different T or actual material kinetics.

For the admitted independent-binomial model, the excess nonequilibrium
free energy relative to its canonical target is NkT times the Bernoulli
relative entropy D(p||q), also the exact allocation-distribution KL.
D(p||q)=(p log(p/q)+(1−p)log((1−p)/(1−q))) with zero terms understood
by limits. Its logit derivative is the reduced chemical-potential mismatch.
The positive loss from p0 to p1 is evaluated through the exact Bregman
identity D(p0||p1)+(p0−p1)(logit(p1)−logit(q)), avoiding subtraction of
nearly equal free-energy gaps. In this common-temperature fixed-volume
no-external-work model, loss/kT is total entropy production in k_B units;
not the mixture's Shannon entropy change alone. The raw difference of
displayed gaps remains a diagnostic. No universal assertion about
thermodynamic entropy outside this conditional model.

## Domain and numerical authority

Volumes .001–1000 in reference units, kT 1e−6–1e6 in reference energy,
bias −16..16, exactly two species, N≤128. Initial p0 is either exact 0/1
or in [1e−12,1−1e−12]; rate and duration are exactly zero or [1e−12,1000],
γt≤80. Positive Boltzmann weights are always finite. The bound on γt
avoids falsely erasing exponentially small residual offsets in the admitted
finite-time reference. Zero duration/rate gives exact unchanged
probabilities. Exact unbiased stationary state is recognized with stored
binary64 product-residual expansion, preserves exact input probabilities
and PMF and returns canonical zero transfer/flux/loss. For unbiased
near-balance states the same stored-product residual retains tiny signed
offsets. For biased states within a practical minority-scale margin
(1e−9 + 4096 eps (1+|log(zL/zR)|)) of equilibrium, authoritative offset
derived quantities (affinity, transfer, flux and KL gaps/loss where not
structural zero) are null; raw offsets and rounded probabilities are
provided for diagnostics. This is a conservative practical conditioning
policy, **not** an outward-rounded proof or a uniform relative-error
guarantee. Absolute reduced potentials and raw partition/PMF residuals are
numerical display diagnostics; authoritative difference is separate. For
unbiased weights the combined log near unit weight is computed with a
stored-sum residual and log1p. The parent equilibriumPartition is conditional
on supplied rounded log weights. Separate equilibriumLogZ/equilibriumFreeEnergy
apply a practical upstream 512-eps term-scale guard for aggregate or biased
near-zero absolute partition, except direct unbiased count-zero/one factors. The
one-sided empty-state direction is separate from a finite signed value.
A zero-population or zero-time loss is exactly zero. Positive small-step
Bregman evaluation avoids signed-cancellation artefacts, and any invalid
negative/nonfinite computed loss refuses. Probability displays and
individual PMF terms may round or underflow; exact support is reflected in
null versus finite log probability, not by guessing from a rounded zero.

## Validation and scope

JS and pinned Rust use actual parent ideal partition and common-T exchange
APIs. Independent 300-digit Python direct finite binomial and KL
calculations + SymPy, 1152-bit Julia direct references and vendor Wolfram
source support cross-port checks; vendor Wolfram execution not assumed.
For 100 small unbiased integer-volume allocation models, an independently
reviewed exact ticket-based reversible Metropolis sibling (#86) was
executed separately against the binomial stationary probability, with
max discrepancy 1.67e−16. This compares targets, **not** equality of
different discrete Metropolis and continuous-time kinetics. No runtime
import of the unmerged sibling or duplicate RNG.

The exact Lean reference evaluates finite coefficient allocation recurrence,
length and normalization, relaxation composition, conservation,
stationarity, detailed balance, conditional positivity/contraction, and
Bregman algebra/nonnegativity under explicit relative-entropy and
monotone-affinity assumptions. It does not formally prove IEEE arithmetic,
transcendental bounds or actual physical transport. CPU bounded scalar
formulas and small PMFs, no unmeasured GPU/SIMD claim. No production UI,
Pages, promotion, merge or issue closure.
