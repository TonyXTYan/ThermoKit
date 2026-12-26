# Counting states, mixing and diffusion

Open the standalone gallery and append the fragments below. **Play** advances
the simulation. Pause and step to follow individual changes. Each recorded
trajectory uses a reproducible random stream. Samples from the same trajectory
can be strongly correlated.

## Entropy and microstates · `#entropy`

Try **Tiny**. Start with all the energy on one side and pause when the two
solids have equal energy. Step until a quantum moves. Every successful move
from that split lowers the Boltzmann entropy. Now choose **Large** and compare
the width of the energy distribution as a fraction of the total.

Two identical Einstein solids each contain $N$ distinguishable oscillators.
The combined system is isolated, with $Q = 2N$ identical quanta of energy
$\varepsilon$ above the fixed zero-point energy. A site's numeral is its
number of quanta. The starting share is rounded to the nearest whole quantum.

A particular set of occupations is one microstate. A split $(a,Q-a)$ groups
together all microstates with $a$ quanta in A. Inserting $N-1$ dividers
among $q$ stars counts the occupations in one solid. All microstates of
the pair have equal weight in the microcanonical ensemble.

$$
\Omega(N,q)=\binom{N+q-1}{q},\qquad
P(a)=\frac{\Omega(N,a)\Omega(N,Q-a)}{\Omega(2N,Q)}.
$$

The implementation keeps the counts as integers until it takes ratios or
logarithms. The combined entropy of the split is $k_B$ times the log of the
numerator. For each solid the displayed temperature comes from a forward
difference in energy at fixed $N$ and oscillator frequency.

$$
\frac{\varepsilon}{k_B T(q)} =
\ln\frac{\Omega(N,q+1)}{\Omega(N,q)} =
\ln\frac{N+q}{q+1}.
$$

The choice of difference matters for small $q$. In particular this estimate
is positive at zero quanta. At fixed $u=q/N$, Stirling's approximation gives
the limit $S/(Nk_B)\to(1+u)\ln(1+u)-u\ln u$, with $0\ln 0=0$.
The dashed line on **Entropy** averages that result across the two solids.

The Monte Carlo walk picks a direction and one site in each solid uniformly.
If the donor has any quanta, move one. Otherwise record another visit to the
same state. Every allowed move and its reverse have probability $1/(2N^2)$,
so the uniform microstate distribution is stationary. The histogram counts
all attempts, including the initial relaxation and rejected moves. A triangle
indicates a bar above the scale. The clock has no physical time calibration.

## Free expansion and mixing · `#mixing`

Choose **Half** and compare **Vacuum**, **Two gases** and **Same gas**.
The first two gains coincide at this volume ratio. Move to **Left 20%**
and compare again. In **Occupancy**, the dashed line is the expected
fraction of each species in the left region at uniform density.

The box is rigid and insulated. The gas is ideal and all occupied regions
start at the same temperature and number density. Initial species counts
are fixed. The box has unit width and half that height. Independent normal
velocity components have unit variance in units of box widths per crossing
time. The projected particles move freely between elastic reflections.
Symbol centres determine occupancy. The particles do no work and take in
no heat. Their individual speeds stay constant.

For each distinct species $i$ expanding from $V_i$ to $V$ the equilibrium
entropy gain is $N_i k_B\ln(V/V_i)$. With initial left volume fraction $x$
and $N$ particles, the dimensionless bulk gains are

| Preparation | $\Delta S/k_B$ |
|---|---|
| Vacuum on the right | $-N\ln x$ |
| Two distinct gases | $-N[x\ln x + (1-x)\ln(1-x)]$ |
| One species at equal density | $0$ |

For identical gases the species already occupies the full volume. Labelling
particles by their side of origin would give a spurious extensive mixing
entropy. This thermodynamic result neglects subextensive corrections from
the initial constraint on particle numbers.

The live two-region estimate instead follows fluctuations of the local
counts. For each species, let $p$ be the observed fraction on the left.
Subtract $N_i[p\ln(p/x)+(1-p)\ln((1-p)/(1-x))]$ from the bulk gain in
units of $k_B$. This is the leading ideal-gas entropy deficit at the
measured density. It vanishes at uniform density. It discards fine position
and velocity information, so changes in this estimate are compatible with
reversible microscopic dynamics.

## Brownian motion · `#brownian`

At fixed temperature and viscosity, double the bead radius from 0.5 to
1 μm. The slope of the predicted mean squared displacement halves.
Use the magnification buttons to inspect a smaller field without changing
the tracks. The cross marks their common origin. The ring shows the predicted
root-mean-square displacement in the viewing plane.

Each point represents an independent observation of a spherical tracer
in a bulk fluid with no slip. Temperature and viscosity are independently
adjustable properties of a hypothetical fluid. The overdamped approximation
applies on times long compared with momentum relaxation. Stokes drag and
the Einstein relation yield

$$
D=\frac{k_B T}{6\pi\eta a},\qquad
\langle r^2\rangle=4Dt,\qquad
P(r\le R)=1-\exp[-R^2/(4Dt)]\quad(t>0).
$$

The input radius $a$ is in μm and viscosity $\eta$ in mPa s. The code
converts to SI then reports $D$ in μm²/s. The two observed coordinates
have independent Gaussian increments with variance $2D\Delta t$ for
$\Delta t=0.02$ s. Integrating the resulting two-dimensional Gaussian
over a disc gives the cumulative fraction on **Distance**. At the ring
this is $1-1/e$, about 63.2%. At time zero all tracers are at the origin.

All particles enter the statistics, including those outside the microscope
field. **Spread** shows a sample mean over tracers at fixed time. The orange
trail connects the last six seconds of observations of one tracer.
The calibrated microscope pans to keep that tracer in view. Its original
release point and the RMS ring can leave the field. The clock, displacements
and predicted spread still use the original release. See the
[recording notes](recording.md) for the effect of changing parameters.

## References and checks

- D. V. Schroeder, *An Introduction to Thermal Physics*, chapter 2, for
  Einstein solids and ideal-gas mixing.
- A. Einstein, *Annalen der Physik* 17, 549–560 (1905), sections 4 and 5,
  for diffusion and suspended particles.
- Run `node --test tests/microstates.test.mjs` for enumeration, moments,
  conservation, Monte Carlo sampling, Gibbs limits, projection, units,
  Gaussian statistics and reproducible playback checks.
