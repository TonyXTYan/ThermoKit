import { scene, circle, samples, repeat, ink, soft, paper, wall, hot, cold, label } from "./space.js";
import { linkage } from "../js/gamma.js";
import { pancakeSpace } from "./pancake.js";
import { sliderCrank, mechanism, topCrown } from "./slider-crank.js";
import { innerRadius } from "./rim.js";
import { chargeTint, heatInput, heatWidth, matrixCell, reservoirTint } from "./piston-response.js";
import { camPosition } from "../js/stirling.js";
import { detail } from "./four-stroke.js";
import { stroke } from "./cams.js";

const turn=2*Math.PI;
function callout(c,x,title,point) {
  const [u,v]=c.pt(point);
  return `<g pointer-events="none">${label(x,22,title,soft,17)}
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

function gamma(f) {
  const {gas:g,path}=f, {radius:r, powerRod, displacerRod, hotGap, coldGap, powerGap, powerBore,displacerBore}=linkage;
  const front=14, rear=-126, right=-146, left=right-96-2*r-hotGap-coldGap;
  const head=-powerRod-r-8-powerGap;
  const c=scene(f.camera,[-120,-50,0],705,-23);
  c.fit([ ...circle([0,0,0],1,80),...circle([0,rear,0],1,34),
    ...circle([left,front,0],0,32),...circle([head,rear,0],0,23),
    [left,front,-85],[0,front,-85],[0,rear,-85],[head,rear,-85],[left,front,40],[right,front,40] ]);
  const {pin,line,tube}=c;
  const {warm,cool,flame}=reservoirTint(path);
  const bore=(a,b,y,r,col,fill,alpha)=>tube([a,y,0],[b,y,0],0,r,r,col,fill,alpha);
  function crank(theta,x,y,tone) {
    const web=y+(y===rear?9:-9), u=-r*Math.cos(theta), z=r*Math.sin(theta);
    const A=[0,web,0], B=[u,web,z], C=[u,y,z], D=[x,y,0];
    return `<g class="crank-link">${line([A,B],ink,13)}${line([A,B],tone,8)}
      ${line([B,C],soft,9)}${pin(A,5,wall)}
      ${line([C,D],paper,10)}${line([C,D],ink,6)}${line([C,D],wall,2)}
      ${pin(C,5,tone)}${pin(D,4,tone)}</g>`;
  }
  const xp=-powerRod-r+2*r*g.power, xd=-displacerRod-r+2*r*g.displacer;
  const d=left+hotGap+2*r*g.displacer, tee=right-coldGap/2;
  const port=head+powerGap/2, bend=-73;
  const pipe=(pts,tone,offset)=>line(pts,soft,8)+line(pts,paper,5)+c.flow(pts,tone,offset,2.4);
  const support=line([[left,front,-85],[0,front,-85],[0,rear,-85],[head,rear,-85]],soft,3)+
    line([[-168,front,-85],[-168,front,-26]],soft,6)+line([[-117,rear,-85],[-117,rear,-20]],soft,6)+
    [-82,-27].map(y=>line([[-13,y,-85],[0,y,0],[13,y,-85],[-13,y,-85]],soft,2,wall)).join("");
  const shaft=`<g class="common-shaft">${tube([0,rear+9,0],[0,front-9,0],1,6,6,ink,soft,1)}
    ${[-82,-27].map(y=>tube([0,y-6,0],[0,y+6,0],1,11,11,soft,wall,1)).join("")}</g>`;
  const power=bore(head,-104,rear,powerBore,soft,wall,.22)+bore(head,xp-8,rear,powerBore,cold,cold,cool)+
    bore(xp-8,xp+7,rear,powerBore-1,ink,wall,.94)+crank(g.angle,xp,rear,cold);
  const displacer=bore(left,right,front,displacerBore,soft,wall,.2)+
    bore(left,d,front,26,hot,hot,warm)+bore(d,d+96,front,25,ink,wall,.94)+bore(d+96,right,front,26,cold,cold,cool)+
    line([[d+96,front,0],[xd,front,0]],ink,4)+pin([right,front,0],5,wall)+
    crank(g.angle+path.lead*Math.PI/180,xd,front,hot);
  const duct=`<g class="transfer-duct">${pipe([[port,rear+powerBore,0],[port,bend,0],[tee,bend,0],[tee,front,38],[tee,front,26]],cold,-g.powerMass*2.5)}
    ${pipe([[left+hotGap/2,front,26],[left+hotGap/2,front,38],[tee,front,38]],hot,-g.hotMass*2.2)}
    ${pin([tee,front,38],4,cold)}
    ${matrix(c,path,g,6,i=>[-237+i*6,front,32],i=>[-237+i*6,front,44])}</g>`;
  const x=left+15, lamp=tube([x,front,-85],[x,front,-74],2,22,17,soft,wall,1)+
    line([[x,front,-74],[x,front,-63]],ink,4)+line([[x-8,front,-63],[x,front,-63+26*flame],[x+9,front,-62],[x-8,front,-63]],hot,3,hot,'class="flame"');
  const model=support+c.order([[[0,rear,0],power],[[0,-45,0],shaft],[[0,0,0],wheel(c,0,0,77,g.angle,path.inertia,true)],
    [[0,front,0],displacer]])+duct+lamp;
  return {c,model:`<g class="gamma-engine">${model}</g>`,notes:callout(c,233,"Gas duct",[tee,bend,0]),labels:[["Hot end · "+path.hot+" K",hot],["Power piston · "+path.cold+" K",cold],
    ["Displacer · "+path.lead+"° lead",hot],["Flywheel · "+Math.round(g.rpm)+" rpm"]]};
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
  return {c,model,notes:callout(c,255,"Regenerator",[-289,y,0]),labels:[["Hot · "+p.hot+" K",hot],["Cold · "+p.cold+" K",cold],
    ["Stored · "+g.stored.toFixed(1)+" kJ/kg"],[driven ? Math.round(g.rpm)+" rpm" : g.T.toFixed(1)+" K"]]};
}

export function stirlingSpace(frame) {
  const {drive}=frame.path;
  return drive==="pancake" ? pancakeSpace(frame) : drive==="gamma" ? gamma(frame) : ideal(frame);
}

export function pistonSpace(f,four) {
  const {path,gas:g}=f, a=g.angle+(four?Math.PI:0);
  const {x,h,wrist,crown,roof}=sliderCrank(a,path.compression);
  const {axis,wheelY,bore,barrelEnd}=mechanism;
  const c=scene(f.camera,[0,-6,-146],570);
  const {line,tube,pin}=c;
  c.fit([...circle([0,0,0],2,61),...circle([0,0,-barrelEnd],2,42),...circle([0,wheelY,-axis],1,62),
    [-16,33,-290],[16,33,-290],[-16,-33,-290],[16,-33,-290]],220,282);
  const gasColour=g.T>550?hot:cold;
  const {tone,opacity}=chargeTint(g.T,f.light);
  // Place the true TDC gap just outside the right tangent of the barrel.
  const [u,v]=circle([0,0,-roof],2,bore+mechanism.wall).reduce((p,q)=>c.pt(p)[0]>c.pt(q)[0]?p:q);
  const [x0,y0]=c.pt([u,v,-roof]), [x1,y1]=c.pt([u,v,-topCrown]);
  const block=tube([0,0,-roof],[0,0,-barrelEnd],2,41,41,soft,wall,.18)+
    tube([0,0,-roof],[0,0,-crown],2,bore,bore,tone,tone,opacity)+
    tube([0,0,-crown],[0,0,-crown-8],2,34,34,ink,wall,.92)+
    `<path class="clearance" d="M${x0+3} ${y0}h9m-4.5 0L${x1+7.5} ${y1}m-4.5 0h9" fill="none" stroke="${ink}" stroke-width="1.6"/>`+
    [-30,30].map(u=>line([[u,0,-crown-6],[u,0,-wrist-8]],ink,4)).join("");
  const rod=[[0,0,-wrist],[x,0,-h]];
  const web=(s)=>{
    const y=9*s;
    return line([[0,32*s,-axis],[0,y,-axis]],soft,9)+line([[0,y,-axis],[x,y,-h]],ink,12)+
      line([[0,y,-axis],[x,y,-h]],s>0?hot:wall,7)+pin([x,y,-h],4)+pin([0,y,-axis],5);
  };
  const base=line([[0,-32,-290],[0,32,-290]],soft,8)+[-1,1].map(s=>
    line([[-30,0,-barrelEnd],[0,s*27,-axis],[0,s*27,-290]],soft,4)).join("");
  let model=base+block+c.order([[[0,wheelY,-axis],wheel(c,wheelY,-axis,mechanism.wheelRadius,a+Math.PI/2,path.inertia)+line([[0,wheelY,-axis],[0,-30,-axis]],ink,7)],
    [[0,-9,-axis],web(-1)],[[0,9,-axis],web(1)],[[0,0,-axis],line([[x,-9,-h],[x,9,-h]],hot,7)+
    line([[0,0,-crown-7],rod[0]],soft,12)+line(rod,paper,12)+line(rod,ink,8)+line(rod,wall,3)+pin(rod[0],6)+pin(rod[1],7,hot)]]);
  if (four) {
    for (const side of [-1,1]) {
      const u=side*18, lift=9*(side<0?g.inletLift:g.exhaustLift), tone=lift?(side<0?cold:hot):soft;
      model+=line([[side*60,0,12-roof],[u,0,12-roof],[u,0,-roof]],tone,9)+
        line([[u,0,26-roof-lift],[u,0,-roof-lift]],ink,3)+c.ring([u,0,-roof-lift],2,9,tone,2,wall);
    }
    model+=`<g class="${path.diesel?"injector":"spark-plug"}">${tube([0,0,28-roof],[0,0,-roof],2,4,2,ink,wall,.96)}`;
    if (g.injecting || g.spark) model+=`<g class="ignition">${repeat(5,i=>line([[0,0,-roof],[(i-2)*5,0,-roof-Math.min(10,crown-roof)]],hot,2))}</g>`;
    model=`<g class="four-stroke">${model}</g></g>`;
  }
  // Fixed side columns keep the readouts outside the swept volume.
  const pair=(x,y,key,value,tone=ink)=>label(x,y,key,soft,18)+label(x,y+26,value,tone,21);
  const degrees=Math.round(four?g.deg:a*360/turn);
  let notes=pair(72,236,"Crank",degrees+"°")+pair(436,236,"Flywheel",
    four ? g.deg<360?"Turn 1":"Turn 2" : Math.round(g.rpm)+" rpm");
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
    if (sign) for (const x of [-12,12]) {
      const top=[x,0,32-roof],bottom=[x,0,5-roof], col=sign>0?hot:cold;
      model+=line([top,bottom],col,heatWidth(path,f.leg),"none",'class="heat-arrows"')+
        (sign>0?c.arrow(top,bottom,col):c.arrow(bottom,top,col));
    }
  }
  return {c,model,labels:[],notes,description:degrees+"°. "+(g.phase??f.kind)+". "+Math.round(g.T)+" K"};
}
