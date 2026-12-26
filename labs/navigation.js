// Keep ThermoKit's routes and shared gas controls behind the lab picker.
// The burner stays inside Brayton, including when an old link opens it.
const group = lab => lab.stats ? "statistics" : ["ideal-gas","temperature","first-law"].includes(lab.name) ? "gas" : "engines";

export function navigation(experiments, writeView) {
  const picker = document.querySelector("#lab-picker");
  const labs = experiments.filter(lab => lab.name !== "combustion");
  for (const [id,label] of Object.entries({gas:"Gas",engines:"Engines",statistics:"Stats"})) {
    const section = document.createElement("optgroup");
    section.label = label;
    for (const lab of labs.filter(d => group(d) === id)) {
      section.append(new Option(lab.tab, lab.name));
    }
    picker.append(section);
  }
  return function update(demo, params) {
    picker.dataset.group = group(demo);
    picker.value = demo.steady ? "brayton" : demo.name;
    picker.onchange = () => {
      const lab = labs.find(d => d.name === picker.value);
      const query = new URLSearchParams();
      if (!lab.stats && !demo.stats) {
        for (const k of ["dim","model","a","b","colour","startT"]) {
          if (lab.params[k] && k in params && params[k] !== lab.params[k].value) query.set(k, params[k]);
        }
      }
      writeView(query);
      location.hash = lab.name + "?" + query;
    };
  };
}
