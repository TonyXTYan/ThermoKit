// Explain which dimensions represent a physical change and which are
// visual scales for comparing two settings of the same model.
const rim = "Higher inertia puts more material on the inside of the rim. The drawing assumes a uniform ring with fixed outer radius and axial thickness.";
const cylinder = "The bracket marks the clearance above the piston at top dead centre. Higher compression leaves a smaller gap. The pale bar shows the selected heat input out of 900 J. The bright part shows how much has entered the gas.";
const burner = "A thicker fuel line means more fuel per kilogram of air. Denser gas gives thicker flow traces. Flame length indicates heat released per kilogram of air.";
const coil = "Larger arrows mean more heat exchanged per kilogram. The blue sector shows the liquid mass fraction";
const reading = {
  carnot: "Pause at the end of the hot isotherm and change its expansion ratio. The piston moves against a fixed ruler. Changing either reservoir temperature or the gas dimension can change the ruler’s range.",
  engines: cylinder + " " + rim,
  "four-stroke": cylinder + " Watch the bright part grow during combustion. With the fuel off, compression alone can still heat the gas.",
  stirling: rim + " In the gamma drive, the flame grows with the hot reservoir temperature. The regenerator cells show how much heat can be recovered and which part is stored now. In the pancake drive the marks on the displacer do the same.",
  brayton: "The passage narrows as the air gets denser, assuming equal axial speed at entry and exit. The two shaft arrows compare the shares of turbine work going to the compressor and the load. " + burner,
  combustion: burner + " The colours distinguish methane and hydrogen. The model does not predict the shape of a real flame.",
  ramjet: "Thicker inlet and exhaust traces mean faster flow. The arrows reach further as exit speed rises. Flame size indicates heat added per kilogram. The nozzle flares for supersonic exhaust.",
  "staged-combustion": "Thicker lines carry more mass per second. Flame size follows the heat released in each chamber. The plume grows with total propellant flow. These symbols do not predict thrust.",
  rankine: coil + " leaving the turbine. As steam expands, the turbine passage widens. The drawing uses the square root of the specific volume ratio for the area ratio so the narrow end stays visible.",
  refrigeration: coil + " leaving the valve. The tinted exchanger delivers the selected cooling or heating. Switching the task leaves the refrigerant cycle unchanged. The compressor passage shows how much the vapour shrinks at equal axial speed.",
  vortex: "Wider outlet streams carry larger shares of the air. Each temperature bar uses the outlet plot’s 120–540 K scale. The tick marks the inlet temperature and the dot marks the outlet temperature.",
};

