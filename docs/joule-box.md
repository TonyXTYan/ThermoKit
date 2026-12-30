# Joule Box

A box of squares, like the falling-sand games, in which every square holds real mass and real energy. [js/joule-box.js](../js/joule-box.js) is the model and draws nothing, [js/joule-data.js](../js/joule-data.js) holds the material data with their sources, and [js/joule-scenes.js](../js/joule-scenes.js) the scenes. The page is in [labs/joule-box](../labs/joule-box).

## What is exact, and what isn't

A square is 1 cm wide, 1 cm high and 10 cm deep. It holds at most one kind of matter of mass $m$, and gas in the room that this leaves.

Kept to rounding, in every scene and while you draw:

- the mass of each element;
- the energy $U + \tfrac12 m v^2 + m g h$, together with what you, the hot plate and the air outside put in. The page shows both sides of this count and what is missing between them.

Nothing ever sets a temperature. Each square has one internal energy $U$, and its temperature is worked out from it:

```math
U = \sum_k m_k\left(e_k + a_k T + \tfrac12 b_k T^2\right), \qquad c_k = a_k + b_k T .
```

The constants $e_k$ of ice, water and steam differ by the latent heats, and those of a fuel and its smoke by the heat of burning. So melting, boiling and burning at fixed $U$ need no source term.

Only roughly right:

- **Motion.** Grains and liquids move by rules on a grid. Slopes rest at the right angle, water finds its level and pressures are hydrostatic, but splashes, swirls and the sizes of drops are not predictions.
- **Rates across a surface.** Convection and boiling inside a square are smaller than the grid can show. They enter as round heat transfer coefficients from the boiling curve of water.
- **The two clocks.** Heat runs faster than falling, by the factor on the slider. It slows to as little as a sixth of that while much steam forms, since otherwise the steam would rush out as many times too fast.
- **Radiation.** Faces look straight along their row or column, and are black.
