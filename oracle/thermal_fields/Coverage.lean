import PhyslibStatisticalMechanics
import Lean.Util.CollectAxioms

/-!
# Lean coverage for selectors 15–31

Require statements for each mechanism, including endpoint cases and
the links between models. This checks exact theorems and their axiom
dependencies. Numerical errors are checked separately by the runner.
-/

open PhyslibStatisticalMechanics PhyslibStatisticalMechanics.Quantum
open Lean in
run_cmd
  let topics : List (String × List Name) :=
    [("E1", [``KMS.gibbs_basis, ``KMS.entire, ``KMS.strip_bound, ``KMS.boundary,
             ``KMS.isKMS_iff, ``KMS.qubit]),
     ("E2", [``DetailedBalance.reverse_line, ``DetailedBalance.balance,
             ``DetailedBalance.rates_from_lines, ``DetailedBalance.balanced_iff,
             ``DetailedBalance.production_positive_iff, ``DetailedBalance.entropy_rate]),
     ("E3", [``MasterEquation.solves, ``MasterEquation.unique, ``MasterEquation.kraus_solution,
             ``MasterEquation.physical, ``MasterEquation.second_law,
             ``MasterEquation.relaxes]),
     ("E4", [``FluctuationDissipation.finite_fdt, ``FluctuationDissipation.forced,
             ``FluctuationDissipation.response_im,
             ``FluctuationDissipation.spectrum_balance,
             ``FluctuationDissipation.oscillator_fdt,
             ``FluctuationDissipation.spectrum_zero]),
     ("K1", [``MassShell.scalar, ``MassShell.energy_boost, ``MassShell.jacobian,
             ``MassShell.boosted_distribution, ``MassShell.integral_boost,
             ``MassShell.rest_weight]),
     ("K2", [``StressEnergy.current_transform, ``StressEnergy.stress_transform,
             ``StressEnergy.isotropic_stress, ``StressEnergy.lab_components,
             ``StressEnergy.perfect_trace, ``StressEnergy.perfect_contraction,
             ``StressEnergy.classical_fluid]),
     ("K3", [``CollisionEntropy.four_conservation, ``CollisionEntropy.detailed_balance,
             ``CollisionEntropy.H_antitone, ``CollisionEntropy.FourBeam.elastic,
             ``CollisionEntropy.FourBeam.solves, ``CollisionEntropy.FourBeam.production_eq,
             ``CollisionEntropy.FourBeam.H_strict]),
     ("K4", [``QuantumGas.scalar, ``QuantumGas.chemical_response, ``QuantumGas.mode_euler,
             ``QuantumGas.quantum_H, ``QuantumGas.grand_pressure, ``QuantumGas.gas_euler]),
     ("F1", [``Propagator.number_sum, ``Propagator.fermion_trace, ``Propagator.slope_jump,
             ``Propagator.fermion_jump, ``Propagator.boson_green,
             ``Propagator.fermion_green]),
     ("F2", [``Matsubara.periodic_iff, ``Matsubara.antiperiodic_iff,
             ``Matsubara.boson_transform, ``Matsubara.fermion_transform,
             ``Matsubara.boson_series, ``Matsubara.fermion_series, ``Matsubara.fermion_sum]),
     ("F3", [``PhotonGas.density_derivative, ``PhotonGas.two_polarisations,
             ``PhotonGas.infrared, ``PhotonGas.number_eq, ``PhotonGas.energy_eq,
             ``PhotonGas.capacity_eq, ``PhotonGas.flux, ``PhotonGas.fluctuation]),
     ("F4", [``Vacuum.interval, ``Vacuum.sample_eq, ``Vacuum.inertial_limit,
             ``Vacuum.coincidence_limit, ``Vacuum.pullback, ``Vacuum.contour_shift]),
     ("H1", [``Detector.contour_beta, ``Detector.regulated_integrable, ``Detector.fourier_limit, ``Detector.zero_gap,
             ``Detector.detailed_balance, ``Detector.inertial_down,
             ``Rindler.rate_equation, ``Rindler.master_population]),
     ("H2", [``Rindler.metric, ``Rindler.orbit, ``Rindler.proper_acceleration, ``Rindler.tolman,
             ``Rindler.fourier_temperature_iff, ``Rindler.relaxes]),
     ("H3", [``Hawking.horizon, ``Hawking.cone_limit, ``Hawking.regular_iff,
             ``Hawking.occupation, ``Hawking.acceleration_ratio, ``Hawking.near_horizon]),
     ("H4", [``AreaLaw.first_law, ``AreaLaw.unique_up_to_constant, ``AreaLaw.change,
             ``AreaLaw.heat_capacity, ``AreaLaw.radiated_bound]),
     ("H5", [``Evaporation.blackbody, ``Evaporation.solves, ``Evaporation.endpoints,
             ``Evaporation.unique, ``Evaporation.fraction, ``Evaporation.entropy_rate,
             ``Evaporation.net_entropy])]
  let expected := (["E", "K", "F", "H"] : List String).flatMap fun tag =>
    (List.range (if tag == "H" then 5 else 4)).map fun i => tag ++ toString (i+1)
  unless topics.map Prod.fst == expected do throwError "Incomplete Lean coverage"
  let mut checked : NameSet := {}
  let mut count : Nat := 0
  for (key, names) in topics do
    if names.isEmpty then throwError "No theorems for {key}"
    for name in names do
      if checked.contains name then throwError "Repeated theorem {name}"
      unless (← getConstInfo name).isTheorem do throwError "{key} {name} is not a theorem"
      for ax in ← collectAxioms name do
        unless [``propext, ``Classical.choice, ``Quot.sound].contains ax do
          throwError "{key} {name} uses {ax}"
      checked := checked.insert name
      count := count + 1
  logInfo m!"Lean coverage across {topics.length} topics and {count} distinct theorems"
