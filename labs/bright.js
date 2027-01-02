// Light that is brighter than white, on a screen that has room for it. It is a second
// canvas over the picture, on WebGPU, as in GRKit's labs/kit/glow.js. That one copies
// the whole picture in each frame, and the page then shows both one frame late. This one
// draws nothing but the lights, from their places and strengths, so the picture under it
// never waits. Where a browser or a screen cannot do it, the usual picture is all there is.

const most = 4, beyond = 220;
export const shader = `
struct Light { place: vec4f, colour: vec4f }
struct Lights { box: vec4f, all: array<Light,${most}> }
@group(0) @binding(0) var<uniform> lights: Lights;
@vertex fn corner(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0, 0.0, 1.0);
}
@fragment fn shine(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let p = lights.box.xy + at.xy * lights.box.zw;
  var sum = vec4f(0.0);
  for (var i = 0u; i < ${most}u; i++) {
    let it = lights.all[i];
    if (it.place.w <= 0.0) { continue; }
    // The light thins out as one over the square of the distance. The picture under this
    // shows all that is no more than white, so draw the rest only.
    let d = max(1.0, distance(p, it.place.xy) / it.place.z);
    let level = pow(it.place.w / (d * d), 1.0 / 2.2);
    let cover = it.colour.a * smoothstep(0.95, 1.15, level);
    let tone = mix(it.colour.rgb, vec3f(1.0), smoothstep(1.2, 3.0, level));
    sum = max(sum, vec4f(tone * min(level, 5.0), 1.0) * cover);
  }
  return sum;
}`;
export const why = {
  gpu:"this browser has no WebGPU, which it needs", screen:"this screen, as it is set now, shows nothing brighter than white",
  card:"the graphics card did not start", tones:"this browser shows nothing brighter than white",
};
// The numbers for the card. `box` is [left, top, width, height] of the part of the drawing
// that the canvas covers. Each light is { x, y, r, power, colour:[r,g,b], cover },
// and its power is 1 where its surface is as bright as white.
export function packed(lights, [left,top,width,height], [across,down]) {
  const out = new Float32Array(4+8*most);
  out.set([left,top,width/across,height/down]);
  lights.slice(0,most).forEach((it,i) => out.set([it.x,it.y,it.r,it.power,...it.colour,it.cover ?? 1],4+8*i));
  return out;
}
async function start(gpu) {
  const device = await (await gpu.requestAdapter())?.requestDevice();
  if (!device) return { no:"card" };
  const canvas = document.createElement("canvas"), context = canvas.getContext("webgpu"), format = "rgba16float";
  context?.configure({ device, format, alphaMode:"premultiplied", toneMapping:{ mode:"extended" } });
  // A browser that does not know the setting leaves it out of what it gives back.
  if (context?.getConfiguration?.()?.toneMapping?.mode!=="extended") { device.destroy(); return { no:"tones" }; }
  const module = device.createShaderModule({ code:shader });
  const pipeline = device.createRenderPipeline({ layout:"auto", vertex:{ module, entryPoint:"corner" }, fragment:{ module, entryPoint:"shine", targets:[{ format }] } });
  const buffer = device.createBuffer({ size:4*(4+8*most), usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST });
  const group = device.createBindGroup({ layout:pipeline.getBindGroupLayout(0), entries:[{ binding:0, resource:{ buffer } }] });
  return { device, canvas, context, pipeline, buffer, group };
}
// The layer over the drawing `svg`. `tell` hears whenever `state` changes: "" when it
// works, a name of `why` when it cannot, and null while nobody knows.
export function brightLayer(svg, tell, { gpu = globalThis.navigator?.gpu, media = globalThis.matchMedia } = {}) {
  const wide = media?.("(dynamic-range: high)"), box = svg.parentElement;
  let layer = null, asked = false, failed = null, state, last = "", placed = "";
  const note = () => {
    const now = !gpu ? "gpu" : !wide?.matches ? "screen" : failed ?? (layer ? "" : null);
    if (now!==state) { state = now; tell(now); }
  };
  const see = () => {
    if (gpu && wide?.matches && !asked) {
      asked = true;
      start(gpu).catch(() => ({ no:"card" })).then(made => {
        if (made.no) failed = made.no;
        else {
          layer = made;
          made.canvas.className = "bright-layer";
          made.canvas.setAttribute("aria-hidden","true");
          svg.after(made.canvas);
          made.device.lost.then(() => { made.canvas.remove(); layer = null; failed = "card"; note(); });
        }
        note();
      });
    }
    note();
  };
  // Lies over the drawing. Measured only when sizes change, since that costs time.
  const measure = () => {
    // Light can go well beyond the drawing, but must not make the page wider.
    const own = svg.getBoundingClientRect(), b = box.getBoundingClientRect(), scale = 1; // the light has no fine detail
    const left = Math.max(0,own.left-beyond), top = own.top-beyond, width = Math.min(document.documentElement.clientWidth,own.right+beyond)-left, a = { left, top, width, height:own.height+2*beyond };
    const size = [Math.max(1,Math.round(a.width*scale)),Math.max(1,Math.round(a.height*scale))], { a:zoom, e, f } = svg.getScreenCTM();
    Object.assign(layer.canvas,{ width:size[0], height:size[1] });
    Object.assign(layer.canvas.style,{ left:a.left-b.left-box.clientLeft+box.scrollLeft+"px", top:a.top-b.top-box.clientTop+box.scrollTop+"px", width:a.width+"px", height:a.height+"px" });
    return { size, part:[(a.left-e)/zoom,(a.top-f)/zoom,a.width/zoom,a.height/zoom] };
  };
  let fit = null;
  if (globalThis.ResizeObserver) { const watch = new ResizeObserver(() => { fit = null; last = ""; }); watch.observe(svg); watch.observe(box); }
  see();
  wide?.addEventListener?.("change",see);
  return {
    show(lights) {
      if (!layer) return;
      const on = lights.length>0 && wide.matches;
      layer.canvas.hidden = !on;
      if (!on) { last = ""; return; }
      const view = svg.getAttribute("viewBox");
      if (!fit || view!==placed) { fit = measure(); placed = view; last = ""; }
      const numbers = packed(lights,fit.part,fit.size), key = numbers.join();
      if (key===last) return; // the light stays as it is
      last = key;
      const { device, context, pipeline, buffer, group } = layer;
      device.queue.writeBuffer(buffer,0,numbers);
      const commands = device.createCommandEncoder(), pass = commands.beginRenderPass({ colorAttachments:[{ view:context.getCurrentTexture().createView(), loadOp:"clear", storeOp:"store", clearValue:[0,0,0,0] }] });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0,group);
      pass.draw(3);
      pass.end();
      device.queue.submit([commands.finish()]);
    },
  };
}
