# Worked examples for the batch models

How can a pure quantum state look thermal? Try the two commands below from the
repository root. Python 3.10 or newer can show the stored inputs and reference
values without any numerical packages. Add `--run` to build and check the
same case with Rust and Cargo offline.

```sh
python3 tools/model_example.py Q3 thermal
python3 tools/model_example.py Q3 product --run
```

In the first case the amplitudes of the two occupied basis states are in
the ratio $\sqrt{3}:1$. After normalisation and a partial trace, each
subsystem has probabilities $3/4$ and $1/4$. Its purity is
$(3/4)^2+(1/4)^2=5/8$. In the second case the state factors and each
subsystem has purity one. The joint state is pure in both cases.

Replace the two arguments with any pair in the first column. The
[example reader](../tools/model_example.py) uses the existing
[input and reference files](../oracle/README.md). With `--run` it applies
the corresponding [batch checks](verification.md#reproduce-the-checks)
to one native result. The Lean links point to related mathematical
examples, sometimes with different parameters. They establish results
under the hypotheses shown there. They do not certify floating-point code.

## Quantum systems

Entropies use natural logarithms. In Q5 positive work is done on the system. In Q6 positive work is delivered by the engine. [Inputs, outputs and units](quantum-gr-models.md#quantum-systems).

| Arguments | Fields to compare | Interpretation | Related Lean example |
|---|---|---|---|
| `Q1 imaginary` | `p0`, `im01`, `purity` | Equal diagonal entries alone do not determine purity. Here the imaginary off-diagonal makes the purity 5/8, above the fully mixed value of 1/2. | [Gibbs state](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L413) |
| `Q2 pure` | `entropy`, `dephased`, `increase` | Measure a pure z state in the y basis and discard the outcome. The two outcomes are equally likely, so the entropy rises by ln 2. | [Dephasing](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L437) |
| `Q3 thermal` | `pA`, `pB`, `purity` | The two local populations agree. Compare the product state above to see what happens when the entanglement disappears. | [Partial traces](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L765) |
| `Q4 half` | `excited`, `im01`, `change` | The population moves halfway from 0.75 to 0.25. Coherence retains a fraction $1/\sqrt{2}$ of its initial value under this channel. | [Thermal contact](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L477) |
| `Q5 hadamard` | `meanWork`, `deltaF`, `jarzynski`, `dissipation` | The mean work on the system exceeds the free-energy change. The exponential average is $e^{-\beta\Delta F}=9/8$, even though the mean work is positive. | [Measured work](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L488) |
| `Q6 otto` | `hotHeat`, `coldHeat`, `workOut` | Add the signed heats to get the output work. Half of the heat taken from the hot bath reaches the load. | [Otto cycle](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L514) |
| `Q7 reset` | `loss`, `bathHeatBound` | Assume a fair bit initially independent of the thermal bath. The heat bound $k_B T\ln 2$ is a limit. Unitary evolution with a finite full-rank bath cannot erase the bit exactly. | [Erasure](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L530) |

## Relativity and gravity

R2 and R3 use geometrised radii and temperatures in kelvin. R4 and R5 use SI quantities and ordinary frequency in Hz. [Inputs, outputs and units](quantum-gr-models.md#relativity-and-gravity).

| Arguments | Fields to compare | Interpretation | Related Lean example |
|---|---|---|---|
| `R1 unit` | `kinetic`, `capacity`, `pressure` | At $k_B T = mc^2$ the heat capacity per particle lies between the cold and ultra-relativistic limits of 3/2 and 3 in units of $k_B$. Pressure still equals $n k_B T$. | [Relativistic gas](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L693) |
| `R2 probes` | `t1`, `t2`, `workInfinity` | The supported probes read different local temperatures. Correct the two heat exchanges for gravitational redshift and they cancel at infinity, up to rounding. | [Thermal equilibrium](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L640) |
| `R3 inner` | `temperature`, `mu`, `occupation` | The local chemical potential and temperature acquire the same redshift factor. The local energy lies below the chemical potential, giving occupation above one half. | [Klein equilibrium](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L657) |
| `R4 redshift` | `frequencyOut`, `temperatureOut`, `bolometricRatio` | Frequency and temperature each fall to two thirds of their initial values. Integrated intensity along the ray falls by the fourth power of that factor. | [Ray transfer](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L673) |
| `R5 triple` | `temperatureOut`, `numberRatio`, `energyRatio` | Tripling the scale factor divides number density by 27. Redshift costs another factor of three in energy per photon, so energy density falls by 81. | [Expansion](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L680) |
| `R6 virialised` | `kinetic`, `potential`, `residual`, `capacity` | The residual $2K+U$ vanishes. Along this isolated family, letting the gas lose energy raises its equilibrium temperature. | [Virial balance](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L708) |
| `R7 centre` | `massFraction`, `clockRate`, `pressure` | At compactness 5/9 the central pressure is one third of the uniform energy density. This exact hydrostatic solution alone gives no stability criterion. | [Stellar interior](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L719) |

## Equilibrium and response

Use $c=\hbar=k_B=1$ for this and the remaining sections. The upward and downward rates in E2 and E3 sum to the input rate. [Inputs, outputs and units](thermal-fields-models.md#equilibrium-and-response).

| Arguments | Fields to compare | Interpretation | Related Lean example |
|---|---|---|---|
| `E1 centre` | `lowerIm`, `stripIm`, `upperIm` | The two edges have opposite imaginary parts. Halfway up the thermal strip the terms cancel, giving a real correlation. | [KMS condition](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L856) |
| `E2 draining` | `current`, `affinity`, `sigma` | The excited state is overpopulated. Current and affinity are both negative, so their product gives positive entropy production. | [Detailed balance](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L863) |
| `E3 ground` | `population`, `heat`, `slope` | Start in the ground state with no coherence. Each excitation costs two energy units, so the absorbed heat is twice the excited population. | [Master equation](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L870) |
| `E4 static` | `chiIm`, `spectrum`, `reverse` | At zero frequency the imaginary susceptibility vanishes. Taking the limit of the fluctuation formula gives two equal, finite noise spectra. | [Fluctuations](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L883) |

## Relativistic kinetics

The metric has signature $(+,-,-,-)$. K1 changes observer. K2 specifies the fluid motion in the chosen frame. [Inputs, outputs and units](thermal-fields-models.md#relativistic-kinetics).

| Arguments | Fields to compare | Interpretation | Related Lean example |
|---|---|---|---|
| `K1 transverse` | `energy`, `energyPrime`, `restEnergy`, `restPrime` | A boost changes the observed energy. Reconstruct the energy in the fluid rest frame from either observer to recover the same scalar. | [Mass shell](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L890) |
| `K2 light` | `t00`, `t0x`, `trace`, `contraction` | Rest energy density equals three times the pressure. The boosted energy flux is nonzero while the stress–energy trace stays zero. | [Stress–energy](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L898) |
| `K3 reverse` | `current`, `sigma`, `transfer` | Beams 3 and 4 have the larger initial product. Transfer runs in reverse while the initial entropy production remains positive. | [Collisions](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L905) |
| `K4 fermi` | `occupation`, `variance`, `entropy` | At energy equal to chemical potential, a single fermion level has equal chances of being empty and filled. Its variance is 1/4. | [Quantum gas](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L913) |

## Free fields

Use angular frequencies. F4 samples a massless scalar field at distinct events along an accelerated trajectory. [Inputs, outputs and units](thermal-fields-models.md#free-fields).

| Arguments | Fields to compare | Interpretation | Related Lean example |
|---|---|---|---|
| `F1 origin` | `boson`, `derivativeB`, `fermion`, `occupationF` | Approach zero imaginary time from above. The fermion propagator is the occupation minus one, and the oscillator derivative tends to −1/2. | [Propagators](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L920) |
| `F2 zero` | `frequencyB`, `frequencyF`, `boson` | For index zero the bosonic frequency vanishes. The fermionic frequency is $\pi/\beta$ because the fermion propagator is antiperiodic. | [Matsubara sum](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L925) |
| `F3 thermal` | `energy`, `pressure`, `flux` | For isotropic radiation with energy density $u$, pressure is $u/3$ and outward flux through a small aperture is $u/4$ in these units. | [Photon gas](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L939) |
| `F4 short` | `wightman`, `inertial`, `difference` | The two large negative correlations nearly cancel. At shorter proper-time separation their difference approaches $a^2/(48\pi^2)$. | [Vacuum correlation](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L946) |

## Detectors and horizons

H1 assumes a stationary weak-coupling response. H3–H5 also set $G=1$. Small masses here test the algebra. Semiclassical evaporation assumes a large, slowly changing mass. [Inputs, outputs and units](thermal-fields-models.md#detectors-and-horizons).

| Arguments | Fields to compare | Interpretation | Related Lean example |
|---|---|---|---|
| `H1 stationary` | `up`, `down`, `equilibrium`, `population` | The transition rates are unequal. After 100 units of proper time the population is close to the ratio of the upward rate to the sum of both rates. | [Detector rates](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L953) |
| `H2 unit` | `lapse`, `acceleration`, `temperature`, `referenceT` | Here $\kappa\rho=1$, so the two temperatures agree. At fixed $\kappa$ the local temperature varies with $\rho$ and the reference temperature stays constant. | [Rindler wedge](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L962) |
| `H3 warm` | `localT`, `unruhT`, `occupation` | At $r=4M$, the local acceleration temperature is one quarter of the equilibrium temperature. The occupation describes a static mode. | [Hawking temperature](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L968) |
| `H4 grow` | `deltaEntropy`, `linear`, `capacity` | Subtract the first-order change from the finite entropy change to isolate $4\pi(\delta M)^2$. The negative heat capacity follows from the inverse mass dependence of the temperature. | [Area law](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L974) |
| `H5 end` | `lifetime`, `remainingMass`, `emitted`, `remainingTime` | At elapsed fraction one the prescribed mass loss stops at the positive cut-off. The remaining time refers to that cut-off, with no prediction for the last stage. | [Evaporation](https://github.com/TonyXTYan/physlib_StatisticalMechanics/blob/a641867093d75031ac3072ff2ebe9ac67e4b13d0/scripts/CheckExamples.lean#L982) |
