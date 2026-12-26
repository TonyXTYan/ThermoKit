# ThermoKit control audit

## Provisional lab page

The [page controls](workbench.md) were checked in offline Chromium across
23 labs. Opening and dismissing View and Export in Modern and Academic
kept the apparatus and plot rectangles and paused playhead unchanged in
92 desktop checks. Observers on both drawings reported zero resizes
and zero SVG mutations during those checks. Separate checks covered keyboard focus, hidden panel
recovery, larger text and emulated phone widths down to 320 px.

The gallery review exercised all 23 thumbnail links, the three subject
filters and the full grid. Selecting the current lab preserved the
apparatus, chart and playhead. Live lattice playback waited while the
gallery was open and resumed on dismissal. The book and panel buttons
use their icons at tablet widths to keep the wordmark and picker separate.

The review caught a clipped View menu on phones, readings left in the
header after resizing and overlapping temperature labels in Carnot.
The menu now stays within the window, the introduction and readings move
together on resize, and the temperature scale gets a full row.

Comparisons against the previous offline build covered default and
customised states on desktop and emulated phone screens. All 92 pairs
matched for the apparatus and plot contents, equations, values and
playhead. Saved links also worked across versions, including a painted
and rewound lattice. Physical phone testing remains open.

## Earlier apparatus reviews

Three reviewers exercised the standalone HTML in offline Chromium. Each used a
1322 × 1022 desktop with a mouse and a 390 × 844 phone viewport with emulated
touch. They checked the original build, reported issues and repeated their
checks after the fixes. Additional layout checks included a 320 × 720 phone.

## What the reviewers found

| Observation | Change and recheck |
|---|---|
| The first degree of rotation replaced the detailed isometric drawing with a different illustration. | The app and TeXCast now project one scene per apparatus. The checks compare the paused drawing before and after enabling Rotate, exercise a drag and restore the starting angle. |
| The first tap on Reset view could disappear after a quick touch drag. | Rotate now handles the single-finger gesture from the start. The first tap restored the view in all three groups. |
| Save SVG downloaded a hidden graph when the phone showed only the apparatus. | The buttons now say Apparatus SVG and Plot SVG. The downloaded XML was checked for content and resolved colours. |
| A long virial gas equation squeezed the Carnot chamber to 92 px on a short phone. | The chamber now gets at least 196 px in the same 320 × 720 case. The picture scrolls away on short phones so the controls remain accessible. |
| Some camera angles clipped the vortex outlets and parts of the steam and refrigeration loops. | The camera fit includes both ends of each component. The flow reviewer sampled 4,032 poses and checked ten previously suspect views in the browser. |
| A half-turn placed some flow labels beside the wrong part. A vortex arrow crossed the hot outlet reading. | The outlet keys and component labels follow their projected positions. The vortex drawing leaves space above the arrows. Both projections were checked from the front and back. |
| The refrigeration compressor widened towards its outlet. | The casing now narrows in the direction of compression. Arrows show flow even while paused. |
| The Stirling gas duct and regenerator labels were hard to match to their pipes. | Dotted leaders now follow the connection through camera changes. |

## Scope

| Group | Controls exercised | Recheck |
|---|---|---|
| Gas laws, First law, Carnot | All three equations of state, 2D and 3D gas, processes, heat controls, piston, temperature strip and presets, both colour schemes, corrections, plots and Carnot modes | 290 button and link activations |
| Otto and Diesel, four-stroke, Stirling | Both cycles, petrol and diesel ignition, fuel off, valve timing, flywheel, three Stirling drives, wheel drags, phase and plot choices | 532 button and link activations across seven configurations |
| Brayton and its Burner, Ramjet, Rocket, Rankine, Refrigeration, Vortex | Fuel and port shortcuts, three rocket variants, cooling and heating, valve drags, phase and plot choices | 455 lab and control combinations plus 144 direct stage taps |

The counts use different units. They include repeat actions on desktop and
phone. Common controls included navigation, theme, playback, stepping, seeking,
repeat, projections, rotation, both resets, guides, credits, link sharing,
copy and downloads. Reviewers reopened shared links. Copy checks covered the
button response without inspecting the system clipboard.

