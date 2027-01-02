// Above a few hundred particles the box is drawn on a canvas over the diagram.
// Dots shrink so that together they cover a fixed part of the box. Once they
// are finer than the screen, each pixel shows how many particles lie in it.
import { hot, cold } from "./space.js";

const box = {x:33,y:45,w:444,h:222};
export const most = 500;

/** The radius of a symbol in the units of the diagram. */
export const symbol = (count,share=1) => Math.min(5.6,.3*Math.sqrt(box.w*box.h*share/count),.226*Math.sqrt(box.w*box.h/count));

let last, sprites;
const element = () => document.querySelector("#cloud");

export function cloud(stage,frame) {
  const canvas = element();
  if (!canvas) return;
  last = frame && frame.count>most ? {stage,frame} : undefined;
  canvas.hidden = !last;
  if (last) draw(canvas,stage,frame);
}
/** The same picture for a saved SVG. */
export const cloudImage = () => last
  ? `<image x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" href="${element().toDataURL()}"/>` : "";

if (typeof ResizeObserver!=="undefined" && typeof document!=="undefined") {
  const watch = new ResizeObserver(()=>{ if (last) draw(element(),last.stage,last.frame); });
  const stage = document.querySelector("#stage");
  if (stage) watch.observe(stage);
}

function colour(ctx,stage,value) {
  const name = value.match(/--[\w-]+/)[0];
  ctx.fillStyle = getComputedStyle(stage).getPropertyValue(name).trim();
  const hex = ctx.fillStyle;
  return {hex,rgb:[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))};
}

function draw(canvas,stage,{u,v,na,count,radius,t,x,mode}) {
  const m = stage.getScreenCTM(), parent = canvas.parentNode.getBoundingClientRect();
  if (!m || !m.a) return;
  const dpr = Math.min(3,window.devicePixelRatio || 1);
  const W = Math.round(box.w*m.a*dpr), H = Math.round(box.h*m.d*dpr);
  if (canvas.width!==W || canvas.height!==H) { canvas.width = W; canvas.height = H; }
  Object.assign(canvas.style,{left:m.e+box.x*m.a-parent.left+"px",top:m.f+box.y*m.d-parent.top+"px",
    width:box.w*m.a+"px",height:box.h*m.d+"px"});
  const ctx = canvas.getContext("2d");
  const first = colour(ctx,stage,hot), second = mode==="distinct" ? colour(ctx,stage,cold) : first;
  const r = radius*m.a*dpr;
  ctx.clearRect(0,0,W,H);
  if (r>=1.2) {
    const size = Math.ceil(2*r+2), name = [r,first.hex,second.hex].join();
    if (sprites?.name!==name) sprites = {name,dots:[first,second].map(({hex})=>{
      const dot = document.createElement("canvas");
      dot.width = dot.height = size;
      const c = dot.getContext("2d");
      c.fillStyle = hex;
      c.arc(size/2,size/2,r,0,2*Math.PI);
      c.fill();
      return dot;
    })};
    // Before the partition opens, clip the symbols of each side to that side.
    for (const [from,to,lo,hi] of t ? [[0,count,0,W]] : [[0,na,0,x*W],[na,count,x*W,W]]) {
      ctx.save();
      ctx.beginPath(); ctx.rect(lo,0,hi-lo,H); ctx.clip();
      for (let i=from;i<to;i++) ctx.drawImage(sprites.dots[i<na ? 0 : 1],u[i]*W-size/2,v[i]*H-size/2);
      ctx.restore();
    }
    return;
  }
  const a = new Uint32Array(W*H), b = new Uint32Array(W*H);
  for (let i=0;i<count;i++) {
    const k = Math.min(H-1,Math.floor(v[i]*H))*W+Math.min(W-1,Math.floor(u[i]*W));
    if (i<na) a[k]++;
    else b[k]++;
  }
  // One particle is plainly visible when they are sparse. When each pixel has
  // many, the strength is set so that a uniform gas is neither faint nor solid.
  const strength = Math.min(1.6,.9*W*H/count), image = ctx.createImageData(W,H), out = image.data;
  for (let k=0;k<a.length;k++) {
    const n = a[k]+b[k];
    if (!n) continue;
    for (let c=0;c<3;c++) out[4*k+c] = (a[k]*first.rgb[c]+b[k]*second.rgb[c])/n;
    out[4*k+3] = 255*(1-Math.exp(-strength*n));
  }
  ctx.putImageData(image,0,0);
}
