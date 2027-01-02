# Gas turbines and propulsion

Which component raises the pressure, and where does the energy go? Start each
experiment at the lab defaults. The readings below come from ThermoKit’s
[air](../js/brayton.js), [ramjet](../js/ramjet.js) and [rocket](../js/staged.js)
models. The linked engineering examples illustrate other modelling choices.

## Brayton gas turbine

In OpenMDAO’s [pyCycle turboshaft][pycycle], one turbine drives the compressor
and another delivers output power. The lab combines the expansion
into one turbine and subtracts the compressor demand. It uses fixed component
efficiencies and constant heat capacity. **Run** gives the shaft a speed of its own.

**Trace the work.** At pressure ratio 10 the turbine produces about 670 kJ
per kilogram of inlet air. The compressor takes 330 kJ, leaving 340 kJ for
the external load. Raise the pressure ratio and compare
the new turbine output with the compressor demand.

## A gas turbine that runs

**Run** gives the shaft an inertia: `J ω dω/dt = P_turbine − P_compressor − P_load`, with 1% of
the turbine's power at full speed for friction. [The model](../js/turbine-run.js) is built for
10 kg/s of air, 10 000 rpm and gas of 1500 K. At that point it is the one loop of the lab.

- **Compressor.** Its head against its flow is the cubic of Moore and Greitzer (1986), and the
  work of its blades falls in a straight line. The two touch at the design point. The head peaks
  at 80% of that flow. With less air the flow breaks down.
- **Surge.** Air in the flow path has momentum and the burner holds 1 m³, as in Greitzer's
  model (1976). Past the peak the air turns back and forth a few times a second.
- **Guide vanes.** They narrow the inlet while the shaft is slow. Open ones let in more than the
  hot turbine can swallow at low speed, so the machine surges when you start it.
- **Turbine.** It swallows `ṁ ∝ √(P² − P₀²)/√T`, the ellipse of Stodola. Its blades do best at
  half the speed of the gas, as in an impulse stage.
- **Fuel.** The limiter gives at most 1.1 times the fuel that the pressure stands for. Without it
  you can melt the blades in seconds. They follow the gas with a delay of 4 s.
- **Hot gas.** Air keeps one specific heat, and the flame burns no more fuel than the air has
  oxygen for. Real gas takes more heat above about 2000 K, so the peaks during a surge read
  too high.
- **Trip.** At 120% speed the fuel is cut.

Heat stored in the metal, leaks, cooling air and the mass of the fuel are left out. The map is
typical and belongs to no real machine.

**Try it.** Hold Starter until 20%, press Light flame, and hold Starter again until half speed.
Then raise the fuel and the load in turns. Take the load off at full fuel, and the trip cuts in.

