import { scene, circle, ink, soft, wall, hot, cold } from "./space.js";
import { solid, smooth, callouts } from "./solid.js";
import { rocketSignals } from "./flow-signals.js";
import { rocketNames } from "./routing.js";

// A staged-combustion engine. Each turbopump stands upright beside the main chamber: its
// preburner on top, the turbine under it, and the pump on the same shaft at the bottom.
const tower = 118, head = -52;
export function rocketSpace(f) {
  const {t,path:p,plot} = f, active = t===4 ? 4 : f.leg, signals = rocketSignals(p), full = p.variant==="full", fraction = Math.round(p.split*100);
  const c = scene(f.camera,[0,0,-110],760,0), {main,plume} = signals, beside = p.variant==="oxidiser" ? 1 : -1; // whose parts have names
  c.fit([...[-1,1].flatMap(k => [[k*182,0,10],[k*182,0,-170],[k*tower,0,26]]),...circle([0,0,-236],2,50),[0,0,-262],[0,-24,34]],384,240,c.right[0]*beside>0 ? 236 : 274,158);
  const s = solid(c), spin = 7*t, cut = [-58,58];
  const tint = (i,tone) => active===i ? [tone,.3] : null, around = [];
  const shell = (at,outer,inner,i,tone,more={}) => s.lathe({ at, axis:2, outer, inner, cut, tint:tint(i,tone), ...more });
  const burns = sign => sign<0 ? p.variant!=="oxidiser" : p.variant!=="fuel";
  for (const sign of [-1,1]) {
    const x = sign*tower, tone = sign<0 ? hot : cold, stream = sign<0 ? signals.fuel : signals.oxygen, burn = burns(sign), out = sign*160, pipe = (pts,width,more={}) => s.pipe(pts,{ tone, width:7+width, t, flow:width, ...more });
    // The pump, its impeller and the shaft up to the turbine.
    const casing = shell([x,0,0],smooth([[-148,17],[-138,27],[-118,27],[-106,13]],5),smooth([[-148,12],[-138,22],[-118,22],[-106,8]],5),0,tone);
    const wheel = s.rotor({ at:[x,0,0], axis:2, angle:spin, body:soft, blade:wall, hub:[[-146,5],[-134,9],[-116,6],[burn ? -42 : -100,5]], rows:[{ s:-130, root:8, tip:20, count:9, chord:15, twist:1.3 },...(burn ? [-76,-62].map((s,i) => ({ s, root:7, tip:20-3*i, count:12, chord:9, twist:i ? -.7 : .7, still:!!i })) : [])] });
    const suction = pipe([[x,0,-178],[x,0,-148]],stream.inlet);
    const pump = `<g class="pump">${suction}${casing.back}${wheel}</g>`;
    // Up the outer side to the top, where a part may cross over.
    const top = burn ? 12 : 4, riser = [[x+sign*24,0,-124],[out,0,-124],[out,0,-60]];
    let feed = stream.cross ? pipe(riser,stream.inlet) : "";
    if (burn) feed += pipe([...(stream.cross ? [] : riser),[out,0,-60],[out,0,top+14],[x+sign*6,0,top+14],[x+sign*6,0,-2]],stream.local);
    if (stream.cross) {
      const deep = sign<0 ? -26 : 22, level = sign<0 ? 30 : 14, to = -x+sign*8;
      around.push([[0,deep,level],`<g class="crossfeed">${pipe([[out,0,-60],[out,deep,-60],[out,deep,level],[to,deep,level],[to,0,level],[to,0,-2]],stream.cross,{ corner:12 })}</g>`]);
    }
    let gas = "", upper = { back:"", front:"" };
    if (burn) {
      const preburner = shell([x,0,0],smooth([[-42,13],[-34,24],[-8,24],[0,16]],5),smooth([[-42,9],[-34,20],[-8,20],[0,11]],5),1,plot==="release" ? cold : tone);
      const turbine = shell([x,0,0],smooth([[-90,26],[-58,21],[-46,13]],5),smooth([[-90,22],[-58,17],[-46,9]],5),2,tone);
      const size = stream.flame, flame = s.flame({ at:[x,0,-5], axis:[0,0,-1], reach:16+26*size, r:7+12*size, t, tone:plot==="release" ? cold : tone });
      gas = c.flow([[x-sign*12,0,-38],[x-sign*12,0,-84]],tone,t,stream.outlet);
      upper = { back:preburner.back+flame+turbine.back, front:turbine.front+preburner.front };
    }
    const from = burn ? [[x-sign*22,0,-82],[x-sign*56,0,-82]] : [[out,0,-60],[out,0,4],[x-sign*56,0,4]];
    const delivery = pipe([...from,[x-sign*56,0,head+20],[sign*13,0,head+20],[sign*13,0,head-2]],stream.outlet,{ corner:13 });
    around.push([[x,0,0],upper.back+pump+gas+casing.front+upper.front],[[out,2,0],feed],[[x/2,1,0],burn ? delivery : `<g class="bypass">${delivery}</g>`]);
  }
  if (!full) around.push([[0,-30,-112],`<g class="pump-drive">${s.pipe([[-tower,0,-100],[-tower,-34,-100],[tower,-34,-100],[tower,0,-100]],{ tone:soft, width:6, flow:0, corner:6, body:wall, fill:0 })}</g>`]);
  // The main chamber and its nozzle.
  const bore = smooth([[-236,48],[-205,39],[-172,23],[-150,11],[-132,19],[-118,25],[-62,25]],5), skin = bore.map(([z,r]) => [z,r+4+(z>-160 ? 2 : 0)]);
  const chamber = shell([0,0,0],skin,bore,3,hot), dome = s.turned({ at:[0,0,0], axis:2, outer:smooth([[-62,31],[-57,31],[-50,24],[-46,0]],4), tint:tint(3,hot), width:1.4 });
  const fire = s.flame({ at:[0,0,-64], axis:[0,0,-1], reach:34+44*main, r:12+12*main, t, tone:hot, tail:.2 });
  const jet = `<g class="rocket-plume">${[[1,.5],[.72,1]].map(([w,o]) => { const wave = 2*Math.sin(t*10*Math.PI), pts = [[-142,7],[-172,16*w],[-205,30*w],[-236,38*w],[-244-26*plume-wave,24*w*plume]]; const q = s.frame(2).q, side = k => pts.map(([z,r]) => [k*r*q[0],k*r*q[1],z]); return `<path d="${s.path([...side(1),[0,0,-250-40*plume-wave],...side(-1).reverse()])}" fill="${hot}" fill-opacity="${o*.8}"/>`; }).join("")}</g>`;
  around.push([[0,0,0],`<g class="main-chamber">${chamber.back}${jet}${fire}${chamber.front}${dome}</g>`]);
  const model = `<g class="plant rocket">${c.order(around)}${s.cover(3,[-34,-34,-240],[34,34,-48])}${[-1,1].map(k => { const x = k*tower, box = (leg,lo,hi,name) => s.cover(leg,[x-26,-26,lo],[x+26,26,hi],name); return box(0,-150,-104)+(burns(k) ? box(2,-90,-46,"turbine")+box(1,-44,2,"preburner") : ""); }).join("")}</g>`;
  const side = beside, names = rocketNames(p.variant), colour = (i,tone=hot) => active===i ? tone : ink, column = c.pt([side*tower,0,0])[0]<255 ? "left" : "right", outer = column==="left" ? -18 : 18;
  const [dx] = [c.pt([side*tower+20,0,-70])[0]-c.pt([side*tower,0,-70])[0]>0 ? outer : -outer];
  const notes = callouts(c,[{ name:"Fuel", value:p.fuel.toFixed(2)+" kg/s", point:[-tower,0,-176], tone:hot, row:"bottom" },{ name:"Nozzle", point:[0,30,-214], row:"bottom" },{ name:names[3], point:[18,0,-100], leg:3, tone:colour(3), row:"bottom" },{ name:"Oxygen", value:p.oxygen.toFixed(2)+" kg/s", point:[tower,0,-176], tone:cold, row:"bottom" },
    { name:"Crossfeed "+fraction+"%", point:[0,full || side<0 ? 22 : -26,full || side<0 ? 14 : 30], tone:soft, row:"top" },
    { name:names[1], point:[side*tower+dx,0,-20], leg:1, tone:colour(1,plot==="release" ? cold : hot), row:column },{ name:names[2], point:[side*tower+dx,0,-74], leg:2, tone:colour(2), row:column },{ name:names[0], point:[side*tower+dx,0,-132], leg:0, tone:colour(0), row:column }],{active});
  return { c, model, notes, labels:[],
    description:`Staged-combustion rocket engine. Fuel ${p.fuel.toFixed(2)} kg/s, oxygen ${p.oxygen.toFixed(2)} kg/s, crossfeed ${fraction}%. ${f.gas.released.toFixed(2)} MW released so far` };
}
