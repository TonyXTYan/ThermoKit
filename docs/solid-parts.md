# Solid parts for the views that turn

All three views of the engines, the plants, the jets and the rocket are built from a few solid parts in [`labs/solid.js`](../labs/solid.js).
Each part is a small number of flat faces with a lit side and a shaded side. There
are no gradients, filters or pictures, so a view also works as a file and in print.

## The parts

`solid(c)` takes a scene from `labs/space.js` and returns these.

| Part | What it draws |
|---|---|
| `lathe` | A wall turned on an axis, from its outline and the outline of its bore. `cut` opens it between two angles. It comes in two pieces, `back` and `front`, and what is inside goes between them |
| `turned`, `rod` | The same for a body without a bore, in one piece |
| `rotor` | Rows of blades on a hub, sorted by depth |
| `pipe` | A pipe with rounded corners, and what flows in it |
| `flame` | A flame or a jet on an axis |
| `box`, `plate` | A box, and a flat shape with a thickness |
| `pick`, `cover`, `reach` | A part of the picture that can be pressed to go to its stage |

`callouts` puts the names round the picture, each with a line to its part. They make
room for each other, and change places when two lines would cross.

## Directions

Angles round an axis start at the reader. 0° faces the camera and 90° is up, so a
wall with `cut:[-58, 98]` is open towards the reader from every side. Turning the
view turns the opening with it, and the machine inside stays where it is.

Flat is the same drawing with the camera `sideOn`: straight from the side, along y,
with x to the right and z up. So build a machine with what matters in the plane of x
and z. There is no second drawing to keep in step.

## Speed

A part that does not move is drawn once for each view and kept. Pass `moving: true`
for one that changes with time, such as a piston, so that it does not fill the store.

## A new machine

1. Give the scene fixed bounds with `c.fit`. Never fit the moving pose.
2. Draw from the back: the `back` of the walls, what is inside, then the `front`.
   Where parts pass each other, sort them with `c.order`.
3. Name every part with `callouts`.
4. Add the lab to the lists in [the tests](../tests/solid.test.mjs). They turn it to
   six views and look for missing names, broken numbers and doubled attributes.

The Stirling engines and the gas cylinder have their own drawings and do not use
these parts yet.
