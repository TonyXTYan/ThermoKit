# A liquid–vapour lattice gas

Open **Stats → Lattice gas** or append `#lattice` to the gallery address.
[Vilas Winstein’s simulation](https://vilas.us/simulations/liquidvapor/)
inspired the experiment. ThermoKit’s sampler, measurements, interface and
drawings were developed independently.

## Try it

* **Separate** starts from a mixture on the coexistence line. Follow the
  domain scale in **Range**. Will the final occupied fraction be one half?
* **Evaporate** puts a drop in a bath that favours vapour. Try raising the
  chemical potential partway through a run.
* **Nucleate** starts empty in a bath favouring liquid. Compare a small
  seed with a larger one at the same bath settings. Select **New
  sample** and repaint the seeds to see how uncertain survival is.
* **Near critical** places the bath just above the infinite-lattice critical
  temperature. Compare 16 and 128 sites per side. In **Compare**, set the
  temperature to 0.52 and the chemical potential to −2 in the displayed
  units. Compare the widths of the two coexistence envelopes.

Draw with a finger or pointer, or focus the grid, move with the arrow keys
and paint with Space or Enter. A brush centred near an edge also paints the
opposite edge. A zero radius edits one site. Switching to **Ising spins**
keeps the same sample and random stream. Blue is +1 (occupied) and orange is −1 (vacant).
The two smallest grids also show the individual signs.

## Ensemble and update rule

The square has $L^2$ sites, periodic boundaries and four neighbours per site.
A site has occupation $n_i$ equal to zero or one. The reservoir fixes
temperature $T$ and chemical potential $\mu$. Each occupied pair contributes
an attraction $-\varepsilon$, with $\varepsilon>0$. Each bond is counted once.

$$
E-\mu N=-\varepsilon\sum_{\langle i,j\rangle} n_i n_j-\mu\sum_i n_i .
$$

Given $k$ occupied neighbours, adding a particle changes the grand energy by
$-k\varepsilon-\mu$. The conditional partition function is
$1+\exp[(k\varepsilon+\mu)/(k_BT)]$. The heat bath therefore fills the site
with probability

$$
p_k=\frac{1}{1+\exp[-(k\varepsilon+\mu)/(k_BT)]}.
$$

Every permitted width is even. The periodic square is bipartite, so the
sites of one checkerboard colour are conditionally independent given the
other. Each half-sweep resamples one colour from its conditional law.
Both halves preserve the target Gibbs law in exact arithmetic. The ordered
pair of updates need not itself satisfy detailed balance. One sweep visits
each site once. Particle count can change, and there is no fluid momentum
or physical time scale. The experiment illustrates fluctuations, domains
and nucleation without predicting lifetimes or laboratory rates.

## Magnet and phase diagram

Substitute $s_i=2n_i-1$. Each spin occurs in four bonds, so up to a
configuration-independent constant the grand energy is

$$
-J\sum_{\langle i,j\rangle}s_i s_j-h\sum_i s_i,
\qquad J=\varepsilon/4,\qquad h=\varepsilon+\mu/2.
$$

The spin mean is $m=2\rho-1$ for occupied fraction $\rho=N/L^2$.
At $\mu=-2\varepsilon$ the field vanishes. Particle–hole symmetry then
makes the finite equilibrium mean density exactly one half, even if a
single run remains predominantly in one phase. The two bulk phases
merge at the square Ising critical point

$$
k_BT_c/\varepsilon=1/[2\ln(1+\sqrt{2})]\simeq 0.567296.
$$

**Compare** uses the [exact magnetisation and Maxwell construction](matter.md).
For the lattice gas the bulk branches have densities $(1\pm |m|)/2$, with
critical density $1/2$. For the van der Waals fluid the reduced densities
are the reciprocals of the two reduced molar volumes. Both curves use
each material’s own critical temperature and density. The live marker
shows a finite-grid observation, which can lie away from either branch.
The comparison spans $0.8\le T/T_c\le 1$.

## Measurements and replay

**Trace** samples the occupied fraction at preparation and after every
sweep. The displayed spread uses the population standard deviation of
the last 60 completed sweeps or fewer, excluding the preparation. Two
readings are required. This includes relaxation and correlated observations.

**Range** uses a single grid. Average $n_i n_{i+r}$ over all sites and
both positive coordinate directions, then subtract $\rho^2$. Divide by
$C(0)=\rho(1-\rho)$ and linearly interpolate the first crossing of $1/e$.
The range is absent on a uniform grid or if no crossing occurs by $L/2$.
This finite-size domain scale can be affected by interfaces and by using
the same snapshot to estimate the mean. It cannot establish an equilibrium
correlation length or critical exponent.

The [kernel](../js/lattice-kernel.js) uses a deterministic integer draw
indexed by seed, sweep and site. Both CPU and WebGL 2 compare 31 random bits
with $p_k$ rounded in units of $2^{-31}$. The absolute probability error
from rounding is at most $2^{-32}$. The rarest allowed insertion has
probability $1/(1+e^{20})$, which remains positive after rounding. The GPU
uses two integer textures. If context or readback fails, the CPU retries
from the unmodified input. Long timeline jumps use the CPU to record every
sweep without a device readback per sweep. Auto mode can use software WebGL.

Bath edits and painting preserve the current grid, restart the measurement
clock and advance the random counter origin by the completed sweeps.
**Export options → Share this view** stores the seed, controls and time in the URL fragment. For an
edited grid it adds the counter origin and the preparation at six sites per
character. Once the history rolls forward the link also carries a
[checkpoint](recording.md) so replay can begin near the oldest recorded
sweep. A preset
or starting pattern prepares a fresh grid. **New sample** discards edits
and changes the seed. No simulation data needs to go to a server.
