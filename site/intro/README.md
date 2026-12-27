# ThermoKit · Entropy Works

Private interactive TeXCast edition with a particle sandbox and sorting game. **Open ThermoKit-Flow.html** directly or serve that file in the private viewer. It contains ThermoKit source. No server, external resource or video is needed to play. The repository link opens only on activation. The approved film is unchanged. This package does not deploy a Site.

## Brush controls

Try **Pull** at 22 s with the model running. Hold for half a second, carry the cloud across the dividing line, then let go. A click gives the initial impulse alone. A sustained press keeps affecting the selected particles as they pass under the brush. The directional marks identify the tool. Thin rings indicate nearby candidates, with the gold and blue filters applied. Heat and Cool select pairs. Remove previews up to three matches. Lift, cancel, change tools or leave the window to stop acting. Release preserves velocity.

The clocks stay separate. At reduced motion both start stopped. Choose **Run sim** for sustained input. With just the simulation stopped, taps and drag paths still apply edits, while resting a finger never silently advances the model. Hover is inert. The optional brush pulse is suppressed with reduced motion. On a keyboard choose a tool by number, use M with arrows to position the brush, then hold Enter with the picture focused.

## A first experiment

Open the file with `?t=22` at the end of the URL, or pause and seek to 22 s. Select a species, tap **Heat**, and drag across the chamber. Press **Pause sim** and try **Push**. K and W rise. The multiplicity only changes once a particle changes sides or a count changes. Use **?** for the energy ledger. Help temporarily freezes the simulation.

Press **Sort game**. With **Stir** selected, sweep gold from right to left across the middle. Tap Blue above the chamber or use the species selector. Sweep blue back to the right. Work through the edges. Run the model to see the gases remix, or keep the simulation stopped while planning and sweeping. **Reset** starts the same round again. **Exit game** returns to the experiment exactly where it was, including its running setting. Play resumes the recording at the original film time. A seek exits the game and starts a new sandbox.

## Inputs and clocks

| Control | Action |
| --- | --- |
| Picture tap during playback or Space on the picture | Hold the camera. Play restores the recording at the same instant, then advances. Replay at the end starts at zero. |
| S | Start or stop only the simulation. The film clock stays fixed. |
| R | Restore the frame, particles, velocities and original crank position. Clear exchanges, inputs and history. The normal sandbox retains the running setting. The game restarts still. |
| 1 Auto | Drag the opening piston, the crank rim or either linked slider. Stir the sleeve particles during separation. |
| 2 Stir | Drag to move nearby points, tap to swirl. Velocities stay intact. |
| 3 Push and 4 Pull | Push sends dots outward. Pull attracts them into a loose, steerable cluster. Hold either for continuous input. |
| 5 Heat and 6 Cool | Exchange relative kinetic energy with a reservoir. Aim at a pair of selected points. |
| 7 Add and 8 Remove | Exchange particles with the surroundings in two-species scenes. The piston gas and game have fixed amounts. |
| G, B and A | Select gold, blue or both species. Filtering applies to all particle tools. |
| Arrows, Shift, Enter | Act in the focused picture, make smaller steps with Shift or apply at the cursor with Enter. Hold M and use arrows to move the cursor without acting. Hold W with arrows during cylinder separation for the alternate handle. |
| Tab, Page Up and Page Down | Reach each control or seek the film one second. |

The film plays for 30 seconds at a target 30 Hz, including its original handoffs. Holding it initialises a disposable model at the current native TeXCast frame. Each physics step advances 1/240 s. Each render integrates at most 24 ticks, limiting catch-up to 100 ms after stalls. Simulation elapsed time means integrated time. The film follows wall time and can skip updates under load. Hidden and off-screen views do not accumulate time. Reduced motion initially stops both clocks. A switch to reduced motion stops the active model and any saved experiment. Play and Run sim are independent explicit choices.

## What the graph measures

