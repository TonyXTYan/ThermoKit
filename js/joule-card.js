// The pressure of a Joule Box on the graphics card, with WebGL 2. The rounds are those of rust/joule/src/pressure.rs, conjugate gradients with a multigrid cycle
// to begin each one, and the card works on all squares at once. It has single precision alone, so Rust works out in double precision what its answer leaves over, and
// asks again until that is as little as without the card.
//
//   cardFor(canvas)            a card, or null where there is no WebGL 2 that can draw numbers. `canvas` is an OffscreenCanvas of its own
//   kernel.use(card)           the kernel of a box (joule-kernel.js) then calls card.solve(run, fresh, enough)
//   card.name()                what the browser calls it
//   card.lost                  the browser has taken it away. Each solve then gives 0, and Rust does the rounds
//   card.close()
//
// Squares have two colours, as on a chessboard. Each pass draws a whole level, and both colours at once where the second can be worked out from the first within it.

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D A, B, C, D; uniform ivec2 size; out vec4 it;
`;
// C has the weights of a level: its own, those of the faces to the left and above, and one over their sum, or 0 where there is nothing to solve. It has a row and a column more than the level, all zeros.
const WAYS = `
const ivec2 L = ivec2(-1, 0), R = ivec2(1, 0), U = ivec2(0, -1), V = ivec2(0, 1);
vec4 ways(ivec2 i) { return vec4(texelFetch(C, i, 0).y, texelFetch(C, i + R, 0).y, texelFetch(C, i, 0).z, texelFetch(C, i + V, 0).z); }
float inv(ivec2 i) { return texelFetch(C, i, 0).w; }
ivec2 in_(ivec2 i) { return clamp(i, ivec2(0), size - 1); }
bool even(ivec2 i) { return ((i.x + i.y) & 1) == 0; }
`;
const SHADERS = {
  // The state has p, s = A p, the answer so far, and what is left over.
  begin: `void main() { it = vec4(0.0, 0.0, 0.0, texelFetch(A, ivec2(gl_FragCoord.xy), 0).x); }`,
  // Down: from nothing, the even squares and then the odd ones. B has what is asked of the level, in its first number or for the finest in its last.
  down: `${WAYS}
uniform int from;
float b(ivec2 i) { vec4 v = texelFetch(B, in_(i), 0); return from == 0 ? v.w : v.x; }
float first(ivec2 i) { return b(i) * inv(in_(i)); }
void main() {
  ivec2 i = ivec2(gl_FragCoord.xy);
  it = vec4(even(i) ? first(i) : (b(i) + dot(ways(i), vec4(first(i + L), first(i + R), first(i + U), first(i + V)))) * inv(i), 0.0, 0.0, 0.0);
}`,
  // What the even squares leave over goes to the next level. The odd ones have nothing left. \`size\` is that of the finer one.
  rest: `${WAYS}
float x(ivec2 i) { return texelFetch(A, in_(i), 0).x; }
float left(ivec2 i) { return inv(i) > 0.0 ? dot(ways(i), vec4(x(i + L), x(i + R), x(i + U), x(i + V))) : 0.0; }
void main() { ivec2 i = 2 * ivec2(gl_FragCoord.xy); it = vec4(left(i) + (all(lessThan(i + 1, size)) ? left(i + 1) : 0.0), 0.0, 0.0, 0.0); }`,
  // Up: the even squares take what the next level found, and the odd ones follow.
  up: `${WAYS}
uniform int from;
float b(ivec2 i) { vec4 v = texelFetch(B, i, 0); return from == 0 ? v.w : v.x; }
float first(ivec2 i) { i = in_(i); return inv(i) > 0.0 ? texelFetch(A, i, 0).x + texelFetch(D, i >> 1, 0).x : 0.0; }
void main() {
  ivec2 i = ivec2(gl_FragCoord.xy);
  it = vec4(even(i) ? first(i) : (b(i) + dot(ways(i), vec4(first(i + L), first(i + R), first(i + U), first(i + V)))) * inv(i), 0.0, 0.0, 0.0);
}`,
  last: `${WAYS}
uniform int from;
float b(ivec2 i) { vec4 v = texelFetch(B, i, 0); return from == 0 ? v.w : v.x; }
float x(ivec2 i) { return texelFetch(A, in_(i), 0).x; }
void main() {
  ivec2 i = ivec2(gl_FragCoord.xy);
  it = vec4(even(i) ? (b(i) + dot(ways(i), vec4(x(i + L), x(i + R), x(i + U), x(i + V)))) * inv(i) : x(i), 0.0, 0.0, 0.0);
}`,
  // The coarsest level has a few dozen squares, and A is the inverse of its whole matrix.
  whole: `void main() {
  ivec2 i = ivec2(gl_FragCoord.xy); int row = i.y * size.x + i.x, n = size.x * size.y; float sum = 0.0;
  for (int k = 0; k < n; k++) sum += texelFetch(A, ivec2(k, row), 0).x * texelFetch(B, ivec2(k % size.x, k / size.x), 0).x;
  it = vec4(sum, 0.0, 0.0, 0.0);
}`,
  // z beside A z. A square's own weight is a hundred thousand times less than those of its faces, so it counts by itself.
  times: `${WAYS}
