# Joule Box

A falling-sand lab with real physics. Tony asked for it on 30 December 2026: "physically accurate", and "thermodynamically and statistical mechanics first rather than rigid body mechanics". The name is his. The [guide](../../docs/joule-box.md) has the physics; this has what a later agent might undo by mistake.

- **Written afresh.** The Powder Toy is under GPL-3 and this repository under MIT. Copy no code, element data, art or saves from it, and don't translate its source.
- **One energy per square, and T from it.** Nothing may set a temperature. The heat of burning, melting and boiling is in the constants of `js/joule-data.js`, so a new material needs its constants on the same zero.
- **A page of its own**, not in the offline file: its picture is a canvas of thousands of squares. `lab/#joule-box` leads to it.
- **`js/lab-panel/` is a copy** of CMKit's, taken with `take.mjs`. Change it there.
- **The slow loops are there twice**, in `rust/joule/` and in JavaScript. Change both, run `node tools/joule-wasm.mjs`, and `tests/joule-kernel.test.mjs` tells whether they agree. In single precision a square's own weight V/dt is lost beside those of its faces, a hundred thousand times larger, so the pressure solver works with differences between neighbours.
- **Two clocks.** Heat runs up to 30 times faster than motion, and slows down while much vapour forms. Without that the steam throws the water out of the pot.
- **Tests that find faults:** entropy that falls in a closed box, and `tests/joule-stays.mjs`, which looks for squares hotter or colder than heat and work can make them. Both have found several.

Open, for Tony: whether to merge it, and whether 3.5 times as fast is enough.
- **Sensors are in `js/joule-sensors.js`.** A pressure sensor reads gas, the head in still liquid, and nothing in a solid. Keep "no reading" as null, never as 0, so that the graph shows a gap.
- **The moka pot comes off the heat when the first quarter of a kilogram is over the top**, not at a fixed time: finer squares brew later, and a fixed time cut them off before they had started. With the plate left on, the last water shuts the pipe and the pressure climbs to several atmospheres, which a real pot would blow out as steam.
- **Coffee is soaking and dissolving, not reactions** (`js/joule-bed.js`): Darcy's law, and grains that lose what is soluble. Dissolved coffee is a tracer without weight or heat, so it can't upset the energy.
- **`box.scale` is the squares' width in centimetres.** Whatever stands for a real size goes through it. A new constant in squares would make ½ cm a different world from 1 cm; `tests/joule-fine.test.mjs` looks for that.
- **Teeth in the pressure of a shut pot are real for the model:** one square of water leaves at a time, $\Delta p\approx\gamma pV_1/V$. They shrink with the squares. The graph shows means with a band from the lowest to the highest reading; don't drop the band.
- **Two faults that looked like physics:** a liquid held up by a tiny bubble at low pressure, which made the graph jump, and a pocket of gas that was solved too loosely and rang. Solve small pockets tightly.
- **Water must never stand in a square that is full.** What came out of the coffee once did, up to 3.7 times over, and its weight held the flow back, the more the finer the squares. `tests/joule-moka.test.mjs` looks for it.
- **Every field of the box is declared in its constructor.** Fields that `load` adds one by one turn the object into a slow dictionary, and Undo then made every later step slower.
- **A saved box can come from anyone.** `js/joule-file.js` checks every number and name before anything is put into a box. A new field that the next step needs has to go into its lists; `tests/joule-files.test.mjs` runs every scene on from its file to find one that is missing.
- **The large moka pot is a scene inside the scene** (`large` in `js/joule-scenes.js`): a function of place says what is where, so it is drawn at the size of the squares and stays shut at every size. Water has to be put in without `loose: false`, or it can't run.
- **The bed takes its water aside while gas flows, and has to add it back, not set it back:** setting it lost the mist that the gas had brought. A test that counts the water in a violent case found it; the calm ones never did.
- **Water with slivers of gas in it, or next to single bubbles, still passes the pressure on.** `plumb` once left such squares out, so boiling water cut the pipe off from the boiler, the more the finer the squares. That was the main reason why finer squares brought up less water. They still do a little: 3.41, 3.08 and 2.87 kg at 1, ½ and ⅓ cm over several seeds, so the strength (3.6, 3.9, 4.3 %) hasn't settled. One run each once made ½ and ⅓ cm look alike: use at least four seeds. `tests/joule-fine.test.mjs` has it.
- **A tiny drop has little warmth to pay with.** Any step that takes energy from a square needs a limit that holds when nearly all of its mass leaves too, or the last trace ends at 0 K. The lava scene over ten seconds finds these.
