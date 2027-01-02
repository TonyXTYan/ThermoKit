import { scene, circle, hull, samples, repeat, ink, soft, paper, wall, hot, cold } from "./space.js";
import { solid, smooth, callouts } from "./solid.js";
import { heatSignal, outletDial, throatRadius } from "./plant-response.js";

const floor = -92, deg = Math.PI/180;
const well = "var(--well)";

// Water in a cylinder that lies along x, up to a level, with the surface and some bubbles.
function pool(c, [x0,x1], [y,z], r, level, t, boiling) {
  const half = Math.sqrt(Math.max(0,r*r-level*level)), a0 = Math.atan2(level,half), rim = x => samples(16,f => { const a = a0+Math.PI-2*a0+f*(Math.PI+2*a0); return [x,y+r*Math.cos(a),z+r*Math.sin(a)]; });
  const draw = (pts,fill,opacity,line="none") => `<path d="M${pts.map(p => p.map(x => Math.round(10*x)/10).join(" ")).join("L")}Z" fill="${fill}" fill-opacity="${opacity}" stroke="${line}" stroke-width="1.2"/>`;
  const top = [[x0,y-half,z+level],[x1,y-half,z+level],[x1,y+half,z+level],[x0,y+half,z+level]].map(c.pt);
  const bubbles = boiling ? repeat(16,i => { const f = (i*.37+t*1.5)%1, u = x0+8+((i*.618)%1)*(x1-x0-16), v = (((i*.7549+.3)%1)-.5)*half*1.4, [px,py] = c.pt([u,y+v,z-r*.75+f*(level+r*.75)]); return `<circle cx="${px}" cy="${py}" r="${(1+2.4*f).toFixed(1)}" fill="${paper}" fill-opacity=".5" stroke="${ink}" stroke-width=".9"/>`; }) : "";
  return draw(hull([...rim(x0),...rim(x1)].map(c.pt)),cold,.38)+draw(top,cold,.3,cold)+bubbles;
}
function steam(c, points, t) {
  return points.map(([x,y,z],i) => { const f = (t*1.3+i*.3)%1, [u,v] = c.pt([x,y,z+14*f]); return `<path d="M${u} ${v}q5 -4 0 -8t0 -9" fill="none" stroke="${hot}" stroke-width="2.2" stroke-linecap="round" opacity="${(1-f*.7).toFixed(2)}"/>`; }).join("");
}
const slab = (s,x0,x1,y0,y1) => s.box([x0,y0,floor-7],[x1,y1,floor],{ body:well, tone:soft });
// Arrows of heat, as thick as the heat of that part and as long.
function heatArrows(c, signal, tone, places, way) {
  return places.map(p => { const near = p, far = p.map((v,i) => v+way[i]*signal.length), ends = signal.enters ? [far,near] : [near,far]; return c.line(ends,tone,signal.width)+c.arrow(...ends,tone,6+signal.width*.6); }).join("");
}

