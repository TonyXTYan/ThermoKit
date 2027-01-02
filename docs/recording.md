# Continuous playback and rolling history

The seven [sampled Stats labs](../README.md#statistical-mechanics) have no
physical stopping time. They continue the same trajectory when the oldest
visible sample expires. A full recording holds both endpoints of its
retained interval. A 600-sweep recording therefore has 601 positions.
Boltzmann and Quantum count the initial preparation as batch one.

## Reading the timeline

* The slider covers the range labelled **Recorded**. Dragging pauses
  sampling. The previous and next buttons move by one observation.
  At the newest step, next generates another one.
* **Play** advances from the displayed position, reproducing recorded
  observations until it catches up. **Go live** resumes from the newest
  recorded step. A paused experiment stays paused until resumed.
* Enter a position beside the range to jump. A forward jump can generate
  up to one additional window at a time. **Reset** restores the default
  controls and seed. **New sample** changes the seed and keeps the
  controls and playback state. A paused sample starts at step zero.
* Before the first window fills, history charts show time from the start.
  Once the plot scrolls, its right edge is the newest recording and the
  tick labels measure time relative to that edge. While rewinding the
  origin stays fixed and the plot stops at the selected observation.
  The numeric field always shows the absolute position.

An engine cycle still has a phase slider and **Repeat**. The first law
exercise retains its defined endpoints. Thermal contact records 45 seconds on the
screen, which are 45 seconds of the experiment with the copper link and more with the others. The
equilibrium and steady-state views do not acquire a sampling clock.
TeXCast stills and slide animations retain their finite clocks so the
author can specify an exact frame.

## Physics and edits

The running mean magnetisation, entropy split histogram and occupation
statistics include observations since preparation, even after the slider
no longer reaches those observations. The lattice gas uses the last 60
completed sweeps for its density spread. Its spatial correlations use the
selected snapshot. Brownian mean squared displacement is measured from
the initial release. Mixing uses the original partition for its entropy
reference and the original trajectories for particle positions.

Heating, cooling or moving particles in Mixing starts a new recording from
that moment, and the chart keeps the readings before it. Changing an initial
preparation creates a fresh recording. Zoom,
representation, CPU or Auto selection and playback speed preserve it.
Changing between Metropolis and heat bath starts a new Ising recording.
Changing the lattice bath
or painting starts the new recording from the selected grid, including
when the slider is rewound. The previous future is discarded. Within
the first six seconds a change to the Brownian physics recomputes the
sample at the selected time. At later times it starts a new release,
keeping the cost of a parameter change bounded.

## Storage and links

The [gallery recorder](../labs/recording.js) saves the model and random
stream cursor at intervals of roughly one thirty-second of a window.
The simulation resumes from the nearest checkpoint on the left and
advances the remaining steps. It keeps the checkpoint preceding the
oldest visible step until a newer one can replace it. Only short traces
and a bounded number of states are retained.

In **Export options**, **Copy lab URL** starts a fresh run without its recording.
**Share this view** puts the seed, settings and current position in the URL fragment.
When rewound, the link also identifies the newest observation. If the
start has fallen out of the window the link may include one checkpoint.
Reconstructing a link takes at most one window plus a checkpoint interval.
A large painted lattice or an ensemble of many Brownian tracers can
produce a long link. Keep the full fragment when copying it. The offline
page uses no remote storage.

[Recorder tests](../tests/recording.test.mjs) compare rewinds, continued
runs and shared positions against independently advanced trajectories.
Separate checks cover [particle motion](../tests/rolling-walks.test.mjs),
[spin and fluid grids](../tests/rolling-spins.test.mjs) and
[population statistics](../tests/rolling-samplers.test.mjs).
