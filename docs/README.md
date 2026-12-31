# ThermoKit documentation

## Overview

[Open the labs](https://tonyxtyan.github.io/ThermoKit/) or start with the
[offline instructions and experiment list](../README.md). A useful first
pair is **Temperature** and **Entropy**. Watch two bodies reach thermal
equilibrium, then count how many ways two small solids can share energy.

The interactive labs run in JavaScript. The separate **batch models** take
rows of numbers and run without a browser. Use the model key as well as
the number when comparing results. Gallery calculation 3 is Carnot, while
batch selector 3 is Q3, a partial trace of a quantum state.

## Concepts & conventions

- [Gas models and limits](../README.md#physics-and-limits) covers dimensionality,
  non-ideal corrections, particle speeds and temperature.
- [Heat, work and entropy](../README.md#heat-work-and-entropy) explains the signs
  in a gas energy balance. Check the work convention again for a quantum process.
- [Quantum systems and relativity](quantum-gr-models.md) gives the ordered inputs,
  outputs, units and domains for Q1–Q7 and R1–R7.
- [Thermal fields, transport and horizons](thermal-fields-models.md) gives the
  corresponding definitions for E1–E4, K1–K4, F1–F4 and H1–H5 in natural units.

## Worked examples

- [Choose a batch calculation](examples.md) by topic. Inspect its stored inputs,
  run it locally and follow the links to related Lean examples.
- [Two thermometers at different heights](quantum-gr.md) asks whether a
  temperature difference in a gravitational field can power a cyclic engine.
- [An accelerated thermometer](thermal-fields.md) compares an inertial detector
  with an accelerated one, then examines a supported probe near a horizon.
- [Ising benchmarks](ising-benchmark.md) compares a sampled trajectory with
  exact finite systems and explains how to interpret the difference.

## Labs

| Start here | Explore |
|---|---|
| [Gas laws, first law and Carnot](../README.md#gas-laws-first-law-and-carnot) · [Temperature](../README.md#what-is-temperature) | Control a piston, choose a process or bring two gases into contact. |
| [Piston engines](piston-designs.md) | Compare Stirling mechanisms, a reversible cycle, Otto and Diesel, and four-stroke timing. |
| [Gas turbines and propulsion](propulsion-designs.md) | Trace the air, fuel and shaft work through a turbine, burner, ramjet or rocket. |
| [Steam power and cooling](thermal-designs.md) | Follow a Rankine cycle, refrigerator or vortex tube. |
| [Counting states, mixing and diffusion](microstates.md) | Connect a random trajectory to a macroscopic prediction. |
| [Energy levels and radiation](stat-distributions.md) | Compare Boltzmann populations, feedback, Bose fluctuations and thermal light. |
| [Collective behaviour](matter.md) · [Lattice gas](lattice.md) | Compare spin ordering, continuum coexistence and a fluid on a grid. |
| [Playback and recording](recording.md) | Rewind a continuous experiment or return to the live state. |

## API reference

- [Statistical mechanics in JavaScript](statistical-backends.md) includes
  sampling diagnostics, phase calculations and the equation catalogue.
- [Event-driven molecular collisions](molecular-collisions.md) describes the bounded 2D headless gas and partition reference.
- [Molecular effusion](molecular-effusion.md) documents the open aperture, escape ledgers, Maxwell flux and independently checked speed/energy distributions.
- [Closed 3D hard-sphere gas](molecular-hard-spheres.md) documents the isolated-contact event solver, measured wall pressure and censored intermolecular flights.
- [3D translating partition](molecular-hard-spheres-partition.md) extends the hard-sphere event loop with a finite-mass impermeable plane and stops.
- [Virtual 3D rectangular aperture](molecular-hard-spheres-effusion.md) covers finite-sphere rim contacts, center crossing and open escaped-particle ledgers.
- [Virtual molecular thermal wall](molecular-thermal-wall.md) covers supplied flux-weighted reflection, accommodation and heat/momentum ledgers.
- [Seeded 3D molecular preparation](molecular-3d-preparation.md): bounded packing and Maxwell/COM conventions with exact seed replay.
- [Rust and WebAssembly](rust.md) lists the gallery calculation IDs and
  the lattice kernels. For the separate numerical models use the
  [batch interface](quantum-gr.md#batch-interface).
- [Wolfram Language](../wolfram/README.md) identifies the notebook and the
  three packages by their entry points.

## Verification & evidence

- [Verification inventory](verification.md) maps each lab to its tests
  and separates the gallery and batch verification commands.
- [Reference data](../oracle/README.md) describes the tables, their precision
  and their independent calculations.
- [SymPy derivations](sympy.md) explains the gallery identities and their assumptions.
- [Lean proofs](lean.md) describes the gallery theorems. The batch guides
  link separately to the statistical mechanics library at the tested revisions.
- [Interaction checks](control-audit.md) records which controls and layouts
  were exercised. These checks concern the interface.

## Developer

- [Build and check](../README.md#build-and-check) covers the offline bundle,
  prerequisites and Pages. [TeXCast slides](../README.md#texcast-slides)
  use the same models.
- [Batch measurements](quantum-gr-performance.md) records the workload,
  adapter and timing method.
- [Lab page prototype](workbench.md) describes the current interaction design.
- [Third-party notices](../THIRD_PARTY_NOTICES.md) and the [licence](../LICENSE)
  cover reuse and attribution.
- [Maintaining the guides](maintaining.md) describes the local documentation
  check and how to update examples and evidence together.

- [Virtual translating partition drag and thermal encounter](molecular-partition-thermal-drag.md) — actual bounded drag split and isolated normal thermal encounter.
