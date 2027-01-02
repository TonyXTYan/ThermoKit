import { buttonsOf } from "./choices.js";

// The rows of the settings panel. Every lab gets its rows from here. A row has a name,
// its value at the right, and a field under them. `help` is the name that the hover
// help knows the setting by.
const open = ({ wrapper, help }) => `<div class="control"${wrapper ? ` id="${wrapper}"` : ""}${help ? ` data-help="${help}"` : ""}>`;
const after = ({ note="", beside="" }, field) => (beside ? `<div class="with-button">${field}${beside}</div>` : field)+note;

// A slider. `data` goes on the field, and `beside` is a button that stands next to it.
export const sliderRow = ({ id, label, min, max, step, data="", ...more }) => `${open(more)}<div><label for="${id}">${label}</label><output for="${id}"></output></div>${
  after(more,`<input id="${id}" type="range"${data} min="${min}" max="${max}" step="${step}">`)}</div>`;

// A number to type and a slider for it, for what spans many powers of ten. The lab sets
// how the slider maps onto the number.
export const numberRow = ({ id, label, step, unit="", says, data="", most, scale=label, ...more }) => `${open(more)}<div><label for="${id}">${label}</label><span class="kelvin"><input id="${id}" type="number" inputmode="numeric" step="${step}"${says ? ` aria-label="${says}"` : ""}>${unit && " "+unit}</span></div>${
  after(more,`<input id="${id}-slider" type="range"${data} min="0" max="${most}" aria-label="${scale}">`)}</div>`;

// One of a few, as a menu or as buttons in a row. Buttons are what Tony prefers. `stacked`
// puts each on a line of its own, for long names.
export const menuRow = ({ id, label, options, ...more }) => `${open(more)}<div><label for="${id}">${label}</label><output for="${id}"></output></div>${
  after(more,`<select id="${id}">${options.map(([value,name]) => `<option value="${value}">${name}</option>`).join("")}</select>`)}</div>`;
export const buttonRow = ({ id, label, options, stacked=false, ...more }) => `${open(more)}<div><span id="${id}-title">${label}</span></div>${
  after(more,`<div id="${id}" class="choices${stacked ? " stacked" : ""}" role="group" aria-labelledby="${id}-title">${buttonsOf(options)}</div>`)}</div>`;

// The part of a slider's line before the thumb is darker.
export function fillTrack(slider) {
  const length = slider.max-slider.min, part = length>0 ? (slider.valueAsNumber-slider.min)/length : 0;
  slider.style.setProperty("--fill",(100*part).toFixed(2)+"%");
}
