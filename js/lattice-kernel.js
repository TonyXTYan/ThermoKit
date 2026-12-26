// Heat bath on an even periodic square. Within each colour no sites share a
// bond, so in-place updates have exactly the same inputs as a parallel pass.
// thresholds[k] is the probability of filling next to k occupied sites, in
// units of 2^-31. All randomness depends only on seed, sweep and site.
function mix(x) {
  x = Math.imul(x ^ (x >>> 16), 0x9e3779b1);
  x = Math.imul(x ^ (x >>> 15), 0x85ebca77);
  return x ^ (x >>> 16);
}

function sweepKey(seed, step) {
  const low = step >>> 0, high = Math.floor(step / 2 ** 32);
  return (mix(low + mix(seed + 0x6a09e667)) ^ seed ^ mix(high)) >>> 0;
}

function cpuSweep(size, cells, thresholds, key) {
  for (let colour = 0; colour < 2; colour++) {
    for (let y = 0; y < size; y++) {
      const row = y * size;
      const above = y ? row - size : cells.length - size;
      const below = y + 1 < size ? row + size : 0;
      for (let x = (y & 1) ^ colour; x < size; x += 2) {
        const i = row + x;
        const k = cells[x ? i - 1 : row + size - 1] + cells[x + 1 < size ? i + 1 : row]
          + cells[above + x] + cells[below + x];
        const draw = mix(mix(i) ^ key) >>> 1;
        cells[i] = draw < thresholds[k] ? 1 : 0;
      }
    }
  }
}

const vertex = `#version 300 es
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const fragment = `#version 300 es
precision highp int;
uniform highp usampler2D grid;
uniform uint key, thresholds[5];
uniform int colour;
out uvec4 result;

uint scramble(uint x) {
  x = (x ^ (x >> 16u)) * 0x9e3779b1u;
  x = (x ^ (x >> 15u)) * 0x85ebca77u;
  return x ^ (x >> 16u);
}

uint cell(ivec2 p) {
  ivec2 n = textureSize(grid, 0);
  return texelFetch(grid, (p + n) % n, 0).r;
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  uint value = cell(p);
  if (((p.x + p.y) & 1) == colour) {
    uint k = cell(p + ivec2(1,0)) + cell(p - ivec2(1,0))
           + cell(p + ivec2(0,1)) + cell(p - ivec2(0,1));
    uint site = uint(p.y * textureSize(grid, 0).x + p.x);
    uint draw = scramble(scramble(site) ^ key) >> 1u;
    value = draw < thresholds[k] ? 1u : 0u;
  }
  result = uvec4(value, 0u, 0u, 1u);
}`;

// Two integer textures alternate as input and output after each colour.
// Keep the original cells until the entire batch has read back successfully,
// so a lost context can be handled by replaying the batch on the CPU.
function webGL(size) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
  if (!gl) return null;
  const close = () => {
    if (!gl.isContextLost()) gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
  try {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const key = gl.getUniformLocation(program, "key");
    const colour = gl.getUniformLocation(program, "colour");
    const table = gl.getUniformLocation(program, "thresholds[0]");
    gl.viewport(0, 0, size, size);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const targets = [0, 1].map(() => {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8UI, size, size);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      const buffer = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        throw Error("Integer framebuffer unavailable");
      }
      return { texture, buffer };
    });
    // RGBA_INTEGER with UNSIGNED_INT is portable for unsigned integer targets.
    const pixels = new Uint32Array(4 * size * size);
    return {
      close,
      available: () => !gl.isContextLost(),
      run(cells, thresholds, seed, step, count) {
        gl.bindTexture(gl.TEXTURE_2D, targets[0].texture);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, size, size, gl.RED_INTEGER, gl.UNSIGNED_BYTE, cells);
        gl.uniform1uiv(table, thresholds);
        for (let j = 0; j < count; j++) {
          gl.uniform1ui(key, sweepKey(seed, step + j));
          for (let pass = 0; pass < 2; pass++) {
            gl.uniform1i(colour, pass);
            gl.bindTexture(gl.TEXTURE_2D, targets[pass].texture);
            gl.bindFramebuffer(gl.FRAMEBUFFER, targets[1 - pass].buffer);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
          }
        }
        gl.readPixels(0, 0, size, size, gl.RGBA_INTEGER, gl.UNSIGNED_INT, pixels);
        if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) return false;
        for (let i = 0; i < cells.length; i++) cells[i] = pixels[4 * i];
        return true;
      },
    };
  } catch {
    close();
    return null;
  }
}

export function latticeKernel(size, accelerate = false) {
  if (!Number.isInteger(size) || size < 16 || size > 128 || size % 2) {
    throw new RangeError("Expected an even lattice width from 16 to 128");
  }
  let gpu = null;
  if (accelerate && typeof document !== "undefined") {
    try { gpu = webGL(size); } catch { /* Context creation may be blocked. */ }
  }
  function close() {
    gpu?.close();
    gpu = null;
  }
  return {
    close,
    get accelerated() { return gpu?.available() ?? false; },
    sweep(cells, thresholds, seed, step, count = 1) {
      if (!(cells instanceof Uint8Array) || cells.length !== size ** 2
          || !(thresholds instanceof Uint32Array) || thresholds.length !== 5
          || thresholds.some(t => t > 2 ** 31)
          || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff
          || !Number.isSafeInteger(step) || step < 0 || !Number.isSafeInteger(count)
          || count < 0 || !Number.isSafeInteger(step + count)) {
        throw new RangeError("Invalid lattice sweep settings");
      }
      if (!count) return;
      for (let i = 0; i < cells.length; i++) {
        if (cells[i] > 1) throw new RangeError("Expected binary site occupancies");
      }
      if (gpu) {
        try {
          if (gpu.available() && gpu.run(cells, thresholds, seed, step, count)) return;
        } catch { /* Retry on the CPU with the untouched input. */ }
        close();
      }
      for (let j = 0; j < count; j++) cpuSweep(size, cells, thresholds, sweepKey(seed, step + j));
    },
  };
}
