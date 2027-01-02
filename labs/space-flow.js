import { scene, circle, samples, repeat, ink, soft, paper, wall, hot, cold, add, label } from "./space.js";
import { jetReadings, tracer } from "./ramjet.js";
import { solid } from "./solid.js";
import { endView, outletThermometer } from "./vortex.js";
import { station } from "./jet-shell.js";
import { burnerSignals, heatSignal, outletDial, throatRadius } from "./plant-response.js";
import { jetSignals, rocketSignals, outletWidth } from "./flow-signals.js";

// Use the projected positions, including when the camera is behind
// the apparatus. The text stays horizontal and outside the moving parts.
function sides(c,a,b,left,right) {
  return c.pt(a)[0]<=c.pt(b)[0] ? [left,right] : [right,left];
}

function loopLabels(c,centres,keys) {
  const points=centres.map(c.pt);
  // Walk the four stations in either direction, starting at any one.
  // Place opposite stations at opposite corners, even when seen edge-on.
  let best=-Infinity, labels;
  for (const step of [1,-1]) {
    for(let i=0;i<4;i++) {
      const order=[i,(i+step+4)%4,(i-step+4)%4,(i+2)%4];
      const score=order.reduce((total,k,j)=>{
        const [x,y]=points[k];
        return total+(j%2?x:-x)+(j<2?-y:y);
      },0);
      if(score>best) {
        best=score;
        labels=order.map(k=>keys[k]);
      }
    }
  }
  return labels;
}

function blades(c,p,axis,r,t,tone) {
  return repeat(6,i=>{
    const a=(t+i/6)*2*Math.PI, u=r*Math.cos(a), v=r*Math.sin(a);
    return c.line([p,add(p,axis===0?[0,u,v]:axis===1?[u,0,v]:[u,v,0])],tone,3.5);
  });
}
function flame(c,a,b,axis,tone,r) {
  const point=(t,k)=>a.map((n,i)=>n+t*(b[i]-n)+(i===(axis+1)%3?k*r:0));
  return '<g class="plant-flame">'+c.line([a,point(.3,1),point(.65,.6),point(.54,.2),b,point(.65,-.8),point(.24,-1),a],tone,1,tone)+
    c.line([a,point(.3,.42),point(.65,0),point(.3,-.42),a],paper,1,paper)+"</g>";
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
  const parts=["","","",""];
  let model="";
  profile.slice(1).forEach(([s,r],i)=>{
    const [u,v]=profile[i], k=Math.min(3,i+1);
    const on=!burner && active===k, col=on?(i===0?cold:colour):soft;
    const skin=tube(station(u),station(s),1,v,r,col,on?col:wall,on?.19:.25);
    if (burner) model+=skin;
    else parts[k]+=skin;
  });
  const intake=[[-43,10],[0,10],[53,22],[98,27],[147,27]];
  const jet=burner?burnerSignals(p):jetSignals(p);
  const exit=burner?[[212,9],[352,9]]:[[147,27],[196,27],...(mach>1?[[249,10]]:[]),
    [296,profile.at(-1)[1]*.49],[296+jet.reach,profile.at(-1)[1]*.49]];
  for(const sign of [-1,1]) {
    const stream=pts=>pts.map(([s,r])=>station(s,sign*r));
    const entry=stream(intake.slice(0,2)), outlet=stream(exit);
    const air=flow(entry,cold,t,jet.intake)+c.arrow(entry[0],entry[1],cold);
    if (burner) model+=air;
    else parts[0]+=air;
    model+=flow(stream(burner?[[0,19],[50,19],[98,35],[147,35],[170,12]]:intake.slice(1)),cold,t,jet.intake)+
      flow(outlet,colour,t,jet.exhaust)+c.arrow(outlet.at(-2),outlet.at(-1),colour);
    if (burner) model+=line(stream([[50,7],[110,25],[205,25],[258,15]]),soft,3);
  }
  if(burner) {
    const tone=p.burn.fuel==="hydrogen"?cold:hot;
    model+=tube(station(0),station(86),1,12,6,soft,wall,1)+line([station(-37),station(86)],tone,jet.fuelWidth)+
      flame(c,station(86),station(86+135*jet.flame),1,tone,19);
    model=`<g class="burner-core">${model.replaceAll('stroke-dasharray="3 12"','class="stream" stroke-dasharray="3 12"')}</g>`;
    return {c,model,notes:label(255,22,"Burner",tone),labels:[...sides(c,station(0),station(319),
      ["Inlet · "+Math.round(p.states[1].T)+" K",cold],["Outlet · "+Math.round(p.states[2].T)+" K",hot]),
      [p.burn.symbol+" · "+(p.burn.fuelMass*1000).toFixed(1)+" g"],[p.heat.toFixed(1)+" kJ",hot]]};
  }
  parts[1]+=tube(station(-13),station(53),1,0,14,ink,wall,.95)+tube(station(53),station(98),1,14,0,soft,wall,.95);
  parts[2]+=line([station(119,-14),station(108),station(119,14)],ink,4)+
      (p.heat?flame(c,station(114),station(146+47*p.heat/1200),1,hot,17):"");
  model+=tracer(t,p,[-43,0,98,196,296],249,intake.concat(exit.slice(1)),(s,r)=>c.pt(station(s,r)));
  const zones=parts.map((body,i)=>c.unit(i,active,body,i<2?cold:colour)).join("");
  return {c,model:`<g class="plant ramjet">${zones}${model}${jetReadings(p,g,plot)}</g>`,labels:[[["Flight","Diffuser","Burner","Nozzle","Exit"][active],active<2?cold:colour],["Mach "+g.mach.toFixed(2)]]};
}

