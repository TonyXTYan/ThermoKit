# The panel, the looks and the canvas of a lab

The large labs of the kits have the same bar for the time under their picture, the same panel beside it, the same four looks and the same choice of canvas. The files here make them, and none of them knows
what the lab is about. CMKit's [mechanics sandbox](../../labs/mechanics-sandbox/) uses them from here. Another kit takes a copy at one commit.

| File | What it has |
| --- | --- |
| `panel.js` | `labPanel(root, given)`: puts the parts of the panel in order, makes the bar under the picture and the menus that all labs have, hears the keys, remembers the choices, sizes the canvas |
| `panel.css` | The layout, with the panel beside the picture or under it on a phone, and the colours of the panel in each look |
| `canvas.js` | The choices of canvas, and the size that one has in a room: `readCanvas`, `fitCanvas` |
| `looks.js` | `looks[name].dark` and `.light`: colours, a font, and a `skin` that paints the paper (`skin.paper`, `skin.over`) and solid things (`skin.land`, `skin.coat`) |
| `gallery.js` | The window with a picture of each scene |
| `share.js` | The buttons that copy a link, save the picture, and save and open a file, for a lab that gives `share` |
| `take.mjs` | Takes these files into another kit, and checks the copy there |

## Use it

```html
<link rel="stylesheet" href="../../js/lab-panel/panel.css">
<section class="demo lab-bench">
  <div class="stage"><canvas id="world" tabindex="0" role="img" aria-label="…"></canvas></div>
  <div class="panel">
    <div data-part="scene">…</div> <div data-part="tools">…</div> <div data-part="settings">…</div> <div data-part="readings">…</div>
  </div>
</section>
<dialog class="lab-gallery" id="gallery" aria-label="Scenes"></dialog>
```

```js
let panel;
const all = gallery(dialog, { scenes, groups, still: (canvas, scene) => {}, load: scene => {}, now: () => scene });
panel = labPanel(document.querySelector('.demo'), {
  name: 'thermokit-joule-box', looks, also: [dialog],                  // the name is for what the browser remembers
  scenes: { open: all.open, previous, next },
  time: { play, again, step, undo, speed: times => {}, seek: seconds => {} },   // leave out what the lab doesn't have
  keys: { g: snap },                                                   // keys of the lab's own
  share: { link, why, name, save, open, words },                       // share.js says what each is. Leave it out for a lab with no files
  change: what => {},                                                  // 'size' or 'look'; 'size' comes once before labPanel returns
});
```

A lab where people build, save and load things of their own gives `scenes: { open: all.open, preset: 'Load preset…' }`. Then **Save**, **Load** and that one button stand at the top of the panel, the name of
the scene is a heading under them, and there are no arrows. What is left of `share`, the link and the picture, is under *Export*. The words on the two are those of `share.words`.
`share.picture` can give another canvas to save, for a lab whose picture isn't all on one.

Then `panel.size` is the size to draw at, `panel.zoom` how much smaller it is shown (divide `offsetX` by it), `panel.style` the look, `panel.speed` how fast the time should run, from 0.1 to 4.
Call `panel.playing(true)` when the lab starts to run, `panel.clock(now, from, to)` in every frame with the time and the times that `seek` can go to (`now` alone without `seek`), `panel.called(name)` when another scene opens, and put `panel.link()` into the link to the lab. Dark or light is
the page's own: read `document.documentElement.dataset.theme` whenever you draw.

## What stays the same in every lab

- **The bar under the picture**: start over, play, one step, a slider back through the last seconds, the time, the speed, and undo. It stays when the panel is hidden, and on a phone.
- **The panel**: the lab's title, scene, tools or materials, settings of the scene, look, canvas, graphics, share and save, then readings and explanation. Something for `data-part="time"` that a lab has besides the
  bar comes after the scene.
- **Places**: picture and panel fill the window under the bar of the page, as in the other labs of the kits. From 1200 pixels on, the tools stand on the other side of the picture, where they
  stay when the panel is hidden. Below 1000 pixels the panel is under the picture, which stays in view, but for a low window at least 600 pixels wide. The panel is on the left, and a menu
  moves it to the right (`side=right` in a link).
- **Keys**: Space plays, R starts over, a full stop is one step, L is slow motion, Ctrl or Command and Z undoes, G snaps to a grid. S hides the panel and F fills the screen,
  which the bar of the page hears.
- **Share and save**: one place for what leaves the lab and comes back: copy the link, save the picture, save a file, open one. A file can also be dropped on the picture. The link is the
  same as that of the button in the bar of the page, and says `look=academic` where the page has that style. `say(words)` shows a few words over the picture.
- **Rows**: in the Academic style of the page the panel's rows are 28 pixels high, not 44, with smaller text and gaps, so that more is in view. Only for a mouse or trackpad: with fingers
  they stay at 44 (`pointer: fine` at the end of `panel.css`). A lab with rows of its own needs a few lines like it.
- **Canvas**: Auto fills the room beside the panel. The others are 16:9, 4:3, square, tall (9:16), and a size from 200 to 4000 pixels a side. A size with no room is shown smaller, at the
  same proportions. In a link they are `canvas=16x9` or `canvas=1280x720`, and the look is `style=chalk`.
- **Size and simulation**: another size may show more, and must never change what happens in the scene.

## Take a copy

```sh
mkdir -p js/lab-panel && git -C CMKIT show COMMIT:js/lab-panel/take.mjs > js/lab-panel/take.mjs
node js/lab-panel/take.mjs CMKIT COMMIT     # a checkout of CMKit, and the whole commit
node js/lab-panel/take.mjs --check          # in the kit's own checks
```

Change the files in CMKit, never in a copy.
