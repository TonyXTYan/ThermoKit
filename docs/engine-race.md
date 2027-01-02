# Same heat, every engine

[The lab](https://tonyxtyan.github.io/ThermoKit/#race) gives five engines 1000 J of heat each,
from the same hot side, and lets each leave its waste at the same cold side. Each one winds up
a weight with its work. The dashed line is the height of the Carnot limit, Q(1 − T꜀/Tₕ).

Press an engine to tune it. The others keep their settings.

## The five cycles

[`js/race.js`](../js/race.js) works out one kilogram and then takes as much as 1000 J needs.

| Engine | Heat goes in | Its own setting |
|---|---|---|
| Stirling | at Tₕ, and what the regenerator misses on the way there | Regenerator |
| Otto | at constant volume | Compression ratio |
| Diesel | at constant pressure | Compression ratio |
| Brayton | at constant pressure | Pressure ratio |
| Rankine | while the water warms, boils and is superheated | Boiling temperature |

Air has γ = 1.4 and constant heat capacities. The Stirling engine expands its air threefold.
Rankine uses the steam tables of its own lab, which reach 200 K over the boiling point.

**Machine quality** e is one number for all. Expansion gives e times its ideal work, and
compression takes 1/e times its own. For Rankine it applies to the turbine alone.

## What to look for

- The limit asks for all the heat at Tₕ and all the waste at T꜀. Only the Stirling engine with a
  perfect regenerator does that.
- Otto and Brayton depend on how hard they squeeze and not on Tₕ. Where the squeezed air
  reaches Tₕ they reach the limit, and can take no heat at all. Past it the lab says **Stalled**.
- **Size** shows the price: close to the limit each kilogram of air does less work.
- The gap under the line is T꜀ times the entropy that the engine made.

## What is left out

Friction, leaks, burning, the time that heat needs and the limits of materials. Playback has
no physical time scale: the weights rise at one rate so that they can be compared.

[The tests](../tests/race.test.mjs) hold each engine against its own lab, and the
[independent references](verification.md) repeat the four air engines in SymPy, Rust and the
Wolfram Language. Two Lean theorems cover the limit.