## Temperature lab

A separate review covered thermal contact, both transfer directions, the
three preparations and plots, nearly equal temperatures, theme changes,
sharing, SVG downloads and returning to another lab. Chromium checks used
mouse, keyboard and emulated touch at widths from 320 to 1322 px.

* **2D** selects planar motion and **3D (isometric)** selects cubic cells.
  Either choice keeps the current transfer fraction. The lab ignores
  camera controls carried over from another lab and preserves them for
  the return trip. Shared links store the dimension.
* Tapping the switch connects the cells. Each shows the signed heat
  received and entropy change since contact. Both remain visible when
  the arrow disappears. The checks compare the labels with the entropy
  balance and the saved apparatus SVG.
* Browser checks cover the typeset equations, speed markers and heat
  totals in both dimensions. A short tablet or desktop can scroll to
  keep the labels below the cells readable.
* Each plot keeps the three preparation buttons on a phone. **Jump to
  equilibrium** and the **Equilibrium** graph have distinct accessible names.
* The thermal link meets each cell at the height of the bridge.
* Readings retain extra digits near equilibrium. A regression covers
  initial temperatures of 900 K and 895 K at 99% of the heat transfer.

## Limits and repeatable checks

A component can be hidden behind another when the camera is turned. For
example, at 225° yaw the vortex valve can be hidden behind the tube. Use
the cold fraction slider or Reset view. At 701 px wide the diagrams appear
side by side and small captions can be harder to read.

The sweep covered enabled controls, conditional views and representative
slider limits. It did not exhaust every combination, open third-party credit
links or test physical devices, Safari or assistive technology.

Run `python3 tests/browser.py` after building for the repeatable browser
regressions. These include immediate touch reset, wheel gestures, projected
apparatus exports and the short-phone case. Run `node --test tests/*.test.mjs`
for the model and drawing checks, including the camera and TeXCast tests.

## Statistical mechanics

The statistics checks in [browser.py](../tests/browser.py) run with only
the offline bundle supplied. They open all nine experiments through the
navigation at 1322 × 930 and 390 × 844, switch through every chart, open
each guide, and re-open the shared state. Each SVG and the results table
must match the saved frame, including the new random sample. The desktop
test also parses both downloaded SVGs for each experiment.

* In **Lattice gas**, a touch drag could start scrolling the page mid-stroke.
  The interactive SVGs now own their gestures. A test draws a diagonal on
  a 16 × 16 grid and checks all 16 sites. Further checks paint by keyboard,
  move the phase marker, change the bath, replay and restore a shared grid.
* An off-centre partition put some markers on the wrong side in **Mixing**.
  The diagram now clips particle symbols at the walls and maps the centres
  using the same coordinates as the counters. A numerical test compares
  the visible centres with the counts.
* The handle in **Phases** jumped to maximum volume on contact. The grip
  travels with the piston and keeps the offset from the grab point.
* The wavelength ruler and the pressure plot use the same scales as the
  controls. Tests tap the ruler on a phone and drag the piston on desktop.
  Additional checks covered 320 px width and short tablet layouts.

## Rolling playback

The desktop and phone checks exercise playback beyond the former time
limit, stepping from the oldest sample, opening a shared link while
rewound, returning to live playback and resetting the recording.
The width of the play button stays fixed while a drag pauses playback.
The mixing checks include a shared position between two recorded
observations. Focusing the jump field and leaving it unchanged must
preserve the particle positions.

The [browser regression](../tests/browser.py) holds a press on the
Pause icon across multiple lattice sweeps. Previously an animation frame
replaced the icon before pointer release and cancelled a mouse click.
The test checks that the grid, chart and recorded position all freeze
and that a separate Pause press during a brush stroke survives release.
It also checks keyboard resume, a fresh sample while paused, minimum
slider travel on phones, plot height on short laptops and whether pinned
content covers controls when navigating back from the footer.
