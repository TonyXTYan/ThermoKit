// Above a few hundred particles the box is drawn on a canvas over the diagram.
// Dots shrink so that together they cover a fixed part of the box. Once they
// are finer than the screen, each pixel shows how many particles lie in it.
import { hot, cold, ink, soft } from "./space.js";
import { cloudGL } from "./cloud-gl.js";
import { flight, see } from "../js/flight.js";
import { places } from "../js/mixing.js";
import { area, layers, pane } from "./box.js";

const box = {x:33,y:45,w:444,h:222}; // in the flat view. The turned box has an area of its own
const region = frame => frame.lens ? area : box;
export const most = 500;

/** The radius of a symbol in the units of the diagram. */
export const symbol = (count,share=1) => Math.min(5.6,.3*Math.sqrt(box.w*box.h*share/count),.226*Math.sqrt(box.w*box.h/count));

let last, sprites, drawn = "";
const element = () => document.querySelector("#cloud");

export function cloud(stage,frame) {
  const canvas = element();
  if (!canvas) return;
  last = frame && frame.count>most ? {stage,frame} : undefined;
  canvas.hidden = !last;
  if (last) draw(canvas,stage,frame);
}
/** What drew the picture, or nothing when the diagram itself has the particles. */
export const drawnBy = () => last ? drawn : "";
/** The same picture for a saved SVG. */
export const cloudImage = () => last
  ? (({x,y,w,h})=>`<image x="${x}" y="${y}" width="${w}" height="${h}" href="${element().toDataURL()}"/>`)(region(last.frame)) : "";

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

