# Lab page prototype

ThermoKit follows the [v21 interaction review](https://github.com/TonyXTYan/TonyXTYan.github.io/blob/labs-shared/PROGRESS.md#v21--independent-interaction-review-and-corrections).
The common design is still evolving. This first pass implements the page
controls locally so that all 23 experiments continue to work in a single
offline file. The gallery covers ThermoKit. A catalogue across kits,
bundled fonts and separate windows can wait for the shared design.

## Browsing the simulations

Tap **ThermoKit** in the top left to see all 23 thumbnails. The gallery
opens on **All** each time. **Gas**, **Engines** and **Stats** narrow the
grid. The highlighted picture marks the current experiment. Its clock
waits while you browse. Choose that picture, close the gallery or press
Escape to return with the same settings, position and playback state.
The burner has its own thumbnail and opens inside Brayton.

## Comparing the layouts

Open the same paused lattice in the two layouts by appending either fragment
to the gallery address.

* `#lattice?t=230&layout=workbench&theme=dark&panel=auto` opens Modern with the parameters on the left.
* `#lattice?t=230&layout=plain&theme=light&panel=auto` opens Academic, which has the same layout as Modern.

Use **View options** to change layout in place. The introduction stays
visible when the parameters are hidden. **Show parameters** restores their
previous position. On a phone the parameters follow the experiment, and the
saved side applies again when the window is wide enough.

| Page setting | Fragment values | Effect |
|---|---|---|
| `layout` | `workbench`, `plain` | Modern or Academic |
| `theme` | `dark`, `light`, `system`, `contrast` | Page palette, or the one that the device has |
| `canvas` | `match`, `dark`, `light` | Palette for the apparatus, plot and SVG downloads |
| `panel` | `auto`, `left`, `right`, `hidden` | Parameter and reading placement |
| `dock` | `auto`, `left`, `right` | Return position when hidden |
| `largeText` | `0`, `1` | Larger text and controls with a scrolling layout |

Changing a page setting updates the address in place. The browser remembers
choices made in View options when local storage is available. Explicit link
settings take precedence. An embedded lab ignores saved browser preferences
and keeps parameters available because its toolbar is hidden.

Under **Export options**, **Copy lab URL** opens a fresh run with the
chosen parameters. **Share this view** also saves the plot, position,
camera and any [recorded interval](recording.md), including a painted
lattice. Animated gas particles are resampled when reopened. Use the
two SVG downloads for still images of the displayed sample.

## Replacing the page controls later

* [workbench.js](../labs/workbench.js) reads and writes page preferences,
  opens the menus and marks numerical and narrative readings.
  [workbench.css](../labs/workbench.css) handles layout and type.
  The menus sit outside the grid so opening one cannot displace a plot.
* [navigation.js](../labs/navigation.js) builds the picker and thumbnail
  links from one lab list. [thumbnails.js](../labs/thumbnails.js) renders
  representative SVG stills on first opening using the TeXCast components.
  They use separate runs and require no downloads or animation timers.
  [settings-link.js](../labs/settings-link.js) reconstructs the settings
  for a fresh run in model order, including dependent temperature limits.
* [app.js](../labs/app.js) continues to own the simulation clock, interaction,
  camera and replay. Keep those responsibilities here when connecting a
  common page. The offline build includes the local controls only in
  `dist/index.html`. TeXCast uses the separate component bundle.

Run `python3 tests/workbench.py` in offline Chromium with Playwright to
check menu geometry in both layouts, focus, placement, links and downloads.
Run `node --test tests/settings-link.test.mjs` for parameter round trips
and `python3 tests/browser.py` for the wider interaction checks.
