# Joule Box

A falling-sand lab with real physics. Tony asked for it on 30 December 2026: "physically accurate", and "thermodynamically and statistical mechanics first rather than rigid body mechanics". The name is his. The [guide](../../docs/joule-box.md) has the physics; this has what a later agent might undo by mistake.

- **Written afresh.** The Powder Toy is under GPL-3 and this repository under MIT. Copy no code, element data, art or saves from it, and don't translate its source.
- **One energy per square, and T from it.** Nothing may set a temperature. The heat of burning, melting and boiling is in the constants of `js/joule-data.js`, so a new material needs its constants on the same zero.
- **A page of its own**, not in the offline file: its picture is a canvas of thousands of squares. `lab/#joule-box` leads to it.
- **`js/lab-panel/` is a copy** of CMKit's, taken with `take.mjs`. Change it there.
- **Two clocks.** Heat runs up to 30 times faster than motion, and slows down while much vapour forms. Without that the steam throws the water out of the pot.
- **Tests that find faults:** entropy that falls in a closed box, and `tests/joule-stays.mjs`, which looks for squares hotter or colder than heat and work can make them. Both have found several.

Open, for Tony: whether to merge it, and a bigger box by Rust or the graphics card.
