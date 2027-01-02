# Joule Box

Open the [Joule Box](https://tonyxtyan.github.io/ThermoKit/lab/joule-box/). It starts with a moka pot on the heat, and the first coffee comes after about 14 seconds
of the box. Then choose **Sealed pot**.
Nothing can get out of the glass, so its water passes 100 °C without boiling. The page says beforehand
at what temperature the glass should give way. Then draw something of your own.

It is a box of squares, like the falling-sand games, in which every square holds real mass and real energy.
[js/joule-box.js](../js/joule-box.js) is the model and draws nothing,
[js/joule-data.js](../js/joule-data.js) holds the material data with their sources and
[js/joule-scenes.js](../js/joule-scenes.js) the scenes. Point at a tool, a material or the name of a setting to read what it does. [js/joule-sensors.js](../js/joule-sensors.js) says what thermometers and pressure sensors read. The page is in [labs/joule-box](../labs/joule-box).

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
pressure is high to where it is low, which keeps levels even. Small shut pockets are solved to 0.3 Pa: what is left over in
one rings, louder with every step, and water would creep up against its pressure.

## Finer squares

Squares are 1 cm wide. **Squares** in the settings cuts each into 4 of ½ cm, 9 of ⅓ cm or 16 of ¼ cm: the same box with the same masses and energies, in more
detail. The moka pot starts with ½ cm and with the box close round it, since its pipe is only 2 cm wide. What stands for a real size, like the still layer at a surface, the glass of a pot or a large bubble, stays as large in centimetres.

With **Box** at *Large, for a fast computer* the scene is another, larger pot that fills the box, drawn at the size of the squares and not cut from squares of 1 cm: a sloping
boiler with a copper base and a valve, a funnel that widens into the basket, a column with a cap and two side openings, a spout, a lid and a handle. In a box of 178 × 112 cm it is
1.7 times as high as the usual one, so it is about 215 squares high with ½ cm, and its pipe is 8 wide where the usual one has 4. The plate gets more power, as the water it has to heat grows with the
square of the size. It starts with hot water, at 90 °C, which saves a few hundred steps. With squares of 1 cm it brews at up to 2.2 atm. With ½ cm it has 80,000 squares, about three times as many as the usual pot.

In code, `start("moka", { fine: 2 })` does it for a scene and `box.refined(2)` for any box that hasn't started yet.

A liquid moves by whole squares, and that shows most in small shut spaces. When one square of volume $V_1$ leaves the pot, its gas of volume $V$ spreads and the pressure drops by

```math
\Delta p\approx\gamma p\,V_1/V .
```

So a graph of the pressure has teeth. In the moka pot each half of the boiler has about 100 cm² of gas, so they are 1,400 Pa high with squares of 1 cm. With ½ cm they are
310 Pa, about a quarter. What the pressure needs over the weight of the water that it holds up falls to a third. The price is time: a step takes about 5 times as long with ½ cm,
12 with ⅓ and 25 with ¼.

## Water through coffee

A square with ground coffee or a sieve holds its solid, water in the pores, and gas in what is left of them. Coffee is a bed of 400 kg/m³: 30 % solid,
34 % pores inside the grains and 36 % between them. The volume that seeps through an area $A$ follows Darcy's law with the viscosity of water at its temperature,

```math
Q=\frac{KA}{\mu(T)}\,\frac{\psi_1-\psi_2}{d},\qquad\psi=p+\rho gz .
```

- **Full squares** take in as much as they give, and that sets their pressure. All of them are solved together.
- **Others** have the pressure of the gas in them less the suction of the pores. Gas seeps so easily that its own pressure is taken to be in balance.
- **Water comes out** only where its pressure is above that of the gas outside. The pores inside the grains keep theirs, so spent coffee stays wet.
- **It boils** in the pores where the pressure falls below that of its vapour.

$K=4\times10^{-13}$ m². In moka pots 0.7 to 4, 9 and 23 times $10^{-13}$ m² have been measured, so your own pot may take a fifth or six times as much pressure.

The reactions that make the taste happen in the roaster. In the pot, what is soluble comes out of the grains by diffusion, and that needs no chemistry:

```math
\frac{ds}{dt}=-\frac{s}{\tau(T)}\left(1-\frac{c}{c_{\max}}\right),\qquad\tau(T)=42\ \mathrm{s}\times\frac{363\ \mathrm{K}}{T}\,\frac{\mu(T)}{\mu(363\ \mathrm{K})}.
```

$s$ is what is left of the 30 % that dissolves, $c$ its concentration in the pores and $c_{\max}=212$ kg/m³. The dissolved part goes with the water from there on. It weighs and warms nothing.

How strong the cup gets, and how much of the grounds ends up in it, after 720 s with the pot off the heat. This is the usual pot in the box that the page opens, 73 × 66 cm, with the seeds from 5 on.
The cup is all water above the coffee, that in the column included. After ± stands how much single runs differ, since boiling is partly down to chance:

| Squares | Runs | Water in the cup | Share of the grounds | Strength |
|---|---|---|---|---|
| 1 cm | 6 | 3.35 ± 0.10 kg | 27.9 ± 0.4 % | 3.60 ± 0.07 % |
| ½ cm | 6 | 3.15 ± 0.11 kg | 27.8 ± 0.4 % | 3.82 ± 0.11 % |
| ⅓ cm | 6 | 3.11 ± 0.10 kg | 27.7 ± 0.5 % | 3.86 ± 0.17 % |

How much of the grounds dissolves hardly depends on the squares. The strength rises from 1 to ½ cm, as the water leaves a shallow layer in whole squares and a larger square takes more of it along. From ½ to ⅓ cm
it stays the same within how much single runs differ, so ½ cm is fine enough here. It once went on climbing, to 4.3 %: bursts of steam blew water out of the pores as mist then, the more the finer the squares.
Both numbers lie above the 3.4 % and 22 % measured for a fine grind, so the model isn't confirmed by them. The pot comes off the heat when the first quarter of a kilogram has come over the top, whatever the squares.

Left out: grounds don't swell or shift, one rate stands for fines and coarse grains alike, and the suction of 1 kPa is a cautious guess. Oils, acids and aroma are not told apart.

## Sensors

A box can have six thermometers and six pressure sensors. Choose one of the two as the tool, beside the picture or with **Add one** over its graph, and press where it should go, or on one that is there to
move it. Drop it outside the box to take it away, or press on it with the eraser. The list under each graph has a button for that too. With the keys, the arrows move the brush,
Enter puts a sensor down or picks it up, and Delete takes it away. Undo brings sensors back and leaves the box as it is. A link carries them.
A line starts when its sensor does, and has a gap wherever there is nothing to read.

Single squares ring, above all in boiling water, and a real gauge would not follow that. So a point on a graph is the mean of the readings since the last one, and
the paler band behind the line goes from the lowest to the highest of them. When there are too many points, two become one, and the band still has both extremes.
**Save the log as a table** gives a CSV file with the two clocks, and mean, lowest and highest for each sensor.

With **Sensors** at **With what they read**, in the settings for the look, each one has its temperature or pressure beside it in the picture, also in a picture that you save. That number and the one in the
list are the mean of all steps since they last changed, five times a second.

What a pressure sensor reads:

- **In gas:** $p=\sum_k m_kR_kT/V$ of its own square, the pressure that the model moves the gas with.
- **In liquid at rest:** $p=p_{\mathrm{surface}}+\rho gd$ in the middle of its square, which is $d$ below the surface. The model decides with the same sum
  where a liquid boils and which way it goes. A boiling surface rings, so the sensor takes the middle one of all surfaces of that liquid.
- **In a bubble:** that of the liquid beside it. Surface tension is left out. It would add about 30 Pa to a bubble of 1 cm.
- **Between grains:** that of the air there, and not the weight of the heap.
- **In coffee or a sieve:** that of the water where the pores are full, and else that of the air in them.
- **In a solid:** nothing. The squares carry no stress, so there is no such number in the model. Falling and splashing liquid has none either.

The push of moving liquid, $\tfrac12\rho v^2$, is left out. Water moves by whole squares, which are worth 1 hPa for each centimetre, so a level can lag behind the pressure by some of them.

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
  5 % and 10.5 %. Methane runs at 0.40 m/s and needs 12 %. Wood gas is taken like ethanol.
- **What it glows.** 10, 15, 20 and 30 % of the heat of hydrogen, methane, ethanol and wood gas leave as light. These are round numbers. The light is what keeps a log or a pool burning.
- **Wood** chars at a rate $Ae^{-T_a/T}$ all through, and at its surface, where a flame heats the outer skin to about 350 °C long before
  the square behind it. The heat that arrives there and doesn't go on inwards makes gas. All of the wood turns to gas, and no charcoal is left over.
- **Charcoal** burns as fast as oxygen gets to it through the still layer of air.
- **Magnesium** does the same, as Mg + ½ O₂ → MgO with 601 kJ for each mole. Its vapour burns over it, so 60 % of the heat goes to the flame, and all of it once the ribbon is at 1,090 °C, where it boils.
  The oxide leaves as white smoke. In life it also burns in steam and in carbon dioxide. Here it needs oxygen.
- **Smoke** is a dust that goes wherever the gas goes. Each speck counts as one large molecule, so that it has its mass and heat and next to no pressure. It doesn't settle.

The **Fire** tool is a gas burner with air to spare. It lets burnt gas at 1,630 °C into the squares of gas under the brush, and warms what is solid there with half the power of the brush for heat. What it brings is counted as put in by hand.

Under a closed glass a real spirit flame goes out with about 15 % of oxygen left. This one only does once hot gas has burned
what it can reach, and that takes it down to about 2 %. A flame that is stretched and cooled by its own draught is finer than the grid.

Burning is complete, and nothing falls apart at high temperature. So the hottest flames are too hot:
hydrogen in air that starts at 20 °C reaches about 2,900 K at constant volume, where the real products would
have begun to split up again.

## Fireworks

Rockets, stars, powder and fuses are one substance in this model, which brings its own oxygen. It is defined by what comes out of it, 12 % nitrogen, 33 % carbon dioxide and 55 % smoke by mass, and by its heat, 3 MJ/kg.
These are round numbers near those of old gunpowder. What is in it the model doesn't know, and nothing here says how to make it. A square holds only a pinch of it, and the four kinds differ in how long that burns.

- **A rocket** gains $\Delta v=v_e\,\Delta m/m$ in each step from an exhaust at $v_e=450$ m/s. 1.1 % of its mass lifts it. What it gains in speed is taken from the heat of the exhaust. Then it bursts into about 40 stars, and a quarter of it
  burns at once to light and throw them, at some 3.4 m/s. That speed is chosen for a box of this size.
- **The colours** are those of metal salts: red for strontium, green for barium, blue for copper, yellow for sodium, and violet for red and blue together. Only the picture knows them.
- It needs no air, but it waits while water touches it, until it has a bubble of its own. Nothing burns above 50 atm, or powder that is shut in between walls would reach hundreds. Glass bursts long before that.
- What gets hotter than 2,500 K shines the rest away, as thick smoke does.

## Taking water apart

Between a plus and a minus electrode in the same water a current flows, and $2\,\mathrm{H_2O}\to2\,\mathrm{H_2}+\mathrm{O_2}$. All water in the box counts as thin lye, 1 mol of sodium hydroxide in a litre, with $\sigma=20$ S/m. Pure water would hardly conduct.

The potential $\varphi$ in the water follows $\nabla^2\varphi=0$, with both electrodes at a fixed value. It is solved on the squares by over-relaxation, from where it was in the step before, until it stands still. Water that doesn't reach both of them carries nothing. That gives the resistance, whatever you have drawn between the electrodes, and

```math
I=\frac{U-1.83\,\mathrm V}{R},\qquad n(\mathrm{H_2})=\frac{Q}{2F},\qquad n(\mathrm{O_2})=\frac{Q}{4F}.
```

Of the 1.83 V the reaction itself needs 1.23. The rest is a round number for what two good electrodes take to get it going. The battery gives $UQ$. Of that $1.48\,\mathrm V\cdot Q$ is $\Delta H$ and ends up in the gases, and all else warms the water, most where the current is densest.
The current runs on the clock of heat, and the charge counts that way too. Once it is worth two squares of hydrogen and one of oxygen, those come as bubbles at the electrodes, where the current goes in. Bubbles don't conduct. Each body of water keeps its own count of charge, and a bubble only joins the gas above it, so the two gases stay apart as long as your tubes keep them apart.

Burn the two gases together, and the same 1.48 V · Q comes back.

## The heat clock

Falling a metre takes half a second, and warming a kettle takes ten minutes. So conduction, radiation, charring and
evaporation run up to 30 times faster than motion, or whatever the slider says. Two things are out of proportion then:
convection carries less heat than it should against conduction, and steam would rush out that many times too fast.
Because of the second one the heat clock slows down while much vapour forms, to as little as a sixth. The page shows the clock as it is.
At 1× everything is to scale. **Same heat, two boxes** runs like that.

**Circle**, **Rectangle** and **Fill** choose what the brush reaches, for every material, the eraser, heat and air. A rectangle has a height beside its width. Fill takes everything of one kind that hangs together
with the square under the pointer, side by side and not corner to corner, so a slanting wall one square thick holds. Gas is one kind whatever is in it. A frozen and a molten part are two kinds for a material, and one body for heat.
A round or rectangular brush pours a liquid into gas alone. Fill puts it in place of what was meant, solid or not. Before you press, the picture shows what the brush will reach.

The **Eraser** leaves air at 20 °C behind. On a sensor it takes that away and nothing else. What the eraser and the materials take out of the box or bring in is counted as put in by hand, and Undo brings it back.

**Heat** and **Cool** give or take 300 W to 100 kW, on the clock of heat, shared out over all solid and liquid squares under a brush of 1 to 40 cm. So a wider brush warms more and each square less. The energy count has all of it.
However strong it is, no square changes by more than about 50 K in one step, and the brush leaves alone what is above 2600 K or below 60 K.

**Pressure +** lets air in from a line at the temperature outside, and **Pressure −** lets gas out, in every square of gas under the brush. Their strength, 0.1 to 30 atm/s, is how fast the pressure rises
where the gas can't get away. In the open it makes a wind instead. On the way down it works as a vacuum pump does, which takes the same volume every second: the pressure falls that fast at 1 atm, and by the same share each second below that. A kilogram brings or takes its enthalpy, $h=u+p/\rho$. So a shut box warms while it is filled, and what stays behind cools while it is emptied:

```math
p_2-p_1=\frac{\gamma RT_0\,\Delta m}{MV},\qquad \frac{T_2}{T_1}=\left(\frac{p_2}{p_1}\right)^{(\gamma-1)/\gamma}\ \text{on the way down}.
```

Moist air that is let out gets cold enough for mist, as in a cloud chamber. The brush stops at 20 atm and at 0.05 atm, and leaves bubbles in a liquid and the pores of a powder alone. What it gives and takes is counted as put in by hand.

## Try this

- **Same heat, two boxes.** Let it run for half a minute. The air under the fixed lid warms about 1.39 times as much as the other.
  Which ratio is that, and why is it a little less than 1.4?
- **Ice in warm water.** Work out the end first: $m_wc_w(T_w-T)=m_i\left[c_i(T_m-T_i)+L+c_w(T-T_m)\right]$. Then compare it with the line on the graph.
- **Steam lifts a weight.** Double the weight. How much hotter does the water have to be? The equation for $d\ln p_s/dT$ above gives it.
- **Moka pot.** The water starts up the pipe long before it boils. The air that is shut in, $V_0$ at $T_0$, has to make room for the water that has left, $V_w$, so
  $\frac{p_0V_0}{V_0+V_w}\frac{T}{T_0}+p_s(T)=p_0+\rho gH$, with $H$ from the water below to the end of the pipe. Then the water meets the coffee, and
  that takes ten times as much pressure as the climb. Put a sensor in the grounds, and watch the pressure fall from square to square. How does the coffee change from the first drops to the last, and why?
  For a pour that is all as strong, what would you do with the heat?
- **Why ponds freeze from the top.** Wait until the ice is a few squares thick, and look at the bottom.
- **Splitting water.** Read the current beside the voltage. How long should it take to fill a tube of 8 by 48 cm, 10 cm deep, on this heat clock? Put a wall with a small hole between the tubes, and watch the current.
- **How long can it burn?** Rub out a hole at the bottom of the glass and one at the top. Which one matters?

## How it is checked

| Check | What it compares | Agreement |
|---|---|---|
| [Python with CoolProp](../oracle/joule_box.py) | Vapour pressure of water, −10 to 150 °C | 4 % |
| | Ice from −40 °C, liquid nitrogen to 92 K, ethanol to 127 °C, dry ice at its triple point | 6, 10, 12 and 7 % |
| | Energy of the gases from 27 to 1,900 °C, ethanol and methane to 1,200 °C | 1 to 2 %, carbon dioxide 8 %, ethanol 5 %, methane 2 to 4 % |
| | Heats of burning | Exact against the heats of formation, wood gas 0.3 % |
| | Flame temperatures at constant volume, with nothing falling apart | 5 to 6 % too cold, since a straight line for $c(T)$ rises too far above 2,200 K |
| [The same file with SymPy](../oracle/joule_box.py) | The formulas for heat between two squares, $T(U)$, $p_s(T)$, work without heat, gas streaming out, $ds=du/T$, how a wet front moves, and how coffee dissolves | Exact |
| [Lean](../lean/ThermoKit/JouleBox.lean) | 11 theorems about single steps | Exact arithmetic |
| [Tests of the model](../tests/joule-box.test.mjs) | Copper bar against the diffusion equation, latent heat, $Q/C_v$ and $Q/C_p$, boiling under a weight, still air, angle of repose, entropy | Limits in the tests |
| [Scenes](../tests/joule-scenes.test.mjs), [their shapes](../tests/joule-sizes.test.mjs), [fire](../tests/joule-fire.test.mjs) | Energy, atoms and the range of temperatures in every scene, then with big brushes of the hottest and the coldest matter one over another | Energy to 0.05 J of some 10⁵, atoms to 10⁻⁸ kg |
| [Chemistry](../tests/joule-chemistry.test.mjs) | Heat and products of methane, magnesium and powder, against the tables | 0.1 to 0.4 % |
| | Hydrogen and oxygen in two tubes, against Faraday's law for the charge | 6 %, which is what is still on its way up. Two to one within 1 %, and none in the other tube |
| | Current between two plates 36 to 120 cm apart, with squares of 1 to ¼ cm, against $\sigma A/d$ | 1 % from the first step on, 5 % once there are bubbles |
| | Energy from the battery, against $UQ$ | 1 % |
| | Every material over every other, with fire and a current, in three boxes | Less than 0.01 J unaccounted for |
| [Sensors](../tests/joule-sensors.test.mjs) | Pressure against $\rho gd$ in still water | 3 Pa |
| | $p/p_0$ against $T/T_0$ in air that is shut in | 0.3 % |
| | Under a weighted lid, on average | 1 % |
| | Over water at 120 °C in a closed box, against CoolProp's steam and the air | 5 %, of which up to 4 % is the vapour pressure |
| [Coffee](../tests/joule-coffee.test.mjs) | How far water gets into a dry bed, against the closed form of Green and Ampt with the pressure at each moment, for squares of 1 and ½ cm | 2 % |
| | Flow through a full bed, against Darcy's law | 1 % |
| | Pressure of the air in dry grounds between 2 and 1 atm, against a straight line | 0.1 % |
| | Water in the pores while far more goes through than they hold: what they keep, and what fits | None lost, none too much |
| | What dissolves, against the closed form (a logistic curve) at 20 and 90 °C | 2 % |
| | Coffee and water that go in, against what is there at the end | 10⁻¹² |
| [Moka pot](../tests/joule-moka.test.mjs) | Pressure in the boiler, against the column that it holds up | 31 hPa more, and 10 with squares of ½ cm |
| | Share of the grounds that ends up in the cup, 28 % for squares from 1 to ⅓ cm | Measured: 22 % for a fine grind, 11 to 27 % over all pots |
| | Strength of the coffee, 3.6 % for squares of 1 cm, 3.8 to 3.9 % for ½ and ⅓ cm | Not a confirmed match. Measured: 3.4 % for a fine grind |
| | Mist far from the pot, from one step to the next | At most 2 % more of the air hidden |
| [The brushes](../tests/joule-lab.test.mjs) | Filling a shut box to 3 atm, and emptying it to 0.06 atm at three speeds, against the closed forms with the heat capacities as they are | 1 and 0.2 % |
| [Shapes and the eraser](../tests/joule-brushes.test.mjs) | Every material with every shape and then the eraser, heat and air for a whole body, and scenes that run on after a fill | Less than 0.001 J unaccounted for, and nothing left over |
| [The pressure on a GPU](../tests/joule-gpu.py) | One flow from the same state as in Rust, in every scene, on a processor that acts as a GPU | Less than 0.01 Pa apart, and no more than half a pascal left over |
| [What the cards say](../tests/joule-words.test.mjs) | The words for glass, sieve, coffee, wood, dry ice and the pressure brush, against the model | Limits in the tests |
| [The two kinds of loops](../tests/joule-kernel.test.mjs) | One step in Rust against the same step in JavaScript, in every scene | The same to the last digit, apart from the pressure: 20 Pa |
| [The box in a thread of its own](../tests/joule-thread.test.mjs) | Every scene, and changes by hand, against the same box without a thread | The same to the last digit |
| [Files and logs](../tests/joule-files.test.mjs) | Every scene from its file, against the same scene that went on | The same to the last digit |
| | Files that are damaged or made up, in some 40 ways | All turned down |
| [Long runs](../tests/joule-long-a.test.mjs) | The four wildest scenes for ten seconds | No square hotter, colder or harder pressed than heat and work can make it |

The Lean theorems say that heat between two squares never makes one pass the other and never lowers the entropy, for constant heat capacities;
that transport keeps the mass and leaves nothing negative; that one energy has one temperature; and that atoms balance in the fires of hydrogen, ethanol and wood gas.
They are about exact numbers and one step, not about rounding, nor about how close the grid comes to a real flow.
No Wolfram Language is used here. The page was tried in a stand-in for a browser, and its pictures were looked at one by one.

```sh
node --test tests/joule-*.test.mjs
python3 oracle/joule_box.py
```

## Keep a box

**Save** at the top of the panel gives a file with everything in it, and **Load** brings it back. **Load preset…** opens one of the scenes instead. You can also drop the file on the picture. The box then goes on
to the last digit as it would have, in a browser that runs the same loops, and Undo brings back the one that was there before. The log starts anew. **Save the picture** gives a PNG.

[js/joule-file.js](../js/joule-file.js) writes and reads these files. A file can come from anyone, so every number in it has to be in its range and every name has to be one
that the lab knows. If not, nothing is opened.

## Share a link

**Copy the link** under *Export*, or the same button in the bar of the page, gives an address with the scene, every setting that differs from the scene's own, the sensors, and the shape and look of the canvas. It also has the
page's style and colours where you chose them, as in `?scene=moka&squares=many&canvas=1x1&look=academic&colours=light`. Those two count for that page alone. Whoever opens the link keeps
the style and colours of their own everywhere else, and can change them here from the same menu. What you have drawn isn't in a link: [keep the box](#keep-a-box) for that.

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

Lengths are in squares, everything else in SI units. `new JouleBox({ dx: 0.005 })` has squares of ½ cm. `box.T`, `box.P`, `box.m` and `box.g` hold the state, and
`box.save()` with `box.load(saved)` bring a box back to the last digit. `paint` in
[labs/joule-box/draw.js](../labs/joule-box/draw.js) turns a box into pixels without a browser, as for a slide or a film.

## Speed

A second of the box takes 120 steps, so it keeps up with the clock while a step takes less than 8.3 ms. Where a computer can't, the box runs slower and no less exactly, and a sign
in the corner of the picture says how fast: "Runs at 0.3× real time". Larger squares, or a smaller box, help most.

The slow loops are written in [Rust](../rust/joule/src/lib.rs) and compiled to WebAssembly with SIMD: the pressure, the wind and what it carries, conduction, and the water in a bed.
All arrays of a box lie in the memory of its own instance, so nothing is copied. Milliseconds for a step under Node.js 22 on one 2.1 GHz server core:

| | In JavaScript alone | With the kernel |
|---|---|---|
| Usual moka pot, ½ cm, 104 × 132 squares, while it brews | 103 | 30 |
| Large moka pot, ½ cm, 356 × 224 squares, while it brews | 611 | 174 |
| The other scenes, 128 × 80 squares | 6 to 24 | 3 to 11 |

Phones have not been timed, and neither has drawing. In a browser on another server a step of the usual pot, 162 × 132 squares, took 20 ms in Rust and 94 in JavaScript.

The same loops are there in JavaScript, for a browser without WebAssembly SIMD, and with `new JouleBox({ fast: false })`. [Tests](../tests/joule-kernel.test.mjs) hold the two against each other in every scene.
Conduction and the water in the bed come out the same to the last digit. The pressure is solved in single precision, four squares at a time, on what is still missing, and what is left over
is worked out in double precision. So it is as good as in JavaScript, to half a pascal in a square on average, but not the same number. A box therefore goes on to the last digit only with the same loops.

### Engines

**Graphics** in the panel has a choice of what works the box out:

| Engine | What it does |
|---|---|
| **Rust** | All slow loops, as above |
| **GPU** | The same, but the rounds for the pressure run on the graphics card, with WebGL 2: [js/joule-card.js](../js/joule-card.js) |
| **JavaScript** | The same loops for a browser without WebAssembly SIMD. Three to five times slower |
| **Auto** | Rust. In a box of 20,000 squares or more it also tries the GPU, in turns of six steps, and keeps that if a step takes at least 5% less |

A graphics card has single precision alone. So Rust works out in double precision what the card's answer leaves over, and asks again until that is as little as without the card. If the card goes away, Rust does the rounds from the next one on.

How much it can help depends on how much of a step the pressure takes. In the large pot that was a sixth at the time of the table above, and 38% in another stretch of the run, measured on another server. A card that took no time at all would make a step 1.2 to 1.6 times
as fast. The rest stays in Rust, since there squares move one after another in an order that matters. One step takes well over a thousand passes on the card and waits for it several times, so a small box is slower with it. **No real graphics card was tried**: on a processor that acts as one, a step
took 2.7 s and not 0.08. **Time them on this computer** measures all three on the box that is open.

### The picture and HDR

The squares are drawn by the GPU with WebGPU where there is one, and else on a canvas: [labs/joule-box/light.js](../labs/joule-box/light.js). Both give the same picture. Only the GPU can draw brighter than white, and only on a screen that has room for it. The setting says what is
missing. How bright a square is then goes by the light $\propto e^{-c_2/\lambda T}$ that a black body gives at $\lambda=560$ nm, in even steps for even factors, from white at 1000 K to the highlight that you choose at 2000 K:

```math
h(T)=\frac{\tfrac1{1000\,\mathrm K}-\tfrac1T}{\tfrac1{1000\,\mathrm K}-\tfrac1{2000\,\mathrm K}},\qquad L=1+(L_{\max}-1)\,h .
```

So hotter is always brighter, but the factors are squeezed: lava at 1200 °C really gives some 4,000 times the light of a body at 1000 K. A flame counts as 0.7, which is a choice for the eye.

On the page the box works in a thread of its own, a [Worker](../labs/joule-box/works.js), so that the page stays quick while a step takes long. The page has the same box as it was after the last steps that came, and draws and reads that one.
What a hand does happens to both. A pause makes the page's box the one that counts again. [Tests](../tests/joule-thread.test.mjs) run every scene on in the other thread, to the same last digit, also with changes by hand in between. Where a browser has no such threads, the page does the steps itself.

| 12 s of the page on the same server, without a browser | Pictures a second, before | With the thread | The box got as far as |
|---|---|---|---|
| Large moka pot, ½ cm | 9 | 58 | 1.05 s, before 0.92 s |
| Usual moka pot, ½ cm | 31 | 59 | 4.9 s, before 4.3 s |
| Lava meets ice | 40 | 60 | 8.2 s, before 6.6 s |

What a browser takes to put the picture on the screen is not in these.

Several threads for one step would gain little. The pressure rounds were split by rows over 1 to 4 threads with one shared memory, on a server with four cores. Each row's sum is added in the same order, so the
answer has the same bits at any number of threads. With four threads the rounds ran 1.7 times as fast at ½ cm, and 1.1 times at 1 cm, where the threads mostly wait for each other. At ½ cm a further
third of a step could be split by rows. The rest goes from square to square in an order that matters: the wind, the level of the water in the bed, and everything that moves.

| Large moka pot, while it brews | Could be split | 2 threads | 4 threads | 8 threads |
|---|---|---|---|---|
| 1 cm, 178 × 112 squares, 35 ms a step | 57% | 1.1× | 1.3× | 1.4× |
| ½ cm, 356 × 224 squares, 174 ms a step | 52% | 1.2× | 1.5× | 1.6× |

These are generous estimates for a whole step, inferred and not run: they take the measured pressure rounds, a guess for them at eight threads, and assume that all else that can be split does so perfectly. Shared memory also needs
headers that GitHub Pages doesn't send. So each step stays on one thread.

`node tools/joule-wasm.mjs` builds [js/joule-wasm.js](../js/joule-wasm.js) from the Rust, with Rust 1.85.1. CI builds it again and compares the bytes.

## Sources

- Ideal-gas heat capacities, vapour pressures and heats of boiling: CoolProp 7.2.0. Heats of formation and entropies: NIST–JANAF Thermochemical Tables,
  4th ed. (Chase, 1998). Ethanol and dry ice: NIST Chemistry WebBook.
- Metals: *CRC Handbook of Chemistry and Physics*. Basalt: E. C. Robertson, *Thermal Properties of Rocks*, USGS Open-File Report 88-441 (1988).
- Wood: I. Milosavljevic, V. Oja and E. M. Suuberg, *Ind. Eng. Chem. Res.* **35**, 653 (1996), for the heat of pyrolysis of cellulose.
- Film boiling: P. Spiegler, J. Hopenfeld, M. Silberberg, C. F. Bumpus and A. Norman, *Int. J. Heat Mass Transfer* **6**, 987 (1963).
- Water near 4 °C: B. Gebhart and J. C. Mollendorf, *Deep-Sea Research* **24**, 831 (1977).
- Moka pots: L. Navarini and others, *Appl. Therm. Eng.* **29**, 998 (2009), C. Gianino, *Am. J. Phys.* **75**, 43 (2007), and W. D. King, *Am. J. Phys.* **76**, 558 (2008), for the permeability, as quoted by
  A. R. Corrochano and others, [*J. Food Eng.* **150**, 106 (2015)](https://research.birmingham.ac.uk/en/publications/a-new-methodology-to-estimate-the-steady-state-permeability-of-ro), who also give the density of the solid and the pores in the grains.
  Strength and yield of real ones: *Appl. Sci.* **16**, 10474 (2026).
- What dissolves and how fast: K. M. Moroney and others, [*Chem. Eng. Sci.* **137**, 216 (2015)](https://researchrepository.ul.ie/server/api/core/bitstreams/265842cc-fa84-4a4d-ab2e-01860768631f/content).
- Water into dry soil: W. H. Green and G. A. Ampt, *J. Agric. Sci.* **4**, 1 (1911).
- Flame speeds: I. Glassman and R. A. Yetter, *Combustion*, 4th ed. (2008), appendix F. Least oxygen: NFPA 69.
- Methane, magnesium and its oxide: NIST–JANAF, as above. The Faraday constant and the 1.23 and 1.48 V of water follow from the same tables.

The idea comes from falling-sand games such as The Powder Toy. No code, data or pictures were taken from them.
