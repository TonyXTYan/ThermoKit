// A row of buttons of which one is chosen, in place of a list that has to be opened. They are the browser's own radio buttons, so the arrow keys and the words for a screen reader come with them.
// This knows nothing of any lab, so that it can move into a shared set.
//
//   const it = choices(element, { name, label, options: [[value, words], …], value, change })
//   it.value = "other"          chooses without calling change
//   it.allow("gpu", false)      takes one away for now

export function choices(root, { name, label, options, value, change = () => {}, tip = "" }) {
  const make = (tag, given = {}, ...inside) => { const it = Object.assign(document.createElement(tag), given); it.append(...inside); return it; };
  const legend = make("span", { className: "which-one", textContent: label, id: `${name}-label` }), row = make("div", { className: "its" }), inputs = new Map();
  if (tip) legend.dataset.tip = tip;
  root.classList.add("choices", "pick");
  root.setAttribute("role", "radiogroup");
  root.setAttribute("aria-labelledby", legend.id);
  for (const [key, words] of options) {
    const input = make("input", { type: "radio", name, value: key, checked: key === value });
    input.addEventListener("change", () => { if (input.checked) change(key); });
    inputs.set(key, input);
    row.append(make("label", {}, input, make("span", { textContent: words })));
  }
  row.style.setProperty("--across", options.length === 4 ? 2 : options.length); // all equally wide
  root.append(legend, row);
  return {
    get value() { return [...inputs].find(([, it]) => it.checked)?.[0]; },
    set value(next) { for (const [key, it] of inputs) it.checked = key === next; },
    allow(key, may) { inputs.get(key).disabled = !may; },
    row,
  };
}
