import { scene, circle, samples, repeat, ink, soft, paper, wall, hot, cold, add } from "./space.js";
import { jetReadings, tracer } from "./ramjet.js";
import { station } from "./jet-shell.js";

function blades(c,p,axis,r,t,tone) {
  return repeat(6,i=>{
    const a=(t+i/6)*2*Math.PI, u=r*Math.cos(a), v=r*Math.sin(a);
    return c.line([p,add(p,axis===0?[0,u,v]:axis===1?[u,0,v]:[u,v,0])],tone,3.5);
  });
}
function flame(c,a,b,axis,tone,r) {
  const point=(t,k)=>a.map((n,i)=>n+t*(b[i]-n)+(i===(axis+1)%3?k*r:0));
  return c.line([a,point(.3,1),point(.65,.6),point(.54,.2),b,point(.65,-.8),point(.24,-1),a],tone,1,tone)+
    c.line([a,point(.3,.42),point(.65,0),point(.3,-.42),a],paper,1,paper);
}

export function ductSpace(f,burner) {
  const {path:p,gas:g,t,leg,plot}=f;
  const c=scene(f.camera,[0,-144,0],620);
  const active=t===4?4:leg, colour=burner||p.heat?hot:cold;
  const mach=burner?0:p.states[4].mach;
  const profile=burner?[[0,30],[51,30],[92,47],[229,47],[279,29],[319,29]]:
    [[0,26],[98,42],[196,42],...(mach>1?[[249,22]]:[]),[296,22+4*Math.max(0,mach-1)]];
  const {line,flow,tube}=c;
  c.fit([station(-45),...profile.flatMap(([s,r])=>circle(station(s),1,r)),station(360)],468,burner?225:206,255,burner?156:139);
  const component=(i,body)=>burner?body:c.unit(i,active,body,i<2?cold:colour);
  let model=profile.slice(1).map(([s,r],i)=>{
    const [u,v]=profile[i], k=Math.min(3,i+1);
    const on=!burner && active===k, col=on?(i===0?cold:colour):soft;
    return component(k,tube(station(u),station(s),1,v,r,col,on?col:wall,on?.19:.25));
  }).join("");
  const intake=[[-43,10],[0,10],[53,22],[98,27],[147,27]];
  const exit=[[147,27],[196,27],...(mach>1?[[249,10]]:[]),[296,profile.at(-1)[1]*.49],[345,profile.at(-1)[1]*.49]];
  for(const sign of [-1,1]) {
    const stream=pts=>pts.map(([s,r])=>station(s,sign*r));
    model+=component(0,flow(stream(intake.slice(0,2)),cold,t))+
      flow(stream(burner?[[0,19],[50,19],[98,35],[147,35],[170,12]]:intake.slice(1)),cold,t)+
      flow(stream(burner?[[212,9],[352,9]]:exit),colour,t);
    if (burner) model+=line(stream([[50,7],[110,25],[205,25],[258,15]]),soft,3);
  }
  if(burner) {
    const tone=p.burn.fuel==="hydrogen"?cold:hot;
    model+=tube(station(0),station(86),1,12,6,soft,wall,1)+line([station(-37),station(86)],tone,4)+
      flame(c,station(86),station(86+85*(4.5/p.burn.excess)**.8),1,tone,19);
    return {c,model,labels:[["Inlet · "+Math.round(p.states[1].T)+" K",cold],["Outlet · "+Math.round(p.states[2].T)+" K",hot],
      [p.burn.symbol+" · "+(p.burn.fuelMass*1000).toFixed(1)+" g"],[p.heat.toFixed(1)+" kJ",hot]]};
  }
  model+=component(1,tube(station(-13),station(53),1,0,14,ink,wall,.95)+tube(station(53),station(98),1,14,0,soft,wall,.95))+
    component(2,line([station(119,-14),station(108),station(119,14)],ink,4)+
      (p.heat?flame(c,station(114),station(146+47*p.heat/1200),1,hot,17):""))+
    tracer(t,p,[-43,0,98,196,296],249,intake.concat(exit.slice(1)),(s,r)=>c.pt(station(s,r)));
  return {c,model:model+jetReadings(p,g,plot),labels:[[["Flight","Diffuser","Burner","Nozzle","Exit"][active],active<2?cold:colour],["Mach "+g.mach.toFixed(2)]]};
}

