// The controls of a lab, in the same places in every lab that uses them, with the same names, icons and keys. What runs the time is in a bar along the lower edge of
// the picture: start over, play, one step, how far back to go, how fast, and undo. All the rest is in the panel beside the picture, in this order:
//
//   the lab's title, scene, tools, settings, look, canvas, graphics, share, readings
//
// On a window of 1200 pixels or more the tools stand on the other side of the picture. The panel is on the left, and a menu moves it to the right.
//
// A lab writes `<section class="demo lab-bench">` with a `.stage` that holds the canvas, and a `.panel` whose parts have data-part="scene" and so on. A part that a
// lab doesn't need is left out. This file puts the parts in order, makes what all labs have (the bar, the scene's name, the menus for look and canvas), and
// tells the lab how large its picture is. panel.css has the style. The page's own bar has the buttons that hide the panel (S) and fill the screen (F).
import { canvases, fitCanvas, LEAST, MOST, readCanvas } from './canvas.js';
import { sharing } from './share.js';

export const PARTS = ['scene', 'time', 'tools', 'settings', 'look', 'canvas', 'graphics', 'share', 'readings'];
const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
export const ICONS = {
  previous: icon('<path d="M15 5l-7 7 7 7"/>'), next: icon('<path d="M9 5l7 7-7 7"/>'), play: icon('<path d="M7 5l12 7-12 7z"/>'), pause: icon('<path d="M8 5v14M16 5v14"/>'),
  again: icon('<path d="M5 12a7 7 0 1 0 2.300-5.200M7 3v4h4"/>'), step: icon('<path d="M6 5l9 7-9 7zM18.500 5v14"/>'), undo: icon('<path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-4"/>'),
  snap: icon('<path d="M4 9h16M4 15h16M9 4v16M15 4v16"/><circle cx="15" cy="9" r="2.600" fill="currentcolor"/>'),
};
/** The buttons of the bar: its name, what it says, its title and its key. A lab gets those that it gives a function for. */
const TIME = [['again', 'Start over', 'Start over (R)', 'r'], ['play', 'Play', 'Play or pause (Space)', ' '], ['step', 'One step', 'One step (.)', '.'], ['undo', 'Undo', 'Undo (Ctrl or Command and Z)', null]];
export const SPEEDS = { 0.1: '0.1×', 0.25: '¼×', 0.5: '½×', 1: '1×', 2: '2×', 4: '4×' };
const make = (tag, given = {}, ...inside) => { const it = Object.assign(document.createElement(tag), given); it.append(...inside); return it; };

/**
 * Set up the panel of `root`, the section of the lab.
 *
 * - `name` is the lab's own, for what the browser remembers, and `looks` are the looks to choose from, of which the first is the one it opens with.
 * - `scenes: { open, previous, next }` and `time: { play, again, step, undo, speed, seek }` are what the buttons do. `speed(times)` makes the menu for how fast, and
 *   `seek(seconds)` the slider to go back in time. Tell it where the time is with `clock` from what this returns.
 * - `scenes: { open, preset }` is for a lab where one saves and loads things of one's own, and the scenes are only a start. `preset` has the words of the one button that
 *   opens them all. That and the two for files of `share` then stand at the top, and the name of the scene is a heading under them.
 * - `keys` are the lab's own, by the letter: `{ g: () => {} }`.
 * - `change(what)` is called when the picture needs another look at itself: 'size' or 'look'. Read `size`, `zoom`, `style` and `speed` from what this returns.
 * - `share` makes the buttons for a link, a file and the picture. share.js says what to give.
 * - `also` are other elements that wear the look, a dialog say.
 */