export function plantSpace(f) {
  const {path:p,gas:g,t}=f;
  const [a,b,h,d]=p.states;
  const air=p.cycle==="brayton", steam=p.cycle==="rankine";
  const c=scene(f.camera,air?[0,-40,10]:[0,0,0],620);
  const {flow,line,tube}=c;
  const active=t===4?4:f.leg;
  const bounds=[[],[],[],[]];
  const unit=(i,body)=>c.unit(i,active,body,i===0||i===3?cold:hot,bounds[i]);
  const paint=(i,a,b,axis,r,R=r,highlight=false)=>{
    if(i===active) bounds[i].push(...circle(a,axis,r),...circle(b,axis,R));
    const tone=highlight?(i===1?hot:cold):"currentColor";
    return tube(a,b,axis,r,R,tone,tone,highlight?.35:active===i?.23:.06);
  };
  const rotor=(i,centre,axis,length,r,R)=>{
    const at=x=>centre.map((v,j)=>j===axis?v+x:v);
    return unit(i,paint(i,at(-length),at(length),axis,r,R)+
      repeat(3,j=>blades(c,at((j-1)*length*.6),axis,r+(R-r)*(.2+j*.3)-2,t+.05*j,j===2?ink:soft)));
  };
  const state=[[Math.round(g.T)+" K"],[Number(g.P.toPrecision(4))+" kPa"]];
  if (air) {
    const exhaust=[[144,0,0],[144,-113,0],[144,-113,79]];
    bounds[3]=exhaust;
    c.fit([[-206,0,0],[201,0,0],[-108,-105,12],...exhaust,...circle([-144,0,0],0,33),...circle([144,0,0],0,33)]);
    const fuel=p.burn.fuel==="hydrogen"?cold:hot;
    const burn=burnerSignals(p);
    const model=flow([[-206,0,0],[-144,0,0]],cold,t)+flow([[-56,0,0],[-56,-105,0],[-48,-105,12]],cold,t,burn.intake)+
      flow([[48,-105,12],[56,-105,0],[56,0,0]],hot,t,burn.exhaust)+line([[-140,0,0],[201,0,0]],ink,4)+
      c.arrow([144,0,0],[201,0,0],ink,5+10*p.W/p.gross)+c.arrow([44,0,0],[-38,0,0],ink,5+10*p.drive/p.gross)+
      c.arrow([-206,0,0],[-164,0,0],cold)+c.arrow([-56,0,0],[-56,-57,0],cold)+c.arrow([56,-105,0],[56,-51,0],hot)+
      c.order([[[-100,0,0],rotor(0,[-100,0,0],0,44,33,throatRadius(33,a,b))],
        [[0,-105,12],unit(1,paint(1,[-48,-105,12],[48,-105,12],0,21)+line([[-108,-105,12],[-42,-105,12]],fuel,burn.fuelWidth)+
          flame(c,[-42,-105,12],[-42+82*burn.flame,-105,12],0,fuel,16))],
        [[100,0,0],rotor(2,[100,0,0],0,44,throatRadius(33,h,d),33)],[[144,-113,0],unit(3,flow(exhaust,hot,t,active===3?7:3)+c.arrow(exhaust[1],exhaust[2],hot))]]);
    return {c,model:`<g class="gas-turbine">${model}</g>`,notes:label(255,22,p.burn.symbol+" · Burner",fuel)+label(255,304,"Shaft",soft),
      labels:[...sides(c,[-100,0,0],[100,0,0],["Compressor",cold],["Turbine",hot]),...state]};
  }
  const corners=[[-112,-112,0],[112,-112,0],[112,112,0],[-112,112,0]];
  const centres=[[-112,0,0],[0,-112,0],[112,0,0],[0,112,0]];
  c.fit([...corners,[-32,-170,0],[32,-170,0],[-32,170,0],[32,170,0],...circle([112,0,35],2,14),
    ...[-1,1].flatMap(i=>[-1,1].flatMap(j=>[
      ...circle([i*48,j*112,0],0,21),...circle([i*112,j*34,0],1,29)]))]);
  const colour=[steam?cold:hot,hot,cold,cold];
  let model=corners.map((pt,i)=>{
    const next=centres[(i+1)%4], mid=pt.map((v,j)=>(v+next[j])/2);
    return flow([centres[i],pt,next],colour[i],t)+c.arrow(pt,mid,colour[i]);
  }).join("");
  const valve=steam?"":unit(2,paint(2,[112,-29,0],[112,0,0],1,19,2)+paint(2,[112,0,0],[112,29,0],1,2,19)+
    line([[112,0,0],[112,0,35]],ink,4)+c.ring([112,0,35],2,14,ink,3));
  function coil(i,y) {
    const pipe=samples(80,t=>[(i===1?1:-1)*(91*t-45.5),y+13*Math.cos(8*Math.PI*t),13*Math.sin(8*Math.PI*t)]);
    const signal=heatSignal(p,i,f.params?.task), tone=i===1?hot:cold;
    const arrows=[-27,27].map(x=>{
      const near=[x,y+Math.sign(y)*26,0], far=[x,near[1]+Math.sign(y)*signal.length,0];
      const ends=signal.enters?[far,near]:[near,far];
      return line(ends,tone,signal.width)+c.arrow(...ends,tone,6+signal.width*.6);
    }).join("");
    return unit(i,paint(i,[-48,y,0],[48,y,0],0,21,21,signal.useful)+flow(pipe,tone,t)+arrows);
  }
  const parts=[rotor(0,centres[0],1,steam?16:34,steam?28:throatRadius(28,a,b),28),coil(1,-112),
    steam?rotor(2,centres[2],1,34,throatRadius(29,h,d,true),29):valve,coil(3,112)];
  model+=c.order(parts.map((s,i)=>[centres[i],s]));
  // Keep the screen-space gauge readable even when the loop is edge-on.
  model+=outletDial(p,...c.pt(corners[2]));
  return {c,model,notes:label(255,22,state[0][0])+label(255,304,state[1][0]),
    labels:loopLabels(c,centres,[[steam?"Pump":"Compressor",cold],[steam?"Boiler":"Condenser",hot],
      [steam?"Turbine":"Valve",hot],[steam?"Condenser":"Evaporator",cold]])};
}

