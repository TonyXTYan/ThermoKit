// The box of the mixing lab in three dimensions. u runs along it, v down it and w
// into it, each from 0 to 1. It is half as high and half as deep as it is long.
import { basis, ink, soft, hot, cold, stroke, round } from "./space.js";
import { places } from "../js/mixing.js";
import { see } from "../js/flight.js";

const azimuth = 15, tilt = -12, distance = 3.4;
/** The part of the diagram that holds the box, whichever way it is turned. */
export const area = {x:14,y:34,w:482,h:248};
const corners = Array.from({length:8},(_,k)=>[k&1,k>>1&1,k>>2]);

/** A lens as `see` takes it, in the units of the diagram, and its scale. */
export function lensFor(camera) {
  const [right,down,eye] = basis({...camera,pitch:camera.pitch+tilt},azimuth);
  const share = ([x,y,z]) => [x,-z/2,-y/2]; // of u, v and w
  const look = [0,0,...share(right),...share(down),...share(eye),camera.perspective ? 1/distance : 0];
  const at = corners.map(c=>see(look,...c)), range = k => { const a = at.map(p=>p[k]); return [Math.min(...a),Math.max(...a)]; };
  const [l,r] = range(0), [t,b] = range(1), zoom = Math.min((area.w-16)/(r-l),(area.h-12)/(b-t));
  const lens = look.map((v,k)=>k>1 && k<8 ? v*zoom : v);
  lens[0] = area.x+area.w/2-zoom*(l+r)/2;
  lens[1] = area.y+area.h/2-zoom*(t+b)/2;
  return {lens,zoom};
}
const line = (lens,points) => "M"+points.map(p=>see(lens,...p).slice(0,2).map(round).join(" ")).join("L");
/** The four corners of the partition at x. */
export const pane = (lens,x) => [[x,0,0],[x,1,0],[x,1,1],[x,0,1]].map(p=>see(lens,...p));
const depth = ([,,,,,,,,zu,zv,zw],u,v,w) => zu*(u-.5)+zv*(v-.5)+zw*(w-.5);

/** The order from back to front, and how near each particle is: 0 at the back of the box and 1 at its front. */
export function layers(lens,{u,v,w}) {
  const n = u.length, all = corners.map(c=>depth(lens,...c)), back = Math.min(...all), span = Math.max(...all)-back;
  const near = new Float32Array(n), bins = 1024, count = new Uint32Array(bins+1), order = new Uint32Array(n);
  const bin = i => Math.min(bins-1,Math.floor(near[i]*bins));
  for (let i=0;i<n;i++) { near[i] = Math.max(0,(depth(lens,u[i],v[i],w[i])-back)/span); count[bin(i)+1]++; }
  for (let k=0;k<bins;k++) count[k+1] += count[k];
  for (let i=0;i<n;i++) order[count[bin(i)]++] = i;
  return {order,near};
}

/** The box as SVG. With `bare` the particles are left to the canvas. */
export function solidBox(frame,bare) {
  const {lens,x,t,radius,na,mode} = frame;
  // The edges that meet at the far corner are behind everything.
  const far = corners.reduce((a,b)=>depth(lens,...a)<depth(lens,...b) ? a : b);
  let behind = "", before = "";
  for (const a of corners) for (let k=0;k<3;k++) if (!a[k]) {
    const b = a.with(k,1);
    if ([0,1,2].every(j=>j===k || a[j]===far[j])) behind += line(lens,[a,b]);
    else before += line(lens,[a,b]);
  }
  const partition = stroke(line(lens,[[x,0,0],[x,1,0],[x,1,1],[x,0,1]])+"Z",t ? soft:ink,t ? 1.3:2.4,t ? "none":ink,
    t ? 'stroke-dasharray="6 5"':'fill-opacity=".14"');
  const shell = body => `<g class="solid-box">`+stroke(behind,soft,1.2,"none",'opacity=".5"')+body+stroke(before,soft,1.8)+"</g>";
  if (bare) return shell(partition);
  const at = places(frame), {order,near} = layers(lens,at);
  const sides = ["",""], eye = lens[11] ? .5+lens[8]/lens[11]>x : lens[8]>0; // is the eye to the right of the partition?
  for (const i of order) {
    const [cx,cy,k] = see(lens,at.u[i],at.v[i],at.w[i]), right = t ? at.u[i]>=x : i>=na;
    sides[+(right===eye)] += `<circle cx="${round(cx)}" cy="${round(cy)}" r="${round(radius*k)}" fill="url(#ball-${i<na || mode!=="distinct" ? "a":"b"})" opacity="${round(.5+.5*near[i])}"/>`;
  }
  const ball = (id,colour) => `<radialGradient id="ball-${id}" cx=".36" cy=".32" r=".72"><stop offset=".15" stop-color="${colour}"/><stop offset="1" stop-color="color-mix(in srgb, ${colour} 45%, black)"/></radialGradient>`;
  return `<defs>${ball("a",hot)}${ball("b",cold)}</defs>`+shell(sides[0]+partition+sides[1]);
}
