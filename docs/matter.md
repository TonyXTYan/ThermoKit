# Collective behaviour and phase changes

## Square Ising magnet

The [spin model](../js/ising.js) uses a periodic square lattice of side
$L$ with $N=L^2$ sites. Write $t=k_B T/J$ and $H=h/J$ for the dimensionless
temperature and field energy. The coupling $J$ is positive. Each spin
$s_i$ equals $+1$ or $-1$. The dimensionless energy and magnetisation per
site are

$$
E/J = -\sum_{\langle i,j\rangle} s_i s_j - H\sum_i s_i,
\qquad m = \frac{1}{N}\sum_i s_i.
$$

Each bond occurs once. A uniform state at zero field has two bonds per
site, hence $E/(NJ)=-2$. Flipping site $i$ changes the energy by
$\Delta E/J=2s_i(q_i+H)$, where $q_i$ sums its four neighbours.
**Metropolis** is the default. Each proposal chooses a site uniformly
and independently. It succeeds
with probability $\min(1,\exp(-\Delta E/(Jt)))$. The ratio of the
forward and reverse probabilities equals the ratio of the canonical
weights. The code counts all proposals, including rejections, and
samples once per $N$ proposals.

**Heat bath** redraws each spin from its conditional distribution.
For $k$ positive neighbours the sum is $q_i=2k-4$. Dividing the positive
spin weight $\exp[(q_i+H)/t]$ by the sum of the two weights gives

$$
P(s_i=+1\mid q_i)=\frac{1}{1+\exp[-2(q_i+H)/t]}.
$$

The even periodic grid splits into two checkerboard colours. Sites of
one colour are conditionally independent given the opposite colour.
A sweep redraws one colour and then the other. The two conditional
updates preserve the canonical distribution in exact arithmetic. One
sweep visits each site once, so the display counts the fraction of
sites that changed. Metropolis instead reports the fraction of accepted
proposals, which may include repeated visits.

Both rules start from the same spins for a given seed. Their trajectories
and relaxation rates differ. Substituting $k_BT/\varepsilon=t/4$ and
$\mu/\varepsilon=H/2-2$ in the [lattice gas](lattice.md) gives the
same heat-bath probabilities. Both labs use the same 31-bit thresholds,
periodic stencil and counter-based draws. Auto tries WebGL 2 and falls
back to the CPU. Long seeks run on the CPU. Switching between Auto and
CPU keeps the recording. Changing the rule prepares a fresh run.

The Order plot compares individual samples and the running mean of
$|m|$ with the spontaneous magnetisation of an infinite lattice in the
limit of vanishing positive field. Below $t_c=2/\ln(1+\sqrt{2})$ this is
$[1-\sinh^{-4}(2/t)]^{1/8}$. At or above $t_c$ it is zero. On a finite
lattice the equilibrium mean signed magnetisation is zero by spin
inversion symmetry at zero field. Field bias, fluctuations, incomplete
relaxation and the finite lattice affect the comparison. All completed
sweeps enter the running means. Sweeps have no assigned duration in
seconds.

The [tests](../tests/matter.test.mjs) independently count periodic bonds,
check detailed balance for all five possible neighbour sums and compare
a seeded run with the exact 512-state partition sum on a 3 × 3 lattice.

## One-component van der Waals fluid

The [phase model](../js/phases.js) uses reduced temperature $t=T/T_c$,
molar volume $v=V_m/V_{m,c}$ and pressure $p=P/P_c$. It holds total
amount, volume and bath temperature fixed at each setting. With
$V_{m,c}=3b$, $P_c=a/(27b^2)$ and $T_c=8a/(27Rb)$ the equation becomes

$$
p(t,v)=\frac{8t}{3v-1}-\frac{3}{v^2}.
$$

At $t=1$ the numerator of $(p-1)v^2(3v-1)$ is $-3(v-1)^3$.
Below this temperature stable coexistence requires equal pressures
and equal molar Gibbs energies. Along an isotherm the molar Helmholtz
energy in units of $P_c V_{m,c}$ changes by $-p\,dv$. The resulting
equal-area condition for the liquid and vapour volumes is

$$
\frac{8t}{3}\ln\frac{3v_g-1}{3v_l-1}
+\frac{3}{v_g}-\frac{3}{v_l}
-p_{\mathrm{sat}}(v_g-v_l)=0.
$$

Set $3v_l-1=r e^{-u}$ and $3v_g-1=r e^{u}$. Equal pressures give
$D=(1+2r\cosh u+r^2)^2$, $t=27r^2(1+r\cosh u)/(4D)$ and
$p_{\mathrm{sat}}=27(r^2-1)/D$. The area equation then reduces to
$u(1+r\cosh u)=(r+\cosh u)\sinh u$, so

$$
r=\frac{\sinh u\cosh u-u}{u\cosh u-\sinh u}
=2+\frac{u^2}{5}+\frac{23u^4}{2100}+\frac{11u^6}{63000}+O(u^8).
$$

Bisection on $0\le u\le 4$ covers $0.8\le t\le1$. The series avoids
subtractive cancellation for $u<0.03$. At coexistence the vapour mole
fraction is $x=(v-v_l)/(v_g-v_l)$. Its volume fraction is $xv_g/v$,
which sets the vapour width in the top view. The dots round the fraction
to the nearest of 96 equal shares. Phase-map densities are $1/v$.
The tests check both endpoint pressures and the analytic area integral
at 202 subcritical temperatures. The model omits freezing, interfaces as
an energy contribution and delays from nucleation.

## References

- L. Onsager, [Crystal Statistics I](https://doi.org/10.1103/PhysRev.65.117), 1944.
- C. N. Yang, [The Spontaneous Magnetization of a Two-Dimensional Ising Model](https://doi.org/10.1103/PhysRev.85.808), 1952.
- N. Metropolis et al., [Equation of State Calculations by Fast Computing Machines](https://doi.org/10.1063/1.1699114), 1953.
- D. C. Johnston, [Advances in Thermodynamics of the van der Waals Fluid](https://arxiv.org/abs/1402.1205), 2014.
