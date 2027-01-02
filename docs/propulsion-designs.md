# Gas turbines and propulsion

Which component raises the pressure, and where does the energy go? Start each
experiment at the lab defaults. The readings below come from ThermoKit’s
[air](../js/brayton.js), [ramjet](../js/ramjet.js) and [rocket](../js/staged.js)
models. The linked engineering examples illustrate other modelling choices.

## Brayton gas turbine

In OpenMDAO’s [pyCycle turboshaft][pycycle], one turbine drives the compressor
and another delivers output power. The lab combines the expansion
into one turbine and subtracts the compressor demand. It uses fixed component
efficiencies and constant heat capacity, so it cannot predict shaft speeds.

**Trace the work.** At pressure ratio 10 the turbine produces about 670 kJ
per kilogram of inlet air. The compressor takes 330 kJ, leaving 340 kJ for
the external load. Raise the pressure ratio and compare
the new turbine output with the compressor demand.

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
