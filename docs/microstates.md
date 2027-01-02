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
The lab opens with the partition in place. Press **Play** to remove it.
The first two gains coincide at this volume ratio. Move to **Left 20%**
and compare again. In **Occupancy**, the dashed line is the expected
fraction of each species in the left region at uniform density.

The box is rigid and insulated. The gas is ideal and all occupied regions
start at the same temperature and number density. Initial species counts
are fixed. The box has unit width and half that height. Independent normal
velocity components have unit variance in units of box widths per crossing
time. By default the projected particles move freely between elastic reflections.
Symbol centres determine occupancy. The particles do no work and take in
no heat. Their individual speeds then stay constant.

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
measured density. It vanishes at uniform density and is otherwise positive,
so the estimate never exceeds the bulk gain. Near uniform density the
deficit is $N_i(p-x)^2/[2x(1-x)]$. Once mixed, $p$ has variance
$x(1-x)/N_i$, so the deficit averages about $1/2$ for each species at any
$N_i$. **Same gas** starts at exactly uniform density and its estimate is
therefore zero or negative. The estimate discards fine position
and velocity information, so changes in this estimate are compatible with
reversible microscopic dynamics.

On **Entropy** the dot is this estimate for the gas as it is now. It climbs from
zero towards the ring, which marks the bulk gain on the curve. Particles pushed to
one side by hand bring it down again, and an arrow stands for a value below zero.

### Number of particles

Type any whole number from 4 to 1,000,000 or use the slider, which has a
logarithmic scale. Up to 500 particles each have a symbol. Above that the
symbols shrink so that together they cover a fixed part of the box, and the
live page draws them on a canvas. Once they are finer than a pixel, each pixel
shows the number and the mixture of the particles in it. A change to the
preparation puts the partition back and waits for **Play**.

### Collisions and attraction

Both are off by default. **On · solid** makes the particles hard discs of
diameter $d$ that usually cover $\eta=0.05$ of the box, drawn to scale.
Their centres reflect from the walls. **Attraction** adds a square well of
depth $\varepsilon$, from 0 to 1 in units of $k_B$ times the initial
temperature, between $d$ and $\lambda d$ with $\lambda=1.5$. The second virial
coefficient shows their relation to $b$ and $a$ in the van der Waals equation:

$$
B_2=\frac{\pi d^2}{2}\left[1-(\lambda^2-1)
\left(e^{\varepsilon/k_BT}-1\right)\right].
$$

The [model](../js/discs.js) moves from one collision to the next, so no time
step enters and the energy is exact up to rounding. Each side settles behind
the partition for about ten collisions a disc before $t=0$. Nothing acts through
it: the surface of a disc stops there, no pair across it collides or attracts,
and each side keeps its own energy of motion. When it is lifted, pairs across it
that are in reach begin to attract. That lowers their potential energy and leaves
the temperature as it is. An empty side has no such gap, and there the centres
reach the partition.

- **Free expansion of hard discs** gains
  $N[f(\eta/x)-f(\eta)]k_B$ beyond the ideal gas, with
  $f(\eta)=\tfrac98\eta/(1-\eta)-\tfrac78\ln(1-\eta)$ from the equation of state
  $Z=(1+\eta^2/8)/(1-\eta)^2$ (D. Henderson, *Molecular Physics* 30, 971, 1975).
  The temperature cannot change, since all the energy is kinetic.
- **Two gases** of equal discs at equal density gain the ideal value exactly,
  and **Same gas** still gains nothing in bulk.
- **With attraction**, a free expansion breaks bonds and cools the gas. The lab
  measures the temperature. Its entropy rows keep the ideal formula and leave
  out the effects of attraction and disc volume.

Collisions slow the mixing. At fixed $\eta$ the mean free path falls as
$1/\sqrt N$, so many small discs mix by diffusion. Every collision is followed,
which limits the number to 10,000 discs of the usual size, or 1,000 with attraction. Attraction
between points without volume is not offered, because nothing would stop them
from collapsing together. A link to an interacting gas beyond the first window
needs a checkpoint of every disc. Where that is too long for a link, the link
opens at the end of the first window instead.

### Particle size

With collisions on, **Particle size** multiplies the collision radius by 0.20 to
2.80. At 1.00 the particles fill 5% of the box at any $N$. The filled fraction
$\eta$ grows with the square of the size in 2D and with its cube in 3D, and the
line below the slider gives both. The crowded side starts at no more than 40%
in 2D or 30% in 3D, so the slider stops sooner for **Vacuum**, and sooner still
for a small left volume. Larger particles collide more often, so their number
stops below 10,000. The picture is always to scale. Points have no size: their
symbols only shrink as their number grows.

### Changing the gas by hand

**Heat**, **Cool** and **Move** below the box work on the particles under the
brush, in 2D and in the turned box of 3D, where the brush reaches all the way
through. Press a tool again to put it down, and the box turns as before. **Brush**
is one particle, two sizes of circle, or the whole gas. From the keyboard, focus
the box and use the arrows to move and Enter to heat or cool.

