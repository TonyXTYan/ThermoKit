// The panel beside the picture of a lab. It holds all the controls, in the same order in every lab that uses it, with the same names, icons and keys:
//
//   scene, time, tools, settings, look, canvas, readings
//
// A lab writes `<section class="demo lab-bench">` with a `.stage` that holds the canvas, and a `.panel` whose parts have data-part="scene" and so on. A part that a
// lab doesn't need is left out. This file puts the parts in order, makes what all labs have (the scene's name, play, the menus for look and canvas), and
// tells the lab how large its picture is. panel.css has the style. The page's own bar has the buttons that hide the panel (S) and fill the screen (F).
import { canvases, fitCanvas, LEAST, MOST, readCanvas } from './canvas.js';

export const PARTS = ['scene', 'time', 'tools', 'settings', 'look', 'canvas', 'readings'];
const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
export const ICONS = {
  previous: icon('<path d="M15 5l-7 7 7 7"/>'), next: icon('<path d="M9 5l7 7-7 7"/>'), play: icon('<path d="M7 5l12 7-12 7z"/>'), pause: icon('<path d="M8 5v14M16 5v14"/>'),
  again: icon('<path d="M5 12a7 7 0 1 0 2.300-5.200M7 3v4h4"/>'), step: icon('<path d="M6 5l9 7-9 7zM18.500 5v14"/>'), undo: icon('<path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-4"/>'),
  snap: icon('<path d="M4 9h16M4 15h16M9 4v16M15 4v16"/><circle cx="15" cy="9" r="2.600" fill="currentcolor"/>'),
};
/** The buttons of the part `time`: its name, what it says, its title and its key. A lab gets those that it gives a function for. */
const TIME = [['play', 'Play', 'Play or pause (Space)', ' '], ['again', 'Start over', 'Start over (R)', 'r'], ['step', 'One step', 'One step (.)', '.'], ['slow', 'Slow motion', 'Slow motion (L)', 'l'], ['undo', 'Undo', 'Undo (Ctrl or Command and Z)', null]];
const make = (tag, given = {}, ...inside) => { const it = Object.assign(document.createElement(tag), given); it.append(...inside); return it; };

/**
 * Set up the panel of `root`, the section of the lab.
 *
 * - `name` is the lab's own, for what the browser remembers, and `looks` are the looks to choose from, of which the first is the one it opens with.
 * - `scenes: { open, previous, next }` and `time: { play, again, step, slow, undo }` are what the buttons do.
 * - `keys` are the lab's own, by the letter: `{ g: () => {} }`.
 * - `change(what)` is called when the picture needs another look at itself: 'size' or 'look'. Read `size`, `zoom` and `style` from what this returns.
 * - `also` are other elements that wear the look, a dialog say.
 */
