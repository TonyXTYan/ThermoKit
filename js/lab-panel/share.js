// What leaves a lab and comes back to it, in one place of the panel: a link, a file, and the picture. panel.js makes it for a lab that gives `share`.
const make = (tag, given = {}, ...inside) => { const it = Object.assign(document.createElement(tag), given); it.append(...inside); return it; };
const two = n => String(n).padStart(2, '0');

/** The name of a file: what it is, and the day and time by the visitor's clock. */
export const named = (stem, ending, at = new Date()) => `${stem}-${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}-${two(at.getHours())}${two(at.getMinutes())}.${ending}`;

/** Gives the visitor a file. A page inside another one may have its own way, `labSave`, which says whether the file was kept. */
async function give(name, blob) {
  if (globalThis.labSave) return globalThis.labSave(name, blob);
  const it = make('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(it);
  it.click();
  it.remove();
  setTimeout(() => URL.revokeObjectURL(it.href), 60000);
  return true;
}

/**
 * Fill `part` with the buttons, and let files be dropped on the picture. `say` shows a few words over the picture. What a lab gives:
 *
 * - `link()`, its settings as they stand, for an address. `why()` has the words for a state that no link can hold.
 * - `save()`, the text of a file, and `open(text)`, which takes one. It throws an Error in words for the visitor, beginning with "This ", and has then changed nothing.
 * - `name()`, how the file's name begins, and `words: { save, open, opened }` on the buttons and after opening.
 * - `picture()`, which draws the canvas once more before it is saved. It may be left out. It may give another canvas to save in place of that one.
 *
 * With `first`, an element at the top of the panel, the two buttons for a file stand in front of what is there, and `part` has the rest.
 */
export function sharing(part, stage, canvas, say, { link, why = () => '', save, open, name, words, picture = () => {}, most = 1e8 }, first = null) {
  const button = (says, title, does) => {
    const it = make('button', { type: 'button', textContent: says, title });
    let busy = false; // not `disabled`, which would take the focus away, and the keys of the lab with it
    it.onclick = async () => { if (busy) return; busy = true; try { await does(); } finally { busy = false; } };
    return it;
  };
  const keep = async (ending, what) => {
    try { if (!await give(named(name(), ending), await what())) say('Nothing was saved.'); } catch { say('That couldn’t be saved.'); }
  };
  const copy = async () => {
    if (why()) return say(why());
    const query = link(), url = `${location.origin}${location.pathname}${query ? `?${query}` : ''}`;
    try { await navigator.clipboard.writeText(url); say('Link copied'); } catch {
      try {
        history.replaceState(history.state, '', url);
        dispatchEvent(new Event('lab-linked')); // so that the page takes it away again once a setting changes
        say('The link is in the address bar');
      } catch { say('This page can’t give a link here.'); } // a page inside another one may have neither
    }
  };
  const bring = async file => {
    if (!file) return;
    try {
      if (file.size > most) throw new Error('This file is too large for this lab.');
      await open(await file.text());
      say(words.opened);
    } catch (error) { say(/^This /.test(error?.message) ? error.message : 'This file can’t be opened.'); }
  };
  const shot = async () => { const given = picture(), its = given?.toBlob ? given : canvas; return new Promise((done, not) => its.toBlob(it => it ? done(it) : not(new Error('no picture')), 'image/png')); };
  const file = make('input', { type: 'file', accept: '.json,application/json', hidden: true });
  file.onchange = () => { bring(file.files[0]); file.value = ''; };
  const keeps = button(words.save, 'A file with everything in the picture, to open again later', () => keep('json', async () => new Blob([await save()], { type: 'application/json' }))), opens = button(words.open, 'You can also drop the file on the picture', () => file.click());
  first?.prepend(keeps, opens);
  part.append(make('h3', { textContent: first ? 'Export' : 'Share and save' }), make('div', { className: 'ways' },
    button('Copy the link', 'An address that opens the lab as it stands', copy),
    button('Save the picture', 'The picture as it is now', () => keep('png', shot)), ...(first ? [] : [keeps, opens])), file);

  const carries = event => [...event.dataTransfer?.types ?? []].includes('Files');
  stage.addEventListener('dragover', event => { if (carries(event)) { event.preventDefault(); stage.classList.add('over'); } });
  stage.addEventListener('dragleave', event => { if (!stage.contains(event.relatedTarget)) stage.classList.remove('over'); });
  stage.addEventListener('drop', event => { stage.classList.remove('over'); if (carries(event)) { event.preventDefault(); bring(event.dataTransfer.files[0]); } });
}