export function plantSpace(f) {
  const {path:p,gas:g,t}=f;
  const air=p.cycle==="brayton", steam=p.cycle==="rankine";
  const c=scene(f.camera,air?[0,-40,10]:[0,0,0],620);
  const {flow,line,tube}=c;
  const active=t===4?4:f.leg;
  const unit=(i,body)=>c.unit(i,active,body,i===0||i===3?cold:hot);
  const paint=(i,a,b,axis,r,R=r)=>tube(a,b,axis,r,R,"currentColor","currentColor",active===i?.23:.06);
  const rotor=(i,centre,axis,length,r,R)=>{
    const at=x=>centre.map((v,j)=>j===axis?v+x:v);
    return unit(i,paint(i,at(-length),at(length),axis,r,R)+
      repeat(3,j=>blades(c,at((j-1)*length*.6),axis,r+(R-r)*(.2+j*.3)-2,t+.05*j,j===2?ink:soft)));
  };
  const state=[[Math.round(g.T)+" K"],[Number(g.P.toPrecision(4))+" kPa"]];
  if (air) {
    const exhaust=[[144,0,0],[144,-113,0],[144,-113,79]];
    c.fit([[-206,0,0],[201,0,0],[-108,-105,12],...exhaust,...circle([-144,0,0],0,33),...circle([144,0,0],0,33)]);
    const fuel=p.burn.fuel==="hydrogen"?cold:hot;
    const model=flow([[-206,0,0],[-144,0,0]],cold,t)+flow([[-56,0,0],[-56,-105,0],[-48,-105,12]],cold,t)+
      flow([[48,-105,12],[56,-105,0],[56,0,0]],hot,t)+line([[-140,0,0],[201,0,0]],ink,4)+
      c.order([[[-100,0,0],rotor(0,[-100,0,0],0,44,33,17)],
        [[0,-105,12],unit(1,paint(1,[-48,-105,12],[48,-105,12],0,21)+line([[-108,-105,12],[-42,-105,12]],fuel,3)+
          flame(c,[-42,-105,12],[180/p.burn.excess-30,-105,12],0,fuel,16))],
        [[100,0,0],rotor(2,[100,0,0],0,44,17,33)],[[144,-113,0],unit(3,flow(exhaust,hot,t,active===3?7:3))]]);
    return {c,model,labels:[["Air",cold],[p.burn.symbol+" · Burner",fuel],...state]};
  }
  const corners=[[-112,-112,0],[112,-112,0],[112,112,0],[-112,112,0]];
  const centres=[[-112,0,0],[0,-112,0],[112,0,0],[0,112,0]];
  c.fit([...corners,...centres.flatMap(q=>circle(q,0,36))]);
  const colour=[steam?cold:hot,hot,cold,cold];
  let model=corners.map((pt,i)=>flow([centres[i],pt,centres[(i+1)%4]],colour[i],t)).join("");
  const valve=unit(2,paint(2,[112,-29,0],[112,0,0],1,19,2)+paint(2,[112,0,0],[112,29,0],1,2,19)+
    line([[112,0,0],[112,0,35]],ink,4)+c.ring([112,0,35],2,14,ink,3));
  function coil(i,y) {
    const pipe=samples(80,t=>[(i===1?1:-1)*(91*t-45.5),y+13*Math.cos(8*Math.PI*t),13*Math.sin(8*Math.PI*t)]);
    return unit(i,paint(i,[-48,y,0],[48,y,0],0,21)+flow(pipe,i===1?hot:cold,t));
  }
  const parts=[rotor(0,centres[0],1,steam?16:34,28,steam?28:14),coil(1,-112),
    steam?rotor(2,centres[2],1,34,14,29):valve,coil(3,112)];
  model+=c.order(parts.map((s,i)=>[centres[i],s]));
  return {c,model,labels:[[steam?"Pump":"Compressor",cold],[steam?"Boiler":"Condenser",hot],...state]};
}