// A steam plant on its floor: the boiler over its fire, the turbine with the generator,
// the condenser under it and the pump that takes the water back.
export function steamSpace(f) {
  const {path:p,gas:g,t} = f, [,,h,d] = p.states, active = t===4 ? 4 : f.leg, c = scene(f.camera,[0,0,-10],900,-24);
  c.fit([...[-196,196].flatMap(x => [-58,58].map(y => [x,y,floor-7])),[-130,0,92],[60,0,92]],492,236,255,160);
  const s = solid(c), spin = t*6.5, tone = i => i===0 || i===3 ? cold : hot, tint = i => i===active ? [tone(i),.3] : null, cut = [-62,100];
  const late = 44, early = throatRadius(late,h,d,true);
  const post = (x,y,z) => s.rod([x,y,floor],[x,y,z],4);
  // The boiler, a drum on two cradles over a fire.
  const B = { x:[-182,-80], z:10, r:36 }, drum = s.lathe({ at:[0,0,B.z], axis:0, outer:[[B.x[0],20],[B.x[0]+8,B.r],[B.x[1]-8,B.r],[B.x[1],20]], inner:[[B.x[0]+4,18],[B.x[0]+11,B.r-5],[B.x[1]-11,B.r-5],[B.x[1]-4,18]], cut, tint:tint(1) });
  const input = heatSignal(p,1), fire = [-152,-131,-110].map((x,i) => s.flame({ at:[x,0,floor+8], axis:2, reach:24+input.length*.55, r:9+input.width*.7, t:t+i*.31 })).join("");
  const boiler = `<g class="boiler-drum">${s.box([-170,-24,floor],[-92,24,floor+8],{ body:"var(--edge)" })}${fire}${post(-172,0,-10)}${post(-90,0,-10)}${drum.back}${pool(c,[B.x[0]+12,B.x[1]-12],[0,B.z],B.r-5,2,t,true)}${steam(c,[[-158,0,20],[-131,0,20],[-104,0,20]],t)}${drum.front}</g>`;
  // The turbine and the generator on one shaft.
  const T = [14,104], casing = smooth([[T[0],early+2],[T[0]+10,early+2],[T[1]-8,late],[T[1],late]],5), z = 34;
  const shell = s.lathe({ at:[0,0,z], axis:0, outer:casing.map(([x,r]) => [x,r+6]), inner:casing, cut, tint:tint(2) });
  const rows = repeatRows(T[0]+12,T[1]-10,5,x => early+(late-early)*(x-T[0])/(T[1]-T[0])-2);
  const rotor = s.rotor({ at:[0,0,z], axis:0, angle:spin, body:soft, hub:[[-8,0],[-8,6],[T[0]+4,7],[T[0]+10,12],[T[1]-4,12],[T[1]+2,7],[136,7]], rows });
  const generator = s.turned({ at:[0,0,z], axis:0, outer:[[132,0],[132,24],[138,28],[170,28],[176,24],[176,0]] });
  const turbine = `${post(20,0,z-early)}${s.box([136,-20,floor],[172,20,floor+6],{})}${[-13,13].map(y => s.rod([154,y,floor+6],[154,y,z-22],4.5)).join("")}${shell.back}${rotor}${shell.front}${generator}`;
  // The condenser, a shell with pipes of cold water in it.
  const C = { x:[2,112], z:-54, r:27 }, tank = s.lathe({ at:[0,0,C.z], axis:0, outer:[[C.x[0],C.r],[C.x[1],C.r]], inner:[[C.x[0]+4,C.r-5],[C.x[1]-4,C.r-5]], cut, tint:tint(3) });
  const output = heatSignal(p,3), tubes = [[-9,6],[9,6],[0,-5]].map(([y,dz]) => s.pipe([[C.x[0]+4,y,C.z+dz],[C.x[1]-4,y,C.z+dz]],{ tone:cold, width:8, t:-t, flow:2.4 })).join("");
  const water = (z0,way) => s.pipe(way>0 ? [[112,0,z0],[186,0,z0]] : [[186,0,z0],[112,0,z0]],{ tone:cold, width:6+output.width, t, flow:output.width });
  const condenser = `${s.box([14,-18,floor],[24,18,C.z-20],{})}${s.box([90,-18,floor],[100,18,C.z-20],{})}${tank.back}${pool(c,[C.x[0]+5,C.x[1]-5],[0,C.z],C.r-5,-13,t,false)}${tubes}${tank.front}${water(C.z+10,1)}${water(C.z-12,-1)}${c.arrow([150,0,C.z+10],[190,0,C.z+10],cold,8)}`;
  const duct = s.pipe([[94,0,z-late+2],[94,0,C.z+C.r-3]],{ tone:cold, width:26, t, flow:3.4 });
  // The pump, cut open at the front.
  const P = [-42,0,-66], bowl = s.lathe({ at:P, axis:[.45,1,0], outer:[[-9,20],[9,20]], inner:[[-6,16],[9,16]], tint:tint(0) });
  const pump = `${s.box([-58,-12,floor],[-26,12,-84],{})}${bowl.back}${s.rotor({ at:P, axis:[.45,1,0], angle:-spin, hub:[[-6,6],[8,5],[8,0]], rows:[{ s:0, root:5, tip:14, count:7, chord:8, twist:1.3 }] })}${bowl.front}`;
  const pipes = [
    [[-104,0,90],s.pipe([[-130,0,B.z+B.r-2],[-130,0,90],[T[0]-4,0,90],[T[0]-4,0,z+4]],{ tone:hot, width:11, t, flow:3.4 })],
    [[-10,0,C.z],s.pipe([[C.x[0]+3,0,C.z-12],[-14,0,C.z-12],[-26,0,-66]],{ tone:cold, width:9, t, flow:3 })],
    [[-62,-2,-40],s.pipe([[-44,0,-48],[-44,0,-22],[-62,0,-22],[-62,0,B.z-8],[B.x[1]+2,0,B.z-8]],{ tone:cold, width:9, t, flow:3 })],
  ];
  const parts = [[[-131,0,-20],boiler],[[60,0,z],turbine],[[56,0,C.z],condenser],[[94,1,-6],duct],[P,pump],...pipes];
  const [u,v] = c.pt([120,0,-8]), colour = i => i===active ? tone(i) : ink, quality = g.quality>0 && g.quality<1 ? (100*g.quality).toFixed(1)+"% vapour" : g.phase;
  const arrows = c.line([[178,0,z],[200,0,z]],ink,3)+c.arrow([178,0,z],[204,0,z],ink,8);
  const model = `<g class="steam-plant">${slab(s,-196,196,-58,58)}${c.order(parts)}${arrows}${outletDial(p,u,v)}${s.cover(1,[-184,-30,floor],[-78,30,46])}${s.cover(3,[0,-26,floor],[114,26,-26])}${s.cover(2,[8,-40,-8],[178,40,78])}${s.cover(0,[-62,-20,floor],[-22,20,-42])}</g>`;
  const notes = callouts(c,[{ name:"Boiler", point:[-150,0,46], leg:1, tone:colour(1), row:"top" },{ name:g.T.toFixed(1)+" K", value:Number(g.P.toPrecision(4))+" kPa", point:[-50,0,90], row:"top", lead:false },{ name:"Turbine", point:[58,0,70], leg:2, tone:colour(2), row:"top" },{ name:"Work out", point:[192,0,z], tone:soft, row:"top" },
    { name:"Heat in", point:[-131,20,-70], tone:hot, row:"bottom" },{ name:"Pump", point:[-42,8,-74], leg:0, tone:colour(0), row:"bottom" },{ name:"Condenser", point:[50,10,-70], leg:3, tone:colour(3), row:"bottom" },{ name:"Heat out", point:[168,0,C.z-12], tone:cold, row:"bottom" }],{active});
  return { c, model, notes, labels:[], description:`Steam plant. ${quality}, ${g.T.toFixed(1)} K, ${Number(g.P.toPrecision(4))} kPa. Boiler, turbine with generator, condenser and pump` };
}
const repeatRows = (x0,x1,n,tip) => Array.from({length:n},(_,i) => { const s = x0+(x1-x0)*i/(n-1); return { s, root:11, tip:tip(s), count:12, chord:9, twist:i%2 ? -.55 : .75, still:!!(i%2) }; });