- F. K. Moore and E. M. Greitzer, [A theory of post-stall transients in axial compression
  systems](https://ntrs.nasa.gov/citations/19860037350), 1986
- E. M. Greitzer, [Surge and rotating stall in axial flow
  compressors](https://asmedigitalcollection.asme.org/gasturbinespower/article-abstract/98/2/190/405538/Surge-and-Rotating-Stall-in-Axial-Flow-Compressors), 1976

## Brayton burner

[Cantera’s methane combustor][burner] varies the time a mixture spends in a
well-stirred reactor to investigate flame extinction. The lab assumes complete
combustion at constant pressure. Its flame shows where heat enters the gas.
The model omits reaction rates, flame stability and nitrogen oxide formation.

**Switch fuels.** At the same air ratio, hydrogen produces twice as much
water vapour as methane per kilogram of air. Each mole of oxygen consumed
forms two moles of water with hydrogen and one with methane. Only methane
also supplies carbon.

## Ramjet

The [SUAVE ramjet][ramjet] by P. Goncalves and W. Maier couples a Rayleigh
flow combustor to a nozzle with geometry limits. In both diagrams the incoming
air slows in the inlet, so the engine needs no shaft-driven compressor. The
lab fixes the burner Mach number at 0.2 and matches exit pressure to ambient.
Heating costs a little total pressure, which takes about 1% off the thrust at
Mach 2 and up to 13% at Mach 1.
It leaves out shock structure and the added mass of fuel.

**Turn off the heat.** At perfect inlet pressure recovery, the nozzle returns
the air to flight speed. Reduce recovery to 95% at Mach 2 and the exit speed
falls about 6.4 m/s short of flight speed. The engine now produces drag.

## A ramjet that flies

**Fly** gives the engine a mass and a drag, so that thrust changes its speed:
`m du/dt = F − D`, with `F = ṁ(uₑ − u)` and `D = ½ρu²C A`. It flies level in air of
300 K and 100 kPa, with an inlet of 0.1 m². [The model](../js/ramjet-flight.js) adds
these to the parcel:

- **Shocks.** Above Mach 1 the inlet keeps `1 − 0.075 (M − 1)^1.35` of the total
  pressure, the formula of the specification MIL-E-5008B. The recovery setting
  multiplies it.
- **Two speeds.** Thrust equals drag where the exhaust is faster than the flight by
  half the drag area over the inlet area. There are usually two such speeds. The engine
  comes back to the upper one and falls away from the lower one, so it needs a booster
  to get past it.
- **A fixed nozzle throat.** It passes `ṁ ∝ A Pₜ/√Tₜ`. When that is less than the air
  that arrives, the rest spills round the inlet. When it is more, the shock moves inside
  and wastes pressure until the two agree. The spill drag is left out.
- **The burner wall.** It follows the total temperature of the gas within 3 s and
  burns through at its limit. A real wall has cooling air, so the limit stands for the
  gas temperature that it can take.

The air, the height and the mass stay the same throughout, and the fuel has 43 MJ/kg.
The model ends at Mach 5, where a burner with slow air gets too hot to be of use.

**Try it.** Let the engine go at Mach 0.45. It slows down. Hold Booster until Mach 0.6
and it gains speed by itself to Mach 3.1. Then turn the heat up to 1200 kJ/kg and watch
the burner wall.

## Staged-combustion rocket

Jan Struziński’s [RocketCycles][rocket] models pump power, turbines and
preburner chemistry in full-flow and oxidiser-rich cycles. The lab follows
methane and oxygen into the main chamber, including gas leaving each turbine.
It uses a simple chemical energy balance and omits pump work, operating
pressures and thrust.

**Compare the branches.** At 10% crossfeed, full flow sends all the propellant
through the two turbines. The two preburners together release only 20% of the
available heat in this model. Each consumes its smaller, crossfed share of
the stoichiometric mixture. The chamber releases the remaining 80%.

## Sources and reuse

The comparisons use the linked projects as references. ThermoKit includes
no code or artwork from these examples. Their project licences are
[Apache 2.0 for pyCycle](https://github.com/OpenMDAO/pyCycle/blob/master/LICENSE.txt),
[three-clause BSD terms for Cantera](https://github.com/Cantera/cantera/blob/main/License.txt),
[LGPL 2.1 for SUAVE](https://github.com/suavecode/SUAVE/blob/develop/LICENSE)
and [GPL 3 for RocketCycles](https://github.com/janstruzinski/RocketCycles/blob/main/LICENSE).

[pycycle]: https://github.com/OpenMDAO/pyCycle/blob/ea6f82eaa796fbce412b87ef5dd6bc9ac32b5433/example_cycles/single_spool_turboshaft.py
[burner]: https://github.com/Cantera/cantera/blob/01dc5fd1ad71a279fa81ff300ae6031e6d83fa08/samples/python/reactors/combustor.py
[ramjet]: https://github.com/suavecode/SUAVE/blob/f551a684812cce532752a211e8da2cc89960d401/trunk/SUAVE/Components/Energy/Networks/Ramjet.py
[rocket]: https://github.com/janstruzinski/RocketCycles/blob/4fbb97f8a3ad5ef3bc4d55eb38e726103672f006/README.md#ffsc
