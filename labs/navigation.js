// Two workspaces share one set of controls and playback. Keep the existing
// fragment names for saved experiments and for links to individual cycles.
export function navigation(labs) {
  const groups = document.querySelector("#groups");
  const tabs = document.querySelector("#lab-tabs");
  const picker = document.querySelector("#lab-picker");
  const air = new Set(["brayton", "combustion"]);
  const group = lab => ["ideal-gas","first-law"].includes(lab.name) ? "gas" : "engines";
  const last = { gas: "ideal-gas", engines: "carnot" };
  tabs.innerHTML = labs.map(lab => `<a data-lab="${lab.name}">${lab.tab}</a>`).join("");
  const links = [...tabs.querySelectorAll("a")];
  picker.onchange = () => {
    const target = links.find(link => link.dataset.lab === picker.value);
    location.hash = target.hash;
  };

  return function update(demo, params) {
    const active = group(demo);
    last[active] = demo.name;
    for (const [i, lab] of labs.entries()) {
      const link = links[i];
      const shared = air.has(demo.name) && air.has(lab.name)
        ? ["ratio", "compressor", "turbine", "fuel", "excess"] : ["dim","model","a","b","colour","startT"];
      const query = new URLSearchParams();
      for (const k of shared) {
        if (lab.params[k] && k in params && params[k] !== lab.params[k].value) query.set(k, params[k]);
      }
      link.href = "#" + lab.name + (query.size ? "?" + query : "");
      link.hidden = group(lab) !== active;
      if (lab === demo) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    for (const link of groups.querySelectorAll("a")) {
      link.href = links.find(item => item.dataset.lab === last[link.dataset.group]).hash;
      if (active === link.dataset.group) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
    if (picker.dataset.group !== active) {
      picker.dataset.group = active;
      picker.innerHTML = labs.filter(lab => group(lab) === active)
        .map(lab => `<option value="${lab.name}">${lab.compact ?? lab.tab}</option>`).join("");
    }
    picker.value = demo.name;
  };
}