- **Heat** and **Cool** multiply speeds by 1.04 or its inverse about 17 times a
  second. Speeds stay between 0.02 and 6 times the thermal speed along one axis.
  Free particles keep what they get. With collisions they share it.
- **Move** carries particles while time stands still. Solid ones stop where they
  would overlap another. A closed partition cannot be crossed, and no particle
  changes its speed. With attraction, pulling bonds apart takes energy.

The lab shows the energy added in units of $k_B$ times the temperature at the
start, and the change in temperature, which averages over all particles even
when one side is hotter. The two-region estimate goes on with the counts alone.
**Occupancy** shows a push as a jump and then the way back to uniform density.

The recording begins again at a change, so one can rewind to the last change
but not past it. The chart keeps the earlier readings. **Share this view** puts
the whole gas in the link for up to some 300 particles in 2D and 200 in 3D. Beyond that
the link opens the gas as it was before, and says so when you copy it.

### Three dimensions

**3D** gives the box a depth of half its length, and a third velocity component
to every particle. The ideal gain is the same, since it depends on the volumes
alone. With collisions on, spheres usually fill 5% of the box:

| | Discs, 2D | Spheres, 3D |
|---|---|---|
| $B_2$ without attraction | $\pi d^2/2$ | $2\pi d^3/3$ |
| Equation of state $Z$ | $(1+\eta^2/8)/(1-\eta)^2$ | $(1+\eta+\eta^2-\eta^3)/(1-\eta)^3$ |
| Free energy $f$ | $\tfrac98\eta/(1-\eta)-\tfrac78\ln(1-\eta)$ | $\eta(4-3\eta)/(1-\eta)^2$ |
| Deepest well | 1 kT | 0.5 kT |

With attraction $\lambda^2$ becomes $\lambda^3$ in $B_2$. Spheres have more
neighbours, so a shallower well binds as well. The equation of state is from
N. F. Carnahan and K. E. Starling, *Journal of Chemical Physics* 51, 635 (1969).

Drag the box to turn it, or use the arrow keys. On a touch screen press
**Rotate** first. **Flat** looks at it from the front. Up to 500 particles are
drawn from back to front as part of the diagram, and more on the canvas. A dense
cloud shows the number along the line of sight, without hiding what lies behind.

### Frame rate

**View options** has **Frame rate**. On **Auto** this lab draws at every refresh of the screen,
120 times a second where the screen does that. When a picture takes long it
leaves a fifth of the time free, down to 32 pictures a second. The other labs
draw about 30 times a second unless another rate is chosen. **Show frame rate and
timings** adds a line with the rate of the screen, the pictures drawn a second,
and the milliseconds spent on moving and drawing in each. Work that the graphics
card does later is not in those milliseconds.

### Computation

Two jobs can take long: moving the particles and drawing a large number of
them. **Computation** says who does each, and the line above it names what is at work.

| Choice | Moves the particles | Draws more particles than fit as dots |
|---|---|---|
| **Auto** | Rust | WebGL 2 or Rust, whichever is quicker on this device |
| **JavaScript** | JavaScript | JavaScript |
| **Rust** | Rust | Rust |
| **WebGL 2** | Rust | WebGL 2 |

The [Rust module](../rust/motion/) is WebAssembly with SIMD inside the page. It
uses the same operations in the same order as the JavaScript, and only ones with
a single correct rounding, so both give the same bits. A link or a replay does
not depend on the choice, and changing it keeps the run. Without WebAssembly
the lab uses JavaScript. WebGL 2 only draws. It works in single precision, so
the counts and the entropy never come from it. Discs are not drawn with it.

Auto uses Rust for the picture below 50,000 particles. Above that it times
both once for each size of gas.

These times are from a cloud machine without a graphics card, an Intel Xeon at
2.3 GHz with Node 22 and Chromium, on 2 January 2027. They are in milliseconds.

| Free particles | Count, JavaScript | Count, Rust | Picture, JavaScript | Picture, Rust | Picture, WebGL 2 in software |
|---:|---:|---:|---:|---:|---:|
| 10,000 | 0.14 | 0.01 | 3.3 | 2.1 | 3.8 |
| 100,000 | 1.14 | 0.07 | 7.4 | 5.2 | 17.8 |
| 1,000,000 | 12 | 1.11 | 24.5 | 17.0 | 152 |

| Discs | Attraction | Start | One crossing, JavaScript | One crossing, Rust |
|---:|---|---|---:|---:|
| 80 | Off | Two gases | 3.7 | 1.1 |
| 1,000 | Off | Two gases | 88 | 50 |
| 10,000 | Off | Two gases | 2,931 | 1,743 |
| 500 | 1 kT | Vacuum, left 20% | 958 | 545 |
| 1,000 | 1 kT | Vacuum, left 20% | 2,885 | 1,677 |

In the page, when it drew at most 30 times a second, a million free particles in
2D ran at 15 frames a second in JavaScript and at 30 in Rust. In 3D they ran at 8
and 28. WebGL 2 has not been timed on
a real graphics card. `node tools/bench-mixing.mjs` repeats the first and last
tables, and `python3 tests/mixing-gpu.py --bench --hardware` times the pictures
on a card.

