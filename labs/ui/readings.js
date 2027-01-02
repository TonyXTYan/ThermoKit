// Numbers that change while a lab runs. Their places in the page stay, so that nothing
// jumps and a press is never lost.
export const readingRow = (name, symbol, value, unit, help = "") => `<div${help ? ` data-help="${help}"` : ""}><dt>${name} <em>${symbol}</em></dt><dd>${value} ${unit}</dd></div>`;
// One entry of a legend. `type` is a class of its mark.
export const legendKey = (type, label) => `<span><i class="${type}"></i>${label}</span>`;

const highlights = new WeakMap();
// Each row is [symbol, name, value, unit]. Only numbers that actually changed stay
// highlighted, fading once the value settles. `widths` counts digits.
export function updateValues(list, rows, widths=[]) {
  while (list.children.length > rows.length) list.lastElementChild.remove();
  for (const [i, [symbol, label, value, unit]] of rows.entries()) {
    let row = list.children[i];
    if (!row) row = list.appendChild(document.createElement("div"));
    const room = widths[i] ? widths[i]+"ch" : "";
    if (row.dataset.symbol !== symbol || row.dataset.unit !== unit || row.dataset.label !== label) {
      row.dataset.label = label;
      row.dataset.symbol = symbol;
      row.dataset.unit = unit;
      const title = list.id === "coefficients" ? `<em>${symbol} = ${label}</em>` : `<em>${symbol}</em> ${label}`;
      row.innerHTML = `<dt>${title}</dt><dd><span>${value}</span> ${unit}</dd>`;
      row.querySelector("dd span").style.minWidth = room;
    } else {
      const node = row.querySelector("span");
      if (node.style.minWidth !== room) node.style.minWidth = room;
      if (node.textContent === String(value)) continue;
      node.textContent = value;
      clearTimeout(highlights.get(node));
      node.classList.add("changing");
      highlights.set(node, setTimeout(() => node.classList.remove("changing"), 350));
    }
  }
}

// Room for the longest value of each reading over the whole run, so that the row stands
// still while it plays. It only ever grows while a lab is open.
export class SteadyWidths {
  #key = "";
  #widths = [];
  #seen = new WeakSet();
  // `sample(part)` gives the rows at a part of the run, from 0 to 1.
  of(lab, rows, path, sample) {
    const key = [lab, ...rows.map(row => row[0]+row[3])].join("|");
    if (this.#key !== key) { this.#key = key; this.#widths = []; this.#seen = new WeakSet(); }
    const note = list => list.forEach((row,i) => { this.#widths[i] = Math.max(this.#widths[i] ?? 0,String(row[2]).length); });
    if (!this.#seen.has(path)) {
      this.#seen.add(path);
      for (let i=0; i<=60; i++) note(sample(i/60));
    }
    note(rows);
    return this.#widths;
  }
}

// Readings that are switches, for a plot that draws what is on. `rows` are [key, name,
// value], and `look(key)` says { on, colour }.
export function switchRows(list, rows, look, help) {
  if (list.querySelectorAll("[data-trace]").length !== rows.length || list.children.length !== rows.length) {
    list.innerHTML = rows.map(([key,label]) => `<div data-help="${help(key)}"><dt><button class="switch" data-trace="${key}" style="--trace:var(${look(key).colour})"><i></i>${label}</button></dt><dd></dd></div>`).join("");
  }
  rows.forEach(([key,,value],i) => {
    const button = list.children[i].querySelector("button"), on = String(look(key).on), out = list.children[i].lastElementChild;
    if (button.getAttribute("aria-pressed") !== on) button.setAttribute("aria-pressed",on);
    if (out.textContent !== value) out.textContent = value;
  });
}

const displayed = new WeakMap();
// An equation, written only when it changes, with its plain text for screen readers.
export function showMath(element, markup) {
  if (displayed.get(element) === markup) return;
  displayed.set(element, markup);
  element.innerHTML = markup;
  element.setAttribute("aria-label", element.textContent);
}