The two species begin at 96 gold and 96 blue. Let A and B denote their current totals, a and b the respective left counts and N = A + B. The ordinate is

    [ln C(A,a) + ln C(B,b)] / N

This is the log count per particle of side assignments for distinguishable particles in two species. It can fluctuate or decrease. C(0,0) = 1. When both groups are empty the normalised value is undefined. The UI shows a dash and a gap, and Add lets the visitor refill the box. The live calculation uses logarithms of factorials. The independent tests compute exact binomial integers first.

In the sandbox, gold is the recorded past and cyan the experiment. Time zero marks the handoff. The last 14 s are sampled at 10 Hz and on edits. The current marker uses the actual displayed particles. In the game, cyan follows edits against effort spent. The dashed gold line is the target. An interval at unchanged effort updates the current point. The plot uses effort because players can act while the model clock is stopped.

The game always starts with the original mixture at 23 s. It keeps 96 + 96 fixed, even when the previous sandbox was empty. Correct placements equal a + (B − b). Win with at least 168 of 192 on the intended sides **and** ln Ω / N ≤ 0.35. Neither reversing the colours nor moving every particle into one half counts as a win. The round stops on success, at 60 simulation seconds or when the 100 effort credits run out. An input costs 1 credit. A Stir sweep costs an additional 1 per 120 drawing units. Hold-to-swirl costs 3 credits per active second. Extra stamps along a drag cost 1 each. Each stationary thermal pulse costs 0.25. Mechanical energy supplied or recovered and absolute heat exchange cost 10 credits per initial kinetic energy, so reversing a force cannot refill effort. Keyboard sweeps pay continuously for distance. Time and effort stop at a terminal state.

Effort is a game rule. Stir uses an external controller with information about species. The model does not assign a joule cost to measuring or repositioning points. Cooling explicitly exports energy. The score measures a finite configuration count. It does not measure total thermodynamic entropy or imply a violation of the second law.

## Physics and limits

**Energy.** All points have unit mass. K = ½ Σ |v|². The model balances

    K = K₀ + W + Q + stroke + E_in − E_out

**Taps and holds.** Push and Pull taps retain tangential velocity, imposing the chosen radial sign with a bounded increase in squared speed. The held brush updates at 120 Hz. Push adds outward thrust. Pull uses a damped spring toward a small, deterministic set of orbiting targets within the brush. The field strength falls smoothly to zero at the edge. The targets guide velocities through local acceleration. They never substitute positions for the model particles.

W is signed mechanical work. Its contributions are measured from the change in kinetic energy of each affected point. Braking can give a negative W. The ledger records work supplied and recovered separately. The motion is a controlled interaction, with no claim that the force is a fundamental gas interaction. A heat pulse is distinct from that steering work.

**Thermal exchange.** Heat and Cool operate on nearby selected pairs, within a single compartment before opening. Write their velocities as V ± d. The pair contributes |V|² + |d|² to K. Heat chooses a seeded random direction and increases |d|². Cool reduces |d|² by up to 85% per action. The mean V is preserved. The net Q equals energy added by heating less energy exported by cooling. The ledger also computes fluctuation energy relative to the cloud’s centre-of-mass velocity. The two-species strip uses K₀ as the unit for all terms. The piston uses joules. The separate help ledger shows inflows and outflows.

**Opening, 0 to 5.86 s.** The 106 tracer velocities come from signed derivatives of the mirrored paths held at the frame. These tracers illustrate a fixed 1/30 mol. They are not microscopic measurements. For normalised power slider p the prescribed Tₛ = 300 + 210(1 − p) K. Piston input changes the chamber scale and scales velocity by √(Tₛ,new / Tₛ,old). The stroke term includes the entire imposed energy change, without claiming to separate compression and heat.