export function labPanel(root, { name, looks, scenes = null, time = {}, keys = {}, change = () => {}, share = null, also = [] }) {
  const panel = root.querySelector('.panel'), stage = root.querySelector('.stage'), canvas = stage.querySelector('canvas'), query = new URLSearchParams(location.search);
  const remember = (what, value) => { try { localStorage.setItem(`${name}-${what}`, value); } catch { /* it lasts for this page */ } };
  const recall = what => { try { return localStorage.getItem(`${name}-${what}`); } catch { return null; } };
  const part = Object.fromEntries(PARTS.map(key => [key, panel.querySelector(`[data-part="${key}"]`) ?? (['look', 'canvas'].includes(key) || key === 'scene' && scenes || key === 'share' && share ? make('div') : null)]).filter(([, it]) => it));
  for (const [key, it] of Object.entries(part)) { it.dataset.part = key; panel.append(it); }
  // The tools have a place of their own where there is room for it.
  const tools = make('div', { className: 'lab-tools' }), wide = matchMedia('(min-width: 1200px)');
  tools.setAttribute('role', 'group');
  tools.setAttribute('aria-label', 'Tools');
  if (part.tools) {
    const next = part.tools.nextSibling, place = () => { root.classList.toggle('three', wide.matches); if (wide.matches) tools.append(part.tools); else panel.insertBefore(part.tools, next); };
    panel.after(tools);
    place();
    wide.addEventListener('change', place);
  }

  // --- scene and time ---
  const title = scenes?.preset ? make('h2', { className: 'called' }) : make('button', { type: 'button', className: 'name', title: 'All scenes' });
  let first = null;
  if (scenes?.preset) {
    const all = make('button', { type: 'button', textContent: scenes.preset, title: 'All scenes, with pictures', onclick: scenes.open });
    all.setAttribute('aria-haspopup', 'dialog');
    first = make('div', { className: 'first' }, all);
    first.setAttribute('role', 'group');
    first.setAttribute('aria-label', 'Save and load');
    part.scene.prepend(first, title);
  } else if (scenes) {
    title.setAttribute('aria-haspopup', 'dialog');
    title.onclick = scenes.open;
    const step = (key, words) => { const it = make('button', { type: 'button', className: 'step', title: words, innerHTML: ICONS[key], onclick: scenes[key] }); it.setAttribute('aria-label', words); return it; };
    part.scene.prepend(make('div', { className: 'which' }, step('previous', 'Previous scene'), title, step('next', 'Next scene')));
  }
  // The title and the line of the lab stand at the top of the panel, as in the other labs of the series.
  const over = [...root.parentElement.children].filter(it => it !== root && it.matches('h1, .line') && it.compareDocumentPosition(root) & 4);
  if (over.length) panel.prepend(make('div', { className: 'title' }, ...over));

  // --- the bar ---
  const buttons = Object.fromEntries(TIME.filter(([key]) => time[key]).map(([key, words, tip]) => {
    const it = make('button', { type: 'button', className: key, title: tip, onclick: time[key], innerHTML: ICONS[key] ?? '' });
    it.setAttribute('aria-label', words);
    return [key, it];
  }));
  const bar = make('div', { className: 'bar' }, ...['again', 'play', 'step'].flatMap(key => buttons[key] ?? []));
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Time');
  const past = make('input', { type: 'range', className: 'past', min: 0, max: 1, step: 'any', value: 1, disabled: true, title: 'Drag to go back in time' }), said = make('output', { className: 'clock' });
  past.setAttribute('aria-label', 'Go back in time');
  said.setAttribute('aria-live', 'off');
  past.oninput = () => time.seek(past.valueAsNumber);
  if (time.seek) bar.append(past);
  bar.append(said);
  let shown = '';
  /** Where the time is, and from when to when the slider can go. */
  const clock = (now, from = now, to = now) => {
    const next = `${now.toFixed(2)} ${from.toFixed(3)} ${to.toFixed(3)}`;
    if (next === shown) return;
    shown = next;
    said.value = `${now.toFixed(now < 100 ? 2 : 1)} s`;
    past.disabled = !(to - from > 1e-6);
    Object.assign(past, { min: from, max: past.disabled ? from + 1 : to });
    past.value = past.disabled ? from + 1 : now;
    past.style.setProperty('--done', `${past.disabled ? 100 : 100 * (now - from) / (to - from)}%`);
    past.setAttribute('aria-valuetext', said.value);
  };
  let speed = 1;
  const pace = make('select', { className: 'speed', title: 'How fast (L for slow motion)' });
  pace.setAttribute('aria-label', 'How fast');
  for (const key of Object.keys(SPEEDS).sort((a, b) => a - b)) pace.append(make('option', { value: key, textContent: SPEEDS[key] }));
  const go = value => { speed = value; pace.value = String(value); pace.classList.toggle('on', value !== 1); time.speed(value); };
  pace.value = '1';
  pace.onchange = () => go(Number(pace.value));
  if (time.speed) bar.append(pace);
  if (buttons.undo) bar.append(buttons.undo);
  if (bar.children.length > 1) stage.append(bar);
  const playing = on => {
    if (!buttons.play) return;
    buttons.play.innerHTML = `${ICONS[on ? 'pause' : 'play']}<span>${on ? 'Pause' : 'Play'}</span>`;
    buttons.play.setAttribute('aria-label', on ? 'Pause' : 'Play');
  };
  playing(false);

  // --- look ---
  const menu = (key, words, options, picked, last = false) => {
    const it = make('select', { id: `${name}-${words.toLowerCase()}` });
    for (const [value, says] of options) it.append(make('option', { value, textContent: says }));
    it.value = picked;
    const label = make('label', { htmlFor: it.id, textContent: words });
    part[key][last ? 'append' : 'prepend'](make('div', { className: 'pick' }, label, it));
    return it;
  };
  let style = [query.get('style'), recall('style')].find(it => Object.hasOwn(looks, it ?? '')) ?? Object.keys(looks)[0];
  const worn = menu('look', 'Look', Object.entries(looks).map(([key, it]) => [key, it.name]), style);
  const dress = () => { for (const it of [root, ...also]) it.dataset.style = style; };
  worn.onchange = () => { style = worn.value; remember('style', style); dress(); change('look'); };
  dress();

  let side = [query.get('side'), recall('side')].find(it => it === 'left' || it === 'right') ?? 'left';
  const stands = menu('look', 'Panel', [['left', 'On the left'], ['right', 'On the right']], side, true);
  const put = () => { root.dataset.side = side; };
  stands.onchange = () => { side = stands.value; remember('side', side); put(); };
  put();

  // --- canvas ---
  let choice = readCanvas(query.get('canvas')) ?? readCanvas(recall('canvas')) ?? 'auto', size = [800, 500], zoom = 1;
  const typed = () => !Object.hasOwn(canvases, choice);
  const kinds = menu('canvas', 'Canvas', [...Object.entries(canvases), ['own', 'Own size']], typed() ? 'own' : choice);
  const number = words => { const it = make('input', { type: 'number', min: LEAST, max: MOST, step: 1, inputMode: 'numeric' }); it.setAttribute('aria-label', words); return it; };
  const across = number('Width in pixels'), high = number('Height in pixels'), fits = make('p', { className: 'said' });
  fits.setAttribute('role', 'status');
  const own = make('div', { className: 'own-size' }, across, make('span', { textContent: '×' }), high, make('span', { textContent: 'pixels' }));
  part.canvas.append(own, fits);
  const tell = () => {
    own.hidden = kinds.value !== 'own';
    fits.textContent = zoom < 1 ? `Shown at ${Math.round(100 * zoom)} %, because it is larger than the room for it.` : '';
    fits.hidden = !fits.textContent;
  };
  const choose = value => { choice = value; remember('canvas', value); measure(true); };
  kinds.onchange = () => {
    if (kinds.value !== 'own') { choose(kinds.value); return; }
    [across.value, high.value] = size.map(it => Math.min(MOST, Math.max(LEAST, it)));
    choose(`${across.value}x${high.value}`);
    across.focus();
  };
  for (const it of [across, high]) it.onchange = () => {
    const value = readCanvas(`${across.value}x${high.value}`);
    if (value) choose(value);
    else { fits.hidden = false; fits.textContent = `A side has from ${LEAST} to ${MOST} pixels.`; }
  };
  if (typed()) [across.value, high.value] = choice.split('x');

  // The room for the picture is an unseen box that panel.css sizes, so that the picture itself never changes the room that it gets.
  const room = make('i', { className: 'room' });
  stage.prepend(room);
  function measure(force = false) {
    const over = `${Math.round(root.getBoundingClientRect().top + (globalThis.scrollY ?? 0))}px`; // what stands above the lab on the page
    if (root.style.getPropertyValue('--over') !== over) root.style.setProperty('--over', over);
    if (root.dataset.canvas !== (choice === 'auto' ? 'auto' : 'fixed')) root.dataset.canvas = choice === 'auto' ? 'auto' : 'fixed';
    const strip = `${bar.offsetHeight ?? 0}px`;
    if (root.style.getPropertyValue('--strip') !== strip) root.style.setProperty('--strip', strip);
    const box = [Math.max(1, room.clientWidth), Math.max(1, room.clientHeight)], next = fitCanvas(choice, box);
    if (!force && next.zoom === zoom && next.size.every((it, i) => it === size[i])) return;
    ({ size, zoom } = next);
    canvas.style.width = `${size[0] * zoom}px`;
    canvas.style.height = `${size[1] * zoom}px`;
    tell();
    change('size');
  }
  const watch = new ResizeObserver(() => measure());
  watch.observe(room);
  watch.observe(bar); // its buttons take two lines where one is too short
  watch.observe(document.body); // what stands above the lab can become higher or lower
  addEventListener('resize', () => measure());
  tell();

  // --- link, file and picture ---
  const news = make('p', { className: 'news' });
  news.setAttribute('role', 'status');
  stage.append(news);
  let quiet = 0;
  /** A few words over the picture, for a moment. */
  const say = words => { news.textContent = words; news.classList.add('on'); clearTimeout(quiet); quiet = setTimeout(() => news.classList.remove('on'), 4000); };
  if (share) sharing(part.share, stage, canvas, say, share, first);

  // --- keys ---
  // They count while the focus is in the lab, and never while somebody is typing. S and F are heard by the bar of the page.
  root.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.altKey || event.target.matches('input:not([type=range]), select, textarea')) return;
    const key = event.key.length > 1 ? event.key : event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey) { if (key === 'z' && !event.shiftKey && time.undo) { event.preventDefault(); time.undo(); } return; }
    if (key === ' ' && event.target.matches('button, summary')) return; // it presses that button
    const does = keys[key] ?? (key === 'l' && time.speed ? () => go(speed < 1 ? 1 : 0.25) : null) ?? (TIME.some(([it, , , its]) => its === key && time[it]) ? () => buttons[TIME.find(it => it[3] === key)[0]].click() : null);
    if (!does || event.repeat && key !== '.') return;
    event.preventDefault();
    does();
  });

  measure(true);
  return {
    get size() { return size; }, get zoom() { return zoom; }, get style() { return style; }, get speed() { return speed; },
    playing, clock, part, buttons, bar, say,
    /** The name of the scene. */
    called(words) { title.textContent = words; },
    /** Bring something in the panel into view where the panel is beside the picture. Under the picture nothing moves, so that the page doesn't jump. */
    show(it) { const [a, b] = [panel.getBoundingClientRect(), stage.getBoundingClientRect()]; if (a.left >= b.right - 1 || a.right <= b.left + 1) it.scrollIntoView?.({ block: 'nearest' }); },
    /** What goes into a link to the lab as it stands. The style of the page is Modern unless a link says otherwise. */
    link: () => ({ ...(document.documentElement.dataset.look === 'academic' ? { look: 'academic' } : {}), style, canvas: choice, ...(side === 'left' ? {} : { side }) }),
  };
}
