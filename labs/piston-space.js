import { circle, repeat, samples, ink, soft, paper, wall, hot, cold } from "./space.js";
import { solid } from "./solid.js";
import { mechanism, sliderCrank } from "./slider-crank.js";
import { chargeTint, heatWidth } from "./piston-response.js";
import { innerRadius } from "./rim.js";

// A single cylinder on its stand, with the barrel cut open. Up is z, and the shaft lies
// along y. Otto, Diesel and the four-stroke engine share it. `fire` is the share of the
// fuel that burns now.
const { axis, bore, barrelEnd, radius, wheelRadius:rim } = mechanism, turn = 2*Math.PI;
const wheelY = -52, ground = -296;
export function pistonModel(c, f, four) {
  const { path, gas:g } = f, s = solid(c), angle = g.angle+(four ? Math.PI : 0), { x, h, wrist, crown, roof } = sliderCrank(angle,path.compression);
  const top = -roof, face = -crown, pin = [x,-h], cut = [-64,64], { tone, opacity } = chargeTint(g.T,f.light);
  // The barrel with its fins. Its head is a thick lid.
  const fins = []; for (let z=-barrelEnd+8;z<top-12;z+=17) fins.push([z,bore+6],[z,bore+13],[z+5,bore+13],[z+5,bore+6]);
  const barrel = s.lathe({ at:[0,0,0], axis:2, outer:[[-barrelEnd,bore+11],[-barrelEnd+5,bore+11],[-barrelEnd+5,bore+6],...fins,[top,bore+6]], inner:[[-barrelEnd,bore],[top,bore]], cut, width:1.2, ends:[true,false] });
  const colour = four ? (g.burning ? hot : null) : f.t===4 ? null : f.leg===1 ? hot : f.leg===3 ? cold : null;
  const lid = s.lathe({ at:[0,0,top], axis:2, outer:[[0,bore+9],[13,bore+9]], inner:[[0,1],[13,1]], cut, width:1.3, tint:colour ? [colour,.35] : null });
  const charge = `<g class="charge" opacity="${opacity}">${s.turned({ at:[0,0,0], axis:2, outer:[[face,0],[face,bore-.5],[top,bore-.5],[top,0]], body:tone, tone:"none", moving:true })}</g>`;
  const gap = top-face, fire = four ? g.burning ? Math.min(1,.35+g.Q/900) : 0 : 0;
  const flame = fire ? s.flame({ at:[0,0,top], axis:[0,0,-1], reach:gap*.94, r:Math.min(28,9+26*fire), t:f.t*6, tone:hot, tail:.55, peak:.5 }) : "";
  // The piston with its three rings, the rod and the two webs of the crank.
  const piston = s.turned({ at:[0,0,face], axis:2, moving:"along", width:1.3, outer:[[-30,0],[-30,33],[-15,33],[-15,31.5],[-13,31.5],[-13,33.5],[-10,33.5],[-10,31.5],[-8,31.5],[-8,33.5],[-5,33.5],[-5,34],[0,34],[0,0]] });
  const at = (u,v) => [u,0,v], rod = s.rod(at(0,face-30),[x+(0-x)*.06,0,pin[1]+(-wrist-pin[1])*.06],5.2,{ moving:true })+s.turned({ at:[x,0,pin[1]], axis:1, moving:"along", outer:[[-6,0],[-6,11],[6,11],[6,0]] });
  const web = side => {
    const d = [x/radius,(pin[1]+axis)/radius], e = [-d[1],d[0]], spot = (along,across) => [d[0]*along+e[0]*across,side*9,-axis+d[1]*along+e[1]*across];
    const arc = (at,r,from,to,n=8) => samples(n,f => { const a = (from+(to-from)*f)*Math.PI/180; return spot(at+r*Math.cos(a),r*Math.sin(a)); });
    return s.plate([...arc(radius,11,-90,90),...arc(-4,26,110,250)],[0,side*7,0],{ body:"var(--mid)" });
  };
  const shaft = (a,b) => s.turned({ at:[0,0,-axis], axis:1, outer:[[a,0],[a,6],[b,6],[b,0]], body:soft });
  const pinRod = s.turned({ at:[x,0,pin[1]], axis:1, moving:"along", outer:[[-15,0],[-15,5],[17,5],[17,0]], body:hot });
  // The flywheel: a rim as heavy as it is set, spokes, and a mark that shows it turning.
  const inner = innerRadius(rim,path.inertia), ring = s.lathe({ at:[0,wheelY,-axis], axis:1, outer:[[-7,rim],[7,rim]], inner:[[-7,inner],[7,inner]], body:soft, inside:soft });
  const spin = angle, spoke = i => { const a = spin+i*turn/6; return s.rod([0,wheelY,-axis],[(inner+1)*Math.sin(-a),wheelY,-axis-(inner+1)*Math.cos(a)],3,{ moving:true, width:1.1 }); };
  const mark = samples(6,k => { const a = spin-.09+.18*k; return [rim*Math.sin(-a),wheelY+7,-axis-rim*Math.cos(a)]; }).concat(samples(6,k => { const a = spin+.09-.18*k; return [inner*Math.sin(-a),wheelY+7,-axis-inner*Math.cos(a)]; }));
  const near = c.eye[1]>0, wheel = `<g class="flywheel">${near ? ring.back : ""}${repeat(6,spoke)}${s.turned({ at:[0,wheelY,-axis], axis:1, outer:[[-8,0],[-8,11],[8,11],[8,0]] })}${near ? "" : ring.back}<g class="wheel-rim" data-inner="${inner.toFixed(2)}">${ring.front}</g>${near ? `<path d="${s.path(mark)}" fill="${hot}"/>` : ""}</g>`;
  // The stand: a base, a pillar with a bearing on each side of the crank, and two posts behind.
  const pillar = y => s.plate([[-20,y,ground+8],[20,y,ground+8],[9,y,-axis-4],[9,y,-axis+6],[0,y,-axis+12],[-9,y,-axis+6],[-9,y,-axis-4]],[0,7,0]);
  const post = (u,v) => s.rod([u,v,ground+8],[u,v,-barrelEnd],3.6,{ width:1.1 });
  const base = s.box([-50,-40,ground],[50,40,ground+8],{});
  const parts = [[[0,wheelY,-axis],wheel],[[0,-34,-axis],shaft(wheelY,-16)+pillar(-34)],[[-42,-24,-axis],post(-40,-22)+post(40,-22)],[[0,-12,-axis],web(-1)],[[0,0,-axis],pinRod+rod],[[0,12,-axis],web(1)],[[0,30,-axis],shaft(16,38)+pillar(27)]];
  // What moves in the head of the four-stroke engine: two valves, two cams and the plug.
  let gear = "", ports = { back:"", front:"" };
  if (four) {
    const valve = side => { const u = side*17, lift = 9*(side<0 ? g.inletLift : g.exhaustLift), t = side<0 ? cold : hot, z = top-lift, turnOf = g.angle/2-(side<0 ? Math.PI/4 : 7*Math.PI/4);
      const lobe = samples(20,k => { const a = k*turn, r = 7+6*Math.max(0,Math.cos(a))**6, b = a-Math.PI/2+turnOf; return [u+r*Math.cos(b),-3,top+48+r*Math.sin(b)]; });
      return `${s.pipe([[side*74,0,top+10],[u+side*4,0,top+10],[u,0,top+1]],{ tone:lift ? t : soft, width:13, t:-side*f.t*4, flow:lift ? 3 : 0, fill:lift ? .45 : .12, corner:10 }).replace("solid-pipe","solid-pipe port")}
        ${s.turned({ at:[u,0,z], axis:2, moving:"along", width:1.1, outer:[[-2,0],[-2,10],[0,10],[5,3],[6,1.6],[36,1.6],[36,4],[38,4],[38,0]] })}
        ${c.line(samples(18,k => [u+5*Math.sin(k*10*Math.PI),0,top+15+k*(21-lift)]),soft,1.6)}${s.plate(lobe,[0,6,0])}`; };
    const tip = path.diesel ? [[-3,0],[-3,2],[4,3],[14,4],[14,7],[34,7],[34,3],[40,3],[40,0]] : [[-4,0],[-4,1.4],[1,1.4],[1,3.6],[14,3.6],[14,7],[21,7],[21,4],[38,3],[38,0]];
    const plug = `<g class="${path.diesel ? "injector" : "spark-plug"}">${s.turned({ at:[0,2,top], axis:2, outer:tip, width:1.1 })}${g.spark ? `<g class="ignition">${repeat(5,i => c.line([[0,2,top-3],[(i-2)*6,2,top-3-Math.min(10,gap)]],hot,2.2))}</g>` : g.injecting ? `<g class="ignition">${repeat(5,i => c.line([[0,2,top-3],[(i-2)*11,2,top-3-Math.min(24,gap*.9)]],hot,2.2,"none",'stroke-dasharray="2 3"'))}</g>` : ""}</g>`;
    gear = valve(-1)+valve(1)+plug;
  }
  // The gap over the piston at the top of its stroke, outside the barrel.
  const [u,v] = circle([0,0,top],2,bore+(four ? 36 : 15)).reduce((p,q) => c.pt(p)[0]>c.pt(q)[0] ? p : q), [x0,y0] = c.pt([u,v,top]), [x1,y1] = c.pt([u,v,-mechanism.axis+mechanism.radius+mechanism.rod+mechanism.crownDepth]);
  const clearance = `<path class="clearance" d="M${x0+3} ${y0}h9m-4.5 0L${x1+7.5} ${y1}m-4.5 0h9" fill="none" stroke="${ink}" stroke-width="1.6"/>`;
  const upper = `<g class="cylinder">${barrel.back}${piston}${charge}${flame}${barrel.front}${lid.back}${lid.front}${gear}${clearance}</g>`;
  let arrows = "";
  if (!four && colour) for (const u of [-14,14]) { const a = [u,0,top+40], b = [u,0,top+16], way = colour===hot ? [a,b] : [b,a]; arrows += c.line(way,colour,heatWidth(path,f.leg),"none",'class="heat-arrows"')+c.arrow(...way,colour); }
  const model = `${base}${c.order(parts)}${upper}${arrows}`;
  c.wheel = [0,wheelY,-axis];
  return { model, handle:c.line(circle([0,wheelY,-axis],1,rim),ink,18,ink,'class="wheel-handle" opacity="0" pointer-events="all"'),
    spots:{ gas:[0,0,(top+face)/2], head:[0,0,top+8], crank:[x,16,pin[1]], wheel:circle([0,wheelY+(near ? 7 : -7),-axis],1,rim-4).reduce((p,q) => { const far = ([x,y]) => x+.5*y; return far(c.pt(p))>far(c.pt(q)) ? p : q; }), inlet:[-60,0,top+10], outlet:[60,0,top+10], plug:[0,2,top+30] } };
}