### Statistics over time

Six more plots compare the gas with statistical mechanics. They collect from the
start, or from the last change by hand, and going back in time undoes what was
collected since. **Playback speed** runs the clock up to 64 times faster, as far
as the size of the gas allows, and changes nothing else. **Starting speeds ·
All equal** gives every particle the same speed in its own direction. Lengths are
in box widths, $k_BT=m=1$ at the start and $n$ is the number density.

- **Fluctuations** counts the particles on the left every 0.1 crossings, once
  the gas has had time to spread. Independent particles follow the binomial
  distribution with a spread of $\sqrt{Nx(1-x)}$. Solid ones vary a little less.
- **Speeds** compares the speeds now with the Maxwell–Boltzmann distribution at
  the temperature that the gas has. **Two gases** have a distribution and a
  temperature each. Heat one of them behind the partition: collisions bring the
  two together, and without collisions they stay apart.
- **H-theorem** shows Boltzmann's $H$ per particle above its equilibrium value
  in two parts. For places it is the entropy still missing on **Entropy**, per
  particle. For speeds it is $\sum_i p_i\ln(p_i/q_i)$ over 20 classes that a gas
  in equilibrium fills equally. With equal speeds it starts at $\ln20$. Chance
  leaves about $9/N$. Without collisions only the places even out.
- **Collisions** gives the rate for one particle, with Enskog's result
  $2\sqrt{\pi}\,n d\,g$ in 2D and $4\sqrt{\pi}\,n d^2 g$ in 3D for hard particles.
  The contact value $g$ is $(1-7\eta/16)/(1-\eta)^2$ or $(1-\eta/2)/(1-\eta)^3$.
  Near a wall some directions have no partner, which takes off a share $6d/\pi$
  or $5d/2$ to first order. The mean free path is the mean speed over the rate.
- **Diffusion** follows the mean squared displacement up and down, across the
  direction of mixing. It is $t^2$ at first. The curve takes
  $2D[t-D(1-e^{-t/D})]$ with Enskog's $D=1/(2nd\,g\sqrt\pi)$ or
  $3/(8nd^2g\sqrt\pi)$, folds it between the walls and ends at $1/24$. After a change by
  hand the limit follows from the places $v_i$ then, as $\tfrac14[\tfrac1{12}+\overline{(v_i-\frac12)^2}]$. This is
  exact for points and approximate with collisions.
- **Return** is the mean time between returns to the numbers at the start.
  For points it is one over the rate of crossing back:

$$
\tau_{\mathrm{vacuum}}=\frac{\sqrt{2\pi}}{N x^{N-1}},\qquad
\tau_{\mathrm{two\ gases}}=\frac{\sqrt{2\pi}}{2N x^{xN}(1-x)^{(1-x)N}},\qquad
\tau_{\mathrm{same}}=\frac{\sqrt{2\pi}}{2N P(xN)},
$$

with the binomial chance $P$. Eight points in half a box return every 40
crossings. Eighty need $10^{22}$. Up to 100 particles the lab counts every
return from the moments at which particles pass the old partition. For points
these are exact. Solid particles are followed 400 times a crossing, and only one
that turns twice between two looks can hide a passage. After a change by hand the expected time uses the
speeds that the gas has then. The time in nitrogen is for a box of 10 cm at 300 K, where
a crossing takes 0.34 ms. These are returns of the numbers on each side. A return
of every place and speed, as in Poincaré's theorem, takes far longer.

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
- Run `node --test tests/touch.test.mjs` for the energy added by hand, moved
  particles, rewinding and sharing.
- The formulas for discs are [calculation 27](rust.md#model-rows) in SymPy, Rust
  and the Wolfram Language. [Lean](../lean/ThermoKit/Discs.lean) checks the
  collision rule and the algebra. [Rust and JavaScript](#computation) both
  follow the particles.
- Run `node --test tests/discs.test.mjs` for energy, overlaps, the collision
  rate, the equation of state, cooling and exact replay of interacting gases.
- Run `node --test tests/motion.test.mjs` to compare Rust with JavaScript, and
  `python3 tests/mixing-gpu.py` to compare WebGL 2 with both.
- S. Chapman and T. G. Cowling, *The Mathematical Theory of Non-uniform Gases*,
  chapter 16, for the collision rate and diffusion of dense gases.
- M. Kac, *Bulletin of the American Mathematical Society* 53, 1002 (1947), for
  the mean time between returns.
- Run `node --test tests/mixing-stats.test.mjs` for the statistics over time.
  [Lean](../lean/ThermoKit/Motion.lean) proves the algebra of their formulas. The
  distributions themselves, the exponentials in the diffusion curve and the motion
  of the particles are not proved there.
- Run `node --test tests/microstates.test.mjs` for enumeration, moments,
  conservation, Monte Carlo sampling, Gibbs limits, projection, units,
  Gaussian statistics and reproducible playback checks.
