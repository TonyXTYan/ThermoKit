import { scene, circle, samples, repeat, room, rpmText, ink, soft, paper, wall, hot, cold, label } from "./space.js";
import { gammaSpace } from "./gamma.js";
import { pancakeSpace } from "./pancake.js";
import { syringeSpace } from "./syringes.js";
import { mechanism } from "./slider-crank.js";
import { pistonModel } from "./piston-space.js";
import { innerRadius } from "./rim.js";
import { heatInput, heatWidth, matrixCell, reservoirTint } from "./piston-response.js";
import { camPosition } from "../js/stirling.js";
import { detail } from "./four-stroke.js";
import { stroke } from "./cams.js";

const turn=2*Math.PI;
function callout(c,x,title,point) {
  const [u,v]=c.pt(point);
  return `<g class="note" pointer-events="none">${label(x,22,title,soft,17)}
    <path d="M${x} 30L${u} ${v}" fill="none" stroke="${soft}" stroke-width="1.5" stroke-dasharray="3 4"/>
    ${c.pin(point,3)}</g>`;
}
// Project both true circles. A screen-space stroke changes the physical
// radius as the camera moves and hides the hole when the wheel tilts.
function rimBand(c,centre,r,inner) {
  return c.line([...circle(centre,1,r),...circle(centre,1,inner)],"none",0,soft,'class="wheel-rim" fill-rule="evenodd"')+
    c.ring(centre,1,r,ink,1.5);
}
function wheel(c,y,z,r,a,inertia,draggable=false) {
  const at=(angle,radius)=>[radius*Math.cos(angle),y,z-radius*Math.sin(angle)];
  const rim= [[0,y,z], [0,y-8,z]];
  const inner=innerRadius(r,inertia);
  return `<g class="flywheel">
    ${c.ring(rim[1],1,r,soft,2)}
    ${repeat(6,i=>c.line([rim[0],at(a+i*turn/6,inner)],soft,Math.max(3,r*c.zoom()*.07)))}
    ${rimBand(c,rim[0],r,inner)}
    ${c.line([at(a-.09,inner),at(a-.09,r),at(a+.09,r),at(a+.09,inner)],"none",0,hot)}
    ${c.tube(rim[1],rim[0],1,11,11,ink,wall,.98)}
    ${draggable ? c.line(circle(rim[0],1,r), ink,18,ink,'class="wheel-handle" opacity="0" pointer-events="all"') : ""}
  </g>`;
}

function matrix(c,path,gas,count,start,end) {
  const box=[start(-1),end(-1),end(count),start(count),start(-1)];
  return `<g class="regenerator">${c.line(box,ink,1.5,wall)}${repeat(count,i=>{
    const points=[start(i),end(i)], {active,full}=matrixCell(path,gas,count,i);
    return c.line(points,soft,3,"none",`opacity="${active}"`)+c.line(points,hot,3,"none",`opacity="${full}"`);
  })}</g>`;
}

function ideal(f) {
  const {gas:g,path:p,leg}=f, driven=p.drive==="wheel", a=g.angle;
  const end=driven ? -169:-103, head=-252, y=14;
  const c=scene(f.camera,[driven?-105:-195,7,0],driven?720:500,-23);
  const {line,tube,pin}=c;
  const {warm,cool}=reservoirTint(p);
  c.fit([...[1,-1].flatMap(s=>[...circle([head,y,48*s],0,26),...circle([end,y,48*s],0,26),
    [-303,y,48*s],[-241,y,101*s],[-208,y,101*s]]),...(driven?circle([0,0,0],1,86):[])]);
  const share=[0,g.progress-leg,1,1-(g.progress-leg)][leg];
  const total=(driven?stroke:118)*g.v/p.vMax;
  let model=c.flow([[head,y,-48],[-289,y,-48],[-289,y,48],[head,y,48]],ink,leg===1?f.t:leg===3?-f.t:0,4);
  model+=matrix(c,p,g,8,i=>[-299,y,i*6-21],i=>[-279,y,i*6-21]);
  if (driven) model+=`<g class="cam-drive"><g class="flywheel"><g class="rim-depth">${tube([0,-10,0],[0,0,0],1,82,82,ink,wall,.95)}${rimBand(c,[0,0,0],82,innerRadius(82,p.inertia))}${pin([0,0,0],6)}</g></g></g>`;
  for (const side of [-1,1]) {
    const z=48*side, col=side<0?hot:cold;
    const dx=total*(side<0?1-share:share), x=head+dx;
    model+=tube([head,y,z],[end,y,z],0,24,24,soft,wall,.17)+tube([head,y,z],[x,y,z],0,24,24,col,col,side<0?warm:cool)+
      tube([x,y,z],[x+14,y,z],0,23,23,ink,wall,.94);
    if (f.t<4 && (side<0 ? leg===0 || leg===3 && p.regeneration<100 : leg===2 || leg===1 && p.regeneration<100)) {
      model+=repeat(3,i=>{
        const u=head+12+i*14, h=z+side*41;
        return line([[u,y,h-9],[u,y,h+9],[u-5,y,h+4],[u,y,h+9],[u+5,y,h+4]],col,heatWidth(p,leg));
      });
    }
    if (!driven) continue;
    const offset=side<0?-72:13, u=offset+dx;
    const levels=side<0?[1/p.ratio,1,0,0,1/p.ratio]:[0,0,1,1/p.ratio,0];
    const track=samples(144,t=>{
      const j=Math.min(3,Math.floor(4*t)), q=camPosition(4*t)-j;
      const v=offset+stroke*((1-q)*levels[j]+q*levels[j+1]);
      return [v*Math.cos(turn*t-a),0,v*Math.sin(turn*t-a)];
    });
    const arm=[[x+14,y,z],[u,y,z],[u,y,0],[u,0,0]];
    model+=line(track,col,5)+line(track,paper,2)+line(arm,paper,8)+line(arm,ink,4)+pin([u,0,0],4,col);
  }
  const spots={hot:[head+9,y,-48],cold:[head+9,y,48],regenerator:[-289,y,0],work:driven?[0,0,0]:[head+total*(leg===1||leg===2?share:1-share)+7,y,leg===1||leg===2?48:-48]};
  return {c,model,spots,notes:callout(c,255,"Regenerator",[-289,y,0]),labels:[["Hot · "+p.hot+" K",hot],["Cold · "+p.cold+" K",cold],
    ["Stored · "+g.stored.toFixed(1)+" kJ/kg"],[driven ? rpmText(g.rpm) : g.T.toFixed(1)+" K"]]};
}

