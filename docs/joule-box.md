# Joule Box

Open the [Joule Box](https://tonyxtyan.github.io/ThermoKit/lab/joule-box/) and choose **Sealed pot**.
Nothing can get out of the glass, so its water passes 100 °C without boiling. The page says beforehand
at what temperature the glass should give way. Then draw something of your own.

It is a box of squares, like the falling-sand games, in which every square holds real mass and real energy.
[js/joule-box.js](../js/joule-box.js) is the model and draws nothing,
[js/joule-data.js](../js/joule-data.js) holds the material data with their sources and
[js/joule-scenes.js](../js/joule-scenes.js) the scenes. [js/joule-sensors.js](../js/joule-sensors.js) says what thermometers and pressure sensors read. The page is in [labs/joule-box](../labs/joule-box).

## What is exact, and what isn't

A square is 1 cm wide, 1 cm high and 10 cm deep. It holds at most one kind of solid or liquid of mass $m$,
and gas in the room that this leaves.

Kept to rounding, in every scene and while you draw:

- the mass of each element;
- the energy $U+\tfrac12 mv^2+mgh$, together with what you, the hot plate and the air outside put in.
  The page shows both sides of this count and what is missing between them.

Entropy is worked out and never steered. In a closed box it must not fall, and in the tests it never does.

Only roughly right:

- **Motion.** Grains and liquids move by rules on a grid. Slopes rest at the right angle, water finds its
  level and pressures are hydrostatic. Splashes, swirls and the sizes of drops are not predictions.
- **Rates at a surface.** Convection and boiling happen in layers thinner than a square. They enter as
  heat transfer coefficients.
- **Flames.** A flame front is a tenth of a millimetre to a millimetre thick. Its heat, its speed in a still
  mixture and what it leaves behind are right, and its shape is not. It can't cross more than one square
  in a step, 1.2 m/s, which is slower than hydrogen burns.
- **Two clocks.** Heat runs faster than falling, by the factor on the slider, or you would wait an hour for
  the kettle. [The heat clock](#the-heat-clock) says what that costs.
- **Radiation.** Faces are black, look straight along their row or column, and shine through gas without loss.

## Energy and temperature

Nothing ever sets a temperature. Each square has one internal energy $U$, and $T$ follows from it:

```math
U=\sum_k m_k\left(e_k+a_kT+\tfrac12 b_kT^2\right),\qquad c_k=a_k+b_kT .
```

The heat capacities are straight lines in $T$, so with $A=\sum m_ka_k$, $B=\sum m_kb_k$ and
$w=U-\sum m_ke_k$ there is one answer, $T=2w/(A+\sqrt{A^2+2Bw})$. While something melts, $T$ stays at the
melting point and the same equation gives the melted part.

The constants $e_k$ of ice, water and steam differ by the latent heats, and those of a fuel and its smoke
by the heat of burning. So melting, boiling and burning at fixed $U$ need no source term, and none can be
forgotten. Each element has one zero of energy, which nothing that you can measure depends on.

The entropy uses the same $a_k$ and $b_k$, with each gas at its own partial pressure $p_k$:

```math
s_k=z_k+(a_k+r_k)\ln T+b_kT-r_k\ln p_k .
```

A vapour neither condenses nor evaporates where its Gibbs energy equals that of its liquid. This gives the
vapour pressure without a further constant, and with it the boiling point at any pressure:

```math
\ln p_s(T)=\frac{(u_c-Ts_c)-(h_g-Ts_g^\circ)}{r\,T},\qquad \frac{d\ln p_s}{dT}=\frac{L(T)}{rT^2}.
```

$s_g^\circ$ is the entropy at unit pressure. The volume of the liquid is left out, and the vapour is ideal.

## Heat

Two neighbours with heat capacities $C_1$, $C_2$ and conductance $g$ between them approach each other
exponentially. With $C=C_1C_2/(C_1+C_2)$ the heat in a time $t$ is

```math
q=C\,(T_1-T_2)\left(1-e^{-gt/C}\right).
```

Each pair takes this exact step in turn, and good conductors take up to eight rounds of it. So heat only
flows from hot to cold, neither square passes the other, and no step is too long to be stable. Between
centres of squares the two halves conduct in series, $1/g=1/(2k_1d)+1/(2k_2d)$ for the depth $d$.

Three things make that better than still matter would:

| Where | What is used | Source |
|---|---|---|
| Wind along a surface | The still layer is thinner by $0.294\sqrt{Re}$ once $Re>11.6$. The same factor holds for evaporation, and for oxygen on its way to charcoal. | Laminar flat plate, $Nu=0.664\sqrt{Re}\,Pr^{1/3}$, against 2 for half a square of still gas |
| Liquid at a surface | About 1 kW/(m² K) by natural convection, 20 while it boils in bubbles and 0.4 across a film of vapour | Round numbers from the boiling curve of water at 1 atm |
| When the film forms | At a wall hotter than $\tfrac{27}{32}T_c$, with $T_c$ the critical temperature | Spiegler and others (1963) |

Glowing faces trade $\sigma A(T_1^4-T_2^4)$, in the same exponential form.

Evaporation moves vapour until its partial pressure is $p_s$. What leaves takes its enthalpy along, so a
puddle cools itself. Steam in the air condenses to mist, which drifts, sinks and gathers to drops.

## Gas

Speeds stand on the faces between squares, with pressures in the squares. Sound would cross a square in
30 µs. So the pressure at the *end* of the step is solved for, which leaves sound no limit on the step.
Gas that crosses a face takes $\gamma p$ of its own square out of $pV$, with the $\gamma=c_p/c_v$ of the
mixture. The equations for all squares are solved by multigrid sweeps, until no square is off by more than half a pascal.

Then the masses move, always from the square that they leave. With $V$ the room of a square and $V_+$ the
volume that leaves it in the step, all gas that is there or comes in spreads over both:

```math
c=\frac{m+\sum_{\mathrm{in}}c_jV_j}{V+V_+},\qquad m'=cV .
```

This stays positive for any speed. The enthalpy goes the same way, so gas that streams out of a square
does the work $p\,dV$ on what is ahead of it, and what stays behind cools. Kinetic energy comes out of the
warmth on both sides of a face and goes back there when the wind dies down. Gas seeps through a heap of
grains by Darcy's law.

The scheme spreads sharp edges over a few squares, as every first-order one does. Think of it as mixing.

Bubbles in a liquid, and gas that is shut in, are bodies with one pressure each. Water moves from where its
pressure is high to where it is low, which keeps levels even.

## Sensors

A box can have six thermometers and six pressure sensors. Choose one of the two as the tool and press where it should go, or on one that is there to
move it. Drop it outside the box to take it away. The list under each graph has a button for that too. With the keys, the arrows move the brush,
Enter puts a sensor down or picks it up, and Delete takes it away. Undo brings sensors back and leaves the box as it is. A link carries them.
A line starts when its sensor does, and has a gap wherever there is nothing to read.

What a pressure sensor reads:

- **In gas:** $p=\sum_k m_kR_kT/V$ of its own square, the pressure that the model moves the gas with.
- **In liquid at rest:** $p=p_{\mathrm{surface}}+\rho gd$ in the middle of its square, which is $d$ below the surface. The model decides with the same sum
  where a liquid boils and which way it goes. A boiling surface rings, so the sensor takes the middle one of all surfaces of that liquid.
- **In a bubble:** that of the liquid beside it. Surface tension is left out. It would add about 30 Pa to a bubble of 1 cm.
- **Between grains:** that of the air there, and not the weight of the heap.
- **In a solid:** nothing. The squares carry no stress, so there is no such number in the model. Falling and splashing liquid has none either.

The push of moving liquid, $\tfrac12\rho v^2$, is left out. Water moves by whole squares, which are worth 1 hPa each, so a level can lag behind the pressure by some of them.

## Lids, walls and ensembles

| What holds the gas | What stays fixed | What to look at |
|---|---|---|
| **Closed, lets no heat out** | Energy and volume | Entropy never falls |
| **Closed, kept at 20 °C** | The temperature of the walls | The entropy of box and walls together never falls |
| **Open to the air** | Pressure and temperature far away | The count of what blew in and out |
| A lid with a weight | Pressure | The air under it takes $Q/C_p$, not $Q/C_v$ |

A lid moves by $M\dot v=(p_{\mathrm{below}}-p_{\mathrm{above}})A-Mg$. The gas is a stiff spring, so this
too takes the force at the end of the step. The lid gets the work $-\int p\,dV$ of the gas and nothing else.

Glass has a limit of 3.5 bar for each centimetre. The pot has walls of two, so 7 bar more inside than
outside breaks it. If steam filled it as fast as it could, steam and the warm air would get there together with the water at 164 °C.
Yet steam keeps turning to water on the cooler glass. If all of the pressure had to come from boiling the water would be at 173 °C.
The page gives this range, and the pot bursts within it at each of three shapes of the box.

## Fire

A mixture burns as fuel + *o* O₂ → *w* H₂O + *c* CO₂ until fuel or oxygen runs out, at fixed $U$.

- **Where it burns.** A square burns by itself above its ignition temperature. Next to something that hot, a flame eats its way in at the speed that
  it has in a still mixture, 2.1 m/s for hydrogen and 0.42 m/s for ethanol, unless there is less oxygen than a flame needs,
  5 % and 10.5 %. Wood gas is taken like ethanol.
- **What it glows.** 10, 20 and 30 % of the heat of hydrogen, ethanol and wood gas leave as light. These are round numbers. The light is what keeps a log or a pool burning.
- **Wood** chars at a rate $Ae^{-T_a/T}$ all through, and at its surface, where a flame heats the outer skin to about 350 °C long before
  the square behind it. The heat that arrives there and doesn't go on inwards makes gas. All of the wood turns to gas, and no charcoal is left over.
- **Charcoal** burns as fast as oxygen gets to it through the still layer of air.

Under a closed glass a real spirit flame goes out with about 15 % of oxygen left. This one only does once hot gas has burned
what it can reach, and that takes it down to about 2 %. A flame that is stretched and cooled by its own draught is finer than the grid.

Burning is complete, and nothing falls apart at high temperature. So the hottest flames are too hot:
hydrogen in air that starts at 20 °C reaches about 2,900 K at constant volume, where the real products would
have begun to split up again.

## The heat clock

Falling a metre takes half a second, and warming a kettle takes ten minutes. So conduction, radiation, charring and
evaporation run up to 30 times faster than motion, or whatever the slider says. Two things are out of proportion then:
convection carries less heat than it should against conduction, and steam would rush out that many times too fast.
Because of the second one the heat clock slows down while much vapour forms, to as little as a sixth. The page shows the clock as it is.
At 1× everything is to scale. **Same heat, two boxes** runs like that.

## Try this

- **Same heat, two boxes.** Let it run for half a minute. The air under the fixed lid warms about 1.39 times as much as the other.
  Which ratio is that, and why is it a little less than 1.4?
- **Ice in warm water.** Work out the end first: $m_wc_w(T_w-T)=m_i\left[c_i(T_m-T_i)+L+c_w(T-T_m)\right]$. Then compare it with the line on the graph.
- **Steam lifts a weight.** Double the weight. How much hotter does the water have to be? The equation for $d\ln p_s/dT$ above gives it.
- **Moka pot.** The water starts up the pipe long before it boils. The air that is shut in, $V_0$ at $T_0$, has to make room for the water that has left, $V_w$, so
  $\frac{p_0V_0}{V_0+V_w}\frac{T}{T_0}+p_s(T)=p_0+\rho gH$, with $H$ from the water below to the end of the pipe. That gives 74 °C for half of the water and 84 °C for all of it, if the air
  is as hot as the water. In the box it is cooler, so the water has to get hotter. Put a sensor in the air, and see how little pressure it takes. A real pot
  needs more, since the water has to get through the coffee. Water doesn't soak through grains in this model, so there is none in the pot.
- **Why ponds freeze from the top.** Wait until the ice is a few squares thick, and look at the bottom.
- **How long can it burn?** Rub out a hole at the bottom of the glass and one at the top. Which one matters?

## How it is checked

| Check | What it compares | Agreement |
|---|---|---|
| [Python with CoolProp](../oracle/joule_box.py) | Vapour pressure of water, −10 to 150 °C | 4 % |
| | Ice from −40 °C, liquid nitrogen to 92 K, ethanol to 127 °C, dry ice at its triple point | 6, 10, 12 and 7 % |
| | Energy of the gases from 27 to 1,900 °C, ethanol to 1,200 °C | 1 to 2 %, carbon dioxide 8 %, ethanol 5 % |
| | Heats of burning | Exact against the heats of formation, wood gas 0.3 % |
| | Flame temperatures at constant volume, with nothing falling apart | 5 to 6 % too cold, since a straight line for $c(T)$ rises too far above 2,200 K |
| [The same file with SymPy](../oracle/joule_box.py) | The formulas for heat between two squares, $T(U)$, $p_s(T)$, work without heat, gas streaming out, and $ds=du/T$ | Exact |
| [Lean](../lean/ThermoKit/JouleBox.lean) | 11 theorems about single steps | Exact arithmetic |
| [Tests of the model](../tests/joule-box.test.mjs) | Copper bar against the diffusion equation, latent heat, $Q/C_v$ and $Q/C_p$, boiling under a weight, still air, angle of repose, entropy | Limits in the tests |
| [Scenes](../tests/joule-scenes.test.mjs), [their shapes](../tests/joule-sizes.test.mjs), [fire](../tests/joule-fire.test.mjs) | Energy, atoms and the range of temperatures in every scene, then with big brushes of the hottest and the coldest matter one over another | Energy to 0.05 J of some 10⁵, atoms to 10⁻⁸ kg |
| [Sensors](../tests/joule-sensors.test.mjs) | Pressure against $\rho gd$ in still water | 3 Pa |
| | $p/p_0$ against $T/T_0$ in air that is shut in | 0.3 % |
| | Under a weighted lid, on average | 1 % |
| | Over water at 120 °C in a closed box, against CoolProp's steam and the air | 5 %, of which up to 4 % is the vapour pressure |
| | In the moka pot, against the column that it holds up | 0 to 10 hPa more |
| [Long runs](../tests/joule-long-a.test.mjs) | The four wildest scenes for ten seconds | No square hotter, colder or harder pressed than heat and work can make it |

The Lean theorems say that heat between two squares never makes one pass the other and never lowers the entropy, for constant heat capacities;
that transport keeps the mass and leaves nothing negative; that one energy has one temperature; and that atoms balance in all three fires.
They are about exact numbers and one step, not about rounding, nor about how close the grid comes to a real flow.
No Wolfram Language is used here. The page was tried in a stand-in for a browser, and its pictures were looked at one by one.

```sh
node --test tests/joule-*.test.mjs
python3 oracle/joule_box.py
```

## Use the model elsewhere

```js
import { JouleBox } from "./js/joule-box.js";
import { WATER, PLATE } from "./js/joule-data.js";

const box = new JouleBox({ W: 60, H: 40, heatRate: 30 });
box.fill(10, 39, 50, 40, PLATE, 293.15);
box.fill(10, 30, 50, 39, WATER, 293.15);
box.platePower = 2000; // W
box.begin();
for (let n = 0; n < 1200; n++) box.step(); // ten seconds
console.log(box.energyCount(), box.disorder());
```

Lengths are in squares, everything else in SI units. `box.T`, `box.P`, `box.m` and `box.g` hold the state, and
`box.save()` with `box.load(saved)` bring a box back to the last digit. `paint` in
[labs/joule-box/draw.js](../labs/joule-box/draw.js) turns a box into pixels without a browser, as for a slide or a film.

## Speed

A second of the box takes 120 steps, so it keeps up with the clock while a step takes less than 8.3 ms. With 128 by 80 squares
under Node.js 22 on one 2.1 GHz server core, a quiet scene takes 5 to 8 ms and the wildest ones 13 to 20. Where a computer can't keep up, the box
runs slower and no less exactly. Phones and browsers have not been timed.

The time goes mostly to the pressure (about a quarter) and to the gas that moves (a fifth to a third). One sweep of the pressure solver, written in Rust and compiled to WebAssembly, took
10 µs against 22 µs in JavaScript. If everything of that kind gained as much, a step would be about 1.4 times faster, for a second copy of the
physics to keep in agreement. So it stays in one language for now. A graphics card would gain little at this size:
grains, liquids and bubbles move one after another, and that part would have to wait for the card in every step.

## Sources

- Ideal-gas heat capacities, vapour pressures and heats of boiling: CoolProp 7.2.0. Heats of formation and entropies: NIST–JANAF Thermochemical Tables,
  4th ed. (Chase, 1998). Ethanol and dry ice: NIST Chemistry WebBook.
- Metals: *CRC Handbook of Chemistry and Physics*. Basalt: E. C. Robertson, *Thermal Properties of Rocks*, USGS Open-File Report 88-441 (1988).
- Wood: I. Milosavljevic, V. Oja and E. M. Suuberg, *Ind. Eng. Chem. Res.* **35**, 653 (1996), for the heat of pyrolysis of cellulose.
- Film boiling: P. Spiegler, J. Hopenfeld, M. Silberberg, C. F. Bumpus and A. Norman, *Int. J. Heat Mass Transfer* **6**, 987 (1963).
- Water near 4 °C: B. Gebhart and J. C. Mollendorf, *Deep-Sea Research* **24**, 831 (1977).
- Flame speeds: I. Glassman and R. A. Yetter, *Combustion*, 4th ed. (2008), appendix F. Least oxygen: NFPA 69.

The idea comes from falling-sand games such as The Powder Toy. No code, data or pictures were taken from them.
