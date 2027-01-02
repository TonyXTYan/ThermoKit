import { scene, circle, ink, soft, paper, wall, hot, cold, round } from "./space.js";
import { solid, smooth, callouts } from "./solid.js";
import { vanes, airflow } from "../js/turbine-run.js";
import { jetReadings, tracer, glowOf } from "./ramjet.js";
import { forces } from "./ramjet-flight.js";
import { burnerSignals, throatRadius } from "./plant-response.js";
import { jetSignals } from "./flow-signals.js";

// The ramjet cut open along its side. Distances are along x, from the lip of the inlet.
const open = [-52,112];
export function ramjetSpace(f) {
  const {path:p,gas:g,t,leg,plot,going:it} = f, active = t===4 ? 4 : leg;
  const c = scene(f.camera,[150,0,0],760,-24), heated = p.heat>0, tone = heated ? hot : cold;
  const mach = p.states[4].mach, throat = mach>1, lip = throat ? 27+6*Math.min(3,mach-1) : 27;
  c.fit([[-62,0,0],...[0,120,235].flatMap(x => circle([x,0,0],0,62)),...circle([330,0,0],0,44),[408,0,0],...(it ? [[60,0,-95],[250,0,-95]] : [])],486,214,255,136);
  const s = solid(c), jet = jetSignals(p);
  const bore = smooth([[0,33],[40,37],[100,50],[222,50],[262,40],[285,throat ? 22 : 27],...(throat ? [[330,lip]] : [[300,27]])],5);
  const skin = bore.map(([x,r],i) => [x,r+(x<40 ? 1.5+5.5*x/40 : x>262 ? 7-4*(x-262)/(bore.at(-1)[0]-262) : 7)]);
  const shell = { ...s.lathe({ at:[0,0,0], axis:0, outer:skin, inner:bore, cut:open }) };
  const zone = ["","",""], spike = s.turned({ at:[0,0,0], axis:0, outer:smooth([[-34,0],[14,18],[44,20],[98,4],[104,0]],5), tint:active<2 ? [cold,.25] : null });
  const q = s.frame(0).q, at = (x,r) => [x,q[1]*r,q[2]*r];
  const end = bore.at(-1)[0], exit = [end,.5*(throat ? lip : 27)];
  const stream = side => {
    const into = [[-60,24],[0,26.5],[40,29],[98,33],[150,33]].map(([x,r]) => at(x,side*r));
    const out = [[150,33],[222,33],[262,26],[285,throat ? 13 : 16],exit,[end+40+jet.reach,exit[1]]].map(([x,r]) => at(x,side*r));
    return c.flow(into,cold,t,jet.intake)+c.arrow(into[0],into[1],cold,7)+c.flow(out,tone,t,jet.exhaust)+c.arrow(out.at(-2),out.at(-1),tone,8);
  };
  const ring = (x,r) => s.lathe({ at:[x,0,0], axis:0, outer:[[0,r],[9,r+5]], inner:[[0,r-.01],[9,r+1.5]], width:1.2 });
  const gutters = [ring(128,17),ring(128,34)];
  const flame = heated ? s.flame({ at:[133,0,0], axis:0, reach:55+75*p.heat/1200, r:20+14*p.heat/1200, t, tail:.2 }) : "";
  const plume = heated ? s.flame({ at:[end-2,0,0], axis:0, reach:34+jet.reach*1.1, r:exit[1]*1.5, t, peak:.06, tail:.25, name:"jet-plume", core:false }) : "";
  // The air that the charts follow, on its way past the spike and through the nozzle.
  const parcel = tracer(t,p,[-50,0,112,226,end],throat ? 285 : end,[[-60,24],[0,26.5],[40,29],[98,33],[222,33],[262,26],[285,throat ? 13 : 16],exit],(x,y) => c.pt(at(x,-y)));
  // An engine in flight: a booster under it, two plates that brake, and a wall that glows.
  let below = "", over = "", hole = "";
  if (it) {
    const glow = Math.round(8*glowOf(it))/8, low = -82, out = it.braking;
    const pod = s.turned({ at:[0,0,low], axis:0, outer:smooth([[60,0],[78,10],[96,13],[222,13],[227,8],[238,13],[238,0]],3) });
    below = `<g class="booster">${[110,204].map(x => c.line([[x,0,low+12],[x,0,-54]],soft,4)).join("")}${it.boosting ? s.flame({ at:[238,0,low], axis:0, reach:96, r:13, t, peak:.12, tail:.1, name:"booster-flame" }) : ""}${pod}</g>`;
    const plate = side => { const far = out ? 24 : 34, high = out ? 77 : 47; return c.line([[230,-18,side*57],[230,18,side*57],[230+far,18,side*high],[230+far,-18,side*high],[230,-18,side*57]],out ? cold : ink,1.5,wall); };
    over = `<g class="air-brake">${plate(1)}${plate(-1)}</g>`;
    if (glow) {
      const band = s.lathe({ at:[0,0,0], axis:0, outer:[[112,57.4],[224,57.4]], inner:[[112,49.6],[224,49.6]], cut:open, tint:[hot,.7*glow], width:1 });
      shell.back += band.back;
      over = band.front+over;
    }
    if (it.burnt) { const back = s.frame(0).p.map(v => -49*v); hole = `<g class="burnt-liner">${c.line([[152,-8],[163,6],[174,-3],[186,9],[198,-6],[190,-19],[174,-13],[160,-20],[152,-8]].map(([x,z]) => [x+back[0],back[1],back[2]+z]),hot,2.4,"var(--well)")}</g>`; }
  }
  const model = `<g class="plant ramjet">${below}${shell.back}${hole}${stream(-1)}${gutters.map(r => r.back).join("")}${spike}${flame}${gutters.map(r => r.front).join("")}${plume}${stream(1)}${shell.front}${over}${s.reach(0,0,[-60,30],[0,34])}${s.reach(1,0,[0,38],[112,56])}${s.reach(2,0,[112,57],[226,57])}${s.reach(3,0,[226,57],[285,34],[end,lip+4])}${it ? "" : parcel}</g>${it ? forces(it) : jetReadings(p,g,plot)}`;
  const names = [["Flight",[-50,0,0],cold],["Diffuser",at(60,42),cold],["Burner",at(165,52),tone],["Nozzle",at(285,throat ? 24 : 29),tone]];
  const notes = callouts(c,names.map(([name,point,tone],i) => ({ name, point, tone:active===i ? tone : ink, leg:i, row:"top" })),{active});
  return { c, model, notes, labels:[], description:`${g.T.toFixed(1)} K, ${Number(g.P.toPrecision(4))} kPa, ${g.speed.toFixed(1)} m/s` };
}