// Reading links only. The original teaching drawings work offline.
const designs = {
  "carnot": `<p>A piston alternates between two reservoirs and insulation. Heat transfer at a vanishing temperature difference makes this a reversible limit. Playback speed has no physical time scale.</p>
    <p><a href="https://github.com/openstax/osbooks-university-physics/blob/12ebc76dc68a2026b8f6a7b876234d438568836d/modules/m58406/index.cnxml" target="_blank" rel="noopener noreferrer">OpenStax’s Carnot model</a></p>`,
  "four-stroke": `<p>Both engines use poppet valves. In this model each valve opens for a single stroke. Real valve events can overlap. Compare the exhaust opening and the diesel injection timing with the <a href="https://github.com/Cantera/cantera/blob/01dc5fd1ad71a279fa81ff300ae6031e6d83fa08/samples/python/reactors/ic_engine.py" target="_blank" rel="noopener noreferrer">Cantera four-stroke diesel example</a>.</p>`,
  "engines": `<p>A real four-stroke engine uses two shaft turns for intake, compression, power and exhaust. This closed air-standard cycle shows one turn for compression and expansion. Pauses at fixed volume make instantaneous heat exchange visible. The crankpin spans two webs so the rod can pass between the main journals.</p>
    <p><a href="https://github.com/jgerstmayr/EXUDYN/blob/ab699d7f177609a6c40750702187140d28457c07/python/Examples/demos/pistonEngine.py" target="_blank" rel="noopener noreferrer">EXUDYN crankshaft assembly</a> · <a href="https://github.com/Cantera/cantera/blob/01dc5fd1ad71a279fa81ff300ae6031e6d83fa08/samples/python/reactors/ic_engine.py" target="_blank" rel="noopener noreferrer">Cantera four-stroke Diesel example</a></p>`,
  "stirling": `<p>In a gamma engine the displacer and power piston have separate cylinders. A beta engine puts both in one cylinder. An alpha engine uses two sealed power pistons. Find which part changes the total volume in each design.</p>
    <p><a href="https://github.com/Cambridge-Hands-On-Science/Experiments/blob/86d0cee0a1fdd5dac68ec9d8f43e0262f6b6fc9b/Experiments/Engineering/Engines.md" target="_blank" rel="noopener noreferrer">Cambridge Hands-On Science demonstration</a> · <a href="https://github.com/huangyuxin1217/GammaStirlingEngineParams/blob/64b5aa73a4dbd5bc5e8980e289e2571bea088a2d/GammaStirlingEngineExample/GammaStirlingEngineExample.m" target="_blank" rel="noopener noreferrer">MathWorks gamma mechanism</a> · <a href="https://github.com/chenshuo-aiden-wang/Stirling_Flywheel_Analysis/blob/7c394ad9283969d470fd4269057fae054694c0c9/project_folder/Project01_StirlingEngine_description.pdf" target="_blank" rel="noopener noreferrer">University of Minnesota beta mechanism</a></p>`,
  "brayton": `<p>The pyCycle example splits expansion between a compressor turbine and an output turbine. This lab uses one turbine on a common shaft. Subtract the compressor work to find how much work reaches the load.</p>
    <p><a href="https://github.com/OpenMDAO/pyCycle/blob/ea6f82eaa796fbce412b87ef5dd6bc9ac32b5433/example_cycles/single_spool_turboshaft.py" target="_blank" rel="noopener noreferrer">OpenMDAO pyCycle turboshaft</a></p>`,
  "combustion": `<p>A flame needs enough time to burn the fuel. This model assumes complete combustion. In the example the residence time falls until the flame goes out.</p>
    <p><a href="https://github.com/Cantera/cantera/blob/01dc5fd1ad71a279fa81ff300ae6031e6d83fa08/samples/python/reactors/combustor.py" target="_blank" rel="noopener noreferrer">Cantera combustor experiment</a></p>`,
  "ramjet": `<p>The inlet slows air to raise its static pressure. There is no rotating compressor. The nozzle here expands to ambient pressure. A fixed nozzle geometry can leave a pressure difference at the exit.</p>
    <p><a href="https://github.com/suavecode/SUAVE/blob/f551a684812cce532752a211e8da2cc89960d401/trunk/SUAVE/Components/Energy/Networks/Ramjet.py" target="_blank" rel="noopener noreferrer">SUAVE ramjet model</a></p>`,
  "staged-combustion": `<p>Each turbine exhaust joins the main chamber. Follow the two separate shafts in full-flow mode. The lab balances mass and heat release. Sizing each pump requires a turbine power balance too.</p>
    <p><a href="https://github.com/janstruzinski/RocketCycles/blob/4fbb97f8a3ad5ef3bc4d55eb38e726103672f006/README.md#ffsc" target="_blank" rel="noopener noreferrer">RocketCycles full-flow example</a></p>`,
  "rankine": `<p>At zero superheat the boiler delivers saturated vapour. Increase superheat and compare the vapour mass fraction after the turbine. Wet exhaust is a concern for blade erosion.</p>
    <p><a href="https://github.com/Cantera/cantera/blob/01dc5fd1ad71a279fa81ff300ae6031e6d83fa08/samples/python/thermo/rankine.py" target="_blank" rel="noopener noreferrer">Cantera Rankine example</a></p>`,
  "refrigeration": `<p>A real compressor often takes in slightly superheated vapour to keep liquid out. This lab starts at saturated vapour and takes saturated liquid into the valve. Compare designs with superheating and subcooling.</p>
    <p><a href="https://github.com/CoolProp/CoolProp/blob/e965eb08983991dc7c35515c43b9b594508bffec/wrappers/Python/CoolProp/Plots/SimpleCyclesCompression.py" target="_blank" rel="noopener noreferrer">CoolProp compression cycle</a></p>`,
  "vortex": `<p>The valve controls the split between the outer flow and returning core. The diagram assumes the temperature gap. Resolving heat conduction and shear along the streamlines needs a flow model.</p>
    <p><a href="https://github.com/NauticalMile64/vortex_tube_CFD_tools/blob/11dd0bff26c5da72297e4e330e9a0e8da9639798/README.md#streamline-analysis" target="_blank" rel="noopener noreferrer">Dyck, Parker and Straatman’s vortex tube analysis</a></p>`,
};

export function designNote(name) {
  return designs[name] ? "<h3>Inside the mechanism</h3><p>" + reading[name] + "</p>" + designs[name] : "";
}
