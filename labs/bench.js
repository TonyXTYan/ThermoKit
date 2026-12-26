import { axes } from "./orbit.js";
import { iso } from "./iso.js";

const fmt = n => Number(n.toFixed(2));
const line = (d,colour) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="2"/>`;

// Yaw the whole bench within the common isometric camera so the two
// parallel bores, on opposite ends of the shaft, do not hide each other.
// The front view offsets the rear crank plane to separate the two rods.
const yaw = -68*Math.PI/180;
const along = iso(Math.cos(yaw),Math.sin(yaw),0);
const shaft = iso(-Math.sin(yaw),Math.cos(yaw),0);
export function stirlingBench(depth, ox, oy, camera) {
  const [[dx,dy],[bx,by]] = camera ? axes(camera) : depth ? [along, shaft] : [[1,0],[0,.9]];
  const point = (x,y,z=0) => [fmt(ox+dx*x+bx*y),fmt(oy+dy*x+by*y-z)];
  const p = (...xyz) => point(...xyz).join(" ");
  const plane = (x,y,z=0) => `matrix(${dx} ${dy} 0 1 ${p(x,y,z)})`;
  const end = (x,y,radius,colour,bg="none") => bx ?
    `<circle transform="matrix(${bx} ${by} 0 1 ${p(x,y)})" r="${radius}" fill="${bg}" stroke="${colour}" stroke-width="2"/>` :
    line(`M${p(x,y,radius)}v${2*radius}`,colour);
  // Offset of the two tangent generators in the local axial plane.
  const k = depth ? by-dy*bx/dx : 0, scale = Math.hypot(1,k);
  function shell(x0,x1,y,radius,bg,colour,opacity=1,air=false) {
    const h = radius*scale, u = depth ? radius*bx*k/(dx*scale) : 0;
    const a = x0-u, b = x1-u, w = x1-x0;
    const d = `M${a} -${h}h${w}L${b+2*u} ${h}h-${w}Z`;
    // The local y coordinate of an air rectangle is the piston travel.
    // Project its ends onto the two chords joining the tangent points.
    const volume = air
      ? `<rect class="air" transform="matrix(${u/h} 1 1 0 ${x0} 0)" x="-${h}" width="${2*h}" height="${w}" fill="${bg}" opacity="${opacity}"/>`
      : `<path d="${d}" fill="${bg}" opacity="${opacity}"/>`;
    return `<g transform="${plane(0,y)}">${volume}
      ${line(`M${a} -${h}h${w}M${a+2*u} ${h}h${w}`,colour)}
    </g>${end(x0,y,radius,colour)}${end(x1,y,radius,colour)}`;
  }
  return {point,p,plane,end,shell,depth,radialScale:scale,along:[dx,dy],shaft:[bx,by], camera};
}
