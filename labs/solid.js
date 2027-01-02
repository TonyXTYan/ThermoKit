import { hull, round, ink, soft, paper, wall, hot, samples } from "./space.js";

// Solid parts for the views that turn: walls with a thickness, cut open towards the
// reader, blades, pipes and flames. Each is a few flat faces, with a lit and a shaded
// side and its hidden edges left out. See docs/solid-parts.md.
const turn = 2*Math.PI, rad = Math.PI/180;
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit = a => { const n = Math.hypot(...a); return a.map(x => x/n); };
const sum = (...terms) => [0,1,2].map(i => terms.reduce((s,[k,v]) => s+k*v[i],0));
const axes = [[1,0,0],[0,1,0],[0,0,1]];
const glow = "#fff1d6";

// A smooth outline through some points [[along,radius],…], without overshoot.
export function smooth(points, parts=4) {
  const slope = points.slice(1).map(([x,y],i) => (y-points[i][1])/(x-points[i][0]));
  const at = points.map((_,i) => i===0 ? slope[0] : i===points.length-1 ? slope.at(-1) : slope[i-1]*slope[i]<=0 ? 0 : 2*slope[i-1]*slope[i]/(slope[i-1]+slope[i]));
  return [points[0],...points.slice(1).flatMap(([b,y],i) => { const [a,x] = points[i], h = b-a, flat = Math.abs(slope[i])+Math.abs(at[i])+Math.abs(at[i+1])<1e-9;
    return flat ? [[b,y]] : samples(parts,t => [a+t*h,x*(1+2*t)*(1-t)**2+h*at[i]*t*(1-t)**2+y*t*t*(3-2*t)-h*at[i+1]*t*t*(1-t)]).slice(1); })];
}
// What stays the same while a machine runs is drawn once for each view of it.
const kept = new Map();
function keep(name, draw) {
  let svg = kept.get(name);
  if (svg===undefined) svg = draw(); else kept.delete(name);
  kept.set(name,svg);
  if (kept.size>240) kept.delete(kept.keys().next().value);
  return svg;
}
// A closed curve through points on the page.
const curve = pts => { const mid = pts.map(([x,y],i) => { const [u,v] = pts[(i+1)%pts.length]; return [(x+u)/2,(y+v)/2]; }), w = p => p.map(round).join(" ");
  return "M"+w(mid.at(-1))+pts.map((p,i) => "Q"+w(p)+" "+w(mid[i])).join("")+"Z"; };

// The tone of a face by how much it turns to the light, which comes from the upper left
// behind the reader. Black and white over the colour keep the sides right in both themes.
const tones = [["#fff",.3],["#fff",.13],null,["#000",.13],["#000",.27]];
const toneOf = light => light>.93 ? 0 : light>.66 ? 1 : light>.4 ? 2 : light>.12 ? 3 : 4;
const over = (d,k) => tones[k] ? `<path d="${d}" fill="${tones[k][0]}" fill-opacity="${tones[k][1]}"/>` : "";

