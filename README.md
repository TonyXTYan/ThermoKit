# ThermoKit

ThermoKit follows heat and work through gases, engines, refrigerators, jets and rockets.
It also simulates the many small parts behind the laws, from Brownian motion and magnets
to quantum gases and thermal light.

**[Open ThermoKit on GitHub Pages](https://tonyxtyan.github.io/ThermoKit/)**

[Browse the documentation](docs/README.md) · [Run a worked example](docs/examples.md) · [Find the evidence for a lab](docs/verification.md#per-lab-inventory)

For offline use, open [dist/index.html](dist/index.html) in a browser. Download the raw file
if you are reading this on GitHub. The single file contains all 25 experiments,
diagrams, property tables, guides and credits. You can use it offline without
installing software or fetching submodules.

[Physics and limits](#physics-and-limits) · [TeXCast slides](#texcast-slides) · [Build and check](#build-and-check) · [Physics verification](#physics-verification) · [Credits](#credits)

Tap **ThermoKit** at the top left to browse all 25 simulations by thumbnail.
Choose a picture to open its lab. Close the gallery or select the highlighted
picture to continue the current experiment.

The **Lab** menu also groups experiments under **Gas**, **Engines** and **Stats**.
Choose **Brayton** and then **Burner** for the combustor. Append a fragment
from the table to the address of the open file to go straight to an experiment.

**View options** switches between Modern and Academic, moves or hides the
parameters, and adjusts colour and text size. These [page layouts](docs/workbench.md)
are provisional. **Export options** offers two kinds of link. **Copy lab URL**
starts a fresh experiment with the chosen settings. **Share this view**
also saves the selected plot and playback position.

| Lab | Fragment | Try this |
|---|---|---|
| Gas laws | `#ideal-gas` | Select isochoric heating. In **Speeds**, compare 300 K with 1200 K. How far does the peak move? |
| Temperature | `#temperature` | Start with **Equal energy**. Predict which gas warms up, then press **Connect**. What becomes equal? Then set the temperatures to **Hidden** and find out with the thermometer. |
| First law | `#first-law` | Watch heat enter the gas, stay in it or leave as work. Swap the order of the steps, or take the piston and the burner yourself. |
| Carnot | `#carnot` | Switch gas models at fixed reservoir temperatures and expansion ratio. Which changes, net work or efficiency? |
| Otto & Diesel | `#engines` | Increase the flywheel inertia. What happens to the speed swing and net work? |
| Same heat | `#race` | Five engines get the same heat. Press one to tune it. How close can you bring it to the Carnot limit before it stalls? |
| Four-stroke | `#four-stroke` | Stop at **Spark** or **Injection**. When does the pressure peak relative to 360°? |
| Stirling | `#stirling` | Turn the regenerator efficiency up to 100%. Compare the efficiency with the Carnot limit. |
| Brayton | `#brayton` | Increase the pressure ratio. How much of the turbine output drives the compressor? |
| Brayton → Burner | `#brayton?detail=burner` | Switch between methane and hydrogen at the same air ratio. Compare water and carbon dioxide in the exhaust. |
| Ramjet | `#ramjet` | Turn the heat down to zero. How does inlet pressure recovery affect drag? |
| Rocket · staged combustion | `#staged-combustion` | Switch between fuel-rich, oxidiser-rich and full flow. How much mass bypasses the turbines? |
| Rankine | `#rankine` | Increase steam superheat. How much liquid leaves the turbine? |
| Refrigeration | `#refrigeration` | Switch from cooling to heating. Where does the extra heat come from? |
| Vortex tube | `#vortex` | Reduce the cold fraction. Compare **Outlets** and **Cooling**. Does colder air always mean more cooling? |
| Entropy and microstates | `#entropy` | Choose **Tiny** and step away from an equal split. What happens to the entropy? |
| Expansion and mixing | `#mixing` | Compare **Two gases** with **Same gas**. What happens to the bulk entropy gain? Turn on collisions and attraction, then expand into **Vacuum**. Open **Return** with a few particles: how long until they all come back? |
| Boltzmann distribution | `#boltzmann` | Select **Triplet**. Why is the first excited level more populated than the ground level? |
| Brownian motion | `#brownian` | Pause at 3 s. Double the bead radius and compare the mean squared distances. |
| Ising magnet | `#ising` | Start with all spins up. Compare **Cold** and **Hot** after 50 sweeps. |
| Lattice gas | `#lattice` | Choose **Nucleate**, paint two drops of different sizes and switch to **Ising spins**. |
| Quantum statistics | `#quantum` | Choose **Crowded**. Which particles can share a single state? |
| Information and work | `#feedback` | Play a page as Maxwell's demon. Can you earn more than it costs to wipe your notebook? |
| Bose fluctuations | `#bosons` | Press **Shake**. Why do the bosons get home together while the strangers don't? |
| Blackbody radiation | `#radiation` | Drag the wavelength probe from infrared to ultraviolet. Where does the classical prediction fail? |
| Liquid and vapour | `#phases` | Drag the piston across the plateau. Compare the volume and mole fractions. |

The [Joule Box](https://tonyxtyan.github.io/ThermoKit/lab/joule-box/) has a page of its own and is not in the offline file.
It is a box of squares that hold real mass and energy: pour lava on ice, burst a sealed pot, or build something yourself.
[Its guide](docs/joule-box.md) says what is exact in it and what isn't.

### Statistical mechanics

Start with the two bodies in **Temperature**, then open **Stats → Entropy**.
The macroscopic gases approach a common temperature smoothly. The isolated
Einstein solids exchange individual quanta. An equal energy split has the
largest multiplicity, yet a small system often visits other splits.

* [Counting, mixing and diffusion](docs/microstates.md) covers Monte Carlo
  exchange, the Gibbs paradox and the Stokes–Einstein relation.
* [Distributions](docs/stat-distributions.md) explains the six-level atom,
  single-state occupations, thermal light, feedback and Bose fluctuations.
* [Collective behaviour](docs/matter.md) derives both Ising update rules
  and the liquid–vapour coexistence construction. Open `#ising?sampler=bath`
  to try checkerboard updates. Compare the magnetisation with **Metropolis**
  using the same initial spins. Both methods target the same equilibrium.
* [Lattice gas](docs/lattice.md) relates a grand canonical fluid to a magnet.
  Try `#lattice?start=drop&temp=0.5&mu=-2.12`. Drag on **Phase** to change
  the bath. Paint on the grid to prepare a droplet or a bubble. Each edit
  starts a new density trace and **Share this view** preserves the edited grid.

Seven experiments run continuously unless motion is reduced. **Play** starts
or resumes the run. Drag the slider to pause and rewind. **Play** retraces
the recorded steps before continuing. **Go live** skips to the newest step
and resumes immediately. Enter a position in the number field to jump within
the recording or simulate up to one window ahead.

| Experiment | Recording window |
|---|---|
| Entropy | 60,000 attempted transfers |
| Mixing | 6 box crossings in increments of 0.02 |
| Brownian | 6 seconds in increments of 20 ms |
| Ising and Lattice gas | 600 sweeps |
| Boltzmann | 1,000 batches including the first |
| Quantum | 2,000 batches including the first |

The window slides forward as new samples arrive. The readout keeps counting
from the original preparation. Once the plots scroll, zero on their time axis
marks the newest recorded step. Running averages still use the full run.
The lattice gas density spread keeps its own 60-sweep sample.

**New sample** changes the seed and preserves the playback state.
**Share this view** saves the
current position and the retained window, even when paused partway through
a replay. Try `#entropy?n=3&share=100&speed=slow&seed=42&t=16` to revisit
one split. [Recording and replay](docs/recording.md) explains checkpoint
storage, parameter changes and the checks for reproducibility.

**Blackbody** and **Phases** show equilibrium states. Drag on the wavelength
ruler, piston or graph to change the state directly. **Feedback** and **Bosons**
recalculate exact finite distributions when you change a setting. All eleven experiments use
planar views. On narrow screens switch between the apparatus and plots above it.

### Gas and engine views

Temperature draws **2D** as a plane and **3D** as cubes that you can turn.
The gas and engine experiments have **Flat**, **Isometric** and **Perspective** views.
In either projected view, select **Rotate**, then drag the diagram or
focus it and use the arrow keys. Select **Rotate** again to lock the angle.
**Home** or **Reset view** recentres the camera. Switching between projections
keeps the viewing direction. Both projections use the same parts, labels
and flow paths, including at the starting angle. On the vortex tube, turn
the valve end away from you and watch the near and far labels swap.
The cold fraction slider works even when the tube hides the valve.

Use `depth=on` for isometric, `depth=flat` for the view from the side or
`depth=perspective` for a pinhole camera. Shared links include the angle
offsets in degrees and rotation setting, e.g.
`#stirling?depth=3d&rotate=on&yaw=24&pitch=37`. Here `3d` is a short
form for perspective and defaults to rotation enabled for older links.
**Labels**, at the top of the settings, chooses what is written on an engine: its parts, its
volumes, its heat and work, any of them together, or nothing. Volumes are for engines with
cylinders. Heat and work add up from the start of the turn in the piston
engines. In Brayton, Rankine and Refrigeration they are totals for a kilogram
that goes round the loop. The burner, jets, rocket and vortex tube have parts
or nothing. Every lab opens with all of them on. Shared links keep the choice, as `labels=volumes`, `labels=parts,energy`
or `labels=off`. Point at a setting of the Stirling lab, or tap its name, to read
what it does.
In Gas laws, First law and Carnot, **2D** and **3D** separately set
the physical dimension of the gas.

Pause at the same point in a cycle to compare settings. Increase the flywheel
inertia in **Stirling** to thicken the rim, or raise the pressure ratio in
**Brayton** to narrow the compressor outlet. In **Rankine**, watch the blue
sector at the turbine exit shrink as superheat dries the steam. The Lab guide
explains the visual scales under **Inside the mechanism**. These drawings
illustrate the cycle calculations and cannot be used to size real hardware.

Each engine guide links to design examples. Read about the mechanisms and
their limits in [piston engines](docs/piston-designs.md), [gas turbines and
propulsion](docs/propulsion-designs.md) and [steam power and cooling](docs/thermal-designs.md).
[Energy, entropy and lost work](docs/energy-plots.md) explains the two plots that these labs share.

**First law** starts automatically and holds at the end. The cycles repeat.
Toggle **Repeat** beside the timeline to change this. Dragging the timeline or
stepping to a corner pauses playback. Shared links with a position and devices
set to reduce motion open paused. Add `play=off` to the lab parameters to
disable autoplay, or `loop=off` to stop after a cycle. **Mixing** opens paused
with its partition in place. Add `play=on` to start it at once.

In **Otto & Diesel**, select a phase under the piston to inspect its midpoint.
Use **Flywheel** to compare shaft speed against the lightest wheel. The
**P–V** and **T–S** diagrams show work and heat over one ideal cycle.
The [piston engine model](#piston-engines-and-flywheel) uses a fixed charge of air.

Open **Four-stroke** to compare petrol (gasoline) and diesel over 720°.
**Timing** plots cylinder pressure, valve lift and the burn interval on one
crank angle axis. The **Spark** and **Injection** buttons pause at the
selected event. On a phone, tap **Engine** to return from a plot.
Try `#four-stroke?cycle=diesel&advance=12&duration=45` and compare it
with the default diesel settings. Switching fuels loads example values for
compression, advance and burn duration.

**Stirling** opens with **Syringes**, as an engine that runs by itself. It stands still
until you hold **Add heat**, or press **Kick** twice, quickly: at these settings it keeps running, but one kick is not enough.
Choose **Gamma crank** and **Ideal**, drag the flywheel and watch both rods.
Select **Motion** and vary the crank lead to compare the strokes. Try
`#stirling?drive=gamma&physics=ideal&plot=strokes&lead=90`. Select **Speed** and increase
the inertia to see the speed swing shrink. For the ideal four-step cycle
choose **Ideal cams** (`drive=wheel`) or **Pistons only** (`drive=pistons`).
**Pancake** is a flat gamma engine that runs on a small difference in
temperature. Try `#stirling?drive=pancake&physics=ideal&warm=330` and lower the hot plate
towards the cold one. The loop shrinks with the difference.
The speed beside **Repeat** has ½×, 1×, 2× and 10×, and takes any number up to
216 in its box. That is the real speed of the engine. With **Real** chosen, 1× is real time
and the buttons go from 0.01× to 10×.
Choose **Real** above the settings of Gamma crank, Pancake or Syringes for an
engine that runs by itself. Heat takes time to reach the air, and friction and a
generator hold the wheel back, so the speed follows and the engine can stop.
**Time** draws its speed, and any reading that you press, against the time since
the push, and counts the turns along the top. **Map** shows where it starts, where it only keeps running and where it stops.
Hold **Brake**, **Add heat** or **Remove heat** beside the settings to press a pad on the wheel,
heat the hot wall or chill the cold one. Enough heat starts the engine without a kick. Too
much breaks it.
Try `#stirling?drive=syringes&physics=real&plot=map&view=plot`.
**Syringes** is the engine that students build from two glass syringes. Try
`#stirling?drive=syringes&physics=ideal&flame=650`.

The gamma flywheel still turns the crank when you drag its rim with
**Rotate** enabled. Drag away from the wheel to move the camera.
The shaded band follows the current phase on **Motion**, **Speed**,
the Otto and Diesel **Flywheel** plot and **Four-stroke** timing.
A stationary crank has no angular interval to shade.

In **Brayton**, **Turbine cycle** and **Burner** share fuel, air ratio,
pressure ratio and efficiencies. Opening the burner holds the timeline.
Return to the same position, or select **Inlet** or **Outlet** to jump
to that state on the cycle. The old `#combustion` links still work.

### What is temperature?

In **Gas → Temperature**, start with **Equal energy**. One mole of helium
at 600 K and two moles of argon at 300 K have the same internal energy.
Press **Connect** or click the link between them. Heat flows from A to B in real
time until both are at 400 K. Pick up the **blowtorch** or the **dry ice**, hold it to a body,
and watch the dashed curves start again from there.

* **Hidden temperatures.** Set **Temperatures** to **Hidden** for two bodies that nobody
  has measured, and a thermometer. Measure both, say which way heat will flow, and the link
  goes in. One pair in three is at equal temperatures.
* **The thermometer.** Drag it into a body, or use its buttons. It shows its own
  temperature, starts at 300 K and takes about a second to follow what it touches.
  With a heat capacity of 0.5 J/K it also changes what it measures a little. While the
  temperatures are shown there is nothing for it to tell, so it is not there.
* **Links.** Each is a bar 5 mm long with a cross-section of 0.1 cm². Copper carries
  0.80 W/K and is shown in real time. Stainless steel carries 0.030 W/K and plays 30 times
  faster, and glass carries 0.0028 W/K and plays 300 times faster.
* **Materials.** Either body can be helium, argon, nitrogen or a block of copper. At one
  temperature they hold different energies, and still no heat flows.
* **Blowtorch and dry ice.** Press and hold either one on a body. The torch is at 2200 K with
  0.8 W/K, about 1.5 kW on a gas at 300 K, and stops at 1000 K. Dry ice is at 194.7 K with
  3 W/K, and 572.6 J turn a gram of it into gas. So it cools nothing below 194.7 K, and warms
  what is colder. The two conductances are chosen, not measured. With moving atoms only those
  under the tip are touched. From the keyboard, hold A or B. Esc puts the tool down.
* **Spins.** A two-state paramagnet. Each spin points up along a field or, for a made-up gap of
  12.4 zJ, down against it, and flips live. The picture follows 30 for each mole. Each forgets
  its state about once a second and is then down with the chance $1/(e^{\Theta/T}+1)$, where
  $\Theta=900$ K. Only the share comes from the temperature. The pace is chosen. Heat can turn half
  of them at most, at an infinite temperature. A radio pulse flips them all. Then more energy
  means fewer arrangements, the temperature is negative, and the spins heat even the hottest gas.
* **Moving atoms.** For helium and argon the lab can leave out the law of heat flow. Both
  gases are then atoms that bounce off each other and off a wall of atoms on springs, and
  the heat flow comes out of the collisions.

| Equal energy, without a thermometer | 2D | 3D |
|---|---:|---:|
| Internal energy of each gas before contact | 4.99 kJ | 7.48 kJ |
| Heat from helium to argon in the end | 1.663 kJ | 2.494 kJ |
| Helium entropy change | −3.371 J/K | −5.057 J/K |
| Argon entropy change | +4.784 J/K | +7.176 J/K |
| Combined entropy gain | 1.413 J/K | 2.119 J/K |
| Final temperature | 400 K | 400 K |
| Time for the difference to fall by 63%, copper link | 6.9 s | 10.4 s |

Seven plots follow the same bodies.

* **Time** shows the temperatures so far, and dashed how they go on if nobody touches them.
* **Slope** shows the definition $1/T=(\partial S/\partial U)_{V,N}$ at fixed volume, or
  fixed area in 2D, with energy per mole and entropy counted from 300 K. A steeper tangent
  means a lower temperature. Equal temperatures give parallel tangents.
* **Equilibrium** shows how the total entropy varies with the share of the energy in B, per
  mole of the two bodies and relative to its largest value.
* **Speeds** shows Rayleigh speed distributions in 2D and Maxwell speed distributions in 3D.
  At one temperature the mean kinetic energy $d k_{\mathrm{B}}T/2$ is the same for all gases.
  Helium's smaller molar mass $M$ gives it a larger RMS speed $\sqrt{dRT/M}$.
* **Packet** hands a little energy $\varepsilon$ to either body, or moves it from one to the other. The
  number of arrangements is multiplied by $e^{\varepsilon/k_{\mathrm{B}}T}$: for 10 zJ by 3.3 at 600 K
  and by 11.2 at 300 K. Energy goes where it makes more of them.
* **One atom** follows a single moving atom. Its energy of motion in a plane has the density
  $e^{-K/k_{\mathrm{B}}T}/k_{\mathrm{B}}T$, so the slope of a log plot tells the temperature. Over the 40 s
  that the plot remembers, one atom is often off by a fifth or a quarter.
* **Backwards** adds up the heat of head-on hits between atoms of the two gases. From helium at
  600 K to argon at 300 K, 40% of single hits carry it the wrong way, 19% of ten together,
  0.22% of a hundred and about 1 in 10¹⁹ of a thousand.

The [heat flow](js/heat-flow.js) follows $dQ/dt=G(T_A-T_B)$ with $G=kA/L$. For two monatomic
gases the heat capacities $C_i=d n_iR/2$ are constant and the difference falls as
$e^{-t/\tau}$ with $\tau=C_AC_B/((C_A+C_B)G)$. Otherwise the lab takes Runge–Kutta steps in the
energies, which [agree](tests/heat-flow.test.mjs) with the exponential to 2 parts in 10⁷ where
it holds. The entropy made so far is the integral of $G(T_A-T_B)^2/(T_AT_B)$, with a term of the
same form for the thermometer. The tests compare it with the entropy changes of the bodies.

The [bodies](js/bodies.js) each have one temperature throughout, a fixed volume and no loss to
the room. Nitrogen turns and has one vibration of 3352 K. Copper follows Debye's model with
343 K, which gives 23.4 J/(mol K) at 298 K. Tables list about 24.4 at constant pressure.
The heat stored in the link is left out, and its conductivity is taken as constant.

With spins in contact the flow is $G\,T_0^2(1/T_B-1/T_A)$ with $T_0=300$ K, which also holds where a
temperature is infinite or negative. The [chances](js/chances.js) are exact: [tests](tests/chances.test.mjs)
compare them with random collisions and with counts of arrangements.

The [moving atoms](js/atoms.js) are 30 for each mole. They keep their energy within about 1%.
Over about a hundred runs in each dimension the two gases averaged the same temperature within
their scatter of 1%. At any moment they differ by a tenth or so, as so few atoms do. The size of
the atoms and the wall are chosen so that it can be watched, so the rate is not that of a real gas.

The address keeps every setting, such as `#temperature?ma=copper&mb=helium&link=steel&joined=on`.
Links from before the lab had a clock still open at the temperatures that they
showed: in `#temperature?dim=2&ta=300&tb=750&na=3&nb=1&t=0.5&plot=equilibrium`, `t` is the part of the
heat that has passed. The [exact states](js/contact.js) behind them have
[their own checks](tests/contact.test.mjs).

### Gas laws, First law and Carnot

These labs start with a **3D ideal gas**. Choose **van der Waals** or **virial**
to see how attraction and excluded volume change the pressure. Switch to
**2D** to confine the gas to a plane, where area takes the place of volume.
The live equation labels each variable and substitutes the current readings.
In **First law** that equation is ΔU = Q − W, and the equation of state stands
in the panel. Follow the pressure calculation as you drag the piston or move a slider.
For either interacting gas, the molar volume `v = V/n` in 3D becomes the
molar area `v = A/n` in 2D.

Choose **Spectrum** to compare the blackbody colour of a room, a lamp filament,
the Sun and a hot star. Watch the peak cross the visible band. Why does a
radiator with a peak near green look almost white?

Use the volume or area slider as a keyboard alternative to dragging. Set
ideal-gas temperatures from 10 to 40,000 K by typing a value or dragging
a slider. Use the arrow keys for 5 K steps. The gas can reach temperatures
outside the control range as it expands or compresses. Attraction can raise
the lower limit to keep the path stable. The **Carnot** reservoirs stay at
least 5 K apart. If the hot temperature would exceed six times the cold one,
the other reservoir moves too. This keeps the piston stroke visible.

Tap or hold the burner to add heat or the ice cube to remove it. The arrows
and brief reading below the buttons show that transfer. The gauge reports
heat from the initial state in **Gas laws** or from the start of the current
leg during playback in **Carnot**. The energy balance keeps the running total.

**First law** draws that total on the cylinder. A band for Q enters or leaves at
the base, a band for W at the piston, and a level beside the gas shows ΔU. They
share one scale in joules, so Q is as wide as W and the height of ΔU together.
Dashed outlines show the other path. Choose **By hand** to drag the insulated
piston and add heat with the piston locked or free. Can you reach the same final
state with less heat? **Energy** plots all three amounts along the path.

A path by hand can do three more things:

- **Back to start** asks for a loop. Once the gas is back, ΔU = 0 and Q = W, the area
  inside. The table gives the share of the heat that became work beside Carnot’s limit.
- A free piston carries weights. Halve or double them **all at once** or **grain by
  grain**. All at once the gas pushes against the new load P′ the whole way, so
  W = P′ΔV and the state between is not in equilibrium. An expansion then gives less
  work and a compression takes more.
- **Leaky** walls pass heat to a room at the first temperature while a clock runs. A
  quick stroke follows the adiabat and a slow one the isotherm of the room.

Each stroke between leaking walls counts at its mean rate: the volume changes by the
same factor each second. With a constant heat capacity C and a conductance G, the
temperature then solves `C dT/dt = −nRT (dV/dt)/V + G(Troom − T)` exactly. The walls
store no heat, and the gas is in equilibrium inside.

With the piston locked, each tap changes the temperature by up to 25 K.
At constant pressure or temperature it changes the volume or area by up
to 0.5 L or 0.5 m². In **First law** and **Carnot**, a tap pauses playback
and follows the path forwards or backwards by up to 5% of a leg. The heat
transferred is the difference in Q between the two states. A striped layer
marks insulation (Q = 0), which disables heat transfer. Use the timeline to
cross an insulated leg.

Drag the bar under **Particle colour** to change the temperature. It works
with both the temperature scale and the brightened blackbody comparison.
The end labels show the range of gas temperatures available at the current
point on the path. The middle label names the setting the bar changes.

On phones, switch between the chamber and the plots above the experiment.
In the Carnot lab, compare P–V or P–A with T–S. **Lab guide** explains each calculation.
Under **Export options**, choose **Apparatus SVG** for a snapshot of the machine at its current angle
or **Plot SVG** for the graph. Both work on a phone even when only one
picture is visible. Use **Share this view** to save the settings and position along a path.
See the [control audit](docs/control-audit.md) for checks and known limitations.
Links for the planar gas include `dim=2`.
For local copies, send the file along with the part of the link starting with `#`.
To embed a lab from a copy you host, use a relative URL such as this one.

**PNG** and **Record video** take the apparatus, the plot or both as they stand. A video
records what you do until **Stop and save**, for two minutes at most. **Plot CSV** saves the
numbers behind the plot. **Export JSON** saves every setting and the view, and **Import
JSON** opens such a file again.

```html
<iframe title="Carnot engine" width="100%" height="950"
  src="dist/index.html#carnot?hot=600&amp;cold=300&amp;plot=ts&amp;embed=1"></iframe>
```

## Physics and limits

Gas laws, First law and Carnot follow a fixed amount of monatomic gas
through equilibrium states on reversible paths. The gauge uses the selected
equation of state.
The pressure dial has a fixed logarithmic scale. Each long tick increases
the reading tenfold. The plots adapt their axes to the experiment.
The models assume a single classical gas phase throughout. They omit
condensation, quantum effects and ionisation at the extremes. The parameters
illustrate interactions without modelling any particular substance.

Write X for the size of the sample, v = X/n for its molar size and D for
the number of dimensions. Use moles for n and kelvin for T. Both kPa·L and
(N/m)·m² give joules. The molar gas constant R is the product of the
[SI defining constants](https://www.bipm.org/en/measurement-units/si-defining-constants)
for Avogadro’s number and Boltzmann’s constant.

| Dimension | X | Absolute pressure P | Attraction a | Excluded size b |
|---|---|---|---|---|
| 3D | Volume V (L) | Force per area (kPa) | 0–1200 J·L/mol² | 0–1.2 L/mol |
| 2D | Area A (m²) | Force per length (N/m) | 0–1200 J·m²/mol² | 0–1.2 m²/mol |

### Pressure corrections

Write `P = RT f(v) − a/v²`. Both interacting models start at a = 900 and
b = 0.8 in the units above. Open **Corrections** to compare the signed terms
with the ideal pressure RT/v at the current temperature and molar size.
Setting both sliders to zero recovers the ideal gas. Selecting **Ideal gas**
ignores the slider values.

| Gas | f(v) | Expansion integral F from v₁ to v₂ |
|---|---|---|
| Ideal | 1/v | ln(v₂/v₁) |
| Van der Waals | 1/(v − b) | ln[(v₂ − b)/(v₁ − b)] |
| Virial through the third coefficient | 1/v + b/v² + b²/v³ | ln(v₂/v₁) + b(1/v₁ − 1/v₂) + (b²/2)(1/v₁² − 1/v₂²) |

Expanding the van der Waals factor `1/(1 − b/v)` through `(b/v)²` gives
the virial coefficients `B₂(T) = b − a/(RT)` and `B₃ = b²` in
`Pv/(RT) = 1 + B₂/v + B₃/v²`. The live B₂ reading has units of L/mol in
3D or m²/mol in 2D. B₃ has units of L²/mol² or m⁴/mol² respectively.
The approximation improves as b/v decreases.

### Low-temperature limits

For either interacting equation, differentiating at fixed T gives an
isothermal stiffness `−v(∂P/∂v)ₜ ≥ RT/v − 2a/v²`. Keeping `RTv > 2a`
suffices for positive pressure and stiffness. Each control uses the next
5 K step above its conservative bound, with a minimum of 10 K.

- A locked piston uses the local bound at v₀ = 16/n. With the piston free,
  use `RT₀v₀ > 5a` to allow compression to v₀/2. This gives initial pressure
  `P₀ > 4a/v₀²` on an isobar. Its stiffness is at least `P₀ − a/v²`.
  On isotherms and adiabats under compression, T stays at or above T₀.
- During adiabatic expansion, `f(v) ≤ 1/(v − b)` and D ≥ 2 give
  `Tv ≥ T₀(v₀ − b)` from the entropy formula below. Here v₀ ≥ 8 and
  b ≤ 1.2. For Carnot cycles both hot corners have v ≥ 10, so use
  `8.8 R Th > 2a` for the hot setting.
- The First law paths can cool or compress the gas, so the lab checks `RTv > 2a` along
  all four legs and starts no colder than that allows. Steps by hand that would break
  it do nothing, except in the middle of a load that changes at once.

**Try a dense sample.** Set 2 mol in 8 L at 300 K on the 3D isotherm.
Here v = 4 L/mol. Select **van der Waals** and set both sliders to zero
to get 623.6 kPa. Raise a to 900 J·L/mol². Attraction lowers pressure by
900/4² = 56.25 kPa. Now raise b to 0.8 L/mol. Excluded volume adds
155.9 kPa. Switch to the virial expansion to see that rise approximated by
two terms of 124.7 and 24.9 kPa. Lower a again and watch which coefficient
changes.

### Heat, work and entropy

Heat into the gas and work by it count as positive. Then `ΔU = Q − W`
and `W = ∫ P dX`. Each translational degree of freedom contributes nRT/2
by equipartition. At fixed T the identity
`(∂U/∂X)ₜ = T(∂P/∂T)ₓ − P = a/v²` gives the interaction term on integration,
so `U = n(DRT/2 − a/v)`. Substituting in `T dS = dU + P dX` cancels the
attraction term. The entropy change is `ΔS = nR[(D/2) ln(T₂/T₁) + F]`,
where `F = ∫ f(v) dv` over the interval in the table.

On a reversible adiabat ΔS = 0, so `T₂/T₁ = exp(−2F/D)`. For an ideal
gas, halving X raises T by a factor of 2<sup>2/D</sup>. A 300 K sample
reaches about 476 K in 3D and 600 K in 2D.

A Carnot cycle sets the ratio on the hot isotherm. Each adiabat joins
points of equal entropy, fixing the two cold corners. If the hot stroke
adds entropy ΔS, the cold stroke removes exactly ΔS. The engine delivers
`(Th − Tc)ΔS` of work at efficiency `1 − Tc/Th`. The reverse cycle consumes
the same work. Playback follows the path and cannot predict engine power.

### Particle colour

The dots share the gas temperature. The false-colour palette interpolates
logarithmically between reference temperatures in Gas laws, First law and Carnot.
The controls use equal distances for equal ratios of (T + 180 K), leaving
room for both laboratory and stellar temperatures. The bar previews the
gas colour at each position, with 5 K steps in the linked setting. In **Gas laws**, it sets the final temperature
for isochoric changes and the initial temperature otherwise. During
playback it pauses at the current position. It sets the initial temperature
in **First law** and the nearer corner’s reservoir temperature in **Carnot**.

**Spectrum** switches to the brightened blackbody palette. Each preset
selects the closest reachable gas temperature at this point on the path.
Both 2D and 3D use an ordinary three-dimensional radiator at the same
temperature as a reference. This makes no assumption about gas emissivity.
The curve shows radiance per unit wavelength divided by its own peak.
The wavelength axis is logarithmic, so the area over the coloured band
does not measure the fraction of power in visible light.
The wavelength peak follows [Wien’s law](https://physics.nist.gov/cgi-bin/cuu/Value?bwien),
`λmax T ≈ 2897.772 µm·K`. At 300 K it lies in the infrared at 9.66 µm.
For the hue, weight the visible Planck spectrum
`Bλ ∝ λ⁻⁵ / (exp(hc/(λkT)) − 1)` by the
[Wyman, Sloan and Shirley (2013)](https://research.nvidia.com/labs/rtr/publication/wyman2013simple/)
approximation of the CIE 1931 colour matching functions, sampled every
5 nm from 380 to 780 nm. Hold the ratio of the first two functions fixed
past 640 nm to stabilise the far-red tail of the fit. Convert the sum to
linear sRGB, clip negative channels and normalise the largest to one before
encoding. This discards brightness, making even the negligible visible tail
at room temperature appear red. At 5800 K the peak is near 500 nm, yet the
mix of visible wavelengths looks almost white. At 40,000 K the peak is in
the ultraviolet and the visible mix is blue-white. Tests compare the hues
from 2000 to 8000 K with Krystek’s independent approximation of the
Planckian locus.

### Particle speeds

The histogram samples the same dots that move in the chamber, including
ones obscured by the piston. In the classical canonical ensemble the kinetic
energy separates from position-dependent interactions. Each velocity
component is Gaussian with variance `σ² = RT/M` for molar mass
`M = 0.040 kg/mol`. All three gas models therefore have the same speed
law at the same T, M and dimension.

Integrate the Gaussian over directions to obtain the probability density
for speed u ≥ 0. Circular shells contribute a factor 2πu in 2D and
spherical shells contribute 4πu² in 3D.

| Speed law | Density | Most probable | Mean | Root mean square |
|---|---|---|---|---|
| Rayleigh (2D) | (u/σ²) exp[−u²/(2σ²)] | σ | σ√(π/2) | σ√2 |
| Maxwell–Boltzmann (3D) | √(2/π) (u²/σ³) exp[−u²/(2σ²)] | σ√2 | σ√(8/π) | σ√3 |

The bars fluctuate around the theoretical curve. Wall reflections preserve
speed at fixed piston height. During animation a thermal bath redraws each
particle’s velocity independently at an illustrative rate of 1.25 per playback
second. The dots illustrate equilibrium sampling. The animation does not
resolve pair collisions or determine heat transfer.

See OpenStax on the [first law](https://openstax.org/books/university-physics-volume-2/pages/3-3-first-law-of-thermodynamics)
and the [Carnot cycle](https://openstax.org/books/university-physics-volume-2/pages/4-5-the-carnot-cycle).
The [LearnChemE Carnot lab](https://learncheme.github.io/demos/CarnotCycleIdealGas/)
inspired the two diagrams and heat-pump mode.

### Piston engines and flywheel

The **Carnot** lab describes a thermodynamic limit independent of the
mechanism. **Otto & Diesel** connects an ideal air cycle to a crank,
flywheel and steady load. This is a closed air-standard cycle in one turn.
It replaces combustion and gas exchange with heat transfers and neglects
friction and the inertia of the piston and rod. It does not simulate the
intake and exhaust strokes of a four-stroke engine.

At bottom dead centre, P₁ = 100 kPa, V₁ = 0.5 L and T₁ = 300 K fix the
amount of air through PV = nRT. The ideal diatomic gas has five active
degrees of freedom, so Cᵥ = 5nR/2, Cₚ = Cᵥ + nR and γ = 1.4.
These heat capacities stay constant even at high temperature.

1. Compress adiabatically with compression ratio r = V₁/V₂. From
   `TV^(γ−1) = constant`, T₂ = T₁ r^(γ−1).
2. Add Qᵢₙ. Otto holds volume fixed, giving ΔT = Qᵢₙ/Cᵥ. Diesel holds
   pressure fixed, giving ΔT = Qᵢₙ/Cₚ and V₃/V₂ = T₃/T₂.
3. Expand adiabatically to V₁. This gives T₄ = T₃ (V₃/V₁)^(γ−1).
4. Reject heat Cᵥ(T₄ − T₁) at constant volume. The gas returns to its
   starting energy, so net work equals heat in minus heat out.

The comparison holds compression and heat input fixed. Real engines often
use different ratios. The T–S diagram uses
`ΔS = Cᵥ ln(T/T₁) + nR ln(V/V₁)`. For internally reversible paths,
the enclosed areas ∮ T dS and ∮ P dV agree. The diagram shows volume in
millilitres, so divide the area in kPa·mL by 1000 to obtain joules.

The crank starts at bottom dead centre. Project a rod of length 3.5 crank
radii onto the cylinder axis. The fraction of swept volume above the
piston is `(1 + cos θ + 3.5 − √(3.5² − sin² θ))/2`. Multiply by the
swept volume and add the clearance volume V₂. At r = 10 the 500 mL total
comprises 450 mL swept volume and 50 mL clearance. The [cutaway](labs/slider-crank.js)
puts the rod between two webs, the main bearings outside the webs and the
flywheel beyond the rear bearing. Tests check the rod against both the skirt
and the open end of the cylinder at quarter-degree intervals.

The wheel starts at 1800 rpm with energy K = Iω²/2. At angle θ in radians
the gas has done work W. Back pressure takes P₁(V − V₁) and the load
takes τθ, where τ = Wₙₑₜ/(2π) is constant. The difference is ΔK. Over a
turn the wheel recovers its initial energy. Increasing I reduces speed
variation without changing the cycle work. The animation integrates
dθ/ω in slow motion and holds each instantaneous isochore for one
display second. The rpm readout always follows the energy calculation.

### Four-stroke petrol and diesel

The [four-stroke model](js/four-stroke.js) shares the geometry of Otto &
Diesel. In this view the clock starts at top dead centre and advances by
180° per stroke. The inlet and exhaust strokes have equal pressure p₀ =
100 kPa, so their boundary work cancels. Each active valve lifts in
proportion to sin² θ for its stroke. The operating sequence and assumptions
are in [the piston guide](docs/piston-designs.md).

All gas is calorically perfect air with γ = 1.4. At bottom dead centre
V₁ = 0.5 L. The clearance volume is V₁/r. The well-mixed gas has internal
energy U = PV/(γ − 1) in joules with kPa and litres. The sign convention is
`ΔU = Q + Hₙₑₜ − W`, where Hₙₑₜ is the enthalpy carried in minus the
enthalpy carried out. The gas does positive work as it expands.

With the valves shut, dU + (γ − 1)U dV/V = dQ. Multiply by (V/V₁)^(γ−1)
to get an exact differential on the left. At burn fraction x in time,
the prescribed heat release is Qᵢₙ(1 − cos πx)/2. Simpson quadrature
integrates its derivative times the integrating factor. At the end of the
power stroke the excess energy E above the initial bottom-dead-centre
value U₁ is the full weighted integral. Thus

- `P₃/p₀ = 1 + E/U₁` just before the exhaust opens.
- `Wₙₑₜ = Qᵢₙ − E`. Tests also integrate P dV directly around both turns.

The exhaust opens at 540°. Pressure drops to p₀ at fixed volume. For
adiabatic blowdown with discharge enthalpy cₚT, d(mcᵥT) = cₚT dm gives
T ∝ P^((γ−1)/γ). Residual gas at temperature Tᵣ remains in the clearance
volume after exhaust. During intake, enthalpy brought in by air at Tₐ =
300 K gives incoming mass p₀(V₁ − V₁/r)/(RTₐ). At the end of intake,
`1/T₁ = 1/(rTᵣ) + (1 − 1/r)/Tₐ`. Combining this with the blowdown
relation `Tᵣ/T₁ = (P₃/p₀)^(1/γ)` gives the periodic initial condition
`Tᵣ = Tₐ ((P₃/p₀)^(1/γ) − 1/r)/(1 − 1/r)`.

The fuel settings are teaching examples. The model prescribes a burn
interval following the spark or injection delay. It ignores fuel mass,
reaction chemistry, pressure losses, friction and heat transfer to the
walls. Peak pressure is sampled every degree. The indicated efficiency
uses the work at the piston before mechanical losses.

### Stirling and its regenerator

**Gamma crank.** The [horizontal gamma engine](js/gamma.js) has a hot displacer
tube and a smaller power cylinder connected to the cold end. For crank radius
a and rod length L the fraction of a stroke towards the wheel is

`x(θ) = (L + a − a cos θ − √(L² − a² sin² θ))/(2a)`.

The power piston uses θ, the displacer uses θ plus the selected lead.
In drawing units a = 23 and the rod lengths are 144 and 102 respectively.
The displacer sweeps D = 0.6 m³/kg and the power piston sweeps
B = D(20/26)² by the ratio of bore areas. The stroke is 46 units. Each end
of the displacer has 7 units of clearance, the power head has 8 and the
duct adds the equivalent of 4 more at the power bore. Ignoring rod volume,

- `vₕ = D(7/46 + x_displacer)`
- `v꜀ = D(7/46 + 1 − x_displacer) + B(12/46 + x_power)`

Only the power piston changes v = vₕ + v꜀. Each space stays at its reservoir
temperature. Both have pressure `P = R/(vₕ/Tₕ + v꜀/T꜀)` from conservation
of mass. The hot mass fraction is `f = Pvₕ/(RTₕ)`. The displayed temperature
is the mass average `T = T꜀ + f(Tₕ − T꜀)`. Adding the entropy of the two
regions gives `Δs = cₚ Δf ln(Tₕ/T꜀) − R ln(P/P₀)`. R = 0.287 kJ/(kg·K),
cᵥ = 2.5R and cₚ = cᵥ + R.

The regenerator stores heat when f decreases. Its energy change per kilogram
is `Δe = −ε cₚ(Tₕ − T꜀) Δf`, with effectiveness ε. Heat into the gas and
regenerator together is `q = cᵥ ΔT + Δe + ∫P dv`. On the hot side the
isothermal heat input with perfect recovery is `−vₕ dP`, from the energy
balance including the enthalpy of the gas crossing between zones. Integrating
over one turn and adding the unrecovered heating gives
`qᵢₙ = ∮P dvₕ + (1 − ε)cₚ(Tₕ − T꜀)(f_max − f_min)`. The plotted loop uses
the same slider positions as the drawing. The model neglects pressure losses,
finite rates of heat transfer and leakage.

**Pancake.** The [pancake engine](js/pancake.js) uses the same equations with
its own sizes. One drawing unit is 0.6 mm. The chamber has a radius of 95
units and the displacer 90, with 3 units of clearance at each plate. The power
bore has a radius of 14 and both strokes are 24. The gap round the displacer,
the power head and the hole under it count as cold volume. The charge, about 0.21 g of
air, is set so that the mean pressure over a turn is that of the room, as a slightly leaky piston
would leave it. The room pushes on the back of the power piston at p₀ = 101.325 kPa, so the wheel
gets `m(∫P dv − p₀ Δv)`, which over a whole turn is the same net work. The
wheel starts at 300 rpm. Each space stays at the temperature of its plate. A
real engine falls far short of that, because the air has little time to take in heat.

**Syringes.** The [two-syringe engine](js/syringes.js) is an alpha engine, where
both pistons change the volume: `v = vₕ + v꜀` with `vₕ = A + Sxₕ` and
`v꜀ = B + Sx꜀`. The hot piston uses θ + φ/2 and the cold one θ − φ/2 for a lead φ. Pressure,
heat and work follow from the same equations. One drawing unit is 0.5 mm. The bores have a
radius of 15 units, both strokes are 40 and both rods 90. The tube and the steel wool
count as cold volume. Here too the mean pressure over a turn is that of the room.

**Ideal cams and Pistons only.** Ideal air expands isothermally at Tₕ and compresses isothermally at T꜀.
Each isotherm contributes `w = RT ln(v₂/v₁)` per kilogram. The
fixed-volume transfers between chambers do no work, so for expansion
ratio r the net work is `R(Tₕ − T꜀) ln r`. Here R = 0.287 kJ/(kg·K)
and cᵥ = 2.5R. Both chambers share a single modelled gas temperature.

The regenerator stores a fraction ε of `cᵥ(Tₕ − T꜀)` during cooling and
returns it during heating. The external heat supply is therefore
`RTₕ ln r + (1 − ε)cᵥ(Tₕ − T꜀)`. Perfect recovery gives the Carnot
efficiency. Tests integrate the P–v loop and check the energy balance
of the gas and regenerator together.

The [ideal cam drive](js/stirling.js) guides two piston followers along
separate grooves on one flywheel. Each quarter turn completes one leg. Both pistons move during
each fixed-volume transfer.

**Both flywheel models.** The 1 g charge converts 1 kJ/kg of specific
work into 1 J at the shaft. The wheel starts at 900 rpm with
inertia I and kinetic energy `K = Iω²/2`. A steady load takes the net
cycle work over one revolution, giving `ΔK = W − Wₙₑₜθ/(2π)` for gas work
W and shaft angle θ in radians. The model neglects friction, back pressure
and follower inertia. Playback slows the motion for inspection.

### Brayton gas turbine and combustion

**Run** lets the shaft go. Start it with the starter, light the flame, and give it fuel and load.
Too little air for the pressure and the compressor surges. Too much fuel and the blades melt. See
[how it runs](docs/propulsion-designs.md#a-gas-turbine-that-runs).

For each kilogram of dry inlet air, the burner mixes methane or hydrogen
with oxygen and nitrogen in an O₂ to N₂ mole ratio of 1 to 3.76. The air
ratio λ is the air supplied divided by the amount required for complete
combustion. Increasing λ reduces fuel mass per kilogram of air. The model
uses the lower heating value derived from gas formation enthalpies, so
water leaves as vapour. It omits dissociation, other emissions and heat
losses. Tests check the products against the balanced reactions and
conservation of mass.

The turbine model treats the stream as ideal air throughout, neglecting
the added fuel mass. Air enters at 300 K and 100 kPa. Burning at constant
pressure raises its temperature by `qᵢₙ/cₚ`, with cₚ = 1.0045 kJ/(kg·K).
For pressure ratio r the isentropic compression temperature ratio is
`r^(2/7)`. Divide the ideal temperature rise by compressor efficiency
and multiply the ideal expansion drop by turbine efficiency. Each shaft
work magnitude is cₚ times its temperature change. Net work equals turbine
output minus compressor input. Tests recover `η = 1 − r^(−2/7)` when both
machines are ideal. The final leg represents fresh air replacing exhaust.

### Ramjet

The [ramjet](js/ramjet.js) takes its oxygen from the air and uses flight
speed to compress the incoming stream. The [Brayton burner](labs/combustion.js)
receives air from a shaft-driven compressor. In the ramjet, the highlighted region
follows one air parcel through the duct. Select **Pressure** to compare static
and total pressure, or **Energy** to see the sum of enthalpy and kinetic
energy. The bars under the engine use the chart scale.

Take the engine frame. The freestream has T = 300 K, P = 100 kPa. For ideal
air, γ = 1.4, R = 0.287 and cₚ = 1.0045 in kJ/(kg·K). Specific kinetic energy
`k = u²/2000` in kJ/kg for u in m/s. With no shaft work, `Δ(h + k) = q`.
The definition of stagnation enthalpy gives `cₚTₜ = cₚT + k`. Substituting
`u = M √(1000γRT)` gives `Tₜ/T = 1 + M²/5`. Isentropic deceleration gives
`Pₜ/P = (Tₜ/T)^(7/2)`.

The diffuser retains the chosen fraction of total pressure and slows air
to an illustrative Mach 0.2. The burner adds heat at that
Mach number. The air speeds up as it gets hotter, so its pressure falls:
`dP = −ρu du` gives `Pₜ ∝ Tₜ^(−γM²/2)`, a loss of 2.6% at the first settings.
An isentropic nozzle returns the air to ambient pressure.
With fuel mass neglected and pressures matched,
[specific thrust](https://www.grc.nasa.gov/www/k-12/airplane/ramth.html)
is the exit speed minus the flight speed. Turning off the burner recovers
zero thrust at perfect pressure recovery and drag for a lossy inlet.

**Fly** gives the engine a mass and a drag. Too slow, and drag wins. Above that speed it
gains speed until thrust equals drag again. Hold **Booster** or **Air brake**, cut the
flame, or turn up the heat until the burner wall gives way. See
[how it flies](docs/propulsion-designs.md#a-ramjet-that-flies).
The model omits shock structure, real duct geometry and starting.

### Staged-combustion rocket

The [staged combustion cycle](https://en.wikipedia.org/wiki/Staged_combustion_cycle)
carries its own oxidiser. A preburner produces gas to drive the turbine
and pumps. Its exhaust continues into the main chamber. The [flow
model](js/staged.js) traces how every kilogram gets there. Let x be the
fraction of a stream sent across to the opposite preburner, with F and O
the incoming mass flows of methane and oxygen.

| Cycle | Through turbines | Direct to chamber |
|---|---|---|
| Fuel-rich | F + x O | (1 − x) O |
| Oxidiser-rich | O + x F | (1 − x) F |
| Full flow | (1 − x) F + x O and (1 − x) O + x F | 0 |

The overall mixture balances CH₄ + 2O₂ → CO₂ + 2H₂O using rounded formula
masses of 16 and 32 g/mol for the reactants. Gas formation enthalpies give
`393.51 + 2 × 241.826 − 74.87 = 802.292` kJ per 80 g. The available
chemical power in MW is therefore `(F + O) × 802.292 / 80` for flows in
kg/s. Each preburner consumes all its limiting reactant in this simplified
model, releasing x of the total power. The main chamber releases the
remaining fraction, 1 − x or 1 − 2x. Actual rich combustion is chemically
more complex. This model illustrates routing and heat release, omitting
pump work, pressure, temperature and thrust predictions.

Both propulsion timelines track progress through a steady flow. Their
animations illustrate direction and their intermediate states interpolate
between stations. Playback speed has no physical time scale.

### Rankine steam and vapour compression

Follow one kilogram through steady components. Heat entering the fluid
and shaft work leaving it are positive. Neglecting kinetic and potential
energy changes gives `Δh = q − w` in kJ/kg. Heat exchangers operate at
constant pressure. On T–s and logarithmic P–h diagrams, the saturation
curve encloses liquid–vapour mixtures. Quality x is the vapour mass
fraction. A dash indicates a single phase outside the curve.

**Rankine** pumps saturated liquid water isentropically to boiler pressure.
The boiler heats, vaporises and optionally superheats it. Turbine work
equals the ideal isentropic enthalpy drop times turbine efficiency. The
condenser returns the water to saturated liquid. Subtract pump work from
turbine work and divide by boiler heat to obtain efficiency.

**Refrigeration** compresses saturated R134a vapour. Compressor input is
the ideal enthalpy rise divided by compressor efficiency. The condenser
releases heat and the expansion valve drops pressure at fixed enthalpy.
The evaporator absorbs heat as the remaining liquid boils. Cooling COP
divides this absorbed heat by compressor input. Heating COP is one larger
because the condenser delivers the absorbed heat plus the input work.

Both labs interpolate [property tables](js/fluid-data.js) generated with
[CoolProp](https://coolprop.org/). For the pump, integrating `dh = v dP`
at constant entropy retains the first pressure correction to specific
volume. Tests compare the cycle corners with direct CoolProp evaluations
and check heat and work along each leg. The timeline illustrates process
order and does not represent residence time.

### Ranque–Hilsch vortex tube

Both plots use fixed axes across the full slider ranges. Pressure, inlet
temperature and separation change the curves. The cold fraction moves
the marker along them.

Compressed air enters the [vortex tube](https://en.wikipedia.org/wiki/Vortex_tube)
tangentially. The outer flow travels towards the hot valve while a cold
core returns to the opposite end. Both streams flow simultaneously.
Try `#vortex?split=25&plot=cooling` and move the cold fraction towards 50%.

The [balance model](js/vortex.js) assumes steady, adiabatic flow of dry
ideal air without shaft work. Temperatures refer to streams brought to
rest, with both outlets at 1 bar. For cold mass fraction f, conservation
of enthalpy gives `Tᵢₙ = fT꜀ + (1 − f)Tₕ`. The **Assumed separation**
slider sets the outlet gap D = Tₕ − T꜀ as a fraction of the isentropic
temperature drop `Tᵢₙ[1 − (Pₒᵤₜ/Pᵢₙ)^(2/7)]`. Hence
`T꜀ = Tᵢₙ − (1 − f)D` and `Tₕ = Tᵢₙ + fD`.

If the cold stream warms to Tᵢₙ, the available cooling per kilogram supplied
is `cₚf(1 − f)D` with cₚ = 1.0045 kJ/(kg·K). For a fixed positive gap it
peaks at f = ½. In a real tube the gap also depends on the flow split.
The animation illustrates the flow paths. Real valve behaviour and the
internal fluid dynamics are outside this model.

The entropy generated per kilogram of supply air is
`cₚ[f ln(T꜀/Tᵢₙ) + (1 − f) ln(Tₕ/Tᵢₙ)] + R ln(Pᵢₙ/Pₒᵤₜ)` with
R = 0.287 kJ/(kg·K).

## TeXCast slides

[Five example slides](examples/texcast/thermokit-slides.tex) step through a turn of
the Stirling flywheel, vary the cold fraction of a vortex tube, run Carnot
continuously, follow a four-stroke diesel engine and bring two gases into thermal equilibrium. With [TeXCast](https://github.com/TonyXTYan/TeXCast) installed
separately, run these commands from the ThermoKit root.

```sh
node tools/build.mjs
path/to/TeXCast/tools/texcast -H -S examples/texcast/thermokit-slides.tex
```

The HTML deck and PDF go in `examples/texcast/build/`. The [standalone
script](dist/thermokit-demos.js) registers a component for every lab. Replace
the fragment's `#` in the table above with `thermokit-` to get its name.
For the Brayton burner use `thermokit-combustion`. The temperature component
takes `time=0` before contact and `time=1` at equilibrium. Set `dim=2`
to use planar cells and the 2D equations. The default is `dim=3`. Its plots are
`picture=slope`, `picture=equilibrium` and `picture=atoms`.
Nine Stats labs also have slides in the [example deck](examples/texcast/thermokit-slides.tex).
Try `picture=probability,time=1500` for the exact and sampled Einstein
distributions in `thermokit-entropy`. Stochastic components use seed 42 for
repeatable slide frames. The script draws the same SVG for the live player
and the PDF stills.

```latex
\Component[in=figure,align=center,script=../../dist/thermokit-demos.js,
  width=88,height=56,params={time=0,hot=900,drive=gamma},
  at={2}{time=4,duration=8}]{thermokit-stirling}
```

* Use the lab's settings as parameters. For example, `inertia=0.16` sets the
  wheel inertia in kg·m². Use `picture=flywheel` for the speed plot or
  `picture=strokes` for the two gamma strokes.
* The default picture is the apparatus. Use `picture=chart` for the first graph
  or specify a graph such as `picture=cooling` on `thermokit-vortex`.
* `time` is a position along the path. On a four-leg cycle `time=1.5` is
  halfway through the second leg. Leave it out to animate the HTML component,
  or add `play=off` to hold the initial state. Use TeXCast controls to drive
  parameters on a slide. The full lab page supplies the direct manipulation tools.
* `theme=dark` selects the dark palette. Spatial views default to isometric.
  Pass `depth=flat` to show the front view. Spatial components also
  accept `depth=3d,yaw=24,pitch=37`. For changes between two and three
  gas dimensions use `types={dim=discrete}` to switch at the end of a step.

## Build and check

| Where to work | Source | What to check |
|---|---|---|
| Interactive labs | [Physics](js/), [lab definitions](labs/models.js), [controls](labs/systems.js) and [interface](labs/) | [Lab tests](tests/) and [verification by lab](docs/verification.md#per-lab-inventory) |
| Offline gallery and slides | [Build script](tools/build.mjs) and [TeXCast components](labs/texcast.js) | Rebuild the two tracked [distribution files](dist/) from source |
| Reference values | [Calculations and fixtures](oracle/) | Review regenerated values separately from changes to a solver |
| Proofs and symbolic checks | [Gallery Lean library](lean/), [SymPy](docs/sympy.md) and [Wolfram Language](wolfram/) | [Gallery checks](docs/verification.md#reproduce-the-checks) and Lean coverage for [quantum and relativity](oracle/quantum_gr/Coverage.lean) and [thermal fields](oracle/thermal_fields/Coverage.lean) |
| Numerical backends | [Rust and WebAssembly](rust/), [WebGPU](gpu/) and [shared batch checks](tools/batch_checks.py) | [Quantum and relativity](docs/quantum-gr.md#reproduce-the-checks) and [thermal fields](docs/thermal-fields.md#reproduction) |

Run the following checks from the repository root with Node.js 22.7 or
newer. They use only Node's standard library and leave the tracked files
untouched.

```sh
node tools/from-qmkit.mjs --sums
node tools/build.mjs --check
node --test tests/*.test.mjs
```

The [Pages workflow](.github/workflows/pages.yml) runs these checks on pushes to
`main` and on manual runs from `main`. It publishes what
[tools/site.mjs](tools/site.mjs) writes: a front page with every lab, the labs
themselves under `lab/`, which are `dist/index.html` with a link back to that
page, and `thermokit-demos.js`. Then it checks the live front page against the
tested file. An address such as `ThermoKit/#carnot` goes on to the lab.

The film at the top of the front page is on the branch
[`assets-only`](https://github.com/TonyXTYan/ThermoKit/tree/assets-only), which shares no history with
the source. `assets-only.lock` names the commit of it that `tools/site.mjs` takes. "Play with it" opens
[site/intro/ThermoKit-Flow.html](site/intro/ThermoKit-Flow.html), which is built on the branch
[`claude/interactive-intro-2026-12-27`](https://github.com/TonyXTYan/ThermoKit/tree/claude/interactive-intro-2026-12-27/site/intro).

After changing a source file, run `node tools/build.mjs` to rebuild the gallery
and slides. Commit both generated files with their sources.

Temperature and the eleven Stats labs use [LaTeX equations](tools/contact-equations.py)
embedded as SVG. To regenerate the [Temperature](labs/contact-tex.js) and [Stats](labs/stat-tex.js) modules
after editing those formulae, run `python3 tools/contact-equations.py`
with pdfLaTeX, standalone, amsmath and Poppler’s pdftocairo installed,
then rebuild. The normal build and the offline page need no TeX installation.

[Independent ideal gas reference values](oracle/README.md) come from numerical integration
with 50-digit decimal arithmetic. Run `python3 oracle/reference.py --check` to
reproduce them with the Python standard library. The optional browser test
`python3 tests/browser.py` uses Playwright and Chromium to exercise the bundled
file offline at phone and desktop widths.

To test the generators and batch checks with Node and the Python 3.10+
standard library, run `python3 -m unittest discover -s tests -p 'test_tools_*.py'`.

For the optional numerical checks, use a Python 3.12 virtual environment
and `python3 -m pip install -r tools/requirements.txt`. The [package list](tools/requirements.txt)
covers symbolic checks, fluid tables and numerical sweeps. The batch guides
above list the additional tools for each backend.

To check just the water and R134a tables, install `CoolProp==7.2.0` and
run `python3 oracle/fluids.py --check`. Omit `--check` to regenerate the tables.
The standalone labs and Node.js tests read the bundled data directly.

## Physics verification

All 25 labs have [Lean proofs](docs/lean.md), [SymPy derivations](docs/sympy.md),
[native Rust and WebAssembly calculations](docs/rust.md) and
[Wolfram Language examples](wolfram/README.md). The self-contained gallery
uses JavaScript. In **Lattice gas** and **Ising → Heat bath**, Auto tries
WebGL 2 and falls back to the CPU. Native Rust, scalar WebAssembly and
WebAssembly SIMD128 independently check the same grid updates offline.
The [verification inventory](docs/verification.md)
lists the assumptions, shared reference values and limits for each lab.

The [Physics checks workflow](.github/workflows/physics.yml) runs five parallel
jobs for the gallery on pull requests to `main`, pushes to `main` and manual
runs. It checks Wolfram Language with Mathics3 and WebGL 2 with SwiftShader
on the CPU. The [Pages workflow](.github/workflows/pages.yml) runs separately.

Run `python3 tools/verify.py` for the base gallery checks. With the
[optional tools](docs/verification.md#gallery-options) installed, run all
gallery physics checks locally with

```sh
python3 tools/verify.py --all --wolfram mathics --gpu
```

With Playwright and Chromium, run `python3 tests/browser.py` for controls
and `python3 tests/workbench.py` for layout, menus and links.

A separate collection of 31 models runs without the gallery. The
[first 14 calculations](docs/quantum-gr.md) range from finite Gibbs states
to stellar equilibrium. The next [17 calculations](docs/thermal-fields.md)
cover equilibrium correlations, relativistic gases, free thermal fields
and horizons. Try the accelerated thermometer or compare local and
acceleration temperatures outside a black hole. Run
`python3 tools/check_quantum_gr.py` and `python3 tools/check_thermal_fields.py`
with the documented toolchains.

## Credits

Tony Yan proposed the temperature lab. OpenAI Codex designed and implemented
the experiment, its animations, the lab guide and its verification checks.
Codex also designed and built the statistical mechanics labs.
The [liquid–vapour simulation by Vilas Winstein](https://vilas.us/simulations/liquidvapor/)
inspired the lattice gas experiment. ThermoKit implements the model, sampler,
graphics and interface independently.
Tony also credits **ChatGPT 6.3 Astra** for ThermoKit.

## Reuse

The [MIT licence](LICENSE) covers ThermoKit. [Third-party notices](THIRD_PARTY_NOTICES.md)
identify the local framework files adapted from [QMKit](https://github.com/TonyXTYan/QMKit).
[Page themes](labs/theme.css) use QMKit’s black and white palettes, font stacks and `data-theme` selector.
The offline provenance check follows [SRKit](https://github.com/TonyXTYan/SRKit)'s example.
When adapting work, check the licence of each source file and asset, record the
upstream revision and changes, and carry the required notices in both source and
distribution. Credit teaching references in the lab guide even when writing
the implementation independently.
