(()=>{
'use strict';
const {cos,sin,sqrt,PI,abs,floor}=Math, tau=2*PI, hot='#ff805a',cold='#5ad2ff',paper='#f3ede2',dim='#adc3cd',gold='#ffcf55',
mix=(a,b,f)=>a+(b-a)*f, clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x)),
rand=seed=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296),

drive=TK.gammaStirling({lead:90}),phase=u=>drive.at(u%4),
// One clock drives the isolated piston, the coupled crank and the PV marker.
// The first stroke is shorter so the close-up keeps a readable gas space.
// Match the full throw around the outer turning point, before the pullback.
speed=1.06,drivePhase=t=>(2+t*speed)%4,
shortThrow=1-phase(3).power,
liftAt=(t,plunger=phase(drivePhase(t)).power)=>{
 const outer=4/speed,full=smooth((t-outer+.42)/.84);
 return 1-(1-plunger)*mix(shortThrow,1,full);
},
gas=(t,u=drivePhase(t))=>{
 const plunger=phase(u).power;
 return TK.state(1/30,300+210*(1-plunger),(8+46*liftAt(t,plunger))*.046);
},
rng=rand(4321),dots=Array.from({length:106},()=>[rng(),rng(),rng()-.5,rng()-.5,rng()]);
// Integrate the display velocity so temperature changes never reset particle positions.
const travel=[0];for(let i=1;i<=2300;i++) travel.push(travel[i-1]+sqrt(gas(i/100).T/300)/100);