The initial energy calibrates the dots to U₀ = 3nRT₀/2. The equilibrium equivalents are T* = T₀ K/K₀ and U = U₀ K/K₀. ThermoKit supplies P* using P*V = nRT*. This is the state if the energy, including any directed impulse, were fully randomised. P* and T* are not instantaneous local measurements. The energy stays between 0.22 and 1.5 times the prescribed stroke value. The other particle stages have a global ceiling of 6K₀. Neither the mixing nor the finale model converts directed kinetic energy into a thermodynamic temperature.

**Engine, 5.86 to 15.45 s.** The 900 and 300 K zones use ThermoKit’s gammaStirling, a 90° lead, 23-unit throw and 144/102-unit rods. Pressure is 0.287 / (v_hot / 900 + v_cold / 300) in kPa for specific volumes in m³/kg. One common phase advances at an illustrative 1.06 quarter turns per simulation second. Wheel input inverts the projected plane. Each slider retains its half-turn branch. Holding the crank stops it while the glow and snow continue. There is no torque model.

**Two gases, after 14.1 to 25 s.** The gas experiment is distinct from the engine model. It inherits ThermoKit’s original seeded point trajectories, with specular walls and velocity in box widths per simulation second. The rectangle is 1 by ½. Before 20 s each species stays on its own side. Insertion admits the corresponding species only, including in the moving sleeves. At 20 s or later the chamber is open. Stir advects selected positions with a translating centre and a smooth return flow in the rim. A midpoint integrator follows the stroke. The sorting game reduces the return flow to give more precise control. A stationary hold starts a local swirl after 40 ticks. These are position edits and leave velocity vectors intact. Walls mirror positions. The engine and sleeve controls overlap up to 15.45 s.

**Exchanges.** Add inserts up to three selected particles near the cursor at the initial RMS speed, with seeded directions and clearance checks. Both alternates species in an open chamber, normally one of each. Remove takes up to three nearby matching points with their actual kinetic energies. The totals and energy ledger count accepted changes only. An exchange gesture permits up to five stamps. Each additional stamp requires 44 drawing units of travel or 56 simulation ticks of contact. The UI bounds repeated pointer gestures and keyboard repeats. The model caps N at 320 and refuses insertion if no safe space or energy allowance remains.

**Finale, 25 to 30 s.** The film ends in elastic disks. The simulation samples interpolated positions and cached post-contact velocity vectors including the recorded slowdown. Radii grow to 7.3/1280 over the original short ramp. The box aspect is 720/1280. A spatial grid, normal elastic impulses and overlap correction approximate equal-mass contacts with up to eight substeps per tick. Manual displacement can momentarily overlap disks. Subsequent ticks resolve contacts. This discrete solver is illustrative.

## Interaction checks

The pointer overlay updates immediately. Coalesced samples preserve bends, and the full scene is queued for at most one scheduled repaint per screen refresh during a drag. The simulation can present a new state after four physics ticks while a brush is active and after eight otherwise. The native film cadence is unchanged. The browser can skip updates under load.

Distance along the stroke, rather than input event count, determines successive kicks and thermal pulses. Heat and Cool also repeat every 30 simulation ticks during a hold. The sweep fixture replays the same straight path with one to 340 segments at fixed simulation time. Push, Pull, Heat, Cool, Add and Remove agree to within 10⁻⁹ on this fixture. Stir integrates a continuous flow and has small numerical differences. The largest endpoint discrepancy on the 340-unit path was 3.08 drawing units. Actual elapsed time and the shape of a gesture still matter.

The comparison model is pinned in reference/workshop-study.js. In the recorded 22 s fixture, the median distance of the same 20 nearby dots 0.6 s after a Pull tap was 169.40 drawing units. For a hold it was 46.17. On a separate running Stir sweep, the number from a cohort of 16 that finished within a brush radius of the destination rose from one to six. These are repeatable interaction checks, not physical measurements or a usability study.

## Rebuild and independent review

