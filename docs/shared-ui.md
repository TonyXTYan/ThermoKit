# Shared controls

Every control of the gallery page is written once, in `labs/ui/`. A control
knows nothing about any lab. `labs/app.js` puts them on the page, and a lab
says what it wants.

## The controls

| File | What it has | Who uses it now |
|---|---|---|
| `choices.js` | A row of buttons where one is pressed, and tick boxes for things that go together | Dimensions, projection, cycle, engine, fuel, physics, plot choices, labels, every choice in the statistics labs |
| `settings.js` | The rows of the settings panel: slider, number with a wide slider, menu, buttons | Every lab |
| `help.js` | An explanation beside a setting or a reading while the pointer or keyboard is on it, or after a tap on its name | Stirling, First law, Ramjet, Brayton |
| `hint.js` | A bubble that says what to press first, and stays away once closed | Stirling, First law, Ramjet, Brayton |
| `actions.js` | What hands can do to a machine that runs by itself: buttons to hold or press, and a hint over the first | Ramjet, Brayton |
| `hold.js` | Buttons that work while they are held: once more and more, or on and off | Add and remove heat in the gas labs, torch, ice and brake in Stirling |
| `pace.js` | Playback speed: a few presets and a box for any other | Stirling, First law, Ramjet, Brayton |
| `readings.js` | Numbers that change without moving the page, readings that switch a curve on, equations, marks of a legend | Every lab |
| `news.js` | A line that says what became of a file, with one button | Every lab |
| `icons.js` | The line icons | Every lab |

Write a new control there when a second lab needs it. A control takes what it
shows as plain values and reports a change through a function, so that it can
be tested without a page. [The tests](../tests/ui.test.mjs) fail if a control
names a lab or takes anything from outside the folder.

## The first lab that uses all of them

First law has no menus, hover help on every setting and reading, hints, and
playback speed. Another lab gets the same with:

- `buttons: true` in its definition, for rows of buttons in place of menus
- Words for its settings, as in [first-help.js](../labs/first-help.js), and one
  entry in `helps` in `labs/app.js`
- One entry in `paces` in `labs/app.js`

## A machine that runs by itself

A lab whose machine keeps its own time says so in two lines of its definition, and the
page does the rest. Ramjet and Brayton do.

- `run(params)` returns the machine for the settings that make it run, and nothing for
  the others. It has `run(seconds, shown)`, `act(name, on)`, `set`, `seek`, `idle`, `t`
  and `frame()`, and the frame carries it as `going`.
- `running` holds what the page shows for it: `plots`, `titles`, `legends`, `pace`,
  `acts`, `captionOf`, `statusOf`, `hintOf`, `math`, `balanceRows`, `summary` and `table`.
- [run-plot.js](../labs/run-plot.js) draws the axes, the curves and the plot over time.

## What the other labs still need

The split itself changes nothing that a reader sees. These labs use the shared
controls already. To get the newer ones, each needs words and choices, and no
new page code.

| Labs | To move over |
|---|---|
| Gas laws, Carnot | `buttonRow` for process, machine, gas model and colour. Words for the hover help. Playback speed for Carnot |
| Temperature | Words for the hover help, playback speed |
| Otto and Diesel, Four-stroke | Words for the hover help, playback speed |
| Brayton and its burner, Staged combustion, Rankine, Refrigeration, Vortex tube | The same, and `buttonRow` for their few menus |
| Entropy, Boltzmann, Brownian, Ising, Lattice gas, Quantum, Radiation, Phases, Information, Bosons | Words for the hover help. They have buttons already |
| Mixing | Words for the hover help, `choices.js` for the brush size. Its playback slider runs over many powers of ten, so it stays |

## The Joule Box

The [Joule Box](joule-box.md) has a page of its own, with the panel that CMKit
made for its labs (`js/lab-panel/`, copied at one commit). So there are two
sets of controls in this repository:

| Control | Gallery | Joule Box |
|---|---|---|
| Play, step, go back in time | `#timeline` in `page.html` | The bar in `panel.js` |
| Playback speed | `ui/pace.js`, buttons and a box | A menu in `panel.js`, 0.1× to 4× |
| Save, open, copy a link | `labs/keep.js` and the export menu | `share.js` |
| A message | `ui/news.js` | `say()` in `panel.js` |
| Icons | `ui/icons.js` | `ICONS` in `panel.js`, other drawings |
| Settings | `ui/settings.js` | Written out in `labs/joule-box/page.html` |
| Hover help | `ui/help.js` | `labs/joule-box/tips.js`, made for this lab |
| Size of the canvas, looks | None | `canvas.js`, `looks.js` |
| Window with all scenes or labs | `labs/navigation.js` | `gallery.js` |

**A proposal, not decided:** the kits already share the page round a lab from
the branch `labs-shared` of
[TonyXTYan.github.io](https://github.com/TonyXTYan/TonyXTYan.github.io/tree/labs-shared),
taken at a commit by `tools/pages/take.mjs`. The one shared set could live
beside it there. `labs/ui/` is written so that the folder can move as it is.
`js/lab-panel` would then keep its canvas and its looks, and take its buttons,
speed, messages and help from the same place. CMKit and the Joule Box would
each need a pull request of their own.