float x(ivec2 i) { return texelFetch(A, in_(i), 0).x; }
void main() {
  ivec2 i = ivec2(gl_FragCoord.xy); float z = x(i);
  it = vec4(z, inv(i) > 0.0 ? texelFetch(C, i, 0).x * z + dot(ways(i), z - vec4(x(i + L), x(i + R), x(i + U), x(i + V))) : 0.0, 0.0, 0.0);
}`,
  // r z, z A z and r r, summed over blocks of 4 by 4, and then those again. \`size\` is that of what is summed.
  products: `void main() {
  ivec2 o = 4 * ivec2(gl_FragCoord.xy); vec3 sum = vec3(0.0);
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { ivec2 i = o + ivec2(x, y); if (any(greaterThanEqual(i, size))) continue; vec2 z = texelFetch(A, i, 0).xy; float r = texelFetch(B, i, 0).w; sum += vec3(r * z.x, z.x * z.y, r * r); }
  it = vec4(sum, 0.0);
}`,
  sums: `void main() {
  ivec2 o = 4 * ivec2(gl_FragCoord.xy); vec3 sum = vec3(0.0);
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { ivec2 i = o + ivec2(x, y); if (all(lessThan(i, size))) sum += texelFetch(A, i, 0).xyz; }
  it = vec4(sum, 0.0);
}`,
  // How far to go, and how much of the last way to keep: alpha, beta, r z and r r. B has those of the round before.
  steps: `uniform int from;
