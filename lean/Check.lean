import Lean
import ThermoKit

/-!
Audit the compiled declarations. Run with `lake env lean Check.lean`
from this directory. The coverage check reads the lab keys using Node.
The library itself only needs the pinned Lean toolchain.
-/

open Lean

private def coverage : List (String × Name) :=
  [("ideal-gas", `ThermoKit.Gas), ("temperature", `ThermoKit.Temperature),
   ("first-law", `ThermoKit.FirstLaw),
   ("carnot", `ThermoKit.Carnot), ("engines", `ThermoKit.AirStandard),
   ("four-stroke", `ThermoKit.FourStroke), ("stirling", `ThermoKit.Stirling),
   ("brayton", `ThermoKit.Brayton), ("combustion", `ThermoKit.Burner),
   ("ramjet", `ThermoKit.Ramjet), ("staged-combustion", `ThermoKit.Rocket),
   ("rankine", `ThermoKit.Rankine), ("refrigeration", `ThermoKit.Refrigeration),
   ("vortex", `ThermoKit.Vortex), ("entropy", `ThermoKit.Entropy),
   ("mixing", `ThermoKit.Mixing), ("boltzmann", `ThermoKit.Boltzmann),
   ("brownian", `ThermoKit.Brownian), ("ising", `ThermoKit.Ising),
   ("quantum", `ThermoKit.Quantum), ("radiation", `ThermoKit.Radiation),
   ("feedback", `ThermoKit.Feedback), ("bosons", `ThermoKit.Bosons),
   ("phases", `ThermoKit.Phases), ("lattice", `ThermoKit.Lattice),
   ("rubber", `ThermoKit.Rubber), ("joule-box", `ThermoKit.JouleBox)]

run_cmd
  let registry ← IO.Process.run {
    cmd := "node"
    args := #["--input-type=module", "-e",
      "import { labs } from '../labs/models.js'; import { NAME } from '../tools/joule-box.mjs'; for (const name of [...labs.map((lab) => lab.name), NAME]) console.log(name)"] }
  let keys := registry.trimAscii.toString.splitOn "\n"
  unless keys.mergeSort == (coverage.map Prod.fst).mergeSort do
    throwError "Mismatch between lab registry {keys} and Lean coverage {coverage.map Prod.fst}"
  let env ← getEnv
  let mut names := #[]
  let allowed := [``propext, ``Classical.choice, ``Quot.sound]
  for (name, info) in env.constants.toList do
    if (`ThermoKit).isPrefixOf name && !name.isInternal then
      if info.isAxiom then throwError "Unexpected axiom {name}"
      if info.isTheorem then
        let extra := (← collectAxioms name).filter (!allowed.contains ·)
        unless extra.isEmpty do throwError "Unexpected dependencies in {name}: {extra}"
        names := names.push name
  for (key, ns) in coverage do
    let count := (names.filter ns.isPrefixOf).size
    if count == 0 then throwError "Missing theorems for {key}"
    logInfo m!"{key}: {count}"
  logInfo m!"Audited {names.size} theorems including shared laws. All {keys.length} labs represented."