// One can of a gas turbine's burner: the casing, the liner with its holes, and the flame.
export function burnerSpace(f) {
  const {path:p,t} = f, c = scene(f.camera,[150,0,0],760,-24), jet = burnerSignals(p), fuel = p.burn.fuel==="hydrogen" ? cold : hot;
  c.fit([[-50,0,0],...[0,150].flatMap(x => circle([x,0,0],0,64)),...circle([318,0,0],0,40),[372,0,0]],480,206,255,150);
  const s = solid(c), q = s.frame(0).q, at = (x,r) => [x,q[1]*r,q[2]*r];
  const casing = smooth([[0,30],[24,31],[62,56],[196,56],[250,34],[318,33]],5), liner = smooth([[44,13],[72,36],[190,36],[244,29],[262,29]],5);
  const shell = s.lathe({ at:[0,0,0], axis:0, outer:casing.map(([x,r]) => [x,r+6]), inner:casing, cut:[-52,112] });
  const inner = s.lathe({ at:[0,0,0], axis:0, outer:liner.map(([x,r]) => [x,r+3]), inner:liner, cut:[-44,104], section:soft });
  // The holes of the liner, through which the rest of the air joins.
  const holes = [[88,5],[138,7],[178,7]].flatMap(([x,r]) => [150,180,210].map(a => { const v = a*Math.PI/180, n = [0,1,2].map(i => Math.cos(v)*s.frame(0).p[i]+Math.sin(v)*q[i]), o = n.map((y,i) => y*36+(i ? 0 : x)); return c.line(circleAt(o,n,r),ink,1,"var(--well)"); })).join("");
  const nozzle = s.turned({ at:[0,0,0], axis:0, outer:[[14,0],[14,8],[40,8],[52,12],[60,7],[60,0]] });
  const swirl = s.rotor({ at:[56,0,0], axis:0, angle:0, rows:[{ s:0, root:10, tip:19, count:10, chord:9, twist:1.1, still:true }] });
  const stream = (pts,tone,width) => c.flow(pts,tone,t,width);
  const air = side => stream([[-44,18],[0,18],[24,20],[62,48],[150,49],[186,48]].map(([x,r]) => at(x,side*r)),cold,jet.intake)+c.arrow(at(-44,side*18),at(-14,side*18),cold)
    +[88,138,178].map((x,i) => stream([at(x-9,side*48),at(x,side*40),at(x+10,side*(i ? 14 : 24))],cold,jet.intake*.7)+c.arrow(at(x,side*36),at(x+10,side*(i ? 14 : 24)),cold,6)).join("");
  const outlet = side => stream([[206,15],[262,15],[368,15]].map(([x,r]) => at(x,side*r)),hot,jet.exhaust)+c.arrow(at(330,side*15),at(368,side*15),hot);
  const flame = s.flame({ at:[62,0,0], axis:0, reach:60+110*jet.flame, r:14+18*jet.flame, t, tone:fuel, tail:.15 });
  const line = s.pipe([[-46,0,0],[16,0,0]],{ tone:fuel, width:7+jet.fuelWidth*.5, t, flow:jet.fuelWidth });
  const model = `<g class="burner-core">${(shell.back+air(-1)+inner.back+holes+line+nozzle+swirl+flame+outlet(-1)+outlet(1)+inner.front+air(1)+shell.front).replaceAll('stroke-dasharray="3 12"','class="stream" stroke-dasharray="3 12"')}</g>`;
  const notes = callouts(c,[{ name:"Inlet", value:Math.round(p.states[1].T)+" K", point:at(4,30), tone:cold, row:"top" },{ name:"Constant pressure", point:at(150,62), tone:soft, row:"top" },{ name:"Outlet", value:Math.round(p.states[2].T)+" K", point:at(300,38), tone:hot, row:"top" },
    { name:p.burn.symbol+" fuel", value:(p.burn.fuelMass*1000).toFixed(1)+" g", point:[-20,0,0], tone:fuel, row:"bottom" },{ name:"Air supplied", value:p.burn.excess.toFixed(2)+" × required", point:at(120,-50), tone:ink, row:"bottom" },{ name:"Heat released", value:p.heat.toFixed(1)+" kJ", point:at(210,0), tone:hot, row:"bottom", lead:false }]);
  return { c, model, notes, labels:[], description:`Burner. ${p.burn.symbol}, ${(p.burn.fuelMass*1000).toFixed(1)} g for each kilogram of air. Inlet ${Math.round(p.states[1].T)} K, outlet ${Math.round(p.states[2].T)} K` };
}
function circleAt(o,n,r) {
  const v = Math.abs(n[0])<.9 ? [1,0,0] : [0,1,0], a = [n[1]*v[2]-n[2]*v[1],n[2]*v[0]-n[0]*v[2],n[0]*v[1]-n[1]*v[0]], b = [n[1]*a[2]-n[2]*a[1],n[2]*a[0]-n[0]*a[2],n[0]*a[1]-n[1]*a[0]];
  return Array.from({length:17},(_,i) => { const w = i*Math.PI/8; return o.map((x,k) => x+r*(Math.cos(w)*a[k]+Math.sin(w)*b[k])); });
}

