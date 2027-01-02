// The picture of the box on the graphics card, with WebGPU: the same squares and the same soft glow as on the canvas, and what is hot brighter than white where the screen has room for that.
//
//   const it = await lightFor()      { no: "gpu" | "card" } where it can't be, or
//   it.canvas                        to lie under the lab's own canvas, which then has the sensors, the brush and the edge alone
//   it.hdr                           whether this browser lets a canvas be brighter than white
//   it.draw({ w, h, pixels, heat, back, size, rect, glow, high })
//                                    `pixels` and `heat` are 4 bytes for a square, from paint() and halo() in draw.js, `back` is a canvas with what lies behind, and `back.id` says when
//                                    that is another. `rect` is where the box is in the picture of `size` pixels. `glow` is how strong the halo is, and `high` how much brighter than white
//                                    the hottest may be: 1 for a usual picture
//   it.lost                          a promise. The lab then draws on its canvas again
//
// The browser takes numbers over 1 as brighter than white, on the same curve as all others: a number n stands for n^2.2 times the light of white.

export const SHADER = `
struct Given { size: vec2f, start: vec2f, wide: vec2f, squares: vec2f, glow: f32, high: f32, pad: vec2f }
@group(0) @binding(0) var<uniform> given: Given;
@group(0) @binding(1) var smooth_: sampler;
@group(0) @binding(2) var pixels: texture_2d<f32>;
@group(0) @binding(3) var heat: texture_2d<f32>;
@group(0) @binding(4) var back: texture_2d<f32>;
@group(0) @binding(5) var a: texture_2d<f32>;
@group(0) @binding(6) var b: texture_2d<f32>;
@group(0) @binding(7) var c: texture_2d<f32>;
@group(0) @binding(8) var d: texture_2d<f32>;
@vertex fn corner(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0, 0.0, 1.0); }
fn brighter(hot: f32) -> f32 { return pow(1.0 + (given.high - 1.0) * hot, 1.0 / 2.2); }
@fragment fn picture(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let behind = textureLoad(back, vec2u(at.xy), 0).rgb;
  let place = (at.xy - given.start) / given.wide;
  if (any(place < vec2f(0.0)) || any(place >= vec2f(1.0))) { return vec4f(behind, 1.0); }
  let i = vec2u(place * given.squares);
  let own = textureLoad(pixels, i, 0);
  let hot = textureLoad(heat, i, 0).a;
  let soft = 0.5 * textureSampleLevel(a, smooth_, place, 0.0) + 0.55 * textureSampleLevel(b, smooth_, place, 0.0) + 0.6 * textureSampleLevel(c, smooth_, place, 0.0) + 0.5 * textureSampleLevel(d, smooth_, place, 0.0);
  let square = mix(behind, own.rgb, own.a);
  let usual = min(square + given.glow * soft.rgb, vec3f(1.0));
  // What is hot keeps its colour and gets more light, and so does the air round it, as far as its halo goes.
  let more = brighter(hot) + 0.35 * given.glow * (brighter(min(soft.a, 1.0)) - 1.0) * step(hot, 0.0);
  return vec4f(usual * more, 1.0);
}
@group(0) @binding(0) var finer: texture_2d<f32>;
@group(0) @binding(1) var linear_: sampler;
@fragment fn half_(@builtin(position) at: vec4f) -> @location(0) vec4f { return textureSampleLevel(finer, linear_, at.xy * 2.0 / vec2f(textureDimensions(finer)), 0.0); }
`;
export const WHY = {
  gpu: "this browser has no WebGPU, which it needs", card: "the graphics card did not start", canvas: "the picture is drawn by the canvas, which stops at white",
  tones: "this browser shows nothing brighter than white", screen: "this screen, as it is set now, shows nothing brighter than white",
};
const HIGH = "rgba16float";