export function solid(c) {
  const view = JSON.stringify([[0,0,0],[100,0,0],[0,100,0],[0,0,100]].map(c.pt));
  const light = unit(sum([-.42,c.right],[-.68,c.down],[.72,c.eye]));
  const at = p => c.pt(p).map(x => Math.round(10*x)/10).join(" ");
  const path = (pts,close="Z") => "M"+pts.map(at).join("L")+close;
  const lit = n => Math.max(0,dot(n,light));
  const faces = (p,n) => dot(c.toward(p),n)>0;
  const edge = (d,tone=ink,width=1.5) => d && `<path d="${d}" fill="none" stroke="${tone}" stroke-width="${width}"/>`;

  // The directions round an axis. Angle 0 faces the reader, and 90° is the upper side,
  // or the right where the axis stands upright.
  function frame(axis) {
    const u = Array.isArray(axis) ? unit(axis) : axes[axis];
    const across = sum([1,c.eye],[-dot(c.eye,u),u]), end = Math.hypot(...across)<.02;
    const p = unit(end ? cross(u,Math.abs(u[2])<.9 ? axes[2] : axes[0]) : across);
    let q = cross(u,p);
    const up = -dot(q,c.down), right = dot(q,c.right);
    if (Math.abs(up)>.16 ? up<0 : right<0) q = q.map(x => -x);
    return { u, p, q };
  }

  // A body turned on an axis, from its outline [[along,radius],…]. `inner` is the outline
  // of its bore, and `cut` the angles in degrees between which it is open. What is behind
  // the things inside comes in `back`, and what is before them in `front`.
  // `moving: "along"` is for a body that only changes place. Without perspective its picture
  // is then the same one, moved over the page.
  const lathe = o => {
    if (o.moving==="along" && c.parallel) {
      const { back, front } = keep(view+JSON.stringify({ ...o, at:0 }),() => cut({ ...o, at:[0,0,0] })), [x,y] = c.pt(o.at), [u,v] = c.pt([0,0,0]), move = svg => svg && `<g transform="translate(${round(x-u)} ${round(y-v)})">${svg}</g>`;
      return { back:move(back), front:move(front) };
    }
    return o.moving ? cut(o) : keep(view+JSON.stringify(o),() => cut(o));
  };
  function cut({ at:o, axis, outer, inner, cut:open, body=wall, inside=body, section="var(--edge)", tint, tone=ink, width=1.5, seam=tone, ends=[true,true] }) {
    const { u, p, q } = frame(axis), parts = { back:[], front:[] };
    // A thin part looks round with fewer corners.
    const steps = outer.every(([,r]) => r<12) ? 18 : 36;
    const spot = (s,r,a) => sum([1,o],[s,u],[r*Math.cos(a),p],[r*Math.sin(a),q]);
    // The outline in stretches without a sharp bend. Each has one shape for a tone.
    function stretches(list, kind, sign) {
      const pieces = list.slice(1).map(([b,R],i) => { const [a,r] = list[i], n = Math.hypot(b-a,R-r); return n<1e-6 ? null : { a, r, b, R, n, along:-sign*(R-r)/n, out:sign*(b-a)/n }; }).filter(Boolean), out = [];
      for (const it of pieces) {
        const last = out.at(-1)?.at(-1);
        if (last && last.along*it.along+last.out*it.out>.955) out.at(-1).push(it); else out.push([it]);
      }
      return out.map(pieces => ({ kind, pieces }));
    }
    const walls = stretches(outer,"outer",1);
    if (inner) {
      walls.push(...stretches(inner,"inner",-1));
      for (const [[a,R],[b,r],sign,shown] of [[outer[0],inner[0],1,ends[0]],[outer.at(-1),inner.at(-1),-1,ends[1]]]) if (shown && R-r>.01) walls.push(...stretches(sign>0 ? [[b,r],[a,R]] : [[a,R],[b,r]],"rim",1));
    }
    for (const { kind, pieces } of walls) {
      const fin = kind==="outer" && pieces!==walls[0].pieces && pieces.every(it => Math.abs(it.out)<.3) && !!inner, bore = kind==="inner", middle = bore ? Math.PI : 0;
      const rings = [[pieces[0].a,pieces[0].r,pieces[0]],...pieces.map((it,i) => [it.b,it.R,it,pieces[i+1]])];
      // How far round each ring the surface still faces the reader, from its middle.
      const limits = rings.map(([s,r,one,two=one]) => {
        const to = c.toward(spot(s,0,0)), along = (one.along+two.along)/2, out = (one.out+two.out)/2*(bore ? -1 : 1);
        const A = out*dot(to,p), B = along*dot(to,u);
        const limit = A<1e-9 ? (B>0 ? Math.PI : 0) : Math.acos(Math.max(-1,Math.min(1,-B/A)));
        // The far side of a fin is behind the body that carries it.
        return fin ? Math.min(limit,1.62) : limit;
      });
      const total = pieces.reduce((n,it) => n+it.n,0), along = pieces.reduce((n,it) => n+it.along*it.n,0)/total, out = pieces.reduce((n,it) => n+it.out*it.n,0)/total;
      const gap = open?.map(a => a*rad), spans = !open ? [[-Math.PI,Math.PI]] : bore ? [[gap[1]-Math.PI,gap[0]+Math.PI]] : [[-Math.PI,gap[0]],[gap[1],Math.PI]];
      let svg = "";
      for (const [lo,hi] of spans) {
        const left = k => Math.max(lo,-limits[k]), right = k => Math.min(hi,limits[k]);
        if (!rings.some((_,k) => right(k)-left(k)>1e-3)) continue;
        const clip = (a,b,k) => { const l = Math.min(Math.max(a,left(k)),Math.max(left(k),right(k))), r = Math.max(Math.min(b,right(k)),l); return [l,r]; };
        const arc = (k,a,b) => { const [l,r] = clip(a,b,k), n = Math.max(1,Math.ceil((r-l)/turn*steps)); return samples(n,f => spot(rings[k][0],rings[k][1],middle+l+f*(r-l))); };
        const side = (b,which) => rings.map(([s,r],k) => spot(s,r,middle+clip(b,b,k)[which]));
        const n = rings.length-1, shape = (a,b) => path([...arc(0,a,b),...side(b,1).slice(1,-1),...arc(n,a,b).reverse(),...side(a,0).slice(1,-1).reverse()]);
        const all = shape(lo,hi);
        svg += `<path d="${all}" fill="${bore ? inside : body}"/>`+(tint ? `<path d="${all}" fill="${tint[0]}" fill-opacity="${tint[1]}"/>` : "");
        const tones = samples(steps,f => -Math.PI+f*turn).slice(1).map(a => { const m = middle+a-turn/steps/2; return Math.min(4,toneOf(lit(sum([out*Math.cos(m),p],[out*Math.sin(m),q],[along,u])))+(bore ? 1 : 0)); });
        const widest = [Math.min(...rings.map((_,k) => left(k))),Math.max(...rings.map((_,k) => right(k)))];
        for (let i=0;i<steps;) { const from = i; while (i<steps && tones[i]===tones[from]) i++; const a = -Math.PI+from/steps*turn, b = -Math.PI+i/steps*turn; if (b>widest[0] && a<widest[1]) svg += over(shape(Math.max(a,lo),Math.min(b,hi)),tones[from]); }
        const line = (d,colour,w) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${round(w)}" stroke-linecap="round" stroke-linejoin="round"/>`;
        const closed = widest[1]-widest[0]>turn-1e-3, w = bore ? width*.7 : width;
        if (!closed && out) svg += line(path(side(lo,0),"")+path(side(hi,1),""),tone,w);
        svg += line([0,n].filter(k => rings[k][1]>.01 && (ends[k ? 1 : 0] || rings[k][0]!==(k ? outer.at(-1) : outer[0])[0]) && right(k)-left(k)>1e-3).map(k => path(arc(k,lo,hi),"")).join("") || "M0 0",seam,w);
      }
      if (svg) parts[bore ? "back" : "front"].push([(rings[0][0]+rings.at(-1)[0])/2*dot(c.eye,u)+(kind==="rim" ? .5 : 0),svg]);
    }
    if (open && inner) for (const [a,sign] of [[open[0]*rad,1],[open[1]*rad,-1]]) {
      const n = sum([-sign*Math.sin(a),p],[sign*Math.cos(a),q]), [s,r] = outer[0];
      if (!faces(spot(s,r,a),n)) continue;
      const d = path([...outer.map(([s,r]) => spot(s,r,a)),...[...inner].reverse().map(([s,r]) => spot(s,r,a))]);
      parts[Math.cos(a)>0 ? "front" : "back"].push([1e6,`<path d="${d}" fill="${section}" stroke="${tone}" stroke-width="${width}" stroke-linejoin="round"/>`]);
    }
    const join = list => list.sort((a,b) => a[0]-b[0]).map(x => x[1]).join("");
    return { back:join(parts.back), front:join(parts.front), spot, u, p, q };
  }
  // A solid of the same kind without a bore, in one piece.
  const turned = o => { const { back, front } = lathe(o); return back+front; };
  const rod = (a,b,r,o={}) => { const d = b.map((x,i) => x-a[i]), n = Math.hypot(...d); return turned({ at:a, axis:d, outer:[[0,0],[0,r],[n,r],[n,0]], ...o }); };

  // Rows of blades on a hub. `rows` are { s, root, tip, count, chord, twist }.
  // What lies behind the hub is drawn before it.
  function rotor({ at:o, axis, rows, hub, angle=0, blade=wall, body=wall, tone=ink }) {
    const { u, p, q } = frame(axis), list = [], facing = dot(c.eye,u);
    // The blades keep their own angle when the camera turns.
    const fixed = Math.atan2(dot(q,reference(u)),dot(p,reference(u))), way = dot(cross(p,q),u)>0 ? 1 : -1;
    for (const { s, root, tip, count=12, chord=7, twist=.5, still=false, tint } of rows) for (let i=0;i<count;i++) {
      const a = fixed+way*((still ? 0 : angle)+(i/count+(s*.013)%1)*turn), lean = twist*way;
      const spot = (x,r,b) => sum([1,o],[s+x,u],[r*Math.cos(b),p],[r*Math.sin(b),q]);
      const half = chord/2, k = r => lean*chord*.5/Math.max(r,1e-6);
      const pts = [spot(-half,root,a-k(root)*.5),spot(half,root,a+k(root)*.5),spot(half*.7,tip,a+k(tip)*.9),spot(-half*.7,tip,a-k(tip)*.9)];
      const n = unit(cross(sum([1,pts[1]],[-1,pts[0]]),sum([1,pts[3]],[-1,pts[0]]))), face = dot(n,c.eye)>0 ? n : n.map(x => -x);
      const d = path(pts);
      list.push([Math.cos(a)*(root+tip)/2*Math.hypot(...sum([1,c.eye],[-facing,u]))+s*facing,`<path d="${d}" fill="${blade}" stroke="${tone}" stroke-width=".9"/>${over(d,toneOf(lit(face)))}${tint?.[1] ? `<path d="${d}" fill="${tint[0]}" fill-opacity="${round(tint[1])}"/>` : ""}`]);
    }
    // The hub is cut at each row, so that a row further along can hide it.
    if (hub) hub.slice(1).forEach(([s,r],i) => { const [a,R] = hub[i]; list.push([(a+s)/2*facing,turned({ at:o, axis, outer:[...(i ? [] : [[a,0]]),[a,R],[s,r],...(i===hub.length-2 ? [[s,0]] : [])], body, tone, width:1.1 })]); });
    return list.sort((a,b) => a[0]-b[0]).map(x => x[1]).join("");
  }
  const reference = u => Math.abs(u[2])<.9 ? axes[2] : axes[0];

  // A pipe along some points, with its corners rounded and what flows in it.
  function rounded(given, r=12) {
    const points = given.filter((p,i) => !i || p.some((x,k) => x!==given[i-1][k])), out = [points[0]];
    for (let i=1;i<points.length-1;i++) {
      const [a,b,d] = points.slice(i-1,i+2), toA = sum([1,a],[-1,b]), toD = sum([1,d],[-1,b]), la = Math.hypot(...toA), ld = Math.hypot(...toD), k = Math.min(r,la/2,ld/2);
      const p = sum([1,b],[k/la,toA]), q = sum([1,b],[k/ld,toD]);
      for (let j=0;j<=5;j++) { const f = j/5; out.push(sum([(1-f)**2,p],[2*f*(1-f),b],[f*f,q])); }
    }
    return [...out,points.at(-1)];
  }
  function pipe(points, { tone, width=10, t=0, flow=3, corner=14, body=paper, fill=.3 }={}) {
    const k = c.zoom(), w = width*k, d = keep(view+JSON.stringify([points,corner]),() => path(rounded(points,corner),""));
    const draw = (stroke,width,more="") => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${round(width)}" ${more}/>`;
    return `<g class="solid-pipe">${draw(ink,w)}${draw(body,w-2.8)}${draw(tone,w-2.8,`opacity="${fill}"`)}${flow ? draw(tone,flow,`stroke-dasharray="3 12" stroke-dashoffset="${round(-60*t)}"`) : ""}</g>`;
  }
  // A flame or a jet on an axis: tongues that wave with time, the core brighter.
  // `reach` is its length, `r` its greatest radius, and `tail` how wide it ends.
  function flame({ at:o, axis, reach, r, t=0, tone=hot, tail=0, peak=.3, name="plant-flame", core=true }) {
    const u = Array.isArray(axis) ? unit(axis) : axes[axis], { q } = frame(axis);
    const shape = (long,wide,phase) => {
      const half = side => samples(11,f => {
        const body = f<peak ? Math.sin(f/peak*Math.PI/2)**.8 : tail+(1-tail)*Math.cos((f-peak)/(1-peak)*Math.PI/2);
        const wave = f>peak ? .2*(f-peak)*Math.sin(8*f-14*Math.PI*t+phase+2*side) : 0;
        return sum([1,o],[f*long*reach,u],[side*r*wide*(body+wave)+r*.5*wave,q]);
      });
      return curve([...half(1),...half(-1).reverse().slice(1)].map(c.pt));
    };
    return `<g class="${name}"><path d="${shape(1,1,0)}" fill="${tone}" fill-opacity=".55"/><path d="${shape(.8,.72,1)}" fill="${tone}"/>${core ? `<path d="${shape(.52,.4,2)}" fill="${glow}"/>` : ""}</g>`;
  }
  // A box between two corners, with the three faces that show.
  function box(a,b,{ body=wall, tone=ink, width=1.4, open=[] }={}) {
    const out = [];
    for (let i=0;i<3;i++) for (const side of [a,b]) {
      const n = [0,0,0]; n[i] = side===b ? 1 : -1;
      const name = "xyz"[i]+(side===b ? "+" : "-"), mid = a.map((v,k) => k===i ? side[k] : (v+b[k])/2);
      if (open.includes(name) || !faces(mid,n)) continue;
      const [j,k] = [0,1,2].filter(x => x!==i), pts = [[a,a],[b,a],[b,b],[a,b]].map(([p,q]) => { const v = [0,0,0]; v[i] = side[i]; v[j] = p[j]; v[k] = q[k]; return v; });
      const d = path(pts);
      out.push(`<path d="${d}" fill="${body}" stroke="${tone}" stroke-width="${width}" stroke-linejoin="round"/>${over(d,toneOf(lit(n)))}`);
    }
    return out.join("");
  }
  // A flat shape with a thickness: its outline, and how far the other face is from it.
  function plate(outline, by, { body=wall, tone=ink, width=1.4 }={}) {
    const n = unit(by), far = outline.map(p => sum([1,p],[1,by])), front = faces(far[0],n), [near,back] = front ? [far,outline] : [outline,far], out = front ? n : n.map(x => -x);
    let area = 0;
    outline.forEach((p,i) => { area += dot(n,cross(p,outline[(i+1)%outline.length])); });
    const sides = outline.map((p,i) => { const e = sum([1,outline[(i+1)%outline.length]],[-1,p]), m = cross(e,n).map(x => x*Math.sign(area)), long = Math.hypot(...m); if (long<1e-6 || !faces(p,m)) return ""; const j = (i+1)%outline.length, d = path([near[i],near[j],back[j],back[i]]); return `<path d="${d}" fill="${body}" stroke="${tone}" stroke-width="${width}" stroke-linejoin="round"/>${over(d,Math.min(4,toneOf(lit(unit(m)))+1))}`; }).join("");
    const d = path(near);
    return `${sides}<path d="${d}" fill="${body}" stroke="${tone}" stroke-width="${width}" stroke-linejoin="round"/>${over(d,toneOf(lit(out)))}`;
  }
  // A part that can be pressed to go to its stage of the process.
  const pick = (leg, body) => `<g class="plant-unit" data-leg="${leg}" style="cursor:pointer">${body}</g>`;
  // The same for a stretch of a long body, which shows nothing itself.
  const reach = (leg, axis, ...ends) => pick(leg,`<path d="M${hull(ends.flatMap(([s,r]) => samples(16,f => { const { u, p, q } = frame(axis), a = f*turn; return c.pt(sum([s,u],[r*Math.cos(a),p],[r*Math.sin(a),q])); }))).map(p => p.map(Math.round).join(" ")).join("L")}Z" fill="transparent"/>`);
  // The same over a whole part, between two corners. Put it over the picture, so that a
  // gap between two pieces of the part can be pressed too.
  const cover = (leg, a, b, name="") => `<g class="plant-unit ${name}" data-leg="${leg}" style="cursor:pointer"><path d="M${hull([0,1,2,3,4,5,6,7].map(i => c.pt([0,1,2].map(k => (i>>k&1 ? b : a)[k])))).map(p => p.map(Math.round).join(" ")).join("L")}Z" fill="transparent"/></g>`;
  return { plate, pick, cover, reach, lathe, turned, rod, rotor, pipe, flame, box, path, frame, rounded };
}