export function rocketSpace(f) {
  const {t,path:p}=f, active=t===4?4:f.leg;
  const signals=rocketSignals(p);
  const c=scene(f.camera,[0,0,-157],630,0), {line,tube,flow}=c;
  c.fit([...[-157,157].flatMap(x=>[[x,0,0],[x,0,-207]]),
    ...circle([0,0,-281],2,30),[0,0,-307]]);
  const unit=(i,body)=>c.unit(i,active,body,i===1?cold:hot);
  const shell=(i,x,a,b,r,R,inside="")=>unit(i,`<g class="${["pump","preburner","turbine","chamber"][i]}">${tube([x,0,-a],[x,0,-b],2,r,R,"currentColor","currentColor",i===active?.3:.07)}${inside}</g>`);
  let model="";
  for (const sign of [-1,1]) {
    const x=sign*119, col=sign<0?hot:cold;
    const burn=sign<0?p.variant!=="oxidiser":p.variant!=="fuel";
    const stream=sign<0?signals.fuel:signals.oxygen;
    const start=stream.cross?-70-sign*10:-42;
    model+=unit(0,flow([[x,0,-1],[x,0,-25]],col,t,stream.inlet)+blades(c,[x,0,-24],2,16,t,col))+shell(0,x,24,42,20,20);
    if (stream.cross) {
      // Feed the inner side of the opposite preburner. Offset the lines
      // in depth so the two full-flow crossfeeds pass without meeting.
      const to=-x+sign*15;
      model+=flow([[x,0,-42],[x,0,start]],col,t,stream.inlet)+
        `<g class="crossfeed">${flow([[x,0,start],[to,sign*10,start],[to,sign*10,-105]],col,t,stream.cross)}</g>`;
    }
    if (burn) {
      const tone=f.plot==="release"?cold:col, size=stream.flame;
      model+=flow([[x,0,start],[x,0,-105]],col,t,stream.local)+
        shell(1,x,105,134,22,9,flame(c,[x,0,-108],[x,0,-108-26*size],2,tone,12*size))+
        flow([[x,0,-134],[x,0,-153]],col,t,stream.outlet)+shell(2,x,153,181,13,20,blades(c,[x,0,-173],2,16,t,ink))+
        line([[x,0,-37],[x+sign*38,0,-37],[x+sign*38,0,-170],[x,0,-170]],soft,2,"none",'stroke-dasharray="5 5"');
    }
    const delivery=flow([[x,0,burn?-181:start],[x,0,-195],[sign*15,0,-209],[sign*15,0,-221]],col,t,stream.outlet);
    model+=burn ? delivery : `<g class="bypass">${delivery}</g>`;
  }
  // The single-turbine variants couple both pumps to the same drive.
  if (p.variant!=="full") model+=line([[-119,0,-33],[119,0,-33]],soft,2,"none",'class="pump-drive" stroke-dasharray="5 5"');
  const {main,plume}=signals;
  model+=shell(3,0,221,246,28,28)+shell(3,0,246,259,28,12)+shell(3,0,259,281,12,30)+
    unit(3,flame(c,[0,0,-225],[0,0,-225-33*main],2,hot,21*main)+
      '<g class="rocket-plume">'+tube([0,0,-259],[0,0,-281],2,8*plume,19*plume,hot,hot,.8)+
      tube([0,0,-281],[0,0,-281-26*plume],2,19*plume,0,hot,hot,.8)+"</g>");
  return {c,model:`<g class="plant rocket">${model}</g>`,labels:[...sides(c,[-119,0,0],[119,0,0],
    ["Fuel · "+p.fuel.toFixed(2)+" kg/s",hot],["Oxygen · "+p.oxygen.toFixed(2)+" kg/s",cold]),
    ["Crossfeed · "+Math.round(p.split*100)+"%"],[f.gas.released.toFixed(2)+" MW"]]};
}