export async function lightFor({ gpu = globalThis.navigator?.gpu, canvas = document.createElement("canvas"), read = false } = {}) {
  if (!gpu) return { no: "gpu" };
  const adapter = await gpu.requestAdapter({ powerPreference: "high-performance" }).catch(() => null), device = await adapter?.requestDevice().catch(() => null), context = device && canvas.getContext("webgpu");
  if (!context) return { no: "card" };
  const usual = gpu.getPreferredCanvasFormat(), usage = GPUTextureUsage.RENDER_ATTACHMENT | (read ? GPUTextureUsage.COPY_SRC : 0);
  let set = null;
  /** Whether the canvas may be brighter than white. */
  const dress = (high) => {
    if (set === high) return;
    context.configure({ device, format: high ? HIGH : usual, usage, alphaMode: "opaque", ...(high ? { toneMapping: { mode: "extended" } } : {}) });
    set = high;
  };
  dress(true);
  const hdr = context.getConfiguration?.()?.toneMapping?.mode === "extended"; // a browser that doesn't know the setting leaves it out of what it gives back
  dress(false);
  const module = device.createShaderModule({ code: SHADER }), pipeline = (entryPoint, format) => device.createRenderPipeline({ layout: "auto", vertex: { module, entryPoint: "corner" }, fragment: { module, entryPoint, targets: [{ format }] } });
  const pictures = {}, halves = pipeline("half_", "rgba8unorm"), sampler = device.createSampler({ magFilter: "linear", minFilter: "linear" });
  const numbers = new Float32Array(12), buffer = device.createBuffer({ size: numbers.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  let made = null, back = null, group = null;
  const sheet = (w, h, more) => device.createTexture({ size: [w, h], format: "rgba8unorm", usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | more });
  const room = (w, h) => {
    if (made?.w === w && made.h === h) return;
    for (const it of made ? [made.pixels, made.heat, ...made.soft] : []) it.destroy();
    const soft = [2, 4, 8, 16].map((n) => sheet(Math.max(1, Math.round(w / n)), Math.max(1, Math.round(h / n)), GPUTextureUsage.RENDER_ATTACHMENT)), heat = sheet(w, h, 0);
    made = { w, h, pixels: sheet(w, h, 0), heat, soft, groups: [heat, ...soft.slice(0, 3)].map((from) => device.createBindGroup({ layout: halves.getBindGroupLayout(0), entries: [{ binding: 0, resource: from.createView() }, { binding: 1, resource: sampler }] })) };
    group = null;
  };
  const pass = (commands, view, pipeline, group) => {
    const it = commands.beginRenderPass({ colorAttachments: [{ view, loadOp: "clear", storeOp: "store", clearValue: [0, 0, 0, 1] }] });
    it.setPipeline(pipeline); it.setBindGroup(0, group); it.draw(3); it.end();
  };
  return {
    canvas, hdr, device, name: adapter.info?.description || adapter.info?.vendor || "", slow: adapter.info?.isFallbackAdapter === true || adapter.isFallbackAdapter === true, lost: device.lost,
    draw({ w, h, pixels, heat, back: behind, size, rect, glow = 1, high = 1 }) {
      const [W, H] = size, much = high > 1 && hdr;
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      dress(much);
      room(w, h);
      if (back?.key !== behind.id) {
        back?.texture.destroy();
        back = { key: behind.id, texture: sheet(W, H, GPUTextureUsage.RENDER_ATTACHMENT) };
        device.queue.copyExternalImageToTexture({ source: behind }, { texture: back.texture }, [W, H]);
        group = null;
      }
      const write = (texture, bytes) => device.queue.writeTexture({ texture }, bytes, { bytesPerRow: 4 * w }, [w, h]), format = much ? HIGH : usual, picture = pictures[format] ??= pipeline("picture", format);
      write(made.pixels, pixels); write(made.heat, heat);
      numbers.set([W, H, rect[0], rect[1], rect[2], rect[3], w, h, glow, much ? high : 1, 0, 0]);
      device.queue.writeBuffer(buffer, 0, numbers);
      if (group?.format !== format) group = { format, it: device.createBindGroup({ layout: picture.getBindGroupLayout(0), entries: [{ buffer }, sampler, ...[made.pixels, made.heat, back.texture, ...made.soft].map((it) => it.createView())].map((resource, binding) => ({ binding, resource })) }) };
      const commands = device.createCommandEncoder();
      made.soft.forEach((to, n) => pass(commands, to.createView(), halves, made.groups[n]));
      const shown = context.getCurrentTexture();
      pass(commands, shown.createView(), picture, group.it);
      device.queue.submit([commands.finish()]);
      return shown;
    },
    close() { device.destroy(); },
  };
}