void main() {
  vec3 s = texelFetch(A, ivec2(0), 0).xyz; vec4 was = texelFetch(B, ivec2(0), 0);
  float keep = from == 0 || was.z <= 0.0 || was.x == 0.0 ? 0.0 : s.x / was.z, along = s.y - (keep > 0.0 ? keep * s.x / was.x : 0.0);
  it = vec4(s.x > 0.0 && along > 0.0 ? s.x / along : 0.0, keep, s.x, s.z);
}`,
  go: `void main() {
  ivec2 i = ivec2(gl_FragCoord.xy); vec4 s = texelFetch(A, i, 0); vec2 z = texelFetch(B, i, 0).xy, by = texelFetch(D, ivec2(0), 0).xy;
  vec2 p = z + by.y * s.xy; it = vec4(p, s.z + by.x * p.x, s.w - by.x * p.y);
}`,
  // Four answers in one place, so that less has to come back.
  pack: `void main() {
  ivec2 o = ivec2(4 * int(gl_FragCoord.x), int(gl_FragCoord.y)); vec4 v = vec4(0.0);
  for (int k = 0; k < 4; k++) if (o.x + k < size.x) v[k] = texelFetch(A, o + ivec2(k, 0), 0).z;
  it = v;
}`,
};
const CORNERS = `#version 300 es
void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0); }`;
const MOST = 60, SMALL = 144; // rounds, and squares of the coarsest level

/** The inverse of the matrix of a level, in rows, with zeros for squares that have nothing to solve. By Gauss and Jordan, which for weights like these needs no other order of the rows. */
export function inverse(w, h, own, wx, wy) {
  const n = w * h, M = new Float64Array(n * n), I = new Float64Array(n * n), on = new Uint8Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, its = [[x > 0, i - 1, wx[i]], [x + 1 < w, i + 1, wx[i + 1]], [y > 0, i - w, wy[i]], [y + 1 < h, i + w, wy[i + w]]].filter(([there]) => there), sum = its.reduce((s, [, , g]) => s + g, own[i]);
    if (!(sum > 0)) continue;
    on[i] = 1; M[i * n + i] = sum; I[i * n + i] = 1;
    for (const [, j, g] of its) M[i * n + j] = -g;
  }
  for (let c = 0; c < n; c++) {
    const by = M[c * n + c];
    if (!on[c] || !(by > 0)) { on[c] = 0; continue; }
    for (let k = 0; k < n; k++) { M[c * n + k] /= by; I[c * n + k] /= by; }
    for (let r = 0; r < n; r++) { const f = M[r * n + c]; if (r === c || f === 0) continue; for (let k = 0; k < n; k++) { M[r * n + k] -= f * M[c * n + k]; I[r * n + k] -= f * I[c * n + k]; } }
  }
  for (let i = 0; i < n; i++) if (!on[i]) for (let k = 0; k < n; k++) I[i * n + k] = I[k * n + i] = 0;
  return I;
}

export function cardFor(canvas) {
  let gl = null;
  try { gl = canvas.getContext("webgl2", { antialias: false, depth: false, stencil: false, alpha: false, powerPreference: "high-performance" }); } catch { /* there is none */ }
  if (!gl?.getExtension("EXT_color_buffer_float")) return null;
  const compile = (kind, text) => { const it = gl.createShader(kind); gl.shaderSource(it, text); gl.compileShader(it); return it; };
  const programs = {};
  const corners = compile(gl.VERTEX_SHADER, CORNERS);
  for (const [key, text] of Object.entries(SHADERS)) {
    const it = gl.createProgram();
    gl.attachShader(it, corners); gl.attachShader(it, compile(gl.FRAGMENT_SHADER, HEAD + text)); gl.linkProgram(it);
    programs[key] = { it };
  }
  for (const [key, its] of Object.entries(programs)) { // asked for only now, so that the browser can compile them side by side
    if (!gl.getProgramParameter(its.it, gl.LINK_STATUS)) { if (gl.isContextLost()) return null; throw new Error(`${key}: ${gl.getProgramInfoLog(its.it)}`); }
    gl.useProgram(its.it);
    ["A", "B", "C", "D"].forEach((name, n) => gl.uniform1i(gl.getUniformLocation(its.it, name), n));
    its.size = gl.getUniformLocation(its.it, "size"); its.from = gl.getUniformLocation(its.it, "from");
  }
  gl.bindVertexArray(gl.createVertexArray());
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const KINDS = { one: [gl.R32F, gl.RED, 1], two: [gl.RG32F, gl.RG, 2], four: [gl.RGBA32F, gl.RGBA, 4] };
  let made = null, all = [];
  /** A picture of numbers, and with `drawn` a place to draw them. */
  const sheet = (w, h, kind, drawn = true) => {
    const it = { w, h, kind, texture: gl.createTexture(), frame: null };
    gl.bindTexture(gl.TEXTURE_2D, it.texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, KINDS[kind][0], w, h);
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
    if (drawn) { it.frame = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, it.frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, it.texture, 0); }
    all.push(it);
    return it;
  };
  const load = (it, numbers) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, it.texture); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, it.w, it.h, KINDS[it.kind][1], gl.FLOAT, numbers); };
  const empty = () => { for (const it of all) { gl.deleteTexture(it.texture); if (it.frame) gl.deleteFramebuffer(it.frame); } all = []; made = null; };
  /** One pass: what `program` makes of A, B, C and D goes into `to`. A name is given for each pass, and the same picture is never read and drawn in one. */
  const draw = (program, to, [w, h], from, ...its) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
    gl.viewport(0, 0, to.w, to.h);
    gl.useProgram(program.it);
    gl.uniform2i(program.size, w, h);
    if (program.from) gl.uniform1i(program.from, from);
    its.forEach((it, n) => { if (!it) return; gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, it.texture); });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  /** Room for a box whose kernel has these levels. */
  function room(run) {
    const sizes = [];
    for (let n = 0; run.pressure_place(n, 0); n++) sizes.push([run.pressure_place(n, 0), run.pressure_place(n, 1)]);
    const key = sizes.join("|");
    if (made?.key === key) return made;
    empty();
    const [[w, h]] = sizes, last = sizes.at(-1), n = last[0] * last[1];
    if (n > SMALL || sizes.length < 2 || w > gl.getParameter(gl.MAX_TEXTURE_SIZE)) return null;
    const levels = sizes.map(([w, h], k) => ({ w, h, size: [w, h], ways: sheet(w + 1, h + 1, "four", false), b: k ? sheet(w, h, "one") : null, x: [sheet(w, h, "one"), sheet(w, h, "one")], numbers: new Float32Array(4 * (w + 1) * (h + 1)) }));
    const halves = [];
    for (let [a, b] = [Math.ceil(w / 4), Math.ceil(h / 4)]; ; [a, b] = [Math.ceil(a / 4), Math.ceil(b / 4)]) { halves.push(sheet(a, b, "four")); if (a === 1 && b === 1) break; }
    made = { key, w, h, levels, whole: sheet(n, n, "one", false), left: sheet(w, h, "one", false), state: [sheet(w, h, "four"), sheet(w, h, "four")], az: sheet(w, h, "two"), halves, steps: [sheet(1, 1, "four"), sheet(1, 1, "four")],
      packed: sheet(Math.ceil(w / 4), h, "four"), numbers: new Float32Array(w * h), back: new Float32Array(4 * Math.ceil(w / 4) * h), few: new Float32Array(4), needed: [] };
    return made;
  }
  /** One cycle on level n, from what is asked of it to what answers it roughly. Gives the picture with the answer. */
  function cycle(n, asked) {
    const { levels, whole } = made, l = levels[n];
    if (n === levels.length - 1) { draw(programs.whole, l.x[0], l.size, n, whole, asked); return l.x[0]; }
    draw(programs.down, l.x[0], l.size, n, null, asked, l.ways);
    draw(programs.rest, levels[n + 1].b, l.size, n, l.x[0], null, l.ways);
    const found = cycle(n + 1, levels[n + 1].b);
    draw(programs.up, l.x[1], l.size, n, l.x[0], asked, l.ways, found);
    draw(programs.last, l.x[0], l.size, n, l.x[1], asked, l.ways);
    return l.x[0];
  }
  const card = {
    passes: 0, looks: 0, lost: false, spent: 0, // what the last solves have taken, for the tests and the timings
    name() { const info = gl.getExtension("WEBGL_debug_renderer_info"); return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ""); },
    solve(run, fresh, enough) {
      if (card.lost || gl.isContextLost()) { card.lost = true; return 0; }
      const begin = performance.now(), it = room(run);
      if (!it) return 0;
      const { w, h, levels, state, steps, halves } = it, { buffer } = run.memory, F = (n, which, count) => new Float64Array(buffer, run.pressure_place(n, which), count);
      if (fresh) {
        it.turn = 0;
        levels.forEach((l, n) => {
          const count = l.w * l.h, own = F(n, 2, count), wx = F(n, 3, count), wy = F(n, 4, count), sum = n ? null : F(0, 5, count), to = l.numbers, row = l.w + 1;
          for (let y = 0, i = 0; y < l.h; y++) for (let x = 0, k = 4 * y * row; x < l.w; x++, i++, k += 4) {
            const all = sum ? sum[i] : own[i] + wx[i] + wy[i] + (x + 1 < l.w ? wx[i + 1] : 0) + (y + 1 < l.h ? wy[i + l.w] : 0);
            to[k] = own[i]; to[k + 1] = wx[i]; to[k + 2] = wy[i]; to[k + 3] = all > 0 ? 1 / all : 0;
          }
          load(l.ways, to);
          if (n === levels.length - 1) load(it.whole, Float32Array.from(inverse(l.w, l.h, own, wx, wy)));
        });
      }
      it.numbers.set(F(0, 6, w * h));
      load(it.left, it.numbers);
      draw(programs.begin, state[0], [w, h], 0, it.left);
      let done = 0, over = Infinity, aim = Math.min(MOST, it.needed[it.turn] ?? 8);
      while (done < MOST) {
        for (; done < aim; done++) {
          const [now, next] = done & 1 ? [state[1], state[0]] : state, [was, to] = done & 1 ? steps : [steps[1], steps[0]];
          draw(programs.times, it.az, [w, h], 0, cycle(0, now), null, levels[0].ways);
          draw(programs.products, halves[0], [w, h], 0, it.az, now);
          for (let k = 1; k < halves.length; k++) draw(programs.sums, halves[k], [halves[k - 1].w, halves[k - 1].h], 0, halves[k - 1]);
          draw(programs.steps, to, [1, 1], done, halves.at(-1), was);
          draw(programs.go, next, [w, h], 0, now, it.az, null, to);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, steps[(done - 1) & 1].frame);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, it.few);
        card.looks++;
        over = it.few[3]; // as it was before the last round
        if (!Number.isFinite(over) || !(it.few[0] > 0) || over <= enough) break;
        aim = Math.min(MOST, done + 3);
      }
      it.needed[it.turn++] = over <= enough ? Math.max(3, done - (over < enough / 30 ? 1 : 0)) : done;
      if (!Number.isFinite(over)) { card.lost = gl.isContextLost(); return 0; }
      draw(programs.pack, it.packed, [w, h], 0, state[done & 1]);
      gl.readPixels(0, 0, it.packed.w, h, gl.RGBA, gl.FLOAT, it.back);
      const x = F(0, 7, w * h), sum = F(0, 5, w * h), wide = 4 * it.packed.w;
      for (let y = 0, i = 0; y < h; y++) for (let k = y * wide, end = k + w; k < end; k++, i++) if (sum[i] > 0 && Number.isFinite(it.back[k])) x[i] += it.back[k];
      card.spent += performance.now() - begin;
      return done;
    },
    close() { empty(); gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
  return card;
}
