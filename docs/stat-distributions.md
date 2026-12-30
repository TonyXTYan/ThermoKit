# From energy levels to blackbody radiation

These experiments share a question. If a state costs energy, how often do
we find it occupied? The answer depends on what can pass between the system
and its surroundings.

| Lab | What stays fixed | What can fluctuate |
|---|---|---|
| [Boltzmann](../dist/index.html#boltzmann) | Atom count, energy levels and bath temperature | Energy of each atom |
| [Quantum](../dist/index.html#quantum) | A single orbital, chemical potential and temperature | Particle count in that orbital |
| [Information and work](../dist/index.html#feedback) | Energy gap and an isolated system after thermal preparation | Readout and extracted work |
| [Bose fluctuations](../dist/index.html#bosons) | Particle count and either temperature or total energy | Ground-state population |
| [Blackbody](../dist/index.html#radiation) | Cavity temperature, photon chemical potential of zero | Photon occupation in each mode |

## Boltzmann

Try `#boltzmann?T=400&gap=250&g=3`. The ratio of first excited to ground
population is $g_1 \exp(-\Delta/k_B T)$. Raising the degeneracy $g_1$ from
one to three can turn a less likely energy level into the most likely one.
The probability of any *one* of its states is still below that of the
ground state.

The six energies are $E_i=i\Delta$ for $i=0,\dots,5$. Temperatures and
`gap` (the spacing $\Delta/k_B$) are in kelvin. Only $g_1$ is adjustable.
Summing the state weights gives $Z=\sum_i g_i \exp(-E_i/k_B T)$.
The lab reports entropy and heat capacity per atom from

$$
S/k_B = \ln Z + \langle E\rangle/(k_B T),\qquad
C/k_B = \operatorname{Var}(E)/(k_B T)^2.
$$

The horizontal coordinate on **Heat capacity** increases towards colder
baths at fixed spacing. The heat capacity vanishes in both limits because
the low-temperature ground state dominates and the finite ladder saturates
at high temperature.

## Quantum

Try `#quantum?offset=60&T=600&plot=counts`. The energy difference
`offset` is $(E-\mu)/k_B$ in kelvin. Write $x=(E-\mu)/(k_B T)$ and
$z=\exp(-x)$. The lab keeps $x>0$ to allow all three gases at one setting.

| Statistics | One-orbital partition function | Distribution of the count | Mean |
|---|---|---|---|
| Bose–Einstein | $1/(1-z)$ | Geometric from zero | $z/(1-z)$ |
| Maxwell–Boltzmann | $\exp(z)$ | Poisson | $z$ |
| Fermi–Dirac | $1+z$ | Bernoulli | $z/(1+z)$ |

The count law follows by dividing each term of the power series by its
sum. Occupation above one is forbidden for fermions because the state
includes spin. The comparison holds the reduced energy fixed across gases.
Each row samples independent replicas. The classical gas is a dilute
approximation and the ideal boson model here excludes condensation.

For both sampling labs, the first batch is already visible at time zero.
Each whole step adds a fresh batch. The clock counts preparations and has
no physical duration. Errors of running means shrink as the inverse square
root of the number of independent draws.

## Blackbody

Try `#radiation?T=5800&probe=-1`. The logarithmic slider uses
`probe` $=\log_2(\lambda/\mathrm{µm})$ so this setting probes 0.5 µm.
The numerical function in [radiation.js](../js/radiation.js) takes the
wavelength directly in micrometres.

A photon mode has $E=hc/\lambda$, $\mu=0$. Multiply the Bose–Einstein
mean by the photon energy and the spectral mode factor $2c/\lambda^4$
to get Planck radiance per metre of wavelength. Replacing the mean mode
energy by $k_B T$ gives Rayleigh–Jeans radiance. Their ratio is
$x/(\exp x-1)$ and approaches one on the long-wavelength side. Multiply
the per-metre radiances by $10^{-6}$ for the displayed per-micrometre values.

Integrating the radiance over wavelength and multiplying by the projected
solid angle $\pi$ gives the hemispherical exitance $\sigma T^4$. The
visible strip is an approximate 380–780 nm band. The cavity hue uses the
existing brightened blackbody colour model. The stylised waves illustrate
filtering and have no spatial calibration.

## Information and work

Open `#feedback?x=1&error=0&act=copy`. The levels have energies 0 and
$\Delta$. Write $x=\Delta/(k_B T)$ and $p=1/(1+\exp x)$ for the initial
excitation probability. A readout $Y$ differs from the initial state $X$
with probability $e$ in either direction. The observation leaves the
state alone. The chance of report 1 is $r=p(1-e)+(1-p)e$.

A swap on report 1 gives us $\Delta$ when the report was correct and
costs us $\Delta$ when it was wrong. The average work out is then
$\Delta[p(1-e)-(1-p)e]=\Delta(p-e)$. The lab skips the swap for $p\le e$.
The controller can also choose **Neither** to leave the levels alone.

A copy repeats every mistake. The mutual information in the *pair* of
records equals that in the first, $I(X;Y)=h(r)-h(e)$ with
$h(u)=-u\ln u-(1-u)\ln(1-u)$ in nats. Delaying the swap to the copy
lets us extract work in a round with no new information. The system is
isolated throughout and we count no memory reset or apparatus costs.

To see the total bound, let $\pi$ be the initial thermal law and $Q_y$
the final law given report $y$. Relative entropy from $\pi$ is mean
energy in thermal units plus $\ln Z$ minus entropy in nats. Before the
swap its average over reports is $I(X;Y)$. A permutation preserves the
entropy of each conditional law, so the change comes from the work alone.

$$
I(X;Y)-W_{\mathrm{out}}/(k_B T)
=\sum_y P(Y=y) D(Q_y\Vert\pi)\ge 0.
$$

The [implementation](../js/feedback.js) evaluates the right side
independently. The [Lean calculations](../lean/ThermoKit/Finite.lean)
check the work algebra assuming the Gibbs identities. The companion
[finite-state proof](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/1ba025e3d8cf0cff76c3df398b5daad4797ea30e/PhyslibStatisticalMechanics/Ensembles/Feedback.lean)
derives the bound from Gibbs’ inequality and shows why a copy adds zero
conditional information. For the entropy
and information laws see Cover and Thomas, *Elements of Information
Theory*, second edition, chapter 2.

## Bose fluctuations

Open `#bosons?N=2&q=2&theta=1`. There are two ways to allocate two
quanta among two ideal bosons. One can be in the ground orbital and
one in the second excitation, or both can be in the first excitation.
The ground count is zero or one with equal probability on that shell.
Its variance is $1/4$ irrespective of the temperature slider.

The [model](../js/bosons.js) has five non-degenerate orbitals with energies
$j\Delta$ for $j=0,\ldots,4$. Each occupation vector with $\sum_j n_j=N$
is a single state. For $q=\sum_j j n_j$ and $\theta=k_B T/\Delta$, its
canonical weight is $\exp(-q/\theta)$. Within a chosen shell this factor
cancels. If $\Omega(q,n)$ counts states with $n_0=n$, then the
microcanonical probability of that count is
$\Omega(q,n)/\sum_m\Omega(q,m)$. Direct counting avoids division by a
tiny thermal weight.

Expand the squared deviation about the mean of each shell. The cross
term vanishes because the deviations in each shell sum to zero. Hence

$$
\operatorname{Var}_T(n_0)
=\mathbb{E}_T[\operatorname{Var}(n_0\mid q)]
 +\operatorname{Var}_T(\mathbb{E}[n_0\mid q]).
$$

This compares the thermal variance with a *weighted average* over
shells. At low temperature the chosen two-quantum shell can fluctuate
more than the whole thermal distribution. The finite ladder makes no
prediction of a phase transition. The [energy shell proof](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/1ba025e3d8cf0cff76c3df398b5daad4797ea30e/PhyslibStatisticalMechanics/Ensembles/EnergyShell.lean)
derives the counting rule and the decomposition for a finite mixture.

Run `node --test tests/finite.test.mjs` for the information balance,
duplicate record, shell counts and variance decomposition.

## Independent checks and reading

Run `node --test tests/stat-distributions.test.mjs` to check explicit
microstate entropy, a finite-difference heat capacity, the first two moments
of all three occupation laws, seeded sampling and wavelength quadrature.
The [verification inventory](verification.md) covers independent backends.

The ensemble conventions follow D. V. Schroeder, *An Introduction to
Thermal Physics*, chapters 6–7. See the [BIPM SI Brochure](https://www.bipm.org/en/publications/si-brochure)
for the defining constants $h$, $c$ and $k_B$.
