import PhyslibStatisticalMechanics
import Lean.Util.CollectAxioms

/-!
# Minimum Lean coverage for the fourteen model families

This checks the availability and axiom dependencies of the relevant
theorems in the supplied library. It does not prove floating-point code.
-/

open PhyslibStatisticalMechanics PhyslibStatisticalMechanics.Quantum
open Lean in
run_cmd
  let topics : List (String × List Name) :=
    [("Q1", [``gibbsState_eq_exp, ``freeEnergy_eq_iff, ``freeEnergy_eq_relative]),
     ("Q2", [``entropy_uConj, ``entropy_dephase_eq_iff, ``entropy_le_dephase, ``relative_mixture]),
     ("Q3", [``marginal_products, ``marginal_invariants, ``thermal_marginals, ``thermofield_information]),
     ("Q4", [``Thermalisation.state_posSemidef_iff, ``Thermalisation.update,
       ``Thermalisation.relaxes, ``Thermalisation.no_contact, ``Otto.gibbs_fixed]),
     ("Q5", [``TPM.two_level_paths, ``TPM.flip_realised, ``TPM.jarzynski, ``TPM.crooks, ``TPM.work_bound]),
     ("Q6", [``Otto.periodic_iff, ``Otto.reset_orbit, ``Otto.reset_entropy, ``Otto.first_law,
       ``Otto.efficiency, ``Otto.refrigerator]),
     ("Q7", [``Erasure.marginal_pos, ``Erasure.landauer_heat, ``Erasure.landauer_strict]),
     ("R1", [``Juttner.unscaled_integral, ``Juttner.pressure_eq_one, ``Juttner.capacity_eq_fluctuation,
       ``Juttner.cold_capacity, ``Juttner.hot_capacity]),
     ("R2", [``Tolman.equilibrium_iff, ``Tolman.work_nonpos, ``Tolman.supported_pair,
       ``Tolman.probe_readings, ``QuantumBath.work_le_information, ``QuantumBath.passive]),
     ("R3", [``Klein.equilibrium_iff, ``Klein.grand_probability, ``Klein.fermi_occupation, ``Klein.log_fermi]),
     ("R4", [``RadiativeTransfer.planck_iff, ``RadiativeTransfer.bolometric,
       ``RadiativeTransfer.wavelength_transfer, ``RadiativeTransfer.integral_per_micrometre]),
     ("R5", [``CosmicRadiation.flrw_iff, ``CosmicRadiation.free_stream, ``CosmicRadiation.euler,
       ``CosmicRadiation.expansion]),
     ("R6", [``Virial.forceVirial_eq, ``Virial.limiting_balance, ``Virial.negative_heat_capacity,
       ``BinaryOrbit.exists_circular_binary]),
     ("R7", [``Stellar.interior_tov, ``Stellar.regular_centre, ``Stellar.weak_field,
       ``Stellar.central_limit, ``Stellar.ColdFermi.enthalpy, ``Stellar.ColdFermi.hydrostatic_iff])]
  let expected := (["Q", "R"] : List String).flatMap fun tag =>
    (List.range 7).map fun i => tag ++ toString (i+1)
  unless topics.map Prod.fst == expected do throwError "Incomplete Lean coverage"
  let mut count : Nat := 0
  for (key, names) in topics do
    if names.isEmpty then throwError "No theorems for {key}"
    for name in names do
      unless (← getConstInfo name).isTheorem do throwError "{key} {name} is not a theorem"
      for ax in ← collectAxioms name do
        unless [``propext, ``Classical.choice, ``Quot.sound].contains ax do
          throwError "{key} {name} uses {ax}"
      count := count + 1
  logInfo m!"Lean coverage across {topics.length} topics and {count} checked theorems"