export function labPanel(root, { name, looks, scenes = null, time = {}, keys = {}, change = () => {}, also = [] }) {
  const panel = root.querySelector('.panel'), stage = root.querySelector('.stage'), canvas = stage.querySelector('canvas'), query = new URLSearchParams(location.search);
  const remember = (what, value) => { try { localStorage.setItem(`${name}-${what}`, value); } catch { /* it lasts for this page */ } };
  const recall = what => { try { return localStorage.getItem(`${name}-${what}`); } catch { return null; } };
  const part = Object.fromEntries(PARTS.map(key => [key, panel.querySelector(`[data-part="${key}"]`) ?? (['look', 'canvas'].includes(key) || key === 'time' && TIME.some(([it]) => time[it]) || key === 'scene' && scenes ? make('div') : null)]).filter(([, it]) => it));
  for (const [key, it] of Object.entries(part)) { it.dataset.part = key; panel.append(it); }

  // --- scene and time ---
  const title = make('button', { type: 'button', className: 'name', title: 'All scenes' });
  if (scenes) {
    title.setAttribute('aria-haspopup', 'dialog');
    title.onclick = scenes.open;
    const step = (key, words) => { const it = make('button', { type: 'button', className: 'step', title: words, innerHTML: ICONS[key], onclick: scenes[key] }); it.setAttribute('aria-label', words); return it; };
    part.scene.prepend(make('div', { className: 'which' }, step('previous', 'Previous scene'), title, step('next', 'Next scene')));
  }
  const buttons = Object.fromEntries(TIME.filter(([key]) => time[key]).map(([key, words, tip]) => {
    const it = make('button', { type: 'button', className: key, title: tip, onclick: key === 'slow' ? () => slow(!isSlow) : time[key] });
    it.innerHTML = `${ICONS[key] ?? ''}<span>${words}</span>`;
    if (key === 'slow') it.setAttribute('aria-pressed', 'false');
    return [key, it];
  }));
  let isSlow = false;
  const slow = on => { isSlow = on; buttons.slow.setAttribute('aria-pressed', String(on)); time.slow(on); };
  // With the panel hidden there is still a button to play, in the corner of the picture.
  const corner = make('button', { type: 'button', className: 'corner', onclick: time.play });
  if (Object.keys(buttons).length) part.time.prepend(make('div', { className: 'row' }, ...Object.values(buttons)));
  if (time.play) stage.append(corner);
  const playing = on => {
    if (!buttons.play) return;
    buttons.play.innerHTML = `${ICONS[on ? 'pause' : 'play']}<span>${on ? 'Pause' : 'Play'}</span>`;
    corner.innerHTML = ICONS[on ? 'pause' : 'play'];
    corner.setAttribute('aria-label', on ? 'Pause' : 'Play');
  };
  playing(false);

  // --- look ---
  const menu = (key, words, options, picked) => {
    const it = make('select', { id: `${name}-${key}` });
    for (const [value, says] of options) it.append(make('option', { value, textContent: says }));
    it.value = picked;
    const label = make('label', { htmlFor: it.id, textContent: words });
    part[key].prepend(make('div', { className: 'pick' }, label, it));
    return it;
  };
  let style = [query.get('style'), recall('style')].find(it => Object.hasOwn(looks, it ?? '')) ?? Object.keys(looks)[0];
  const worn = menu('look', 'Look', Object.entries(looks).map(([key, it]) => [key, it.name]), style);
  const dress = () => { for (const it of [root, ...also]) it.dataset.style = style; };
  worn.onchange = () => { style = worn.value; remember('style', style); dress(); change('look'); };
  dress();

  // --- canvas ---
  let choice = readCanvas(query.get('canvas')) ?? readCanvas(recall('canvas')) ?? 'auto', size = [800, 500], zoom = 1;
  const typed = () => !Object.hasOwn(canvases, choice);
  const kinds = menu('canvas', 'Canvas', [...Object.entries(canvases), ['own', 'Own size']], typed() ? 'own' : choice);
  const side = words => { const it = make('input', { type: 'number', min: LEAST, max: MOST, step: 1, inputMode: 'numeric' }); it.setAttribute('aria-label', words); return it; };
  const wide = side('Width in pixels'), high = side('Height in pixels'), said = make('p', { className: 'said' });
  said.setAttribute('role', 'status');
  const own = make('div', { className: 'own-size' }, wide, make('span', { textContent: '×' }), high, make('span', { textContent: 'pixels' }));
  part.canvas.append(own, said);
  const tell = () => {
    own.hidden = kinds.value !== 'own';
    said.textContent = zoom < 1 ? `Shown at ${Math.round(100 * zoom)} %, because it is larger than the room for it.` : '';
    said.hidden = !said.textContent;
  };
  const choose = value => { choice = value; remember('canvas', value); measure(true); };
  kinds.onchange = () => {
    if (kinds.value !== 'own') { choose(kinds.value); return; }
    [wide.value, high.value] = size.map(it => Math.min(MOST, Math.max(LEAST, it)));
    choose(`${wide.value}x${high.value}`);
    wide.focus();
  };
  for (const it of [wide, high]) it.onchange = () => {
    const value = readCanvas(`${wide.value}x${high.value}`);
    if (value) choose(value);
    else { said.hidden = false; said.textContent = `A side has from ${LEAST} to ${MOST} pixels.`; }
  };
  if (typed()) [wide.value, high.value] = choice.split('x');

  // The room for the picture is an unseen box that panel.css sizes, so that the picture itself never changes the room that it gets.
  const room = make('i', { className: 'room' });
  stage.prepend(room);
  function measure(force = false) {
    const over = `${Math.round(root.getBoundingClientRect().top + (globalThis.scrollY ?? 0))}px`; // what stands above the lab on the page
    if (root.style.getPropertyValue('--over') !== over) root.style.setProperty('--over', over);
    if (root.dataset.canvas !== (choice === 'auto' ? 'auto' : 'fixed')) root.dataset.canvas = choice === 'auto' ? 'auto' : 'fixed';
    const box = [Math.max(LEAST, room.clientWidth), Math.max(LEAST, room.clientHeight)], next = fitCanvas(choice, box);
    if (!force && next.zoom === zoom && next.size.every((it, i) => it === size[i])) return;
    ({ size, zoom } = next);
    canvas.style.width = `${size[0] * zoom}px`;
    canvas.style.height = `${size[1] * zoom}px`;
    root.classList.toggle('stays', size[1] * zoom < 0.6 * innerHeight); // on a phone the picture then stays in view above the controls
    tell();
    change('size');
  }
  const watch = new ResizeObserver(() => measure());
  watch.observe(room);
  watch.observe(document.body); // what stands above the lab can become higher or lower
  addEventListener('resize', () => measure());
  tell();

  // --- keys ---
  // They count while the focus is in the lab, and never while somebody is typing. S and F are heard by the bar of the page.
  root.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.altKey || event.target.matches('input:not([type=range]), select, textarea')) return;
    const key = event.key.length > 1 ? event.key : event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey) { if (key === 'z' && !event.shiftKey && time.undo) { event.preventDefault(); time.undo(); } return; }
    if (key === ' ' && event.target.matches('button, summary')) return; // it presses that button
    const does = keys[key] ?? (TIME.some(([it, , , its]) => its === key && time[it]) ? () => buttons[TIME.find(it => it[3] === key)[0]].click() : null);
    if (!does || event.repeat && key !== '.') return;
    event.preventDefault();
    does();
  });

  measure(true);
  return {
    get size() { return size; }, get zoom() { return zoom; }, get style() { return style; }, get slow() { return isSlow; },
    playing, part, buttons,
    /** The name of the scene. */
    called(words) { title.textContent = words; },
    /** Bring something in the panel into view, without moving the page. */
    show(it) {
      if (panel.scrollHeight <= panel.clientHeight) return;
      const [a, b] = [it.getBoundingClientRect(), panel.getBoundingClientRect()];
      if (a.top < b.top) panel.scrollTop += a.top - b.top - 12;
      else if (a.bottom > b.bottom) panel.scrollTop += Math.min(a.top - b.top - 12, a.bottom - b.bottom + 12);
    },
    /** What goes into a link to the lab as it stands. */
    link: () => ({ style, canvas: choice }),
  };
}