function draw(canvas,stage,frame) {
  const {start,na,count,radius,t,x,mode,params} = frame, {compute} = params, box = region(frame);
  const m = stage.getScreenCTM(), parent = canvas.parentNode.getBoundingClientRect();
  if (!m || !m.a) return;
  const dpr = Math.min(3,window.devicePixelRatio || 1);
  const W = Math.round(box.w*m.a*dpr), H = Math.round(box.h*m.d*dpr);
  if (canvas.width!==W || canvas.height!==H) { canvas.width = W; canvas.height = H; }
  // Keep to the pixels of the screen, or the browser would smear each dot over two.
  const exact = [(m.e+box.x*m.a)*dpr,(m.f+box.y*m.d)*dpr], [left,top] = exact.map(Math.round);
  Object.assign(canvas.style,{left:left/dpr-parent.left+"px",top:top/dpr-parent.top+"px",width:W/dpr+"px",height:H/dpr+"px"});
  const ctx = canvas.getContext("2d");
  const first = colour(ctx,stage,hot), second = mode==="distinct" ? colour(ctx,stage,cold) : first;
  const r = radius*m.a*dpr;
  ctx.clearRect(0,0,W,H);
  // The same lens in the pixels of the canvas.
  const lens = frame.lens?.map((v,k)=>k>7 ? v : k===0 ? (v-box.x)*m.a*dpr+exact[0]-left : k===1 ? (v-box.y)*m.a*dpr+exact[1]-top : v*m.a*dpr);
  if (lens && r>=.7) {
    drawn = "JavaScript";
    spheres(ctx,frame,lens,r,[first.hex,second.hex]);
    return outline(ctx,lens,frame,stage,m.a*dpr);
  }
  if (r>=1.2) {
    const {u,v} = places(frame);
    drawn = "JavaScript";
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
  // One particle is plainly visible when they are sparse. When each pixel has
  // many, the strength is set so that a uniform gas is neither faint nor solid.
  const look = {first:first.rgb,second:second.rgb,strength:Math.min(1.6,(lens ? .5 : .9)*W*H/count)};
  const scene = {start,na,t,width:W,height:H,lens,...look};
  if (start && (compute==="gpu" || compute==="auto" && count>=enough && faster(scene))) {
    const gl = renderer(compute==="gpu");
    if (gl?.draw(scene)) {
      ctx.drawImage(gl.canvas,0,0);
      drawn = "WebGL 2";
      if (lens) outline(ctx,lens,frame,stage,m.a*dpr);
      return;
    }
  }
  const engine = start && compute!=="js" ? rust(start,na) : undefined;
  const [a,b] = engine ? engine.cloud(t,W,H,lens) : histogram(frame,W,H,lens);
  shade(ctx,a,b,W,H,look);
  drawn = engine?.engine ?? "JavaScript";
  if (lens) outline(ctx,lens,frame,stage,m.a*dpr);
}

// Spheres from back to front, fainter further away.
let balls;
function spheres(ctx,frame,lens,r,colours) {
  const at = places(frame), {order,near} = layers(lens,at), size = 64, name = colours.join();
  if (balls?.name!==name) balls = {name,dots:colours.map(colour=>{
    const dot = Object.assign(document.createElement("canvas"),{width:size,height:size}), c = dot.getContext("2d");
    c.arc(size/2,size/2,size/2-1,0,2*Math.PI);
    c.fillStyle = colour;
    c.fill();
    const shade = c.createRadialGradient(.38*size,.34*size,.1*size,size/2,size/2,.6*size);
    shade.addColorStop(0,"rgb(0 0 0 / 0)");
    shade.addColorStop(1,"rgb(0 0 0 / .6)");
    c.fillStyle = shade;
    c.fill();
    return dot;
  })};
  for (const i of order) {
    const [x,y,k] = see(lens,at.u[i],at.v[i],at.w[i]), R = r*k;
    ctx.globalAlpha = .45+.55*near[i];
    ctx.drawImage(balls.dots[i<frame.na ? 0 : 1],x-R,y-R,2*R,2*R);
  }
  ctx.globalAlpha = 1;
}
// The partition again, over a cloud that would hide it.
function outline(ctx,lens,{x,t},stage,scale) {
  ctx.beginPath();
  for (const [p,q] of pane(lens,x)) ctx.lineTo(p,q);
  ctx.closePath();
  ctx.strokeStyle = ctx.fillStyle = colour(ctx,stage,t ? soft : ink).hex;
  ctx.globalAlpha = .18;
  if (!t) ctx.fill();
  ctx.globalAlpha = .85;
  ctx.lineWidth = (t ? 1.2 : 2.2)*scale;
  ctx.setLineDash(t ? [6*scale,5*scale] : []);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

// Auto times both ways to draw on this device and keeps the quicker, once for each
// size of gas. A software renderer can take ten times as long as Rust. Below this
// number Rust needs only a few milliseconds, so there is nothing to gain.
const enough = 50000, quicker = new Map();
function faster(scene) {
  const size = Math.round(2*Math.log10(scene.start.u0.length));
  if (!quicker.has(size)) {
    const gl = renderer(false), engine = rust(scene.start,scene.na);
    const time = f => { const begin = performance.now(); return f() ? performance.now()-begin : Infinity; };
    // The first picture includes sending the particles to the card.
    const card = () => gl?.draw({...scene,finish:true});
    quicker.set(size,!!card() && time(card)<time(()=>(engine ?? flight(scene.start,scene.na,"js")).cloud(scene.t,scene.width,scene.height,scene.lens)));
  }
  return quicker.get(size);
}

// One WebGL context for the page, made when it is first wanted.
let gl, forced;
function renderer(force) {
  if (gl===undefined || (gl===null && force && !forced)) {
    forced = force;
    try { gl = cloudGL(force); } catch { gl = null; }
  }
  return gl;
}
let held;
function rust(start,na) {
  if (held?.start!==start) held = {start,engine:flight(start,na,"rust")};
  else if (held.edit!==start.edit) held.engine.refresh();
  held.edit = start.edit;
  return held.engine.engine==="Rust" ? held.engine : undefined;
}
function histogram(frame,W,H,lens) {
  if (frame.start) return flight(frame.start,frame.na,"js").cloud(frame.t,W,H,lens);
  const {u,v,w,na,count} = frame, a = new Uint32Array(W*H), b = new Uint32Array(W*H);
  for (let i=0;i<count;i++) {
    const [p,q] = lens ? see(lens,u[i],v[i],w[i]) : [u[i]*W,v[i]*H];
    const k = Math.min(H-1,Math.floor(q))*W+Math.min(W-1,Math.floor(p));
    if (i<na) a[k]++;
    else b[k]++;
  }
  return [a,b];
}
export function shade(ctx,a,b,W,H,{first,second,strength}) {
  const image = ctx.createImageData(W,H), out = image.data;
  const alpha = Uint8ClampedArray.from({length:256},(_,n)=>255*(1-Math.exp(-strength*n)));
  for (let k=0;k<a.length;k++) {
    const n = a[k]+b[k];
    if (!n) continue;
    for (let c=0;c<3;c++) out[4*k+c] = (a[k]*first[c]+b[k]*second[c])/n;
    out[4*k+3] = alpha[Math.min(n,255)];
  }
  ctx.putImageData(image,0,0);
}
