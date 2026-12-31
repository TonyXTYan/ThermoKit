// The panel, the looks and the canvas of a lab are the same in every kit, and CMKit has them. Another kit takes a copy at one commit:
//
//     node take.mjs CHECKOUT COMMIT   # from a checkout of CMKit: writes the files into the folder of this one, and pin.json
//     node take.mjs --check           # in the kit's own checks: nobody has changed the copy
//
// A change is made in CMKit, and then the copy is taken again.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const FILES = ['README.md', 'canvas.js', 'gallery.js', 'looks.js', 'panel.css', 'panel.js', 'share.js', 'take.mjs'];
const here = dirname(fileURLToPath(import.meta.url)), sum = text => createHash('sha256').update(text).digest('hex');

/** The files that are not as pin.json has them. */
export function changed(folder = here) {
  const { files } = JSON.parse(readFileSync(join(folder, 'pin.json'), 'utf8'));
  return FILES.filter(name => files[name] !== sum(readFileSync(join(folder, name))));
}
export function take(from, commit, folder = here) {
  const texts = FILES.map(name => [name, execFileSync('git', ['-C', from, 'show', `${commit}:js/lab-panel/${name}`])]);
  for (const [name, text] of texts) writeFileSync(join(folder, name), text);
  writeFileSync(join(folder, 'pin.json'), `${JSON.stringify({ source: 'https://github.com/TonyXTYan/CMKit', commit, files: Object.fromEntries(texts.map(([name, text]) => [name, sum(text)])) }, null, 1)}\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [from, commit] = process.argv.slice(2);
  if (from === '--check') {
    const wrong = changed();
    if (wrong.length) { console.error(`not as in CMKit:\n${wrong.join('\n')}`); process.exit(1); }
  } else if (from && /^[0-9a-f]{40}$/.test(commit ?? '')) take(from, commit);
  else throw new Error('usage: node take.mjs CHECKOUT COMMIT, with the whole commit, or --check');
}