// A refrigerator, or a heat pump: the same loop. The cold space is an insulated box that is
// open at the front, and the coil that warms the room hangs beside it.
export function coldSpace(f) {
  const {path:p,gas:g,t} = f, [a,b] = p.states, active = t===4 ? 4 : f.leg, heating = f.params?.task==="heating", c = scene(f.camera,[0,0,-14],900,-24);
  c.fit([...[-192,192].flatMap(x => [-56,56].map(y => [x,y,floor-7])),[-180,0,66],[150,0,96]],492,236,255,160);
  const s = solid(c), spin = t*6.5, tone = i => i===0 || i===3 ? cold : hot, tint = i => i===active ? [tone(i),.3] : null;
  const wide = 15, narrow = Math.max(7,throatRadius(wide,a,b,false)*.9+1), pipe = (pts,tone,width=10,more={}) => s.pipe(pts,{ tone, width, t, flow:3, ...more });
  const taken = heatSignal(p,3,f.params?.task), given = heatSignal(p,1,f.params?.task);
  const coil = (x0,x1,y,zs,tone,start) => { const pts = []; zs.forEach((z,i) => { const way = i%2===0 ? [x0,x1] : [x1,x0]; pts.push([way[0],y,z],[way[1],y,z]); }); return pipe(start ? [start,...pts] : pts,tone,9,{ corner:9 }); };
  // The box: its back, floor, sides and lid are thick walls.
  const X = [-186,-74], Y = [-34,20], Z = [floor,58], w = 8, side = c.eye[0]>0;
  const inner = (lo,hi) => s.box(lo,hi,{ body:paper, tone:soft });
  const back = s.box([X[0],Y[0],Z[0]],[X[1],Y[0]+w,Z[1]],{ body:wall }), base = s.box([X[0],Y[0]+w,Z[0]],[X[1],Y[1],Z[0]+w],{ body:wall });
  const left = s.box([X[0],Y[0]+w,Z[0]+w],[X[0]+w,Y[1],Z[1]-w],{ body:wall }), right = s.box([X[1]-w,Y[0]+w,Z[0]+w],[X[1],Y[1],Z[1]-w],{ body:wall }), lid = s.box([X[0],Y[0]+w,Z[1]-w],[X[1],Y[1],Z[1]],{ body:wall });
  const chill = `<path d="${s.path([[X[0]+w,Y[0]+w,Z[0]+w],[X[1]-w,Y[0]+w,Z[0]+w],[X[1]-w,Y[0]+w,Z[1]-w],[X[0]+w,Y[0]+w,Z[1]-w]])}" fill="${cold}" fill-opacity="${(heating ? .1 : .24)+(active===3 ? .2 : 0)}"/>`;
  const bottle = (x,y,z,h,r,tone) => s.turned({ at:[x,y,z], axis:2, outer:smooth([[0,r],[h*.55,r],[h*.75,r*.45],[h,r*.4]],4).concat([[h,0]]), tint:[tone,.3], width:1.2 });
  const evaporator = coil(X[1]-w-9,X[0]+w+10,-18,[30,14,-2,-18,-34],cold);
  const food = bottle(-156,4,floor+w,38,8,hot)+bottle(-134,8,floor+w,31,9,cold)+s.turned({ at:[-106,6,floor+w], axis:2, outer:smooth([[0,4],[5,11],[14,12],[20,8],[21,0]],4), tint:[hot,.35], width:1.2 });
  const heatIn = heatArrows(c,taken,cold,[[-158,4,-44],[-104,4,-44]],[0,0,-1]);
  const frontal = c.eye[1]>0 ? [back,chill,base,side ? left : right,evaporator,food,side ? right : left,heatIn,lid] : [food,heatIn,evaporator,chill,base,left,right,lid,back];
  const box = `<g class="cold-space">${frontal.join("")}</g>`;
  // The compressor in its dome, the coil in the warm room and the valve.
  const K = [-4,0,floor], dome = s.lathe({ at:K, axis:2, outer:[...smooth([[4,30],[40,30],[58,20],[64,6]],5)], inner:[...smooth([[8,26],[38,26],[54,17],[60,5]],5)], cut:[-60,70], tint:tint(0) });
  const compressor = `<g class="compressor">${s.turned({ at:K, axis:2, outer:[[0,0],[0,33],[4,33],[4,0]] })}${dome.back}${s.rotor({ at:K, axis:2, angle:spin, body:soft, hub:[[6,7],[46,7],[48,0]], rows:[14,24,34].map((z,i) => ({ s:z, root:7, tip:23-(wide-narrow)*i*.45, count:9, chord:9, twist:i%2 ? -.6 : .8, still:i===1 })) })}${dome.front}</g>`;
  const M = [84,176], fins = Array.from({length:9},(_,i) => s.box([M[0]+6+i*10.4,-10,-46],[M[0]+8+i*10.4,10,58],{ body:wall, tone:soft, width:1 }));
  const condenser = `<g class="warm-coil">${s.box([M[0]-4,-6,floor],[M[0]+2,6,62],{ tint:tint(1) })}${s.box([M[1]-2,-6,floor],[M[1]+4,6,62],{})}${fins.join("")}${coil(M[0],M[1],12,[46,30,14,-2,-18,-34],hot)}</g>`;
  const heatOut = heatArrows(c,given,hot,[[108,0,64],[150,0,64]],[0,0,1]);
  const V = [0,0,78], valve = `<g class="throttle">${s.turned({ at:V, axis:0, outer:[[-20,0],[-20,11],[-16,11],[-3,4],[3,4],[16,11],[20,11],[20,0]], tint:tint(2) })}${s.rod([0,0,82],[0,0,100],2.6)}${s.turned({ at:[0,0,100], axis:2, outer:[[0,0],[0,12],[4,12],[4,0]] })}</g>`;
  const pipes = [
    [[-40,0,-60],pipe([[X[1]-3,-18,-34],[X[1]+14,-18,-34],[X[1]+14,-10,-62],[-30,0,-62]],cold,wide)],
    [[40,0,-20],pipe([[-4,0,-30],[-4,0,-8],[56,0,-8],[56,12,46],[M[0],12,46]],hot,narrow)],
    [[60,14,70],pipe([[M[1],12,-34],[M[1]+14,12,-34],[M[1]+14,12,78],[20,0,78]],hot,9)],
    [[-50,0,78],pipe([[-20,0,78],[-56,0,78],[-56,-18,30],[X[1]-3,-18,30]],cold,9)],
  ];
  const parts = [[[-130,0,-20],box],[[-4,0,-60],compressor],[[130,0,0],condenser],[V,valve],...pipes];
  const [u,v] = c.pt([-62,0,62]), colour = i => i===active ? tone(i) : ink, quality = g.quality>0 && g.quality<1 ? (100*g.quality).toFixed(1)+"% vapour" : g.phase;
  const model = `<g class="cold-loop">${slab(s,-194,196,-56,56)}${c.order(parts)}${heatOut}${outletDial(p,u,v)}${s.cover(3,[X[0],Y[0],Z[0]],[X[1],Y[1],Z[1]])}${s.cover(1,[M[0]-4,-10,floor],[M[1]+6,14,62])}${s.cover(0,[-36,-30,floor],[28,30,-26])}${s.cover(2,[-22,-12,64],[22,12,106])}</g>`;
  const notes = callouts(c,[{ name:"Evaporator", point:[-140,-18,30], leg:3, tone:colour(3), row:"top" },{ name:"Valve", point:[0,0,104], leg:2, tone:colour(2), row:"top" },{ name:"Heat out", point:[129,0,92], tone:hot, row:"top", lead:false },{ name:"Condenser", point:[170,0,58], leg:1, tone:colour(1), row:"top" },
    { name:"Heat in", point:[-158,4,-52], tone:cold, row:"bottom" },{ name:"Compressor", point:[-4,26,floor+18], leg:0, tone:colour(0), row:"bottom" },{ name:g.T.toFixed(1)+" K", value:Number(g.P.toPrecision(4))+" kPa", point:[130,30,floor], row:"bottom", lead:false }],{active});
  return { c, model, notes, labels:[], description:`${heating ? "Heat pump" : "Refrigerator"}. ${quality}, ${g.T.toFixed(1)} K, ${Number(g.P.toPrecision(4))} kPa. Compressor, condenser, valve and evaporator` };
}
