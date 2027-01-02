// Labs that go with a course. No menu has this label: only a link does, as in ?filter=course_thermo. It is ThermoKit's own, and tools/site.mjs gives it to the list of labs.
// The label goes with what a lab shows, and not with the level in kit.json.
export const COURSES = {
  // Gases, engines and the statistics of many particles.
  course_thermo: [
    "temperature", "ideal-gas", "joule-box", "first-law", // temperature, heat and work
    "entropy", "mixing", "rubber", // counting states
    "carnot", "engines", "stirling", "rankine", "refrigeration", // engines and refrigerators
    "phases", // free energy and phase change
    "boltzmann", "quantum", "bosons", "radiation", // Boltzmann factors, quantum statistics and thermal light
  ],
};
/** The labels of each lab, by its name in the list. */
export const labels = {};
for (const [label, names] of Object.entries(COURSES)) for (const name of names) (labels[name] ??= []).push(label);
