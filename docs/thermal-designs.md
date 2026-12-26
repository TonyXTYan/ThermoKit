# Steam power and cooling

Start each experiment at the lab defaults. The readings come from ThermoKit’s
[water and refrigerant cycles](../js/fluids.js) and [air separator](../js/vortex.js).

## Rankine steam turbine

[Cantera’s Rankine example][rankine] pumps liquid water, boils it to saturated
vapour and expands the steam through a turbine. It sets efficiencies for both
machines. The lab assumes an isentropic liquid pump and lets the boiler heat
steam above saturation. The condenser returns the exhaust to liquid water.

**Look for droplets.** Set superheat to zero. About 77% of the exhaust mass
is vapour. Increasing superheat to 100 K raises that fraction to about 85%.
The turbine now handles less liquid at its outlet. The lab tracks the vapour
fraction and leaves droplet formation and blade erosion unresolved.

## Vapour-compression refrigerator

[CoolProp’s compression cycle][refrigeration] allows superheated vapour at
the compressor inlet and subcooled liquid at the valve inlet. The lab takes
both streams at saturation and models the valve as a throttle that preserves
enthalpy. It neglects pressure drops along the two heat exchangers.

**Follow the valve on the pressure–enthalpy plot.** Raise the condensing
temperature from 30 °C to 50 °C. The vapour fraction just after the valve
rises from about 27% to 41%. More liquid has already evaporated before it
reaches the cold space, leaving less to evaporate there.

## Ranque–Hilsch vortex tube

[Dyck, Parker and Straatman’s research tools][vortex] trace simulated
streamlines and compare energy transfer by conduction and shear. In the lab,
the hot and cold streams share one compressed air supply. The model assumes
a temperature separation and balances the outlet enthalpies. The swirling
arrows illustrate the flow directions. They cannot predict local velocities
or how a change of tube geometry affects cooling.

**Compare temperature with cooling.** A 10% cold fraction yields colder air
than a 50% split, but removes less energy per kilogram of supply air. For a
fixed outlet temperature difference, cooling scales with the cold fraction
times the hot fraction. Their product peaks at an even split. This optimum
depends on holding the temperature difference fixed.

## Sources and reuse

The examples informed the comparisons. No code or diagrams were copied.
[Cantera](https://github.com/Cantera/cantera/blob/main/License.txt) uses
three-clause BSD terms. [Nolan J. Dyck’s tools](https://github.com/NauticalMile64/vortex_tube_CFD_tools/blob/main/LICENSE)
and [CoolProp](https://github.com/CoolProp/CoolProp/blob/master/LICENSE)
use the MIT licence. ThermoKit’s [third-party notices](../THIRD_PARTY_NOTICES.md#coolprop)
credit the separate use of CoolProp to generate offline property tables.

[rankine]: https://github.com/Cantera/cantera/blob/01dc5fd1ad71a279fa81ff300ae6031e6d83fa08/samples/python/thermo/rankine.py
[refrigeration]: https://github.com/CoolProp/CoolProp/blob/e965eb08983991dc7c35515c43b9b594508bffec/wrappers/Python/CoolProp/Plots/SimpleCyclesCompression.py
[vortex]: https://github.com/NauticalMile64/vortex_tube_CFD_tools/blob/11dd0bff26c5da72297e4e330e9a0e8da9639798/README.md#streamline-analysis
