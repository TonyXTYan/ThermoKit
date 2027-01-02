# Piston engines in ThermoKit

Pause each engine halfway through expansion. Which moving part changes the
total volume of gas? Where does the heat enter? The answers distinguish the
mechanisms even when their pressure–volume diagrams look similar.

## Three ways to arrange a Stirling engine

A Stirling engine keeps its gas inside. A flame, a heated plate or another
external source supplies heat through the wall. A regenerator stores some of
the energy carried by gas moving towards the cold end and gives it back on
the return trip.

| Layout | What moves | What to look for |
| --- | --- | --- |
| Alpha | A sealed piston in each of two cylinders, one hot and one cold | Both pistons change the total volume. Gas passes between the cylinders through the heat exchangers. The hot piston needs a seal that tolerates heat. |
| Beta | A displacer and a sealed power piston in a common cylinder | The displacer shuttles gas between the ends. The two parts need clearance throughout the turn, often with one rod passing through the other piston. |
| Gamma | A displacer in one cylinder and a power piston in a separate communicating cylinder | A passage connects the cold space to the power piston. This makes the two motions easy to see. The passage also adds gas volume that neither piston sweeps. |

The [Cambridge Hands-On Science demonstration][chaos] uses a mug to heat a
gamma engine. ThermoKit shows the same division of jobs with a horizontal
heated tube and a separate power cylinder. The [University of
Minnesota ME 4053 design brief][beta] illustrates a beta alternative with
two connecting rods on a common crankshaft. Either arrangement can use
one flywheel. The [MathWorks gamma example][mathworks] connects both sliders
to a single flywheel with the two cranks set a quarter-turn apart.

Both cylinders of the gamma drawing point at the shaft. The blue and orange
rods end on two pins at the hub of one flywheel. The power cylinder is tilted by
40°, which puts its head right above the cold end of the displacer tube. One
straight pipe joins them. The lead slider represents moving one pin round the hub
between runs. It sets the timing of the two strokes, so the angle between the
pins is the lead less the tilt.

### Follow one gamma revolution