// A gas turbine in one line: the compressor, burners round the shaft, the turbine and the
// shaft to the load. Its casing is cut open along its side.
// What a gas turbine that runs by itself shows: its flame, its flows and its hot blades.
function turning(it) {
  const flame = Math.min(1,it.now.feed/it.it.feed), flow = Math.min(1.4,Math.abs(it.flow)/airflow), moving = flow>.01;
  return { flame, fuelWidth:flame ? 1.5+3*flame : 0, intake:moving ? 1.5+3.5*flow : 0, exhaust:moving ? 1.5+3.5*flow : 0, load:Math.min(1,it.now.load/it.it.net),
    vanes:it.it.open ? 1 : vanes(it.it,Math.max(.05,it.n)), glow:Math.round(10*Math.max(0,Math.min(1,(it.blades-850)/Math.max(200,it.params.blades-850))))/10 };
}
export function turbineSpace(f) {
  const {path:p,gas:g,t,leg,going:it} = f, [a,b,h,d] = it ? it.reach : p.states, active = t===4 ? 4 : leg, c = scene(f.camera,[10,0,0],820,-24), jet = it ? turning(it) : burnerSignals(p), fuel = p.burn.fuel==="hydrogen" ? cold : hot;
  c.fit([...circle([-190,0,0],0,66),...circle([150,0,0],0,70),[276,0,0],[-236,0,0],[196,0,96]],488,216,255,162);
  const s = solid(c), { q, p:near } = s.frame(0), at = (x,r) => [x,q[1]*r,q[2]*r], spin = it ? 5*it.angle : t*6.5;
  const hub = 17, small = throatRadius(56,a,b), late = throatRadius(58,h,d); // the passage follows the volume of the gas
  const tone = i => i===active ? [i===0 || i===3 ? cold : hot,.3] : null, cut = [-50,112];
  const part = (profile,i,o={}) => s.lathe({ at:[0,0,0], axis:0, outer:profile.map(([x,r]) => [x,r+6]), inner:profile, cut, tint:tone(i), ends:[i===0,i===3], ...o });
  const compressor = part(smooth([[-190,58],[-176,56],[-66,small+2],[-52,small+2]],5),0), burner = part(smooth([[-52,small+2],[-30,56],[40,56],[56,late+2]],5),1), turbine = part(smooth([[56,late+2],[126,60],[142,60]],5),2);
  const tail = part(smooth([[142,60],[172,56],[196,52]],4),3);
  const row = (list,from,to,tip,still,more) => list.map(x => ({ s:x, root:hub, tip:tip[0]+(tip[1]-tip[0])*(x-from)/(to-from)-2, count:still ? 11 : 13, chord:still ? 6 : 8, twist:still ? -.5 : .75, still, ...more }));
  const line = (x0,x1,n) => Array.from({length:n},(_,i) => x0+(x1-x0)*i/(n-1));
  const shaft = s.rotor({ at:[0,0,0], axis:0, angle:spin, blade:wall, body:soft,
    rows:[...(it ? [{ s:-187, root:hub, tip:56, count:13, chord:7, twist:-.25-1.1*(1-jet.vanes), still:true }] : []),...row(line(-176,-66,6),-176,-66,[56,small+2]),...row(line(68,126,4),56,126,it?.melted ? [hub+(late-hub)*.4,hub+12] : [late+2,60],false,it && { tint:[hot,.75*jet.glow] })],
    hub:[[-206,0],[-190,hub-3],...line(-170,-60,6).map(x => [x,hub]),[-40,8],[44,8],[60,hub],[78,hub],[96,hub],[116,hub],[142,hub],[166,7],[236,7],[240,7]] });
  // The burners stand round the shaft. Those on the open side are left out.
  const cans = [0,1,2,3,4,5].map(i => i*60+30).map(v => { const w = v*Math.PI/180, o = [0,1,2].map(k => 33*(Math.cos(w)*near[k]+Math.sin(w)*q[k])); return { v, o, deep:Math.cos(w) }; });
  const can = ({o}) => s.turned({ at:o, axis:0, outer:[[-34,0],[-30,9],[30,10],[38,6],[38,0]], tint:tone(1), width:1.1 });
  const shown = { o:at(0,33) }, lit = (side) => { const o = at(0,side*35), body = s.lathe({ at:o, axis:0, outer:[[-34,7],[-28,13],[28,13],[38,8]], inner:[[-34,4],[-28,11],[28,11],[38,6]], cut:[-70,110], width:1.1 });
    return body.back+(it && !jet.flame ? "" : s.flame({ at:[-26,o[1],o[2]], axis:0, reach:22+34*jet.flame, r:5+6*jet.flame, t, tone:fuel }))+body.front; };
  const way = it?.flow<0 ? list => list.toReversed() : list => list;
  const wide = 2.4, flows = side => c.flow(way([[-232,40],[-190,40],[-66,hub+(small-hub)*.55],[-46,small*.8],[-34,35]].map(([x,r]) => at(x,side*r))),cold,t,jet.intake)+c.arrow(...way([at(-232,side*40),at(-198,side*40)]),cold)
    +c.flow([[38,35],[58,hub+(late-hub)*.6],[130,42],[196,40]].map(([x,r]) => at(x,side*r)),hot,t,jet.exhaust);
  const out = c.flow([[180,0,36],[204,0,44],[214,0,92]],hot,t,active===3 ? 7 : wide)+c.arrow([204,0,44],[214,0,92],hot,9);
  const duct = s.pipe([[-18,...at(0,92).slice(1)],[-30,...at(0,58).slice(1)],[-30,...at(0,44).slice(1)]],{ tone:fuel, width:6+jet.fuelWidth*.6, t, flow:jet.fuelWidth, corner:8 });
  const work = it ? s.turned({ at:[0,0,0], axis:0, outer:[[236,0],[236,24],[242,28],[272,28],[278,24],[278,0]], tint:jet.load>.02 ? [cold,.15+.4*jet.load] : null }) : c.line([[240,0,0],[272,0,0]],ink,3)+c.arrow([240,0,0],[274,0,0],ink,6+10*p.W/p.gross), drive = it && !(it.now.gives>1e3) ? "" : c.arrow([20,0,0],[-22,0,0],"var(--paper)",5+8*Math.min(1,p.drive/Math.max(1e-9,p.gross)));
  const starter = it ? s.turned({ at:[0,0,0], axis:0, outer:[[-240,0],[-240,11],[-236,14],[-212,14],[-206,9],[-206,0]], tint:it.starting ? [hot,.7] : null }) : "";
  const model = `<g class="gas-turbine">${starter}${[compressor,burner,turbine,tail].map(x => x.back).join("")}${cans.filter(x => x.deep<-.2).map(can).join("")}${flows(-1)}${shaft}${drive}${lit(-1)}${lit(1)}${flows(1)}${[tail,turbine,burner,compressor].map(x => x.front).join("")}${duct}${out}${work}${s.reach(0,0,[-190,64],[-52,small+8])}${s.reach(1,0,[-52,62],[56,62])}${s.reach(2,0,[56,late+8],[142,66])}${s.reach(3,0,[142,66],[200,58])}</g>`;
  const colour = i => i===active ? (i===0 ? cold : hot) : ink;
  const notes = callouts(c,[{ name:"Compressor", point:at(-128,(62+small)/2+5), leg:0, tone:colour(0), row:"top" },{ name:"Combustor · "+p.burn.symbol, point:at(-10,62), leg:1, tone:i(1), row:"top" },{ name:"Turbine", point:at(104,61), leg:2, tone:colour(2), row:"top" },{ name:"Exhaust", point:[210,0,70], leg:3, tone:colour(3), row:"top" },
    { name:Math.round(g.T)+" K", point:[0,0,0], row:"bottom", lead:false, size:20 },{ name:"Shaft", point:[172,0,-5], tone:soft, row:"bottom" },{ name:it ? "Generator" : "Work", point:[256,0,0], row:"bottom" },...(it ? [{ name:"Starter", point:[-224,0,0], tone:it.starting ? hot : soft, row:"bottom" }] : []),{ name:Math.round(g.P)+" kPa", point:[-120,0,0], row:"bottom", lead:false }],{active});
  function i(k) { return k===active ? hot : fuel; }
  return { c, model, notes, labels:[], description:`Gas turbine. Compressor, ${p.burn.symbol} burner and turbine on one shaft. ${Math.round(g.T)} K, ${Math.round(g.P)} kPa` };
}