Run these commands from `site/intro`. The default build uses the approved host. Run `python3 build.py` to regenerate the standalone HTML after editing the renderer or interaction files.

For changes to [the TeXCast slide](intro/intro.tex), style, letters or backend, use [TeXCast at b253f0e](https://github.com/TonyXTYan/TeXCast/tree/b253f0e6ea4f94a457e3460a4bcb55aa1086287d) with its TeX Live and HTML export dependencies. Set TEXCAST to the checkout directory. Keep the time range in the player and tests aligned with the slide.

    sh "$TEXCAST/tools/texcast" -e pdflatex -S -H intro/intro.tex
    python3 build.py --native

Add `--check` to either build to compare with the saved HTML without overwriting it. The following checks use Python 3, Node and Python Playwright with Chromium. Set CHROME to an alternate test browser executable if needed. The standalone build uses only the Python standard library. The test versions are in verification/environment.txt.

    python3 build.py --check
    node verify.mjs
    node checks.mjs
    node dynamics.mjs
    node particles.mjs
    node stress.mjs
    node contact.mjs
    node sweep.mjs
    python3 gestures.py
    python3 carry.py
    python3 exercise.py
    python3 evidence.py
    python3 layout.py
    python3 review.py
    python3 gameplay.py
    python3 gameview.py
    python3 clocks.py
    python3 playback.py

- **build.py** verifies the approved.html TeXCast host, then inserts intro/scene.js, study.js, player.js, panel.css and panel.html. TeXCast.deck.setUser drives the same native component. The approved editable deck and timeline are in reference/intro and reference/intro.texcast.jsonl. The original movie digest is in reference/approved-mp4.json. The unchanged MP4 is unnecessary to build or play this HTML.
- **verify.mjs** compares 901 canonical native drawings, the 900 frames and 30 s endpoint, against independent approved source. **checks.mjs** compares all 901 handoffs and tests the piston ledger and crank. **dynamics.mjs** validates the original paths, velocities, energy limits and elastic contacts. **particles.mjs** independently checks changed counts with exact integer binomials, pair momentum, species filtering, cap, empty, refill, terminal cases and reset. **stress.mjs** interleaves the tools, replays different integration batch sizes and checks first-law residuals and the game budget.
- **contact.mjs** checks sustained tools, work after release, species filtering and split-step determinism. **sweep.mjs** compares the prior and current models at differing sample densities. **gestures.py** checks highlights against visible particles, stationary mouse and touch holds, signed exchanges, release, focus loss and stopped-clock behaviour. **carry.py** checks the keyboard and the trajectories of specific particles through pointer drags.
- **exercise.py** uses actual browser pointer, touch and keyboard inputs. **evidence.py** checks 14 boundaries per device and intercepts the end link. **layout.py** uses loopback HTTP at eight viewport sizes. **gameplay.py** sorts with real gestures on desktop and emulated touch, then verifies restart, exit, seek and resume. **gameview.py** exercises nine viewport sizes. **clocks.py** checks game time, short taps on the species labels, cooling, help, motion preferences and return to an already moving 194-particle experiment. **playback.py** runs the complete take. Browser performance and smoothness on physical phones and the owner’s private Site were not measured.
- **verification/** receives local test output and screenshots. Only the test environment record is tracked.

The backend comes from ThermoKit revision `a075e1b2f6f7f75b3efeaafb4ac67d67ff65e250`. For an optional extraction check, run these commands from `site/intro`. They use a temporary copy so the regression fixtures stay unchanged.

    tmp=$(mktemp -d)
    mkdir "$tmp/intro"
    cp ../../dist/index.html "$tmp/lab.html"
    cp reference/extract.mjs "$tmp/"
    (cd "$tmp" && node extract.mjs)
    cmp "$tmp/intro/backend.js" intro/backend.js

See the [TeXCast licence](reference/TeXCast-LICENSE) and the [silent film transcript](reference/transcript.md).
