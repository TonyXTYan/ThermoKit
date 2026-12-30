// The looks that the labs share. A look has a dark and a light theme: colours, and a skin that says how paper, ground and solid things are painted.
// What only one lab draws, an arrow for a force say, gets its colours in that lab. Light falls from the upper left in all of them, so shine and shadow stay put while a thing turns.
const { ceil, cos, floor, max, min, PI, sin } = Math;

/** An hsl colour as #rrggbb, which all the sums below want. Others are left as they are. */
export function hex(colour) {
  const found = /^hsl\(([\d.]+)(?:deg)? ([\d.]+)% ([\d.]+)%\)$/.exec(colour);
  if (!found) return colour;
  const [h, s, l] = found.slice(1).map(Number), a = s / 100 * min(l / 100, 1 - l / 100);
  return '#' + [0, 8, 4].map(n => { const k = (n + h / 30) % 12; return Math.round(255 * (l / 100 - a * max(-1, min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }).join('');
}
const parts = colour => [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16));
/** A colour part of the way from one to another, both as #rrggbb. */
export const mix = (a, b, t) => {
  const p = parts(a), q = parts(b);
  return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('');
};
const clear = (colour, alpha) => `rgb(${parts(colour).join(' ')} / ${alpha})`;

// --- tiles --------------------------------------------------------------------------------------------------------------
// Small pictures that repeat: hatching, grain, wood. Each is painted once, at twice the size, so that it is sharp on fine screens.
const FINE = 2, tiles = new Map();
function blank(width, height = width) {
  if (globalThis.OffscreenCanvas) return new OffscreenCanvas(width, height);
  return globalThis.document ? Object.assign(document.createElement('canvas'), { width, height }) : null; // then things are flat
}
function tile(c, key, size, paint) {
  if (!tiles.has(key)) {
    const it = blank(size * FINE), t = it?.getContext('2d');
    if (t) { t.scale(FINE, FINE); paint(t, size); }
    tiles.set(key, t ? it : null);
  }
  const it = tiles.get(key);
  return it && c.createPattern(it, 'repeat');
}
/** Fill the path that has been traced with a tile that moves and turns with a body. */
function cover(c, pattern, x = 0, y = 0, turn = 0, rule = 'nonzero') {
  if (!pattern) return;
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(1 / FINE, 1 / FINE);
  c.fillStyle = pattern;
  c.fill(rule);
  c.restore();
}
/** Numbers from 0 to 1 that look random and are the same each time. */
function dice(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

const hatch = (c, colour, gap, wide, alpha) => tile(c, `hatch ${colour} ${gap} ${wide} ${alpha}`, gap * 8, (t, size) => {
  t.strokeStyle = colour;
  for (let k = -8; k < 16; k++) { // the strokes repeat after eight, so that the tile has no seam
    const it = dice(11 + ((k + 8) % 8) * 97);
    t.globalAlpha = alpha * (0.75 + 0.25 * it());
    t.lineWidth = wide * (0.8 + 0.4 * it());
    t.beginPath();
    t.moveTo(k * gap - 2, size + 2);
    t.lineTo(k * gap + size + 2, -2);
    t.stroke();
  }
});
/** Specks of the paper itself, laid over what is drawn: the tooth of paper or of a board that chalk and pencil skip. */
const tooth = (c, colour, many, alpha) => tile(c, `tooth ${colour} ${many} ${alpha}`, 128, (t, size) => {
  const next = dice(23);
  t.fillStyle = colour;
  for (let i = 0; i < many; i++) { t.globalAlpha = alpha * next(); const d = 0.4 + 0.6 * next(); t.fillRect(next() * (size - 2), next() * (size - 2), d, d); }
});
const wood = (c, colour) => tile(c, `wood ${colour}`, 256, (t, size) => {
  t.fillStyle = colour;
  t.fillRect(0, 0, size, size);
  const next = dice(41), dark = mix(colour, '#1a0a02', 0.55), pale = mix(colour, '#ffe9c4', 0.35);
  for (let i = 0; i < 80; i++) {
    const y0 = next() * size, swing = 0.5 + 2 * next(), shift = 2 * PI * next(), turns = 1 + floor(2 * next());
    t.strokeStyle = next() < 0.7 ? dark : pale;
    t.globalAlpha = 0.1 + 0.2 * next();
    t.lineWidth = 0.5 + 1.3 * next();
    for (const off of [-size, 0, size]) {
      t.beginPath();
      for (let x = -4; x <= size + 4; x += 6) t.lineTo(x, y0 + off + swing * sin(shift + 2 * PI * turns * x / size));
      t.stroke();
    }
  }
});

// --- papers -------------------------------------------------------------------------------------------------------------
// The lines or dots of the grid stand `cell` metres apart, a power of ten, so that sizes can be read off.
function* rungs(from, cell, scale, most) { for (let k = ceil(from / cell); (k * cell - from) * scale < most; k++) yield [(k * cell - from) * scale, k]; }
function ruled(c, { width, height, left, low, cell, scale }, fine, bold) {
  for (const [step, ink] of [[cell / 5, fine], [cell, bold]]) {
    if (!ink || step * scale < 7) continue;
    c.strokeStyle = ink;
    c.lineWidth = 1;
    c.beginPath();
    for (const [x] of rungs(left, step, scale, width)) { c.moveTo(floor(x) + 0.5, 0); c.lineTo(floor(x) + 0.5, height); }
    for (const [y] of rungs(low, step, scale, height)) { c.moveTo(0, floor(height - y) + 0.5); c.lineTo(width, floor(height - y) + 0.5); }
    c.stroke();
  }
}
function dotted(c, { width, height, left, low, cell, scale }, ink) {
  c.fillStyle = ink;
  for (const [x] of rungs(left, cell, scale, width)) for (const [y] of rungs(low, cell, scale, height)) c.fillRect(x - 1, height - y - 1, 2, 2);
}
/** Soft patches of light [x, y, r, colour, alpha], with x and r in widths and y in heights. They are painted once, small, and stretched. */
function glow(c, { width, height }, patches) {
  const w = 160, h = max(1, Math.round(w * height / width)), key = `glow ${h} ${patches}`;
  if (!tiles.has(key)) {
    if (tiles.size > 60) tiles.clear();
    const it = blank(w, h), t = it?.getContext('2d');
    for (const [x, y, r, colour, alpha] of t ? patches : []) {
      const light = t.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w);
      light.addColorStop(0, clear(colour, alpha));
      light.addColorStop(1, clear(colour, 0));
      t.fillStyle = light;
      t.fillRect(0, 0, w, h);
    }
    tiles.set(key, t ? it : null);
  }
  const it = tiles.get(key);
  if (it) c.drawImage(it, 0, 0, width, height);
}
/** A gradient straight across a thing, from its brighter side, the one that is more to the upper left. */
function across(c, x, y, half, along) {
  const nx = sin(along), ny = -cos(along), up = 0.4 * nx + ny < 0 ? 1 : -1, dx = up * nx * half, dy = up * ny * half;
  return c.createLinearGradient(x + dx, y + dy, x - dx, y - dy);
}

// --- skins --------------------------------------------------------------------------------------------------------------
// paper(c, theme, frame): what lies behind. land(c, theme, { fill, band }): the ground, where band(d) traces a strip d pixels deep along its edge.
// coat(c, theme, it): paint a solid thing. `it` has trace() for its outline, its colour `main`, its middle x, y, its size r, the turn of its
// longest edge `along`, half its size across that edge `half`, and whether it is `round`, `still` or `soft`, all in pixels.
// over(c, theme, frame): what lies over the things, under arrows and words.
const drawn = {
  paper(c, theme, frame) {
    if (theme.board) { // where a duster has been
      glow(c, frame, [[0.2, 0.3, 0.5, '#ffffff', 0.05], [0.75, 0.2, 0.4, '#ffffff', 0.05], [0.55, 0.85, 0.6, '#ffffff', 0.05]]);
    }
    if (frame.grid) ruled(c, frame, theme.fine, theme.grid);
  },
  land(c, theme, { band }) { // short slanted strokes under a line, as a textbook draws what doesn't move
    band(13);
    cover(c, hatch(c, theme.edge, 9, 1.4, 0.9));
  },
  coat(c, theme, { trace, main, x, y, half, turn, still, rule }) {
    const plain = still && main === theme.ground, ink = plain ? theme.edge : main;
    trace();
    c.fillStyle = mix(theme.paper, ink, plain ? 0.06 : theme.board ? 0.3 : 0.24);
    c.fill(rule);
    cover(c, plain ? hatch(c, ink, 9, 1.4, 0.8) : hatch(c, ink, 4.5, theme.board ? 1.6 : 1.7, theme.board ? 0.7 : 0.6), x, y, still ? 0 : turn, rule);
    c.strokeStyle = theme.board ? mix(ink, '#ffffff', 0.25) : plain ? theme.edge : mix(ink, theme.ink, 0.55);
    c.lineWidth = min(theme.board ? 2.2 : 1.7, max(0.8, 0.6 * half));
    c.stroke();
  },
  over(c, theme, { width, height }) {
    c.beginPath();
    c.rect(0, 0, width, height);
    cover(c, tooth(c, theme.paper, theme.board ? 6500 : 4200, theme.board ? 0.7 : 0.6));
  },
};
const toys = {
  paper(c, theme, frame) {
    glow(c, frame, [[0.25, 0, 0.9, theme.sky, theme.haze]]);
    if (frame.grid) dotted(c, frame, theme.grid);
  },
  land(c, theme, { fill, band }) {
    fill();
    c.fillStyle = theme.ground;
    c.fill();
    band(9);
    c.fillStyle = theme.lip;
    c.fill();
  },
  coat(c, theme, { trace, main, x, y, r, half, along, round, soft, still, rule }) {
    const block = still && main === theme.ground, high = mix(main, '#ffffff', block ? 0.1 : 0.42), low = mix(main, theme.deep, block ? 0.08 : 0.2);
    let paint = main;
    if (r > 3 && !soft) {
      paint = round ? c.createRadialGradient(x - 0.35 * r, y - 0.42 * r, 0.08 * r, x - 0.1 * r, y - 0.1 * r, 1.12 * r) : across(c, x, y, half, along);
      paint.addColorStop(0, high);
      paint.addColorStop(round ? 0.45 : 0.3, main);
      paint.addColorStop(1, low);
    }
    trace();
    c.fillStyle = paint;
    c.fill(rule);
    c.strokeStyle = mix(main, theme.deep, 0.62);
    c.lineWidth = min(2.4, max(0.8, 0.3 * half));
    c.stroke();
  },
};
// The brass and mahogany instruments that mechanics used to be shown with.
const brass = {
  paper(c, theme, frame) {
    glow(c, frame, [[0.3, 0.1, 0.85, theme.sky, theme.haze]]);
    if (frame.grid) dotted(c, frame, theme.grid);
  },
  land(c, theme, { fill, band, along }) {
    fill();
    c.fillStyle = theme.ground;
    c.fill();
    cover(c, wood(c, theme.ground), 0, 0, along);
    band(5);
    c.fillStyle = theme.lip;
    c.fill();
    band(1.6);
    c.fillStyle = mix(theme.lip, '#ffffff', 0.5);
    c.fill();
  },
  coat(c, theme, { trace, main, x, y, r, half, along, round, soft, still, rule }) {
    const timber = theme.timber.includes(main) || still && main === theme.ground, high = mix(main, '#fffaf0', 0.62), low = mix(main, theme.deep, 0.45);
    trace();
    c.fillStyle = main;
    c.fill(rule);
    if (timber) {
      cover(c, wood(c, main), x, y, along, rule);
      const shade = c.createLinearGradient(x - half * sin(along), y - half * cos(along), x + half * sin(along), y + half * cos(along));
      shade.addColorStop(0, 'rgb(255 240 210 / 0.22)');
      shade.addColorStop(1, 'rgb(20 6 0 / 0.28)');
      c.fillStyle = shade;
      if (r < 400) c.fill(rule);
    } else if (r > 3 && !soft) {
      let sheen;
      if (round && c.createConicGradient) { // metal turned on a lathe shines in two opposite wedges
        sheen = c.createConicGradient(-0.75 * PI, x, y);
        for (const [at, tone] of [[0, high], [0.12, main], [0.25, low], [0.38, main], [0.5, mix(main, high, 0.6)], [0.62, main], [0.75, low], [0.88, main], [1, high]]) sheen.addColorStop(at, tone);
      } else {
        sheen = across(c, x, y, half, along);
        for (const [at, tone] of [[0, main], [0.22, high], [0.4, main], [0.8, low], [1, mix(main, low, 0.5)]]) sheen.addColorStop(at, tone);
      }
      c.fillStyle = sheen;
      c.fill(rule);
    }
    c.strokeStyle = mix(main, theme.deep, 0.7);
    c.lineWidth = min(1.8, max(0.7, 0.22 * half));
    c.stroke();
  },
};

// --- themes -------------------------------------------------------------------------------------------------------------
const SANS = 'system-ui, sans-serif';
const plain = {
  dark: {
    paper: '#0d0c11', ink: '#f1eff6', soft: '#a9a6b6', line: '#34323f', ground: '#2a2833', edge: '#5d5a6b', shade: '#0d0c11', grid: 'rgb(255 255 255 / 0.045)', font: SANS,
    colours: ['#ffb35c', '#63c8ea', '#a9cf6e', '#ff8fa3', '#b9a7ff', '#ffe08a', '#5fd0be', '#e5e1ee'],
    glow: 'lighter',
  },
  light: {
    paper: '#f3f2f6', ink: '#1b1a21', soft: '#5d5a6b', line: '#d4d2dc', ground: '#cfccd8', edge: '#8b8798', shade: '#2a2833', grid: 'rgb(0 0 0 / 0.05)', font: SANS,
    colours: ['#e8862a', '#2a93bd', '#6f9a2c', '#d9536c', '#7a62d6', '#d8a820', '#1b9482', '#77738a'],
    glow: 'source-over',
  },
};
const CHALK = '"Chalkboard SE", "Segoe Print", "Comic Neue", "Bradley Hand", cursive', BOOK = '"STIX Two Text", "Times New Roman", serif', ROUND = 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", Nunito, system-ui, sans-serif', PLATE = '"Hoefler Text", "Baskerville", "Palatino Linotype", Palatino, serif';
export const looks = {
  chalk: { name: 'Chalk and paper', dark: {
    skin: drawn, board: true, font: CHALK, paper: '#21392f', ink: '#f6f4ea', soft: '#c3cec4', line: '#4b6357', ground: '#2c463b', edge: '#dcdfd2', shade: '#14241d', grid: 'rgb(255 255 255 / 0.07)',
    colours: ['#ffc06a', '#8fd3f2', '#b7e07c', '#ff9fae', '#cdb8ff', '#fff08f', '#7fe0c4', '#f3f1e6'],
    glow: 'lighter',
  }, light: {
    skin: drawn, font: BOOK, paper: '#fcfdff', ink: '#16181f', soft: '#4a4f5c', line: '#c9d3e0', ground: '#e7ebf1', edge: '#3d4350', shade: '#16181f', grid: 'rgb(86 146 201 / 0.36)', fine: 'rgb(86 146 201 / 0.15)',
    colours: ['#d9731a', '#1f7fb8', '#5d8f1f', '#cf3f5c', '#6b50c8', '#c79400', '#0f8a78', '#6a6f7d'],
    glow: 'source-over',
  } },
  toys: { name: 'Toys', dark: {
    skin: toys, font: ROUND, paper: '#1b2150', sky: '#5a63c8', haze: 0.45, ink: '#ffffff', soft: '#c3c8ee', line: '#3d4586', ground: '#3a2f7a', lip: '#7d6be0', edge: '#8f86e6', shade: '#0c0f2c', deep: '#0c0f2c', grid: 'rgb(255 255 255 / 0.13)',
    shadow: [5, 7, 'rgb(5 7 32 / 0.42)'], under: '#0c0f2c',
    colours: ['#ff9a2e', '#39b6ff', '#7ed957', '#ff5e7e', '#b07cff', '#ffd93b', '#26d3b2', '#f1f3ff'],
    glow: 'lighter',
  }, light: {
    skin: toys, font: ROUND, paper: '#bfe2f2', sky: '#ffffff', haze: 0.7, ink: '#15213d', soft: '#40506f', line: '#8fbdd3', ground: '#f2b24c', lip: '#ffd27a', edge: '#c47f1c', shade: '#1c2444', deep: '#1c2444', grid: 'rgb(21 33 61 / 0.13)',
    shadow: [5, 7, 'rgb(24 62 92 / 0.24)'], under: '#1c2444',
    colours: ['#ff7a1a', '#1593e6', '#4fb52b', '#f0385f', '#8a55ea', '#ffc810', '#08aa8e', '#f7f8ff'],
    glow: 'source-over',
  } },
  brass: { name: 'Brass and mahogany', dark: {
    skin: brass, font: PLATE, paper: '#0f1d23', sky: '#ffb765', haze: 0.2, ink: '#f7ead2', soft: '#cdb896', line: '#5b4030', ground: '#5a2a1a', lip: '#c9973f', edge: '#c9973f', shade: '#120805', deep: '#120805', grid: 'rgb(247 234 210 / 0.1)',
    shadow: [4, 6, 'rgb(0 0 0 / 0.45)'], under: '#120805',
    colours: ['#d9a441', '#5f93bd', '#6fa585', '#c8553d', '#9a6bb0', '#c98a4b', '#3fa3a0', '#cfd3d8'], timber: ['#c98a4b'],
    glow: 'lighter',
  }, light: {
    skin: brass, font: PLATE, paper: '#d3ddd9', sky: '#ffffff', haze: 0.6, ink: '#20160f', soft: '#54483c', line: '#a9b5ae', ground: '#8a4a2c', lip: '#d5a648', edge: '#7a5a20', shade: '#24130b', deep: '#24130b', grid: 'rgb(32 22 15 / 0.13)',
    shadow: [4, 6, 'rgb(38 48 44 / 0.28)'], under: '#24130b',
    colours: ['#cf9a35', '#3f77a6', '#4c8a68', '#b5412c', '#7f4f98', '#b87638', '#2b8583', '#a9b0b8'], timber: ['#b87638'],
    glow: 'source-over',
  } },
  plain: { name: 'Plain', ...plain },
};