In [ThermoKit's gamma model](../js/gamma.js), start with the power piston at
minimum volume. With a 90° lead the displacer reaches maximum hot space
a quarter-turn later. The power piston is still moving outwards. At 180°
the total volume reaches its maximum. During the return stroke more gas
occupies the cold side, reducing the work needed for compression.

The model ignores displacer rod volume. Every increase in hot space caused
by the displacer takes the same volume from the cold space. Only the power
piston changes the total. A route around or through the displacer must remain
open, including at both extremes of travel. Sealing it like a second power
piston would trap two charges and defeat the mechanism.

The hot and cold zones share a pressure. For ideal gas of mass *m*,

**P = mR / (Vₕ/Tₕ + V꜀/T꜀).**

This follows by adding the two zone masses, each equal to PV/(RT). The
displayed mean temperature averages the zones by mass. Gas flow reverses
when the hot-side mass stops rising or falling, which can happen before
the displacer reaches the end of its stroke.

Compare this rounded loop with the [ideal two-piston cycle](../js/stirling.js)
in the [ME 40 Stirling exercise][ideal]. Its two isotherms and two
constant-volume transfers separate the processes for study. Both sliders of
a crank-driven gamma engine move through most of each turn. The two models
also account for heat recovery differently. One follows the internal energy
of a fixed charge during each transfer. The other follows the enthalpy
carried by the mass crossing between zones.

### A gamma engine for small temperature differences

**Pancake** in the Stirling lab has the same parts in another shape. The
chamber is wide and flat, so a large area of each plate meets the air. The
displacer is a loose disc between a hot plate below and a cold plate above.
Air passes round its edge. The power cylinder stands on the cold plate and is open to the cold air below.

Its [calculation](../js/pancake.js) calls the gamma model with other sizes, so
the pressure law above holds here too. The displacer sweeps about 46 times the
volume of the power piston. The expansion ratio is therefore close to 1,
which suits a small difference in temperature.

Where is the power cylinder? Here it stands in the middle of the cold plate and
the displacer rod passes through the plate to one side. Many engines have the
two the other way round. [Penn Clower's build notes][clower] put the
displacer rod "in the middle of the top plate" and the power piston "at the
outside edge", with the flywheel between them on one shaft. [Romanelli's
figure][romanelli] shows the same engine from two sides, and [Animated
Engines][ltd] calls it the most common arrangement. Lifting a wide disc by its
middle keeps it level. A rod to one side has to be stiff, or the disc tilts.
The volumes and so the calculation are the same for both. Seen along the shaft
the cylinder hides the displacer rod, so Flat shows the engine from the side.

### Will it run?

In the ideal engine a load takes exactly the work of each turn, so every engine
runs at every setting. **Real** replaces that with what stops real engines. The
[model](../js/engine-dynamics.js) follows the pressure, the air and its
temperature in both spaces, the regenerator and the wheel through each turn.

- **Standstill.** The equations above go by the angle of the shaft, which fails when the
  wheel hardly moves. There `rock` in `js/engine-dynamics.js` follows the same rates in time:
  the wheel stands while the torque of the air is below the sticking friction, gives way, and
  can swing back. Once it comes round at more than 1.8 rad/s the lab goes by turns again. The
  leak is shut while nothing moves, as grease seals a still plunger. The sealed gamma engine has
  its crankcase at the mean pressure of its air.
- **Energy against entropy.** `js/potentials.js` gives `U`, `H`, `F = U - TS` and `G = H - TS` of
  the air per kilogram. The air of each space counts on its own, `sum m (u - T s)`, since the
  two have different temperatures. Entropy is zero at 300 K and 100 kPa and energy at 0 K.
  The bands under the plot are the heat of a turn and that heat over the wall's temperature.
- **Either syringe can be hot.** With the one behind hotter, the same engine turns the other way.
  The model swaps the two and counts the angle backwards (`swapped`), and the drawing mirrors it.
  A wheel that turns on through the swap is followed in time until it has turned round.
- **The brake pad.** It takes up all of the brake's heat and holds 0.028 J/K on the syringes,
  0.007 J/K on the pancake and 5.7 J/K on the gamma engine. Its grip falls from 450 K to 35% at
  1000 K, where it cracks, within 10 K. It cools with a time constant of 15 s. These are chosen
  for the game: a few times the energy of a hot engine's wheel cracks it.
- **The challenge.** `labs/challenge.js` counts electricity over heat in the last 24 turns, and only
  while the heat that goes in comes out within 4% and the wheel keeps its energy within 5% of the
  work. So heat or speed from before does not count.
- **The textbook cycle.** `textbook()` is the cycle with all of the air at one temperature, two
  isotherms and two steps at constant volume, between the walls and volumes of the engine.
- **A kick from rest.** It goes on from where the wheel stands. If the air would throw the
  wheel back there, the hand first turns it at 120 rpm to just past dead centre and flicks it
  there. That work is the hand's, and the balance of the turn leaves it out.
- **Starting by heat.** An engine first stands a few degrees past dead centre (`parked`). The
  lever of the air is short there, so the pressure rises before the wheel gives way, and the
  push is then enough for the first compression. From where a wheel comes to rest by itself,
  half way out, heat only makes the syringes creep to a new balance. Add heat leaves the wheel
  where it is, so a kick has to start them there.
- **Hands.** A kick and the starting push give the wheel an impulse `J`, so its speed rises by
  `J / I`. `J` is what brings the first wheel of each design to 60 rpm: 3.8 mN·m·s for the
  syringes, 2.5 mN·m·s for the pancake and 0.50 N·m·s for the gamma engine. Add heat and Remove heat move the wall temperatures themselves while they are
  held, and the walls go back with a time constant of 5 s. Brake adds a constant torque to the
  friction. The parts break near 200 K, and near 1000 K, or 1600 K for the gamma engine, whose
  setting goes to 1500 K. Each new part draws its own limit within 10 K of that. That is for fun and not a strength calculation.
- **Heat transfer.** Each wall gives `h A (T_wall − T_air)`. The areas come from the
  drawing. Work per turn falls as the speed rises.
- **Regenerator.** It has a straight profile between two ends whose temperatures
  the air sets. Nothing holds them at those of the walls, so it cannot supply heat
  of its own.
- **Friction.** `T_f (0.7 + 0.3 n/n₀ + 1.5 exp(−n/0.15 n₀))`, for a rated speed n₀.
  It is three times as large at rest as when the parts slide.
- **Generator.** With `s = r/(r + R_load)`, its torque is proportional to `s n`, and
  `1 − s` of its power reaches the load.
- **Wheel.** `dK/dθ` is the torque of the air, less the other two.

| Design | h (W/m²K) | Friction T_f | Short-circuit torque at n₀ | n₀ |
|---|---:|---:|---:|---:|
| Gamma crank | 120 | 0.5 N·m | 6 N·m | 900 rpm |
| Pancake | 10 | 1 mN·m | 4 mN·m | 200 rpm |
| Syringes | 60 | 3.5 mN·m | 20 mN·m | 400 rpm |

These four columns are plausible figures, not measurements of an engine. They
set where each engine runs, so read the map for how the limits move and not for
the exact temperature at which yours will start. With them, and a push to
60 rpm at 20% load, the syringes need about 540 K on the hot side to start and
keep running down to about 490 K. A harder push closes most of that gap. The
pancake starts near 318 K above a plate at 293 K.

The model leaves out the pressure drop in the gaps, heat that leaks along the
walls, and the masses of the pistons and rods.

### Two syringes, an alpha engine to build

**Syringes** is the engine that many students make. Two glass syringes lie side
by side, a tube with steel wool in it joins their tips, and both plungers turn
one flywheel. Both pistons are sealed, which makes it an alpha engine.

The [calculation](../js/syringes.js) uses the same pressure law. With hot and
cold travel xₕ and x꜀ the two volumes are Vₕ = Vₕ₀ + Sxₕ and V꜀ = V꜀₀ + Sx꜀,
where S is the volume that each plunger sweeps. The hot crank is ahead by the lead φ.
Measured from the smallest volume, the cranks are at θ + φ/2 and θ − φ/2. The
equal rods make the total volume the same at θ and −θ, so it is smallest at 0°
and largest at 180°. The air in the tube and the steel wool counts as cold.

Flat looks down at the board. From the side one syringe would hide the other.

## Carnot and the reversible limit

The [OpenStax Carnot cycle][carnot] needs two reservoirs and a way to
insulate the gas. In [ThermoKit](../js/thermo.js) the piston first moves
out while heat enters at the hot temperature. It continues out under
insulation until the gas reaches the cold temperature. Compression then
rejects heat to the cold reservoir before insulated compression returns the
gas to its starting point.

The piston illustrates a succession of equilibrium states. Playback time
does not specify shaft speed or engine power. Try changing the gas model at
fixed reservoir temperatures. The loop area can change while the reversible
efficiency remains 1 − T꜀/Tₕ, with both temperatures in kelvin.

## Otto and Diesel on the same crank

The [ME 40 Otto][otto] and [Diesel][diesel] exercises use the same
air-standard comparison as [ThermoKit](../js/engine.js). Both compress
and expand a closed charge adiabatically and reversibly. Pause at the
start of heat addition.

| Model | What the piston does as heat enters | What the pressure–volume plot shows |
| --- | --- | --- |
| Otto | Remains at top dead centre | Pressure rises vertically at fixed volume. |
| Diesel | Starts its outward stroke | Volume increases at constant pressure until heat addition ends. |

Both reject heat at bottom dead centre. The animation holds the crank at
dead centre to make instantaneous heat exchange visible. The model fits
one closed loop into 360°. A conventional four-stroke engine also needs
intake and exhaust strokes, completing a cycle in 720°. The
[Cantera diesel example][cantera] shows how valves and injection near top
dead centre enter that longer sequence. The lab's heat arrows stand for
energy crossing the model boundary. They do not specify valve or ignition
timing.

## Two crank revolutions in the four-stroke lab

Switch to **Four-stroke** for the valve events and finite burn interval.
**Petrol** uses a premixed charge. **Diesel** admits only air on the first
stroke. The [Cantera example][cantera] illustrates how valve flows and
fuel injection can be modelled with finite rates. ThermoKit uses the
following simplified schedule to isolate the effect of heat release.

| Crank angle | Mechanical event | Energy transfer |
| --- | --- | --- |
| 0–180° | Inlet opens as the piston moves down | Gas entering brings enthalpy. |
| 180–360° | Both valves shut, piston rises | Compression raises temperature. The spark or injection can occur before top dead centre. |
| 360–540° | Expanding gas drives the piston down | Heat release can continue while the gas does work. |
| 540–720° | Exhaust opens, then the piston rises | Pressure first falls at fixed volume. Hot exhaust leaves and a small residual remains. |

The example spark fires 15° before top dead centre and starts a 36° burn.
Diesel injection starts 8° before top dead centre. An illustrative 8° delay
precedes the 54° burn. The spray symbol lasts through the first half of
the burn. The larger view of the plug or nozzle is a timing aid. The lab
does not compute flame shape or predict ignition. See the [energy balance
and residual gas derivation](../README.md#four-stroke-petrol-and-diesel).

### Check the moving parts

The [EXUDYN piston engine example][exudyn] separates the shaft bearings,
crank webs and offset crankpin. A connecting rod pivots on that pin and on
the piston's gudgeon pin. The cylinder guides the piston along one axis.
A flywheel on the shaft stores energy between strokes and needs axial
clearance from the rod's sweep.

Two checks help when inspecting a cutaway.

1. Follow both ends of the rod for a full turn. If its length is *L* and
   the crank radius is *a*, its axial projection is
   √(L² − a² sin² θ). The piston travels 2a. Measure this in the mechanism's
   plane because an angled view foreshortens the rod.
2. Check the gas space above the crown. ThermoKit sets the **total volume
   at bottom dead centre** to 500 mL. At compression ratio 10 the clearance
   volume is 500/10 = 50 mL and the swept volume is 450 mL. Calling this a
   500 mL displacement would overstate the stroke volume.

These are kinematic and thermodynamic teaching models. Bearing loads,
lubrication, thermal expansion, leakage and friction would all need separate
checks before building hardware.

## Sources and credits

The linked teaching materials and simulations informed this comparison.
ThermoKit uses its own diagrams and calculations.

- MathWorks, [Gamma Stirling Engine][mathworks], example archived in GammaStirlingEngineParams.
- Cambridge Hands-On Science, [Engines][chaos], working gamma and four-stroke demonstrations.
- University of Minnesota, [Stirling Engine Analysis & Flywheel Design][beta], ME 4053, 2025, course brief archived by Chenshuo Aiden Wang.
- MTSN Lab, ME 40 thermodynamics notebooks on [Stirling][ideal], [Otto][otto] and [Diesel][diesel] cycles.
- OpenStax, Rice University, [University Physics Volume 2, The Carnot Cycle][carnot].
- Johannes Gerstmayr, [EXUDYN piston engine example][exudyn].
- Cantera developers, [Diesel-type internal combustion engine simulation][cantera].

[mathworks]: https://github.com/huangyuxin1217/GammaStirlingEngineParams/blob/64b5aa73a4dbd5bc5e8980e289e2571bea088a2d/GammaStirlingEngineExample/GammaStirlingEngineExample.m
[chaos]: https://github.com/Cambridge-Hands-On-Science/Experiments/blob/86d0cee0a1fdd5dac68ec9d8f43e0262f6b6fc9b/Experiments/Engineering/Engines.md
[beta]: https://github.com/chenshuo-aiden-wang/Stirling_Flywheel_Analysis/blob/7c394ad9283969d470fd4269057fae054694c0c9/project_folder/Project01_StirlingEngine_description.pdf
[ideal]: https://github.com/mtsn-lab/me40/blob/558d1216a7922c5a2f353de24a097a6d486fd7a4/scripts/stirlingCycleAir.ipynb
[clower]: https://www.steamengine.com.au/stirling/models/low-temperature-stirling-engine-by-penn-clower
[romanelli]: https://arxiv.org/html/2003.07157v1
[ltd]: https://animatedengines.com/ltdstirling.html
[otto]: https://github.com/mtsn-lab/me40/blob/558d1216a7922c5a2f353de24a097a6d486fd7a4/scripts/ottoCycle.ipynb
[diesel]: https://github.com/mtsn-lab/me40/blob/558d1216a7922c5a2f353de24a097a6d486fd7a4/scripts/dieselCycle.ipynb
[carnot]: https://github.com/openstax/osbooks-university-physics/blob/12ebc76dc68a2026b8f6a7b876234d438568836d/modules/m58406/index.cnxml
[exudyn]: https://github.com/jgerstmayr/EXUDYN/blob/ab699d7f177609a6c40750702187140d28457c07/python/Examples/demos/pistonEngine.py
[cantera]: https://github.com/Cantera/cantera/blob/01dc5fd1ad71a279fa81ff300ae6031e6d83fa08/samples/python/reactors/ic_engine.py