export function rocketSpace(f) {
  const {t,path:p}=f, active=t===4?4:f.leg;
  const c=scene(f.camera,[0,0,-157],630,0), {line,tube,flow}=c;
  c.fit([[-150,0,0],[150,0,0],[-150,0,-207],[150,0,-207],[0,0,-307]]);
  const unit=(i,body)=>c.unit(i,active,body,i===1?cold:hot);
  const shell=(i,x,a,b,r,R)=>unit(i,tube([x,0,-a],[x,0,-b],2,r,R,"currentColor","currentColor",i===active?.3:.07));
  let model="";
  for (const sign of [-1,1]) {
    const x=sign*119, col=sign<0?hot:cold;
    const burn=sign<0?p.variant!=="oxidiser":p.variant!=="fuel";
    model+=unit(0,flow([[x,0,-1],[x,0,-25]],col,t)+blades(c,[x,0,-24],2,16,t,col))+shell(0,x,24,42,20,20);
    if (burn) {
      const tone=f.plot==="release"?cold:col;
      model+=flow([[x,0,-42],[x,0,-105]],col,t)+shell(1,x,105,134,22,9)+
        unit(1,flame(c,[x,0,-108],[x,0,-135],2,tone,10))+
        flow([[x,0,-134],[x,0,-153]],col,t)+shell(2,x,153,181,13,20)+
        unit(2,blades(c,[x,0,-173],2,16,t,ink))+
        line([[x,0,-37],[x+sign*38,0,-37],[x+sign*38,0,-170],[x,0,-170]],soft,2,"none",'stroke-dasharray="5 5"')+
        flow([[-x,0,-42],[-x,0,-70+sign*10],[x,0,-70+sign*10],[x,0,-105]],sign<0?cold:hot,t,1+p.split*9);
    }
    model+=flow([[x,0,burn?-181:-42],[x,0,-195],[sign*15,0,-209],[sign*15,0,-221]],col,t);
  }
  model+=shell(3,0,221,246,28,28)+shell(3,0,246,259,28,12)+shell(3,0,259,281,12,30)+
    unit(3,flame(c,[0,0,-225],[0,0,-304],2,hot,15));
  return {c,model,labels:[["Fuel · "+p.fuel.toFixed(2)+" kg/s",hot],["Oxygen · "+p.oxygen.toFixed(2)+" kg/s",cold],
    ["Crossfeed · "+Math.round(p.split*100)+"%"],[f.gas.released.toFixed(2)+" MW"]]};
}

export function vortexSpace(f) {
  const {t,path:p}=f, active=t===4?4:f.leg;
  const c=scene(f.camera,[0,0,0],760), {tube,line,flow}=c;
  const cone=183-24*p.fraction;
  c.fit([[-248,0,0],[245,0,0],[-128,31,95],...[-169,157].flatMap(x=>circle([x,0,0],0,46))]);
  const tubeBody=tube([-169,0,0],[157,0,0],0,44,44,soft,wall,.2)+
    tube([-215,0,0],[-169,0,0],0,16,16);
  const spiral=(core)=>{
    const col=core?cold:hot, i=core?3:1;
    const points=samples(140,v=>{
      const a=(core?10:8)*Math.PI*v, r=core?7:28;
      return [core?81-246*v:-125+240*v,r*Math.cos(a),r*Math.sin(a)];
    });
    return c.unit(i,active,line(points,col,i===active?5:2,"none",'opacity=".7"')+flow(points,col,t,2),col);
  };
  const model=tubeBody+c.unit(0,active,tube([-128,31,95],[-128,31,15],2,14,14,active===0?ink:soft)+
    flow([[-128,31,95],[-128,31,5]],ink,t))+spiral(false)+spiral(true)+
    c.unit(3,active,flow([[104,0,0],[-248,0,0]],cold,t,3+3*p.fraction))+
    c.unit(2,active,`<g class="valve-handle">${tube([cone-55,0,0],[cone,0,0],0,0,28,ink,wall,.9)}
      ${line([[cone,0,0],[cone+47,0,0]],ink,6)}${line([[cone+47,0,-12],[cone+47,0,12]],ink,5)}
      ${line([[cone-12,0,0],[cone+47,0,0]],"transparent",36)}</g>`)+
    [-1,1].map(k=>flow([[105,0,31*k],[161,0,31*k],[241,0,44*k]],hot,t,5-3*p.fraction)).join("");
  return {c,model,labels:[["Cold · "+p.cold.toFixed(1)+" K",cold],["Hot · "+p.hot.toFixed(1)+" K",hot],
    ["Inlet · "+p.inlet+" K"],["Cold fraction · "+Math.round(p.fraction*100)+"%"]]};
}