export function vortexSpace(f) {
  const {t,path:p}=f, active=t===4?4:f.leg;
  const c=scene(f.camera,[0,0,0],850), {tube,line,flow,arrow,unit}=c;
  const cone=183-24*p.fraction, split=Math.round(p.fraction*100);
  const inlet=[-99,31,102];
  const rim=x=>circle([x,0,0],0,49);
  c.fit([[-248,0,0],[235,0,0],...circle(inlet,2,15),...rim(-169),...rim(157),
    [241,0,44],[241,0,-44]],462,198,255,169);

  // The wall is cut open towards the reader, with the two streams in it.
  const facing=c.eye[0]>=0?1:-1, s=solid(c);
  const wallOf=(x,y,r,R,ends)=>s.lathe({at:[0,0,0],axis:0,outer:[[x,R],[y,R]],inner:[[x,r],[y,r]],cut:[-58,98],ends});
  const long=wallOf(-160,157,41,49,[false,true]), stub=s.lathe({at:[0,0,0],axis:0,outer:[[-215,16],[-172,16],[-172,49],[-160,49]],inner:[[-215,10],[-162,10],[-160,41]],cut:[-58,98],ends:[true,false]});
  const bore=s.lathe({at:inlet,axis:2,outer:[[-70,15],[0,15]],inner:[[-70,9],[0,9]],tint:active===0?[ink,.14]:null});
  const inletPipe=unit(0,active,bore.front+bore.back+c.ring(inlet,2,9,ink,1.5,paper)+flow([[-99,31,100],[-99,31,76]],ink,t,2.7)+arrow([-99,31,126],[-99,31,104],ink),ink);
  const section=(core,front)=>{
    const tone=core?cold:hot, i=core?3:1, turns=core?5:4;
    const r=core?8:31, start=core?102:-99, length=core?-267:215;
    // Tangential entry at positive y points down. The return stream
    // reverses its axial velocity and keeps the same sense of rotation.
    const point=v=>[start+v*length,r*Math.cos(turns*2*Math.PI*v),-r*Math.sin(turns*2*Math.PI*v)];
    const near=v=>{
      const [x,y,z]=point(v);
      return y*c.eye[1]+z*c.eye[2] >= (f.camera.perspective?r*r/850:0);
    };
    const width=active===i?4:2.7, n=turns*40;
    let body="";
    for(let j=0;j<n;) {
      const a=j, visible=near((j+.5)/n);
      do { j++; } while(j<n && near((j+.5)/n)===visible);
      if (visible!==front) continue;
      const pts=samples(j-a,v=>point((a+v*(j-a))/n));
      if (front && !core) body+=line(pts,"var(--well)",width+4);
      body+=line(pts,tone,width,"none",front?'opacity=".91"':'opacity=".54" stroke-dasharray="5 6"');
    }
    for (let j=0;j<turns;j++) {
      const v=(j+(t%1))/turns;
      if (near(v)===front) body+=c.pin(point(v),front?3.7:2.5,tone);
    }
    return unit(i,active,`<g class="${front?"near":"far"}-turns">${body}</g>`,tone);
  };
  const core=unit(3,active,flow([[104,0,0],[-248,0,0]],cold,t,outletWidth(p.fraction))+
    arrow([0,0,0],[-66,0,0],cold)+arrow([-211,0,0],[-248,0,0],cold,10),cold);
  const valve=unit(2,active,`<g class="valve-handle">
    ${s.turned({at:[0,0,0],axis:0,moving:true,outer:[[cone-55,0],[cone,29],[cone+6,29],[cone+6,4],[cone+44,4],[cone+44,15],[cone+50,15],[cone+50,0]],tint:active===2?[hot,.3]:null})}
    ${line([[cone-12,0,0],[cone+47,0,0]],"transparent",36)}</g>`);
  const exhaust=[-1,1].map(k=>{
    const a=[105,0,33*k], b=[161,0,33*k], d=[241,0,44*k];
    return unit(2,active,flow([a,b,d],hot,t,outletWidth(1-p.fraction))+arrow(a,[126,0,33*k],hot)+arrow(b,d,hot,10));
  }).join("");
  const caption=(i,body,tone=hot)=>unit(i,active,
    `<g font-weight="${active===i?600:400}">${body}</g>`,tone);
  const model=`<g class="plant vortex">
    ${facing<0?valve:""}${facing>0?stub.back+long.back:long.back+stub.back}
    ${section(false,false)}${section(true,false)}${core}${section(true,true)}${section(false,true)}
    ${facing>0?stub.front+inletPipe+long.front:long.front+inletPipe+stub.front}${exhaust}${facing>0?valve:""}
    <g transform="translate(4 135) scale(.76)">${endView(t,true)}</g>
    ${caption(0,label(255,22,"Inlet · "+p.inlet.toFixed(1)+" K",ink),ink)}
    ${caption(3,label(86,302,"Cold core",cold,18,"start"),cold)}
    ${caption(1,label(255,302,"Outer swirl",hot,18))}
    ${caption(2,label(496,302,"Valve",active===2?hot:ink,18,"end"))}
  </g>`;
  // Keep the keys over their respective ends after a half-turn.
  // At broadside the two ends are equidistant from the camera.
  const outlet=(sign,temperature,title,tone)=>{
    const depth=Math.abs(c.eye[0])<.01?"":sign===facing?"Near · ":"Far · ";
    return {key:[title,tone],reading:depth+temperature.toFixed(1)+" K",
      gauge:x=>outletThermometer(x,55,p.inlet,temperature,tone)};
  };
  const outlets=sides(c,[-169,0,0],[157,0,0],
    outlet(-1,p.cold,"Cold · "+split+"%",cold),outlet(1,p.hot,"Hot · "+(100-split)+"%",hot));
  return {c,model,labels:outlets.map(o=>o.key),
    notes:label(13,46,outlets[0].reading,ink,18,"start")+label(497,46,outlets[1].reading,ink,18,"end")+
      outlets[0].gauge(69)+outlets[1].gauge(441)};
}
