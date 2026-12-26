# From energy levels to blackbody radiation

These experiments share a question. If a state costs energy, how often do
we find it occupied? The answer depends on what can pass between the system
and its surroundings.

| Lab | What stays fixed | What can fluctuate |
|---|---|---|
| [Boltzmann](../dist/index.html#boltzmann) | Atom count, energy levels and bath temperature | Energy of each atom |
| [Quantum](../dist/index.html#quantum) | A single orbital, chemical potential and temperature | Particle count in that orbital |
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

## Independent checks and reading

Run `node --test tests/stat-distributions.test.mjs` to check explicit
microstate entropy, a finite-difference heat capacity, the first two moments
of all three occupation laws, seeded sampling and wavelength quadrature.
The [verification inventory](verification.md) covers independent backends.

The ensemble conventions follow D. V. Schroeder, *An Introduction to
Thermal Physics*, chapters 6–7. See the [BIPM SI Brochure](https://www.bipm.org/en/publications/si-brochure)
for the defining constants $h$, $c$ and $k_B$.
