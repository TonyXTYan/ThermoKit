// The camera looks towards the centre of a bounding sphere. Screen y
// points down. The two projections share the same axes and target.
const rad = Math.PI/180;
export const isoPitch = Math.atan(1/Math.SQRT2)/rad;
export const round = x => Math.round(100*x)/100; // much quicker than toFixed
export const ink="var(--ink)";
export const soft="var(--soft)";
export const paper="var(--paper)";
export const wall="var(--trough)";
export const hot="var(--accent)";
export const cold="var(--blue)";
export const repeat = (n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join("");
export const samples = (n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
// A number that keeps its room while it changes: figure spaces, as wide as a digit
// of a font with equal digits, stand where it has none.
export const room = (value, places) => String(value).padStart(places,"\u2007");
export const rpmText = (rpm, places=4) => room(Math.round(rpm),places)+" rpm";
export const label = (x,y,value,colour=ink,size=19,anchor="middle") =>
  `<text x="${x}" y="${y}" fill="${colour}" font-size="${size}" text-anchor="${anchor}">${value}</text>`;
export const stroke = (d,colour,width=2,fill="none",attr="") =>
  `<path d="${d}" fill="${fill}" stroke="${colour}" stroke-width="${width}" ${attr}/>`;
export const add = (p,q) => p.map((x,i)=>x+q[i]);
const dot = (a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export function cameraState(yaw=0,pitch=0,perspective=true,free=false) {
  const angle = n=>Number.isFinite(+n) ? Math.round(+n) : 0;
  return {yaw:angle(yaw)%360, pitch:Math.min(54,Math.max(-124,angle(pitch))),perspective,free};
}
// Straight from the side, in parallel. The Flat view of a machine with solid parts.
export const sideOn = { yaw:0, pitch:0, perspective:false, free:false, flat:true };
// All non-flat views, including the zero-angle pose, use one scene.
// `solid` says that Flat is drawn with the same parts.
export function projectionCamera(depth,camera,solid=false) {
  return depth ? camera ?? cameraState(0,0,false) : solid ? sideOn : undefined;
}
export function basis(camera, azimuth=45) {
  const a=camera.flat ? 0 : (azimuth+camera.yaw)*rad, b=camera.flat ? 0 : (isoPitch+camera.pitch)*rad;
  const c=Math.cos(a), s=Math.sin(a), v=Math.sin(b), u=Math.cos(b);
  return [[c,-s,0],[s*v,c*v,-u],[s*u,c*u,v]];
}

// Project the actual circles, including a tapered bore viewed end-on.
// The silhouette is the convex hull of its two projected rims.
export function hull(points) {
  const cross = (a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
  function half(list) {
    const out=[];
    for (const p of list) {
      while (out.length>1 && cross(out.at(-2),out.at(-1),p)<=0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  }
  points.sort((a,b)=>a[0]-b[0] || a[1]-b[1]);
  return half(points).concat(half(points.reverse()));
}
export function circle(p,axis,r,start=0,end=2*Math.PI) {
  return samples(36,f=>{
    const a=start+(end-start)*f, u=r*Math.cos(a), v=r*Math.sin(a);
    return add(p,axis===0 ? [0,u,v] : axis===1 ? [u,0,v] : [u,v,0]);
  });
}
const path = pts=>"M"+pts.map(([x,y])=>round(x)+" "+round(y)).join("L");

export function scene(camera,centre,distance,azimuth=45) {
  const [right,down,eye]=basis(camera,azimuth);
  function local(p) {
    const q=p.map((x,i)=>x-centre[i]);
    return [dot(right,q),dot(down,q),dot(eye,q)];
  }
  function raw(p) {
    const [x,y,z]=local(p);
    const k=camera.perspective ? distance/(distance-z) : 1;
    return [x*k,y*k];
  }
  let ox=255,oy=156,zoom=1;
  // Fit fixed bounds, never the current moving pose.
  function fit(points, width=476,height=226, cx=255,cy=156) {
    const pts=points.map(raw), x=pts.map(p=>p[0]), y=pts.map(p=>p[1]);
    const l=Math.min(...x),r=Math.max(...x),t=Math.min(...y),b=Math.max(...y);
    // From the side everything stands level, so leave more room for the words above and below.
    zoom=Math.min(width/(r-l),(camera.flat ? .9 : 1)*height/(b-t));
    ox=cx-zoom*(l+r)/2;
    oy=cy-zoom*(t+b)/2;
  }
  const pt=p=>raw(p).map((u,i)=>round((i ? oy : ox)+zoom*u));
  const line=(pts,colour,width,fill,attr)=>stroke(path(pts.map(pt)),colour,width,fill,attr);
  const ring=(p,axis,r,colour=soft,width=1.6,fill,attr)=>line(circle(p,axis,r),colour,width,fill,attr);
  function tube(a,b,axis,r,R=r,tone=soft,fill=wall,opacity=.38) {
    const points=[...circle(a,axis,r),...circle(b,axis,R)].map(pt);
    return stroke(path(hull(points))+"Z",tone,1.7,fill,`fill-opacity="${opacity}"`)+
      ring(a,axis,r,tone,1.2)+ring(b,axis,R,tone,1.2);
  }
  // The same between any two points, for a cylinder that lies at an angle.
  function barrel(a,b,r,tone=soft,fill=wall,opacity=.38,near) {
    const d=b.map((x,i)=>x-a[i]), n=Math.hypot(...d), u=d.map(x=>x/n);
    const v=Math.abs(u[1])<.9 ? [0,1,0] : [1,0,0];
    const e=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]], m=Math.hypot(...e), p=e.map(x=>x/m);
    const q=[u[1]*p[2]-u[2]*p[1],u[2]*p[0]-u[0]*p[2],u[0]*p[1]-u[1]*p[0]];
    const loop=o=>samples(36,f=>o.map((x,i)=>x+r*(Math.cos(2*Math.PI*f)*p[i]+Math.sin(2*Math.PI*f)*q[i])));
    const A=loop(a), B=loop(b), front=dot(eye,u)>0;
    return stroke(path(hull([...A,...B].map(pt)))+"Z",tone,1.7,fill,`fill-opacity="${opacity}"`)+
      line(front ? A : B,tone,1.2,near && opacity===1 ? "none" : undefined,near ? 'opacity="0"' : "")+line(front ? B : A,tone,1.4,near);
  }
  function pin(p,r=4,tone=paper) {
    const [x,y]=pt(p);
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${tone}" stroke="${ink}" stroke-width="1.6"/>`;
  }
  function flow(points,tone,t,width=3) {
    return line(points,tone,width+3,"none",'opacity=".22"')+
      line(points,tone,width,"none",`stroke-dasharray="3 12" stroke-dashoffset="${round(-60*t)}"`);
  }
  // Screen-space arrowheads stay legible when a flow is foreshortened.
  function arrow(from,to,tone,size=8) {
    const [x,y]=pt(from), [u,v]=pt(to);
    const len=Math.hypot(u-x,v-y);
    if (len<3) return "";
    const a=round(Math.atan2(v-y,u-x)/rad);
    return `<path d="M-${size} -${size*.65}L0 0L-${size} ${size*.65}" transform="translate(${u} ${v}) rotate(${a})" fill="none" stroke="${tone}" stroke-width="3"/>`;
  }
  function order(parts) {
    return parts.sort(([p],[q])=>local(p)[2]-local(q)[2]).map(([,svg])=>svg).join("");
  }
  function band(points) {
    const projected=points.map(pt), xs=projected.map(p=>p[0]), ys=projected.map(p=>p[1]);
    const x=round(Math.min(...xs)-7), y=round(Math.min(...ys)-7);
    return `<rect class="stage-band" x="${x}" y="${y}" width="${round(Math.max(...xs)-x+7)}" height="${round(Math.max(...ys)-y+7)}"
      rx="9" fill="currentColor" fill-opacity=".09" stroke="currentColor" stroke-opacity=".45" stroke-width="1.5" pointer-events="none"/>`;
  }
  function unit(i,active,body,tone=hot,bounds) {
    return `<g class="plant-unit${i===active?" active":""}" data-leg="${i}" style="cursor:pointer" color="${i===active?tone:soft}">${i===active && bounds ? band(bounds):""}${body}</g>`;
  }
  // Invert the ray through a screen point on a coordinate plane. Wheel
  // and piston gestures therefore use the displayed perspective geometry.
  function hit(x,y,axis,value) {
    const start=centre.map((n,i)=>n+((x-ox)*right[i]+(y-oy)*down[i])/zoom);
    const ray=eye.map((n,i)=>n-(camera.perspective ? (start[i]-centre[i])/distance : 0));
    if (Math.abs(ray[axis])<.025) return null;
    return start.map((n,i)=>n+ray[i]*(value-start[axis])/ray[axis]);
  }
  // Towards the camera from a point. The rays are parallel unless the view has perspective.
  const toward=p=>camera.perspective ? eye.map((n,i)=>n*distance+centre[i]-p[i]) : eye;
  const depth=p=>local(p)[2];
  return { fit,pt,line,ring,tube,barrel,pin,order,unit,flow,arrow,hit,eye,right,down,toward,depth,zoom:()=>zoom,parallel:!camera.perspective };
}
