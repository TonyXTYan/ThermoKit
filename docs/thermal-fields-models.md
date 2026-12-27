# Thermal fields, transport and horizons

Use these 17 [input and output records](../oracle/thermal_fields/cases.json)
with the same eight-wide binary64 [batch interface](quantum-gr.md#batch-interface)
as models 1–14. The number following each key is the selector. The keys E, K, F and H
group the examples by physics. Only the listed slots are occupied. The
rest must be zero. Inputs must be finite reals. The order below is checked
against the records. Real numbers are rounded to binary64 on entry, including
for the high-precision reference. A row at a pole or outside the stated
domain is invalid. A valid mathematical answer may still exceed the
floating-point range.

Set $c=\hbar=k_B=1$ throughout and $G=1$ for H3–H5. Thus temperatures,
angular frequencies and energies have the same units. Times and lengths
have inverse energy units. In H3–H5 use Planck units, including for mass,
time and entropy. Logs are natural. Pass $\beta=1/T$ where a row calls
for `beta`. Do not mix these rows with the SI frequencies in R4/R5 without
converting both the units and the spectral measure.

## Equilibrium and response

E1–E3 use the ground state followed by the excited state, energies $(0,\Delta)$,
$\Delta\geq0$, $\beta>0$ and $q=1/(1+e^{\beta\Delta})$.
In E2/E3 the strictly positive rate $\Gamma$ is the **sum** of the upward
and downward rates. The population $p$ is that of the excited state.

- **E1 · 15 · KMS condition.** Inputs `beta,gap,time,tau`. Outputs `lowerRe,lowerIm,stripRe,stripIm,upperRe,upperIm` are the real and imaginary parts of $F(t)$, $F(t+i\tau)$ and $F(t+i\beta)$ for $0\leq\tau\leq\beta$. With $X=\sigma_x$, use $F(z)=\langle X X(z)\rangle_\beta=(1-q)e^{i\Delta z}+q e^{-i\Delta z}$. On the upper edge the operator order reverses. The finite Gibbs identity extends beyond this two-level example.
- **E2 · 16 · Detailed balance.** Inputs `beta,gap,rate,p` with $0<p<1$. Outputs `equilibrium,up,down,influx,outflux,current,affinity,sigma` are $q$, $u=\Gamma q$, $d=\Gamma(1-q)$, $A=u(1-p)$, $B=dp$, $J=A-B$, $L=\log(A/B)$ and the total entropy production rate $JL$. The rates satisfy detailed balance even while the state relaxes. The strict interior keeps the log finite.
- **E3 · 17 · Master equation.** Inputs `beta,gap,rate,time,p,re,im` with $t\geq0$, $0\leq p\leq1$, $z=\rho_{ge}$, $|z|^2\leq p(1-p)$. Outputs `population,reOut,imOut,heat,purity,distance,slope` are $p_t=q+(p-q)e^{-\Gamma t}$, the two components of $z_t=z e^{(i\Delta-\Gamma/2)t}$, heat into the qubit $\Delta(p_t-p)$, purity, trace distance $\sqrt{(p_t-q)^2+|z_t|^2}$ to the Gibbs state and $dp_t/dt$. The positivity condition is exact in the proof. To accept rounded pure states the numerical checks allow $|z|$ up to $1+2^{-50}$ times the bound. Assume separate raising and lowering jump operators, no driving and no extra dephasing. Even at zero gap this particular generator damps coherence. Population rates alone do not select it at degeneracy.
- **E4 · 18 · Fluctuation–dissipation.** Inputs `beta,omega0,damping,omega` with $\beta,\omega_0,\eta>0$ and signed $\omega$. Outputs `chiRe,chiIm,spectrum,reverse,symmetric,logRatio` are the components of $\chi=(\omega_0^2-\omega^2-i\eta\omega)^{-1}$, $S(\omega)=2\chi''/(1-e^{-\beta\omega})$, $S(-\omega)$, their half-sum and $\log[S(-\omega)/S(\omega)]$. This is the linear susceptibility of an Ohmically damped oscillator of unit mass. At zero frequency both spectra approach $2\eta/(\beta\omega_0^4)$. The convention is $S(\omega)=\int dt\,e^{i\omega t}\langle X(t)X(0)\rangle$.

## Relativistic kinetics

Use metric $(+,-,-,-)$, the future mass shell $E=\sqrt{m^2+|\mathbf p|^2}$,
$E>0$, $m\geq0$, and total chemical potential including rest energy.
Rapidity is dimensionless. K1 changes observer. K2 specifies how the
fluid moves in the observer's coordinates.

- **K1 · 19 · Distribution.** Inputs `mass,px,pPerp,fluid,boost,beta,mu` with $m\geq0$, $E>0$, $p_\perp\geq0$, fluid rapidity $y$, frame rapidity $b$, $\beta>0$ and $\mu\leq m$. Outputs `energy,energyPrime,pxPrime,restEnergy,restPrime,jacobian,logWeight,weight` give $E$, $E'=E\cosh b-p_x\sinh b$, $p'_x=p_x\cosh b-E\sinh b$, $E_*=E\cosh y-p_x\sinh y$, the same scalar in the primed frame at rapidity $y-b$, $\partial p'_x/\partial p_x=E'/E$, $\beta(\mu-E_*)$ and its exponential. The classical weight is unnormalised. The numerical model selects $\mu\leq m$ to bound the weight by one. A dilute gas needs small occupation and the classical exponential also exists outside this parameter range. The invariant measure is $d^3p/E$.
- **K2 · 20 · Stress-energy.** Inputs `number,energy,pressure,rapidity` are rest number density $n\geq0$, rest energy density $e>0$, isotropic pressure $0\leq P\leq e$ and lab rapidity $y$. Outputs `n0,nx,t00,t0x,txx,tyy,trace,contraction` give two components of $N^a=nU^a$, four independent entries of $T^{ab}=(e+P)U^aU^b-Pg^{ab}$ for $U=(\cosh y,\sinh y,0,0)$, $T^a{}_a=e-3P$ and $T^{ab}T_{ab}=e^2+3P^2$. No heat flux in the rest frame. The upper pressure bound expresses the dominant energy condition. Testing a sound speed would require an equation of state. The stiff case is a general perfect fluid. Non-negative free-particle kinetic moments obey the stronger $3P\leq e$.
- **K3 · 21 · Collision entropy.** Inputs `f1,f2,f3,f4,rate,time,mass,momentum` are positive beam densities, rate coefficient $w>0$, time $t\geq0$, mass and common momentum magnitude $p>0$. Outputs `g1,g2,g3,g4,current,sigma,energy,transfer` give the four evolved densities, **initial** net flux $wD$ and entropy production rate $wD\log(f_1 f_2/(f_3 f_4))$, conserved energy density $NE$ and signed transfer $u$. Here $D=f_1 f_2-f_3 f_4$, $N=\sum f_i$, $u=D(1-e^{-wNt})/N$ and $g=f+(-u,-u,u,u)$. This exactly solves one classical binary collision channel with equal cell weights. Each colliding pair has zero total momentum, along ±x before and ±y after the forward reaction. It is a discrete H-theorem example.
- **K4 · 22 · Quantum gas.** Inputs `mass,momentum,temperature,mu,sign` use $m,p\geq0$, $E>0$, $T>0$, $s=+1$ for bosons and $s=-1$ for fermions. Require $\mu\leq m$ and $E>\mu$ for bosons. Outputs `energy,occupation,finalFactor,variance,entropy,dn,du,dp` give $E$, $f=(e^{(E-\mu)/T}-s)^{-1}$, $B=1+sf$, $fB$, mode entropy $sB\log B-f\log f$, and the contributions per unit momentum magnitude to number, energy and pressure. For **one** internal state these are $D=p^2 f/(2\pi^2)$, $ED$ and $p^2D/(3E)$. No condensate or antiparticle term is included.

## Free fields

- **F1 · 23 · Imaginary-time propagators.** Inputs `beta,omega,xi,tau` with $\beta,\omega>0$, signed fermionic energy $\xi$ relative to the chemical potential, $0\leq\tau\leq\beta$. Outputs `boson,derivativeB,fermion,derivativeF,occupationB,occupationF` give $G_B=\cosh[\omega(\beta/2-\tau)]/[2\omega\sinh(\beta\omega/2)]$, its derivative, $G_F=-e^{-\xi\tau}/(1+e^{-\beta\xi})$, its derivative and the two occupations. Endpoint values use the limits from inside the interval. The derivative jump in the periodic boson function and the value jump in the antiperiodic fermion function encode the equal-time boson commutator and fermion anticommutator.
- **F2 · 24 · Matsubara frequencies.** Inputs `beta,omega,xi,n` with the same energy conventions and integer $|n|<2^{52}$ so the integer multipliers $2n$ and $2n+1$ are exactly representable in binary64. At large index the scaled frequencies can round to the same value. Outputs `frequencyB,frequencyF,boson,fermionRe,fermionIm` give $\nu=2n\pi/\beta$, $\lambda=(2n+1)\pi/\beta$, $1/(\nu^2+\omega^2)$ and the components of $1/(i\lambda-\xi)$. Transforms use $\int_0^\beta e^{i\nu\tau}G(\tau)\,d\tau$ with the appropriate frequency. Only the boson has a zero mode.
- **F3 · 25 · Photon gas.** Inputs `temperature,omega` with $T>0$, $\omega\geq0$. Outputs `number,energy,pressure,entropy,heatCapacity,dn,du,flux` are $2\zeta(3)T^3/\pi^2$, $u=\pi^2T^4/15$, $u/3$, $4u/(3T)$, $4u/T$, $dn/d\omega=\omega^2/[\pi^2(e^{\omega/T}-1)]$, $du/d\omega=\omega\,dn/d\omega$ and $u/4$ through a small aperture. Densities include two transverse polarisations. Both spectral densities vanish at zero frequency.
- **F4 · 26 · Vacuum correlation.** Inputs `acceleration,lag` with $a\geq0$ and non-zero proper time $s$ of either sign. Outputs `deltaT,deltaX,interval,wightman,inertial,difference` are $\sinh(as)/a$, $(\cosh(as)-1)/a$, $L^2=\Delta t^2-\Delta x^2$, $W_a=-1/(4\pi^2 L^2)$, $W_0=-1/(4\pi^2 s^2)$ and $W_a-W_0$. This is a massless real scalar in the 3+1 Minkowski vacuum along a uniformly accelerated worldline initially at rest. The inertial limit is continuous. The last column tends to $a^2/(48\pi^2)$ at short times. The positive timelike interval here equals the negative of the squared separation in the Lean vacuum module’s $(-,+,+,+)$ convention. Pointwise samples at separated times cannot replace the distributional prescription in a Fourier integral.

## Detectors and horizons

H3 describes a stationary equilibrium state. H5 follows an isolated radiating
hole through a sequence of approximate Schwarzschild states. For physical
use assume a mass large compared with the Planck mass and slow evolution
($M\gg1$, $\alpha/M^2\ll1$). Planck-scale rows test the algebra only.

- **H1 · 27 · Unruh–DeWitt detector.** Inputs `acceleration,gap,coupling,time,p` with $a,\Delta,t\geq0$, $a+\Delta>0$, $\lambda>0$, $0\leq p\leq1$. Outputs `up,down,rate,equilibrium,population,heat,temperature` are the excitation rate $u=\lambda^2\Delta/[2\pi(e^{2\pi\Delta/a}-1)]$, $d=u+\lambda^2\Delta/(2\pi)$, $u+d$, $q=u/(u+d)$, $p_t=q+(p-q)e^{-(u+d)t}$, $\Delta(p_t-p)$ and $a/(2\pi)$. At $a=0$ the upward rate is zero. At $\Delta=0$ both rates are $\lambda^2 a/(4\pi^2)$. Use the stationary Minkowski vacuum response in F4 with the matrix element absorbed in $\lambda$, and a weak-coupling Markov population model. No switching transients are modelled.
- **H2 · 28 · Rindler wedge.** Inputs `rho,kappa,time,gap` are $\rho,\kappa>0$, coordinate time $t$ and local gap $\Delta\geq0$. Outputs `lapse,acceleration,temperature,referenceT,minkowskiT,minkowskiX,properTime,excited` give $N=\kappa\rho$, $a=1/\rho$, $T=1/(2\pi\rho)$, $NT=\kappa/(2\pi)$, $\rho\sinh(\kappa t)$, $\rho\cosh(\kappa t)$, $Nt$ and the two-level Gibbs probability at $T$. Rescaling the boost clock changes the reference temperature and leaves the proper temperature unchanged.
- **H3 · 29 · Hawking temperature.** Inputs `mass,radius,energyInfinity` with $M>0$, $r>2M$ and $E_\infty>0$. Outputs `surfaceGravity,temperature,lapse,localT,acceleration,unruhT,localEnergy,occupation` give $\kappa=1/(4M)$, $T_H=\kappa/(2\pi)$, $N=\sqrt{1-2M/r}$, $T_H/N$, $a=M/(r^2N)$, $a/(2\pi)$, $E_\infty/N$ and the Bose occupation at the corresponding local energy and temperature. Assume the regular equilibrium state of a Schwarzschild exterior. The flat-space acceleration temperature agrees asymptotically near the horizon. The occupation is not a flux at infinity and includes no transmission factor.
- **H4 · 30 · Area law.** Inputs `mass,change` with $M,M+\delta M>0$. Outputs `area,entropy,temperature,capacity,finalEntropy,deltaEntropy,linear` are $A=16\pi M^2$, $S=A/4$, $T_H$, $dM/dT_H=-8\pi M^2$, $S(M+\delta M)$, the finite entropy change $4\pi\delta M(2M+\delta M)$ and its first variation $\delta M/T_H$. These compare static uncharged, non-rotating states. The entropy change of any surroundings is separate.
- **H5 · 31 · Evaporation.** Inputs `mass,cutoff,alpha,fraction` with $M_0>M_c>0$, $\alpha>0$ and $0\leq f\leq1$. Outputs `lifetime,elapsed,remainingMass,temperature,power,emitted,deltaEntropy,remainingTime` are $t_c=(M_0^3-M_c^3)/(3\alpha)$, $f t_c$, $M=[(1-f)M_0^3+f M_c^3]^{1/3}$, $T_H(M)$, $\alpha/M^2$, $M_0-M$, $S(M)-S(M_0)$ and $(1-f)t_c$. The prescribed law $dM/dt=-\alpha/M^2$ uses a constant emission coefficient. An ideal photon blackbody of horizon area gives $\alpha=1/(15360\pi)$. This approximation neglects greybody factors, thresholds, accretion and quantum gravity. The last point is at the cut-off, with left-hand power, and makes no prediction for the endpoint.
