// Three workspaces share one set of controls and playback. The burner is
// a view of the turbine, with a separate component for older links and slides.
export function navigation(experiments) {
  const groups = document.querySelector("#groups");
  const tabs = document.querySelector("#lab-tabs");
  const picker = document.querySelector("#lab-picker");
  const labs = experiments.filter(lab => lab.name !== "combustion");
  const group = lab => lab.stats ? "statistics" : ["ideal-gas","temperature","first-law"].includes(lab.name) ? "gas" : "engines";
  const last = { gas: "ideal-gas", engines: "carnot", statistics:"entropy" };
  tabs.innerHTML = labs.map(lab => `<a data-lab="${lab.name}">${lab.tab}</a>`).join("");
  const links = [...tabs.querySelectorAll("a")];
  picker.onchange = () => {
    const target = links.find(link => link.dataset.lab === picker.value);
    location.hash = target.hash;
  };

  return function update(demo, params) {
    const active = group(demo);
    const current = demo.steady ? "brayton" : demo.name;
    last[active] = current;
    for (const [i, lab] of labs.entries()) {
      const link = links[i];
      const shared = lab.stats || demo.stats ? [] : current === "brayton" && lab.name === current
        ? Object.keys(lab.params) : ["dim","model","a","b","colour","startT"];
      const query = new URLSearchParams();
      if (demo.steady && lab.name === current) query.set("detail","burner");
      for (const k of shared) {
        if (lab.params[k] && k in params && params[k] !== lab.params[k].value) query.set(k, params[k]);
      }
      link.href = "#" + lab.name + (query.size ? "?" + query : "");
      link.hidden = group(lab) !== active;
      if (lab.name === current) link.setAttribute("aria-current", "page");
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
    picker.value = current;
  };
}
