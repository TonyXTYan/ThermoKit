// The window with all the scenes of a lab, as pictures, in groups.
const make = (tag, given = {}, ...inside) => { const it = Object.assign(document.createElement(tag), given); it.append(...inside); return it; };

/**
 * `dialog` is an empty `<dialog class="lab-gallery">`, `scenes` are `{ id, name, group }`, and `groups` the names of the groups in their order.
 * `still(canvas, scene)` paints a picture of a scene, 400 by 250, one after another so that the page doesn't stand still, and `load(scene)` opens it.
 * `now()` is the scene that is open, and `kind(scene)` the small words under a name.
 */
export function gallery(dialog, { scenes, groups, still, load, now = () => null, kind = it => it.group }) {
  let shown = 'All', later = [], turn = 0;
  const bar = make('div', { className: 'bar' }), all = make('div', { className: 'all' });
  dialog.append(bar, all);
  const paint = mine => { const next = mine === turn && later.shift(); if (!next) return; next(); setTimeout(paint, 0, mine); };
  function fill() {
    const tab = name => { const it = make('button', { type: 'button', textContent: name, onclick: () => { shown = name; fill(); bar.querySelector('[aria-pressed="true"]').focus(); } }); it.setAttribute('aria-pressed', String(name === shown)); return it; };
    const shut = make('button', { type: 'button', className: 'shut', textContent: '✕', onclick: () => dialog.close() });
    shut.setAttribute('aria-label', 'Close');
    bar.replaceChildren(...['All', ...groups].map(tab), shut);
    later = [];
    all.replaceChildren(...scenes.filter(it => shown === 'All' || it.group === shown).map(it => {
      const picture = make('canvas', { width: 400, height: 250 }), button = make('button', { type: 'button', onclick: () => { dialog.close(); load(it); } }, picture, make('span', { textContent: it.name }), make('small', { textContent: kind(it) }));
      if (it === now()) button.setAttribute('aria-current', 'true');
      later.push(() => still(picture, it));
      return button;
    }));
    paint(++turn);
  }
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { later = []; turn++; });
  return { open() { fill(); if (!dialog.open) dialog.showModal(); } };
}