// Both species have 96 particles. The supplied lab propagates free flight
// after opening. Expose its seeded initial conditions for the closed interval.
const count=192,openAt=20,rate=.245;
const draw=rand(190),stream=[],experiment=TK.expansion({mode:'distinct',count,left:50},{random:()=>{const u=draw();stream.push(u);return u}});
const seeds=Array.from({length:count},(_,i)=>{
 const [q,r,x,y]=stream.slice(i*4,i*4+4),v=sqrt(-2*Math.log1p(-q));
 return {a:i<count/2,u:x*.5+(i<count/2?0:.5),v:y,du:v*cos(tau*r),dv:2*v*sin(tau*r)}
});
const reflect=x=>1-abs(x-2*floor(x/2)-1);
function sample(t){
 const time=(t-openAt)*rate;
 if(time>=0){experiment.load({t:time});return experiment.frame()}
 return {...experimentAtZero,particles:seeds.map(p=>({a:p.a,u:(p.a?0:.5)+.5*reflect(2*(p.u-(p.a?0:.5)+time*p.du)),v:reflect(p.v+time*p.dv)}))};
}
const experimentAtZero=experiment.frame(),logC=[0];
for(let i=1;i<=96;i++)logC.push(logC[i-1]+Math.log((97-i)/i));
const entropy=t=>{const m=sample(t);return (logC[m.la]+logC[m.lb])/count};
const history=Array.from({length:301},(_,i)=>entropy(openAt+i/30));
const f=n=>+n.toFixed(3),seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const ink='#08090b',dimBlue='#7893aa';
const rect=(x,y,w,h,c,r=0,o=1)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" rx="${r}" opacity="${o}"/>`,
dot=(x,y,r,c,o=1)=>`<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}" opacity="${f(o)}"/>`,
line=(d,c,w=2,o=1,fill='none')=>`<path d="M${d}" stroke="${c}" stroke-width="${w}" opacity="${o}" fill="${fill}" stroke-linecap="round" stroke-linejoin="round"/>`,
group=(s,o=1,tr='')=>o<=0?'':`<g opacity="${f(o)}" transform="${tr}">${s}</g>`,
txt=(x,y,s,size=30,c=paper,face='Latin Modern Roman, serif')=>`<text x="${x}" y="${y}" fill="${c}" text-anchor="middle" font-family="${face}" font-size="${size}">${s}</text>`,
place=(x,y,z=1,r=0)=>`translate(${f(x)} ${f(y)}) scale(${z}) rotate(${f(r)})`;
const palette={'--ink':paper,'--soft':'#8b9cae','--paper':ink,'--trough':'#233348','--accent':hot,'--blue':cold};
const colors=s=>s.replace(/var\((--[a-z]+)\)/g,(_,c)=>palette[c]);
const glow=(id,color,center=color)=>`<radialGradient id="${id}"><stop stop-color="${center}"/><stop offset=".2" stop-color="${color}" stop-opacity=".71"/><stop offset=".56" stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
const defs='<defs>'+glow('flameHalo','#ff501c','#ffdb70')+glow('blueHalo','#179dea','#88efff')+glow('goldHalo','#ffbc35','#ffffb8')+
 '<linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffc349" stop-opacity=".18"/><stop offset="1" stop-color="#ffb233" stop-opacity="0"/></linearGradient>'+
 '</defs>';
const pathGlyph=(d,color)=>'<path d="'+d+'" fill="'+color+'"/>';
const maths=(glyphs,c)=>glyphs.map(([col,d])=>pathGlyph(d,c)).join('');
const widths=[[41,754],[837,1551],[1921,2586],[2950,3491],[3561,4276],[4311,4991]];
const start=gas(0);
const scales=a=>[sqrt(a.P/start.P),a.V/start.V,1,1,1,Math.pow(a.T/start.T,.8)];
// Scale each glyph about its local center at full precision. The T has a
// large source x offset. Rounding its scale before applying the offset had
// magnified a subpixel rounding error into a visible sideways oscillation.
// Lay the equation out backwards from the stationary center of T.
function equation(a){
 // Beyond the range shown during playback, allow full compression
 // without clipping P, losing V, or reversing the growth of T.
 const visual=scales(a);
 if(visual[0]>1.8)visual[0]=2.08-.28*Math.exp((1.8-visual[0])/.28);
 if(visual[1]<.51)visual[1]=.38+.13*Math.exp((visual[1]-.51)/.13);
 const sizes=visual.map(v=>v*.13),spaces=[13,42,40,9,10,0];
 const lengths=sizes.map((s,i)=>(widths[i][1]-widths[i][0])*s+spaces[i]);
 let x=921+lengths[5]/2-lengths.reduce((v,q)=>v+q,0);
 return formula.map(([color,d],i)=>{
  const s=sizes[i],mid=(widths[i][0]+widths[i][1])/2;
  const anchor=i===5?921:x+(lengths[i]-spaces[i])/2;
  const tr=`translate(${anchor} 109) scale(${s}) translate(${-mid} 341)`;
  x+=lengths[i];
  return group(pathGlyph(d,[paper,gold,paper,paper,paper,hot][i]),1,tr);
 }).join('');
}
const flake=seq(6,i=>group(line('0 0V-18M-5 -13L0 -8 5 -13M-3 -17L0 -14 3 -17','#a4eaff',1.9),1,'rotate('+60*i+')'));
const heatPhase=u=>{
 const start=phase(u),step=.0001,end=drive.at(Math.min(4,u+step));
 return [clamp((end.hotHeat-start.hotHeat)/(45*step)),clamp((start.coldHeat-end.coldHeat)/(48*step))];
};
// All glow centers are attached to projected points on the actual bench.
function thermalLight(t,u,toScreen){
 const [gain,loss]=heatPhase(u),[x,y]=toScreen([-287,14,-46]),[a,b]=toScreen([-173,-126,12]);
 const pulse=.95+.035*sin(14*t)+.015*cos(21*t);
 const field=dot(x,y,132+44*gain,'url(#flameHalo)',.44+.49*gain)+dot(a,b,127+15*loss,'url(#blueHalo)',.28+.26*loss);
 let upper=dot(x,y,49*pulse,'url(#goldHalo)',.65+.34*gain);
 // Heat ripples and a group of six-fold ice crystals are visual cues, not thermometers.
 upper+=seq(3,i=>{
  const s=(t*.9+i*.32)%1,X=x-43+20*i+sin(s*6+i)*3,Y=y-10-s*90;
  return line(f(X)+' '+f(Y)+'q-7 -8 0 -17t0 -18',i===1?gold:hot,2.7,sin(s*PI)*(.42+.51*gain));
 });
 upper+=seq(5,i=>{
  const s=(t*.33+i*.2)%1;
  return group(flake,sin(PI*s)**.65*(.9+.1*loss),place(a-96+i*36+8*sin(4*s+2*i),b-114+88*s,.68+.33*sin(PI*s),30*s+i*35));
 });
 return [field,upper];
}
const loopPoint=s=>[918+258*(s.v-drive.vMin)/(drive.vMax-drive.vMin),486-(s.P-78)*2.7];
const pp=p=>p.map(f).join(' ');
// ThermoKit's gamma diagram colors each stroke by the sign of dv.
// The enclosed area is net specific work. Its neutral fill has no temperature scale.
const branch=from=>seq(121,i=>(i?'L':'')+pp(loopPoint(phase(from+i/60))));
const expandPath=branch(0),compressPath=branch(2);
function pvStroke(name,path,color,u){
 const [x,y]=loopPoint(phase(u)),[x1,y1]=loopPoint(phase(u+.002));
 const deg=Math.atan2(y1-y,x1-x)*180/PI;
 return `<path class="${name}" d="M${path}" stroke="${color}" stroke-width="5" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`+
  group(line('-8 -8L2 0 -8 8',color,4.5),1,place(x,y,1,deg));
}
const cycleArtwork=line(expandPath+'L'+compressPath+'Z','none',0,.075,paper)+
 pvStroke('expansion',expandPath,hot,.87)+pvStroke('compression',compressPath,cold,2.94);
function PV(u){
 const [x,y]=loopPoint(phase(u));
 const axes=line('885 200V513H1216',dim,2.8)+line('877 213L885 198 893 213M1202 505L1218 513 1202 521',dim,2.5);
 const letters=group(pathGlyph(formula[0][1],paper),1,place(860,174,.069))+group(pathGlyph(formula[1][1],paper),1,place(1121,580,.069));
 const trail=seq(18,i=>{
  const p=loopPoint(phase(4+u-(18-i)*.018)),q=loopPoint(phase(4+u-(17-i)*.018));
  return line(pp(p)+'L'+pp(q),paper,3.8,(i+1)/20);
 });
 return axes+letters+cycleArtwork+trail+
  dot(x,y,36,'url(#goldHalo)',.86)+dot(x,y,9,gold)+dot(x,y,4.7,paper);
}
// For the close-up only, align the connecting rod with the cylinder axis.
// Begin revealing the crank offset while the camera pulls back.
function rod(t,b,c){
 const k=smooth((t-4.76)/.97),xp=-144-23+46*b.power;
 const [wx,wy]=c.pt([xp,-126,0]),[px,py]=c.pt([-23*cos(b.angle),-126,23*sin(b.angle)]);
 return [wx,wy,px,mix(wy,py,k)];
}
// Cutaway of each crank. The axial offset is taken up by the shaft at
// the hub. The web, rod eye and pin share one projected center, including
// during the reveal. The crank angle, throw and rod lengths stay native.
function drawCrank(c,theta,x,y,tone){
 const radius=TK.linkage.radius,A=[0,y,0],C=[-radius*cos(theta),y,radius*sin(theta)],D=[x,y,0];
 const trace=(a,b,color,w,tag='')=>c.line([a,b],color,w,'none',
   'stroke-linecap="round"'+(tag?' class="'+tag+'"':''));
 const disk=(p,r,fill,tag='')=>{
  const [u,v]=c.pt(p);
  return '<circle cx="'+u+'" cy="'+v+'" r="'+r+'" fill="'+fill+'"'+(tag?' class="'+tag+'"':'')+'/>';
 };
 const web=trace(A,C,ink,14.6)+trace(A,C,paper,12.5)+trace(A,C,tone,8.6,'crank-web');
 const hub=disk(A,7.6,ink)+disk(A,6.45,paper)+disk(A,5,'#233348','crank-hub')+disk(A,2.8,'#8b9cae');
 const shank=trace(C,D,ink,10)+trace(C,D,paper,6,'connecting-rod')+trace(C,D,'#233348',2);
 const journal=disk(C,7.75,ink)+disk(C,6.65,paper)+disk(C,5.1,'#233348')+disk(C,3.8,tone,'crank-pin');
 return '<g class="crank-link">'+web+hub+shank+journal+c.pin(D,4,tone)+'</g>';
}
function gasState(t,u,heat=1){
 const a=gas(t,u);
 return heat===1?a:TK.state(a.n,a.T*heat,a.V);
}
function assembly(t,u=drivePhase(t),particles,geometry,live){
 const E=(a,b)=>smooth((t-a)/(b-a)),a=gasState(t,u,live?.heat),pull=E(4.4,7.95),orbit=E(7.95,13.7),split=E(14.3,16.9),release=E(13.8,15.45);
 const crank=phase(u);
 const b=t<4.2?{...crank,power:liftAt(t,crank.power)}:crank;
 const camera={yaw:23-40*pull+21*orbit+19*split,pitch:-35.26439+31*pull-10*orbit-21*split,perspective:false};
 const engine=TK.gamma({camera,gas:b,path:drive,drawCrank}),c=engine.c;
 const point=c.pt([-145,-126,0]),wide=mix(2.58,1.82,orbit);
 const z=Math.exp(mix(Math.log(7.85),Math.log(wide),pull));
 const cx=mix(point[0],255,pull),cy=mix(point[1],158,pull);
 const X=mix(640,433,pull)+207*E(13.56,15.32),Y=mix(427,360,pull);
 const tr=`translate(${X} ${Y}) scale(${z}) translate(${-cx} ${-cy})`;
 const toScreen=p=>{const [x,y]=c.pt(p);return [X+z*(x-cx),Y+z*(y-cy)]};
 const reveal=E(5.72,6.8),lights=E(6.49,8.15)*(1-E(13.45,14.35));
 // Paused input uses the same projected geometry as the frame, including
 // the short opening stroke, the orbit and both receding cylinder axes.
 if(geometry){
  const power=p=>toScreen([-167+46*(t<4.2?liftAt(t,p):p),-126,0]);
  const slider=p=>toScreen([-302+TK.linkage.hotGap+46*p+48,14,0]);
  geometry.power=[power(0),power(1),power(crank.power)];
  geometry.displacer=[slider(0),slider(1),slider(crank.displacer)];
  geometry.wheel=[toScreen([0,0,0]),toScreen([77,0,0]),toScreen([0,0,-77])];
  if(t<5.86){
   const corner=(s,v)=>toScreen([-181.75+s,-126,18-36*v]);
   geometry.tracer=[corner(0,0),corner(51.5,0),corner(0,1)];
  }
  if(t<14.1||t>=16.9)return '';
 }
 let out='',shine='';
 if(lights>0){
  const [background,detail]=thermalLight(t+(live?.elapsed||0),u,toScreen);
  out+=group(background,lights);shine=group(detail,lights);
 }
 if(reveal<1){
  const [wx,wy,px,py]=rod(t,b,c),d=wx+' '+wy+'L'+px+' '+py;
  const link=line(d,ink,10)+line(d,paper,6)+line(d,'#233348',2)+dot(wx,wy,4.8,paper)+dot(wx,wy,3.35,cold);
  const sleeve=colors(engine.power.split('<g class="crank-link">')[0]).replaceAll('fill-opacity="0.573"','fill-opacity="0.15"');
  const dotsvg=seq(106,i=>{
   const [p,q,r,s,h]=dots[i],D=mix(travel[floor(t*100)],travel[1+floor(t*100)],t*100-floor(t*100)),qLive=live?.particles?.[i];
   const x=-181.75+(a.V/.046-2.5)*(qLive?qLive.u:reflect(2*p+r*D*1.05)),z=18-36*(qLive?qLive.v:reflect(2*q+s*D*1.35));
   const heat=smooth(((a.T-300)/210-.64*h)/.36);
   const color='rgb('+[mix(90,255,heat),mix(210,145,heat),mix(255,81,heat)].map(Math.round).join(',')+')';
   return dot(...c.pt([x,-126,z]),.66,color);
  });
  out+=group(sleeve+'<g class="rod">'+link+'</g>',1-reveal,tr)+group(dotsvg,1-E(4.73,5.86),tr);
 }
 // A persistent lightweight drawing of the cylinders leaves the chassis behind.
 out+=group(colors(engine.model),reveal*(1-release),tr)+shine;
 if(release>0){
  // The same trajectories move from local axial coordinates on the glass
  // sleeves to the flat chambers. They are already in motion at separation.
  const beads=t>=14.1 && t<16.9 ? (particles||sample(t).particles) : null;
  for(let j=0;j<2;j++){
   const start=j?-183:-302,end=j?-104:-146,y=j?-126:14,r=j?20:26;
   const destX=j?920:360,center=(start+end)/2;
   const radius=mix(r,195/z/c.zoom(),split),half=mix((end-start)/2,195/z/c.zoom(),split);
   const mid=c.pt([center,y,0]),dy=split*((350-Y)/z+cy-mid[1]+(j?-40:40)*(1-split));
   const shell=c.tube([center-half,y,0],[center+half,y,0],0,radius,radius,paper,'#233348',.35);
   const dx=((destX-X)/z+cx-mid[0])*split;
   const shift='translate('+dx+' '+dy+')';
   out+=group(group(shell,1,shift),smooth(release*1.9)*(1-E(16.9,17.22)),tr);
   if(geometry){
    const point=(u,v)=>{
     const [a,b]=c.pt([center+half*(4*u-2*j-1),y,radius*(1-2*v)]);
     return [X+z*(a+dx-cx),Y+z*(b+dy-cy)];
    };
    geometry.boxes.push([point(j/2,0),point(j/2+.5,0),point(j/2,1)]);
    continue;
   }
   if(beads){
    const local=beads.filter(p=>p.a===!j);
    const moving=seq(local.length,k=>{
     const p=local[k];
     const horizontal=4*p.u-2*j-1,vertical=1-2*p.v;
     const [u,v]=c.pt([center+half*horizontal,y,radius*vertical]);
     const x=X+z*(u+dx-cx),yc=Y+z*(v+dy-cy);
     return dot(x,yc,mix(j?2.65:3.4,6.2,split),p.a?gold:cold);
    });
    out+='<g class="sleeve-gas">'+group(moving,E(14.1,14.9))+'</g>';
   }
  }
 }
 out+=group(equation(a),1-E(4.15,4.84));
 if(t>7.3&&t<14.32)out+=group(PV(u),E(7.36,8.14)*(1-E(13.4,13.98)));
 return out;
}
const repo='https://github.com/TonyXTYan/ThermoKit';
// The count plot finishes before the closing illustration begins.
// Start with the same 192 positions and the incoming reflected velocities.
// Give the particles a finite contact radius as we move in. After that
// equal masses exchange their normal velocity components on contact.
// The cache is indexed by time so preview, scrubbing and film capture agree.
const closeAt=25, hz=240, radius=7.3, frames=[], closingStats={pairs:0,walls:0};
const lightSeed=rand(72),luminosity=seeds.map(()=>.46+.47*lightSeed());
function makeFinale(){
 const start=sample(closeAt).particles,next=sample(closeAt+1e-6).particles;
 const X=[],Y=[],U=[],V=[];
 for(let i=0;i<count;i++){
  X.push(1280*start[i].u);Y.push(720*start[i].v);
  U.push(1280e6*(next[i].u-start[i].u));V.push(720e6*(next[i].v-start[i].v));
 }
 const energy=()=>U.reduce((s,v,i)=>s+v*v+V[i]*V[i],0);
 closingStats.energyStart=energy();
 const wide=66,heads=new Int16Array(wide*38), links=new Int16Array(count);
 function resolve(i,j,r){
  const dx=X[j]-X[i],dy=Y[j]-Y[i],d2=dx*dx+dy*dy;
  if(d2>=4*r*r||!d2)return;
  const d=sqrt(d2),nx=dx/d,ny=dy/d,delta=r-d/2;
  X[i]-=delta*nx;Y[i]-=delta*ny;X[j]+=delta*nx;Y[j]+=delta*ny;
  const dv=(U[i]-U[j])*nx+(V[i]-V[j])*ny;
  if(dv>0){
   U[i]-=dv*nx;V[i]-=dv*ny;U[j]+=dv*nx;V[j]+=dv*ny;
   closingStats.pairs++;
  }
 }
 const wall=(A,D,i,limit,r)=>{
  if(A[i]<r){A[i]=r;if(D[i]<0){D[i]*=-1;closingStats.walls++}}
  if(A[i]>limit-r){A[i]=limit-r;if(D[i]>0){D[i]*=-1;closingStats.walls++}}
 };
 // Save the post-contact velocities too. This extra state has no effect
 // on the photographed positions, integrator or recorded movie.
 const save=()=>frames.push([X,Y,U,V].map(a=>Float64Array.from(a)));
 save();
 for(let k=1;k<=hz*(30-closeAt);k++){
  const dt=(1-.83*smooth((k-.5)/hz/1.48))/hz,r=radius*smooth(k/hz/.65);
  heads.fill(-1);
  for(let i=0;i<count;i++){
   X[i]+=U[i]*dt;Y[i]+=V[i]*dt;
   wall(X,U,i,1280,r);wall(Y,V,i,720,r);
   const slot=wide*(1+floor(Y[i]/20))+1+floor(X[i]/20);
   for(let row=slot-wide;row<=slot+wide;row+=wide)
    for(let b=row-1;b<=row+1;b++)
     for(let j=heads[b];j>=0;j=links[j])resolve(i,j,r);
   links[i]=heads[slot];heads[slot]=i;
  }
  for(let i=0;i<count;i++){wall(X,U,i,1280,r);wall(Y,V,i,720,r)}
  save();
 }
 closingStats.energyEnd=energy();
}
// Precompute at initialization so the closing reveal never pauses playback.
makeFinale();
function closingSample(t){
 const k=clamp((t-closeAt)/5)*5*hz,l=floor(k),a=frames[l],b=frames[Math.min(l+1,frames.length-1)];
 return seeds.map((p,i)=>({a:p.a,u:mix(a[0][i],b[0][i],k-l)/1280,v:mix(a[1][i],b[1][i],k-l)/720}));
}
function closingField(t,particles){
 const k=clamp((t-closeAt)/5)*5*hz,l=floor(k),a=frames[l],b=frames[Math.min(l+1,frames.length-1)];
 const zoom=smooth((t-closeAt)/1.56),clear=smooth((t-closeAt-.12)/1.18);
 const width=mix(780,1280,zoom),height=mix(390,720,zoom),midY=mix(240,360,zoom);
 return '<g class="closing-gas">'+seq(particles?.length??count,i=>{
  const x=640+width*((particles?particles[i].u:mix(a[0][i],b[0][i],k-l)/1280)-.5);
  const y=midY+height*((particles?particles[i].v:mix(a[1][i],b[1][i],k-l)/720)-.5);
  // A soft vignette quiets the center as the camera reaches the title.
  const d=Math.cbrt((abs(x-640)/400)**3+(abs(y-352)/194)**3);
  const alpha=mix(1,mix(.022,luminosity[particles?.[i]?.shade??(i%count)],smooth((d-1.02)/.54)),clear);
  return dot(x,y,mix(6.2,radius,zoom),(particles?particles[i].a:i<96)?gold:cold,alpha);
 })+'</g>';
}
function experimentView(t,manual,geometry,live){
 const E=(a,b)=>smooth((t-a)/(b-a)),m=sample(t),dock=E(17.8,19.55),lift=E(18.33,19.95),finale=E(24.45,25.05);
 const space=85*(1-dock),left=250-space,right=1030+space;
 if(geometry){
  if(t<closeAt){
   const y=155-110*lift;
   for(const x of [left,right-390])geometry.boxes.push([[x,y],[x+390,y],[x,y+390]]);
  }else{
   const zoom=smooth((t-closeAt)/1.56),width=mix(780,1280,zoom),height=mix(390,720,zoom),y=mix(240,360,zoom)-height/2;
   for(const x of [640-width/2,640])geometry.boxes.push([[x,y],[x+width/2,y],[x,y+height]]);
  }
  return '';
 }
 const rise=390*E(19.5,19.99),cap=1-E(19.85,20);
 const tank=(x,side)=>rect(x,155,390,390,'#122030',0,.52)+line(x+' 155h390M'+x+' 545h390M'+(side?x+390:x)+' 155v390',paper,4)+
  group(line((side?x:x+390)+' 155v'+(390-rise),gold,5),cap);
 const midpoint=line('640 156V544',dim,2.2,.58).replace('stroke-width','stroke-dasharray="6 10" stroke-width');
 const particles=t>=closeAt?'':seq(manual?.length??count,i=>{const p=(manual||m.particles)[i];return dot(250+780*p.u+(p.a?-space:space),155+390*p.v,6.2,p.a?gold:cold)});
 const cells=group(tank(left,false)+tank(right-390,true),E(16.9,17.22))+
  group(midpoint,E(19.85,20.22));
 let out=group(cells,1-finale,place(0,-110*lift));
 out+=t<closeAt?group('<g class="box-gas">'+particles+'</g>',1,place(0,-110*lift)):closingField(t,manual);
 if(t<closeAt){
 // Exact finite-count microstate multiplicity, traced up to the present sample.
 const n=Math.max(0,Math.min(150,Math.round((t-openAt)*30)));
 const points=seq(n+1,i=>(i?'L':'')+f(286+i*5.538)+' '+f(659-259*history[i]));
 const x=286+n*5.538,y=659-259*history[n];
 const chart=line('280 458V663H1130',dim,2.7)+line('272 471L280 456 288 471M1118 655L1133 663 1118 671',dim,2.5)+
  line(points+'L'+f(x)+' 661H286Z','none',0,1,'url(#shade)')+line(points,gold,4.25)+
  dot(x,y,33,'url(#goldHalo)',.8)+dot(x,y,7.5,gold)+dot(x,y,4,paper)+
  group(maths(logLabel,paper),1,place(77,563,.052));
 const kChart=E(19.65,20.13)*(1-E(24.42,25));
 const active=t>=20&&live&&live.history?.length&&(live.elapsed>0||live.edited||live.game);
 if(active){
  const gain=live.edited||live.game?1:smooth(live.elapsed/.22);
  out+=group(chart,kChart*(1-gain),place(0,24*finale));
  out+=group(liveGraph(t,live),gain);
 }else out+=group(chart,kChart,place(0,24*finale));

 }
 out+=group(txt(640,236,'Entropy Works',74),E(25.78,26.48),place(0,12*(1-E(25.78,26.48))));
 out+=group(txt(640,407,'ThermoKit',152),E(25.98,26.73));
 if(t>=26.35)out+=group('<a href="'+repo+'" target="_blank" rel="noopener noreferrer" aria-label="ThermoKit on GitHub">'+
  txt(640,525,'github.com/TonyXTYan/ThermoKit',48,cold,'Latin Modern Sans, sans-serif')+'</a>',E(26.35,26.95));
 return out;
}
// Gold is the actual history up to the handoff. Its abscissas are
// negative seconds. Live clock zero marks the first editable state.
function liveGraph(t,live){
 const game=live.game,age=game?0:t-openAt,now=game?100-game.credits:live.elapsed;
 const origin=game?0:Math.max(-age,now-14);
 const end=game?Math.max(20,Math.ceil(now/20)*20):Math.max(5-age,now),scale=830/(end-origin);
 const X=a=>286+(a-origin)*scale,Y=q=>659-259*q;
 const path=(a,tone,w)=>a.length>1?line(a.map(([s,v])=>f(X(s))+' '+f(Y(v))).join('L'),tone,w):'';
 const ref=[];
 for(let i=0;i/30<age&&i<history.length;i++)if(i/30-age>=origin)ref.push([i/30-age,history[i]]);
 if(origin<=0)ref.push([0,live.initialLog]);
 const points=live.history.filter(p=>p[0]>=origin);
 const level=measure(live.particles).log;
 if(!points.length||points.at(-1)[0]<now)points.push([now,level]);
 else points[points.length-1]=[now,level];
 let axes=line('280 458V663H1130',dim,2.7)+line('272 471L280 456 288 471M1118 655L1133 663 1118 671',dim,2.5)+
  group(maths(logLabel,paper),1,place(77,563,.052));
 const step=game?end/5:end-origin>9?2:1;
 for(let j=Math.ceil(origin/step)*step;j<=end+.00001;j+=step){
  const x=X(j);
  axes+=line(f(x)+' 663v8',dim,2)+txt(x,697,String(j),24,j===0?paper:dim,'serif');
 }
 const x=X(now),y=Y(level);
 // Empty intervals are gaps. Never draw a path to zero as if N = 0 were sorted.
 const segments=[];
 let run=[];
 for(const p of points){
  if(p[1]==null){if(run.length)segments.push(run);run=[]}
  else run.push(p);
 }
 if(run.length)segments.push(run);
 if(live.game){
  const goal=f(Y(live.game.target));
  axes+=line('285 '+goal+'H1116',gold,2.8,.78).replace('stroke-width','stroke-dasharray="10 9" stroke-width');
  axes+=txt(1181,goal+10,live.game.target.toFixed(2),31,gold,'serif');
  axes+=txt(445,32,'← Gold',34,gold)+txt(835,32,'Blue →',34,cold);
  axes+=line('252 46H637',gold,live.game.filter==='gold'?6:3)+line('643 46H1028',cold,live.game.filter==='blue'?6:3);
  if(game.status==='won')axes+=txt(640,31,'Sorted!',30,paper);
 
 }
 const marker=level==null?txt(711,569,'No particles',34,dim,'serif'):
  dot(x,y,27,'url(#blueHalo)',.85)+dot(x,y,8,cold)+dot(x,y,4,paper);

 return '<g class="live-history">'+axes+txt(1190,696,game?'effort':'t / s',26,dim,'serif')+
  '<g class="recorded">'+path(ref,gold,4.25)+'</g>'+
  '<g class="trace">'+segments.map(s=>path(s,cold,4.25)).join('')+'</g>'+marker+'</g>';
}
// The derivative of a mirrored coordinate immediately after contact.
const signed=(x,v)=>{
 const n=floor(x);
 return x===n?(n%2?-abs(v):abs(v)):(n%2?-v:v);
};
function launch(t){
 if(t<5.86){
  const k=floor(t*100),D=mix(travel[k],travel[k+1],t*100-k);
  const w=(gas(t).V/.046-2.5)/51.5,h=36/51.5,d=(travel[k+1]-travel[k])*100;
  return dots.map(([x,y,r,s])=>{
   const a=2*x+r*D*1.05,b=2*y+s*D*1.35;
   return {u:reflect(a),v:reflect(b),vx:w*signed(a,r*1.05*d),vy:h*signed(b,s*1.35*d)};
  });
 }
 if(t<=14.1)return null;
 if(t<25){
  const a=(t-20)*rate;
  return sample(t).particles.map((p,i)=>{
   const s=seeds[i],x=s.u+a*s.du,y=s.v+a*s.dv;
   return {...p,vx:rate*signed(t<20?2*(x-(p.a?0:.5)):x,s.du),vy:rate*.5*signed(y,s.dv)};
  });
 }
 const k=clamp((t-25)/5)*5*hz,j=Math.min(frames.length-1,floor(k+1e-6)),cells=frames[j];
 const slowdown=1-.83*smooth((j+.5)/hz/1.48);
 return closingSample(t).map((p,i)=>({...p,vx:cells[2][i]*slowdown/1280,vy:cells[3][i]*slowdown/1280}));
}
// C(n,k) is computed in log space. Work with the smaller of k and n-k
// so pure compartments return zero exactly even after a population edit.
const logFact=[0];
function logBinomial(n,k){
 for(let j=logFact.length;j<=n;j++)logFact[j]=logFact[j-1]+Math.log(j);
 k=Math.min(k,n-k);
 return k===0?0:logFact[n]-logFact[k]-logFact[n-k];
}
function measure(particles){
 let la=0,lb=0,na=0,nb=0;
 for(const p of particles){
  if(p.a){na++;if(p.u<.5)la++}
  else {nb++;if(p.u<.5)lb++}
 }
 const n=na+nb;
 return {na,nb,la,lb,log:n?(logBinomial(na,la)+logBinomial(nb,lb))/n:null};
}
function snapshot(t){
 const geometry={boxes:[]};
 if(t<16.9)assembly(t,drivePhase(t),null,geometry);
 if(t>=16.9)experimentView(t,null,geometry);
 const particles=t<=14.1?null:t<25?sample(t).particles:closingSample(t);
 const kind=t<5.86?'gas':t<=14.1?'engine':t<15.45?'handoff':t<20?'separated':t<25?'mixing':'finale';
 return {time:t,kind,geometry,particles,phase:drivePhase(t)};
}
function svg({time:t,phase:u,live},box){
 const particles=live?.particles;
 const streaks=live?.marks?.map(([a,b,o,tone])=>line(pp(a)+'L'+pp(b),tone||'#ffac87',3.6,o)).join('')||'';
 const art=(t<17.3?assembly(t,u,particles,null,live):'')+(t>=16.9?experimentView(t,particles,null,live):'');
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${box.width}mm" height="${box.height}mm" viewBox="0 0 1280 720" role="img" aria-label="Ideal gas, gamma Stirling engine and entropy of mixing">${defs}${rect(0,0,1280,720,ink)}${art}${streaks}</svg>`;
}
globalThis.TeXCast.component('thermo-take',{svg,mount(el,p,b){function update(q){el.style.zIndex=q.time>=26.35?'2':'';el.innerHTML=svg(q,b);el.firstChild.style.cssText='width:100%;height:100%;display:block'}update(p);return {update,destroy(){el.replaceChildren()}}},snapshot,launch,gasState,measure,sample,history,phase,gas,rod,scales,loopPoint,drivePhase,liftAt,equation,closingStats,closingField});
})();
