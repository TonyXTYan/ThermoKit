import { thumbnails } from "./thumbnails.js";

// The picker groups both Brayton views together. Each has a direct
// link in the gallery, including the burner at its original address.
const groups = {gas:"Gas",engines:"Engines",statistics:"Stats"};
const group = lab => lab.gas ? "gas" : lab.stats ? "statistics" : ["ideal-gas","first-law"].includes(lab.name) ? "gas" : "engines";

export function navigation(experiments, writeView, openLab) {
  const picker = document.querySelector("#lab-picker");
  const opener = document.querySelector("#gallery-open");
  const gallery = document.querySelector("#gallery");
  const grid = document.querySelector("#gallery-grid");
  const filters = document.querySelector("#gallery-filters");
  const labs = experiments.filter(lab => lab.name !== "combustion");
  for (const [id,label] of Object.entries(groups)) {
    const section = document.createElement("optgroup");
    section.label = label;
    for (const lab of labs.filter(d => group(d) === id)) {
      section.append(new Option(lab.tab, lab.name));
    }
    picker.append(section);
  }
  let demo, params;
  function route(lab) {
    const query = new URLSearchParams();
    if (!lab.stats && !demo.stats) {
      const shared = [lab,demo].every(d => d.name === "brayton" || d.steady)
        ? Object.keys(lab.params) : ["dim","model","a","b","colour","startT"];
      for (const k of shared) {
        if (lab.params[k] && k in params && params[k] !== lab.params[k].value) query.set(k, params[k]);
      }
    }
    return "#" + lab.name + "?" + writeView(query);
  }
  picker.onchange = () => { location.hash = route(labs.find(d => d.name === picker.value)); };

  function filter(id) {
    for (const button of filters.children) button.setAttribute("aria-pressed",button.value === id);
    for (const link of grid.children) link.hidden = id !== "all" && link.dataset.group !== id;
    grid.scrollTop = 0;
  }
  for (const [id,name] of Object.entries({all:"All",...groups})) {
    const button = document.createElement("button");
    button.value = id;
    button.textContent = name;
    button.onclick = () => filter(id);
    filters.append(button);
  }
  const cards = experiments.map(lab => {
    const link = document.createElement("a");
    link.dataset.lab = lab.name;
    link.dataset.group = group(lab);
    link.textContent = lab.tab;
    link.title = lab.title;
    link.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      gallery.close();
      // Reopening the current experiment must retain any unsaved edits.
      if (demo === lab) event.preventDefault();
      else if (link.hash === location.hash) {
        // In-place turbine/burner switches need not change the address.
        event.preventDefault();
        openLab();
      }
    };
    return link;
  });
  grid.append(...cards);
  // On the hosted site this is a link to the front page, which has all of the labs.
  if (opener.matches("button")) opener.onclick = () => {
    cards.forEach((link,i) => {
      link.href = route(experiments[i]);
      if (experiments[i] === demo) link.setAttribute("aria-current","page");
      else link.removeAttribute("aria-current");
    });
    thumbnails(experiments,cards);
    filter("all");
    // Some touch browsers leave focus on the element used before the tap.
    opener.focus({preventScroll:true});
    gallery.showModal();
    grid.scrollTop = 0;
  };
  document.querySelector("#gallery-close").onclick = () => gallery.close();
  gallery.onclick = event => { if (event.target === gallery) gallery.close(); };
  return function update(active, settings) {
    demo = active;
    params = settings;
    picker.dataset.group = group(demo);
    picker.value = demo.steady ? "brayton" : demo.name;
  };
}
