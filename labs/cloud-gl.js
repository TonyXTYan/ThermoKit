// Draw a large free gas with WebGL 2. The graphics card works out where every
// particle is, counts the particles in each pixel and turns the counts into
// colour. The counts that the lab shows never come from here: the card works in
// single precision, which is plenty for a picture and too little for a boundary.
const vertex = `#version 300 es
precision highp float;
in vec4 start;
in vec2 deep;
uniform float t;
uniform int na;
uniform vec2 size;
uniform bool turned;
uniform float lens[12];
out vec2 kind;
void main() {
  vec2 p = start.xy + t * start.zw;
  p = 1.0 - abs(p - 2.0 * floor(p / 2.0) - 1.0);
  if (turned) {
    float w = deep.x + t * deep.y;
    vec3 q = vec3(p, 1.0 - abs(w - 2.0 * floor(w / 2.0) - 1.0)) - 0.5;
    float k = 1.0 / (1.0 - dot(vec3(lens[8], lens[9], lens[10]), q) * lens[11]);
    p = vec2(lens[0] + dot(vec3(lens[2], lens[3], lens[4]), q) * k, lens[1] + dot(vec3(lens[5], lens[6], lens[7]), q) * k) / size;
  }
  // Aim at the middle of the pixel. Cards round places to a fraction of one.
  p = (min(floor(p * size), size - 1.0) + 0.5) / size;
  kind = gl_VertexID < na ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  gl_PointSize = 1.0;
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - 2.0 * p.y, 0.0, 1.0);
}`;
const count = `#version 300 es
precision highp float;
in vec2 kind;
out vec4 colour;
void main() { colour = vec4(kind, 0.0, 0.0); }`;
const screen = `#version 300 es
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;
const shade = `#version 300 es
precision highp float;
uniform highp sampler2D counts;
uniform vec3 first, second;
uniform float strength;
out vec4 colour;
void main() {
  vec2 n = texelFetch(counts, ivec2(gl_FragCoord.xy), 0).xy;
  float all = n.x + n.y;
  if (all == 0.0) { colour = vec4(0.0); return; }
  float alpha = 1.0 - exp(-strength * all);
  colour = vec4((n.x * first + n.y * second) / all * alpha, alpha);
}`;

/** Single precision blurs the picture after this long. */
export const longest = 2000;

/** `force` takes a slow software renderer too. Gives null where there is none that serves. */
export function cloudGL(force=false) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2",{antialias:false,depth:false,preserveDrawingBuffer:true,failIfMajorPerformanceCaveat:!force});
  if (!gl) return null;
  const close = () => { if (!gl.isContextLost()) gl.getExtension("WEBGL_lose_context")?.loseContext(); };
  try {
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw Error("No float target");
    const link = (...sources) => {
      const program = gl.createProgram();
      for (const [k,source] of sources.entries()) {
        const shader = gl.createShader(k ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
        gl.shaderSource(shader,source);
        gl.compileShader(shader);
        gl.attachShader(program,shader);
      }
      gl.bindAttribLocation(program,0,"start");
      gl.bindAttribLocation(program,1,"deep");
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
      return Object.assign(name=>gl.getUniformLocation(program,name),{program});
    };
    const points = link(vertex,count), paint = link(screen,shade);
    const filled = gl.createVertexArray(), empty = gl.createVertexArray(), buffer = gl.createBuffer(), third = gl.createBuffer(), frame = gl.createFramebuffer();
    gl.bindVertexArray(filled);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,third);
    gl.vertexAttribPointer(1,2,gl.FLOAT,false,0,0);
    let texture, held, edit, W = 0, H = 0;
    return {
      canvas, close,
      name() {
        const info = gl.getExtension("WEBGL_debug_renderer_info");
        return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "";
      },
      /** True if the canvas now has the picture. */
      draw({start,na,t,width,height,lens,first,second,strength,finish}) {
        if (gl.isContextLost() || t>longest) return false;
        const n = start.u0.length;
        if (held!==start || edit!==start.edit) {
          const data = new Float32Array(4*n);
          for (let i=0;i<n;i++) { data[4*i] = start.u0[i]; data[4*i+1] = start.v0[i]; data[4*i+2] = start.du[i]; data[4*i+3] = start.dv[i]; }
          gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
          gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
          // In two dimensions the second attribute stays off and reads as 0.
          gl.bindVertexArray(filled);
          if (start.w0) {
            const more = new Float32Array(2*n);
            for (let i=0;i<n;i++) { more[2*i] = start.w0[i]; more[2*i+1] = start.dw[i]; }
            gl.bindBuffer(gl.ARRAY_BUFFER,third);
            gl.bufferData(gl.ARRAY_BUFFER,more,gl.STATIC_DRAW);
            gl.enableVertexAttribArray(1);
          } else gl.disableVertexAttribArray(1);
          held = start;
          edit = start.edit;
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
        if (W!==width || H!==height) {
          gl.deleteTexture(texture);
          texture = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D,texture);
          // Half floats count up to 2048 in a pixel without an error.
          gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,width,height);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
          gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
          if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) return false;
          canvas.width = W = width; canvas.height = H = height;
        }
        gl.viewport(0,0,W,H);
        gl.clearColor(0,0,0,0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE,gl.ONE);
        gl.useProgram(points.program);
        gl.bindVertexArray(filled);
        gl.uniform1f(points("t"),t);
        gl.uniform1i(points("na"),na);
        gl.uniform1i(points("turned"),+!!lens);
        if (lens) gl.uniform1fv(points("lens"),lens);
        gl.uniform2f(points("size"),W,H);
        gl.drawArrays(gl.POINTS,0,n);
        gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        gl.useProgram(paint.program);
        gl.bindVertexArray(empty);
        gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.uniform3f(paint("first"),...first.map(v=>v/255));
        gl.uniform3f(paint("second"),...second.map(v=>v/255));
        gl.uniform1f(paint("strength"),strength);
        gl.drawArrays(gl.TRIANGLES,0,3);
        if (finish) gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        return gl.getError()===gl.NO_ERROR && !gl.isContextLost();
      },
    };
  } catch {
    close();
    return null;
  }
}
