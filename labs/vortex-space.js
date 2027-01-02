import { scene, circle, samples, ink, paper, hot, cold, label } from "./space.js";
import { solid } from "./solid.js";
import { endView, outletThermometer } from "./vortex.js";
import { outletWidth } from "./flow-signals.js";

// Use the projected positions, including when the camera is behind
// the apparatus. The text stays horizontal and outside the moving parts.
function sides(c,a,b,left,right) {
  return c.pt(a)[0]<=c.pt(b)[0] ? [left,right] : [right,left];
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
    <g transform="translate(4 135) scale(.76)">${endView(t,55,193)}</g>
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