export function stirlingSpace(frame) {
  const {drive}=frame.path;
  return drive==="syringes" ? syringeSpace(frame) : drive==="pancake" ? pancakeSpace(frame) : drive==="gamma" ? gammaSpace(frame) : ideal(frame);
}

export function pistonSpace(f,four) {
  const {gas:g,path} = f, a = g.angle+(four ? Math.PI : 0);
  const c = scene(f.camera,[0,-6,-150],640,30);
  c.fit([...circle([0,0,four ? 4 : -4],2,50),...circle([0,-52,-mechanism.axis],1,62),...[-50,50].flatMap(x => [-40,40].map(y => [x,y,-296]))],four ? 250 : 240,292,255,157);
  const { model:engine, handle, spots:at } = pistonModel(c,f,four), gasColour = g.T>550 ? hot : cold;
  let model = four ? `<g class="four-stroke">${engine}</g>` : engine+handle;
  // A line from a name to its part, which follows the part when the view turns.
  const lead = (x,y,point) => { const [u,v] = c.pt(point); return `<g class="note" pointer-events="none"><path d="M${x} ${y}L${u} ${v}" fill="none" stroke="${soft}" stroke-width="1.3" stroke-dasharray="3 4"/><circle cx="${u}" cy="${v}" r="2.6" fill="${paper}" stroke="${ink}" stroke-width="1.3"/></g>`; };
  // Fixed side columns keep the readouts outside the swept volume.
  const pair=(x,y,key,value,tone=ink)=>label(x,y,key,soft,18)+label(x,y+26,value,tone,21);
  const degrees=Math.round(four?g.deg:a*360/turn), crankAngle=room(degrees,3)+"°";
  let notes=lead(104,238,at.crank)+lead(394,238,at.wheel)+(four ? lead(122,30,at.inlet)+lead(372,30,at.outlet) : lead(405,50,at.gas))+pair(72,236,"Crank",crankAngle)+pair(436,236,"Flywheel",
    four ? g.deg<360?"Turn 1":"Turn 2" : rpmText(g.rpm));
  if (four) {
    const event=!path.heat?"Fuel off":g.spark?"Spark":g.injecting?"Spray":path.trigger+"°";
    notes+=pair(72,34,"Inlet valve",g.deg===0?"Opening":g.inletLift?"Open":"Shut",g.inletLift?cold:ink)+
      pair(436,34,"Exhaust valve",g.deg===540?"Opening":g.exhaustLift?"Open":"Shut",g.exhaustLift?hot:ink)+
      pair(436,126,g.burning?"Burning":"Cylinder",Math.round(g.T)+" K",gasColour)+
      heatInput(436,185,path,g,f.leg)+
      label(72,94,path.diesel?"Injector":"Spark plug",soft,18)+label(72,193,event,g.spark||g.injecting?hot:ink)+
      `<g transform="translate(249 0)">${detail(g,path)}</g>`;
  } else {
    const done=f.t===4, sign=done?0:f.leg===1?1:f.leg===3?-1:0;
    const q=done?path.Q:sign?g.Q-path.states[f.leg].Q:0;
    const work=done?path.W.toFixed(1)+" J":f.kind==="isochoric"?"0.0 J":f.leg===0?"Shaft → gas":"Gas → shaft";
    notes+=pair(72,45,done?"Net heat":sign>0?"Heat in":sign<0?"Heat out":"Insulated",
      q.toFixed(1)+" J",sign>0?hot:sign<0?cold:ink)+pair(436,45,"Air",Math.round(g.T)+" K",gasColour)+
      pair(436,132,done?"Net work":"Piston work",work)+heatInput(72,132,path,g,f.leg);
  }
  const spots={gas:at.gas,source:at.head,sink:four ? at.outlet : at.gas,work:[0,-52,-mechanism.axis]};
  return {c,model,spots,labels:[],notes,description:degrees+"°. "+(g.phase??f.kind)+". "+Math.round(g.T)+" K"};
}
