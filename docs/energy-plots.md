# Energy, entropy and lost work in the engine labs

The engine, jet and rocket labs share two plots, a way to compare two runs, and goals. [`labs/energy-ui.js`](../labs/energy-ui.js)
says which lab has which, and [`js/energies.js`](../js/energies.js) and
[`js/lost-work.js`](../js/lost-work.js) work out the numbers.

## Energy against entropy

`H = U + PV`, `F = U − TS` and `G = H − TS`, drawn against S. F and G depend on where S is
zero, so compare them within one lab only.

| Labs | Fluid | Zero of S |
|---|---|---|
| Four-stroke, Brayton, burner, ramjet, vortex tube | A kilogram of ideal air | 300 K and 100 kPa |
| Otto and Diesel | The air in the cylinder, in J | 300 K and 100 kPa |
| Carnot | The gas in the cylinder, in J | 300 K in 10 L, or 10 m² in 2D |
| Rankine, refrigeration | Water, R134a | That of the property tables |
| Staged combustion | Methane, oxygen and their products | Absolute, from tables at 298.15 K |

The dashed line is saturation. G is level across it, because liquid and vapour in
equilibrium have the same Gibbs energy. U and F have a gap near the critical point, where
the tables hold no volume.

The rocket's model has no temperature. Its plot therefore keeps the gases at 298.15 K and
1 bar and follows only what they are made of. Each stream mixes completely, and the part
that has burnt grows evenly through a burner. The vortex tube has three streams at once and
no states between them, so the dashed lines only join them.

## Lost work

A step that makes entropy `S_made` loses the work `T₀ S_made`, where T₀ is the temperature
outside. The band starts as what goes in, and every step takes its loss.

- **Fuel** counts as work. Burning methane with oxygen at 298 K frees as much Gibbs energy
  as enthalpy, to within 0.2%, so nearly all of the heat could have been work.
- **Exhaust, jet and condenser** lose what the fluid could still have done on its way to T₀.
- **A jet** gives the aircraft thrust times flight speed. The air left behind keeps
  the energy of its motion, which counts with the jet. Without enough heat the
  engine is a drag, and then the band starts with the work against it.
- **A refrigerator** stands at 25 °C and keeps a space as cold as its evaporator. A heat
  pump takes heat outdoors at the evaporator's temperature and warms a room as
  hot as its condenser.
- **Carnot** loses nothing. Its band is the work that the heat can do between its two
  reservoirs.

## Keep a curve

**Keep this curve** leaves the present run on the plot, dashed, while the settings change. Both
share their axes. A shared link carries it along, as `keep=`.

## Goals and knock

Each engine lab has three goals, which the page remembers on this device only. None is met
at the first settings, and [the tests](../tests/goals.test.mjs) find settings that reach each.

The petrol goals ask for no knock: the last of the charge must not light by itself before the
flame gets there. [`js/knock.js`](../js/knock.js) adds up time over ignition delay along the
pressure of the cycle, as J. C. Livengood and P. C. Wu did (*Symp. Combust.* **5**, 347, 1955).
The delay is that of A. W. Douglas and P. Eyzat (SAE 780080, 1978), for 98 octane at 3000 rpm
and a charge with γ = 1.33. It is an estimate beside the cycle and changes nothing in it.

## What is left out

Pressure losses, friction and heat through the walls count only where a lab's model has them.