// Names beside the picture, each with a line to its part. They keep to the two rows
// over and under it and the two columns beside it, in the order of their parts, so that
// no line crosses another, and make room for each other.
const wide = (text,size) => .55*size*String(text).length;
export function callouts(c, items, { active, left=8, right=502, size=18, rows={ top:20, bottom:303 } }={}) {
  const word = (x,y,text,tone,size,anchor) => `<text x="${round(x)}" y="${round(y)}" fill="${tone}" font-size="${size}" text-anchor="${anchor}">${text}</text>`;
  const line = (x,y,u,v,on,tone) => `<g class="note" pointer-events="none"><path d="M${round(x)} ${round(y)}L${u} ${v}" fill="none" stroke="${on ? tone : soft}" stroke-width="1.3" stroke-dasharray="3 4"/><circle cx="${u}" cy="${v}" r="2.6" fill="${paper}" stroke="${ink}" stroke-width="1.3"/></g>`;
  const wrap = (leg,tone,on,body,box) => leg===undefined ? body : `<g class="plant-unit${on ? " active" : ""}" data-leg="${leg}" style="cursor:pointer" color="${tone}">${body}<rect x="${round(box[0])}" y="${round(box[1])}" width="${round(box[2])}" height="${box[3]}" fill="transparent"/></g>`;
  const columns = ["left","right"].map(row => {
    const list = items.filter(it => it.row===row).map(it => { const [x,y] = c.pt(it.point); return { ...it, x, y, w:wide(it.name,size) }; }).sort((a,b) => a.y-b.y);
    let edge = 46;
    for (const it of list) { it.at = Math.max(edge,it.y); edge = it.at+24; }
    edge = 262;
    for (const it of [...list].reverse()) { it.at = Math.min(edge,it.at); edge = it.at-24; }
    const near = row==="left", x = near ? left : right;
    return list.map(({ name, tone=ink, leg, at, x:u, y:v, w }) => { const on = leg!==undefined && leg===active; return wrap(leg,tone,on,line(near ? x+w+6 : x-w-6,at-5,u,v,on,tone)+`<g font-weight="${on ? 650 : 400}">${word(x,at,name,tone,size,near ? "start" : "end")}</g>`,[near ? x-4 : x-w-4,at-18,w+8,24]); }).join("");
  }).join("");
  return ["top","bottom"].map(row => {
    const list = items.filter(it => it.row===row).map(it => { const [x,y] = c.pt(it.point); return { ...it, x, y, w:Math.max(wide(it.name,size),it.value ? wide(it.value,size-1) : 0) }; }).sort((a,b) => a.x-b.x);
    const arrange = () => {
    const space = Math.max(6,Math.min(16,(right-left-list.reduce((s,it) => s+it.w,0))/Math.max(1,list.length-1)));
    let edge = left;
    for (const it of list) { it.at = Math.max(edge+it.w/2,it.x); edge = it.at+it.w/2+space; }
    edge = right;
    for (const it of [...list].reverse()) { it.at = Math.min(edge-it.w/2,it.at); edge = it.at-it.w/2-space; }
    };
    // Two lines that would cross change places.
    const from = rows[row], crosses = (p,q) => { const side = (a,b,c) => Math.sign((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])), [a,b,d,e] = [[p.at,from],[p.x,p.y],[q.at,from],[q.x,q.y]]; return side(a,b,d)!==side(a,b,e) && side(d,e,a)!==side(d,e,b); };
    arrange();
    for (let n=0;n<list.length**2;n++) {
      const i = list.findIndex((it,k) => k && it.lead!==false && list[k-1].lead!==false && crosses(list[k-1],it));
      if (i<0) break;
      [list[i-1],list[i]] = [list[i],list[i-1]];
      arrange();
    }
    const y = rows[row], down = row==="top" ? 1 : -1;
    return list.map(({ name, value, tone=ink, leg, at, x, y:v, lead=true }) => {
      const on = leg!==undefined && leg===active, two = value!==undefined, first = two && row==="bottom" ? y-19 : y, from = row==="top" ? y+(two ? 26 : 7) : first-17;
      const words = `<g font-weight="${on ? 650 : 400}">${word(at,first,name,tone,size,"middle")}${two ? word(at,first+19,value,tone,size-1,"middle") : ""}</g>`, half = wide(name,size)/2+5;
      const to = lead && (v-from)*down>6 ? line(at,from,x,v,on,tone) : "";
      return wrap(leg,tone,on,to+words,[at-half,first-18,2*half,two ? 44 : 25]);
    }).join("");
  }).join("")+columns;
}
