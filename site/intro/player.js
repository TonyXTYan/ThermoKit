/* The native TeXCast component remains the only renderer. Its public setUser
   API drives the linear time track and the optional, disposable hand controls.
   A pause freezes the cinematic clock. The sandbox advances separately. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const root=$('deck'),toggle=$('toggle'),slider=$('seek'),reset=$('reset'),help=$('help'),notes=$('notes');
const deck=TeXCast.deck,component=TeXCast.components['thermo-take'];
const track=JSON.parse($('heat').dataset.tweens)[0].tracks.time;
const end=track.keys.at(-1).value;
const mq=matchMedia('(prefers-reduced-motion: reduce)');
const sceneNames={gas:'Ideal gas',engine:'Stirling engine',handoff:'Cylinder separation',separated:'Two gases',mixing:'Mixing',finale:'Particle field'};
const at=new URLSearchParams(location.search).get('t');
const direct=at!==null&&at.trim()!==''&&Number.isFinite(+at);
const timeAtStart=direct?Math.max(0,Math.min(end,+at)):location.hash==='#heat.2'?end:0;
let time=timeAtStart,playing=false,study=null,last=0,carry=0,raf=0,pointer=null,away=0,w=false,seen=true;
let running=!mq.matches,simLast=null,simCarry=0,mode='auto';
const run=$('run'),energy=$('energy'),modeButtons=['auto','stir','burst','pull','heat-tool','cool','add','remove'].map($);
const species=$('species'),challenge=$('challenge'),exit=$('exit'),score=$('score');
let saved=null,aim=false,nextExchange={add:0,remove:0},wasRunning=false,terminal='';
const toolHints={
 stir:'Drag to carry · Hold to swirl',burst:'Hold to push away',pull:'Hold to gather · Drag to guide',
 heat:'Hold to heat nearby pairs',cool:'Hold to cool nearby pairs',
 add:'Add near the cursor · Max 320',remove:'Hold to remove nearby dots'
};
const repo=document.createElement('a');
repo.id='repo';repo.href='https://github.com/TonyXTYan/ThermoKit';repo.target='_blank';
repo.rel='noopener noreferrer';repo.hidden=true;
repo.setAttribute('aria-label','Open ThermoKit on GitHub');
root.append(repo);
const digits=(n,k=1)=>n.toFixed(k);
const cap=(x,l,h)=>Math.max(l,Math.min(h,x));
const activeComponent=()=>root.querySelector('[data-component="heat"]');
const liveRing=document.createElementNS('http://www.w3.org/2000/svg','svg');
liveRing.id='ring';liveRing.setAttribute('aria-hidden','true');liveRing.setAttribute('viewBox','0 0 1280 720');
const ns=liveRing.namespaceURI;
liveRing.setAttribute('hidden','');
liveRing.innerHTML='<defs><radialGradient id="softField"><stop stop-color="currentColor" stop-opacity=".16"/><stop offset=".6" stop-color="currentColor" stop-opacity=".08"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient></defs>'+
 '<g id="focusArea"><circle id="brushWash" fill="url(#softField)" /><circle id="brushEdge" fill="none" stroke="currentColor" stroke-width="1.7"/>'+
 '<path id="direction" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+
 '<circle id="pulse" fill="none" stroke="currentColor" stroke-width="2.1" opacity="0"/></g>'+
 '<g id="targets" fill="none" stroke-width="1.7"/>'+
 '<path id="cursorTool" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.7"/>';
root.append(liveRing);
root.setAttribute('tabindex','0');root.setAttribute('role','application');
root.setAttribute('aria-label','ThermoKit interactive film');
root.setAttribute('aria-describedby','keys hint');
const colors={auto:'#b2ebff',stir:'#9ee4ff',pull:'#c9b4ff',burst:'#ffa388',heat:'#ff8969',cool:'#88dbff',add:'#ffda85',remove:'#ffa1a1'};
let focusPoint=null,lastShape='',keyGrip=false;
const markers=[],focusArea=$('focusArea'),targets=$('targets'),tip=$('cursorTool');
const sector=(x,y,angle,r)=>[x*Math.cos(angle)-y*Math.sin(angle),x*Math.sin(angle)+y*Math.cos(angle)].map(a=>(a*r).toFixed(2)).join(' ');
function brushShape(r){
 const id=mode==='auto'?'stir':mode;
 const color=colors[id];
 liveRing.style.color=color;
 for(const name of ['brushEdge','brushWash'])$(name).setAttribute('r',r);
 let path='';
 for(let i=0;i<4;i++){
  const t=i*Math.PI/2,pt=(x,y)=>sector(x,y,t,r);
  if(id==='pull')path+='M'+pt(.95,-.072)+'L'+pt(.84,0)+'L'+pt(.95,.072);
  else if(id==='burst')path+='M'+pt(.87,-.072)+'L'+pt(.98,0)+'L'+pt(.87,.072);
  else if(id==='stir')path+='M'+pt(.97,-.17)+'Q'+pt(1,0)+' '+pt(.97,.17)+'L'+pt(.91,.08);
  else if(id==='heat'||id==='cool')path+='M'+pt(.84,-.17)+'Q'+pt(.88,0)+' '+pt(.84,.17);
  else path+='M'+pt(.91,0)+'L'+pt(1.04,0);
 }
 $('direction').setAttribute('d',path);
 const icon=({add:'M-10 0H10M0 -10V10',remove:'M-10 0H10',heat:'M-6 7C0 1 -11 -2 -5 -9M4 8C10 2 -1 -2 5 -8',
  cool:'M0 -9V9M-8 -5L8 5M-8 5L8 -5',stir:'M-2 1a4 4 0 1 0 7 -3a8 8 0 1 0 -4 10'})[id];
 tip.setAttribute('d',icon||'M-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0');
}
function ring(p){
 if(!p||playing||!study||score.dataset.status&&score.dataset.status!=='playing'){
  focusPoint=null;liveRing.setAttribute('hidden','');return;
 }
 const [x,y,r]=p,held=!!pointer||keyGrip;
 focusPoint=p;
 liveRing.removeAttribute('hidden');
 const id=mode+':'+r;
 if(lastShape!==id){brushShape(r);lastShape=id}
 liveRing.classList.toggle('pressed',held);
 const place='translate('+x+' '+y+')';
 focusArea.setAttribute('transform',place);tip.setAttribute('transform',place);
 const pts=study.targets(p);
 const size=study.kind==='gas'?8:time<16?6.8:10;
 for(let i=0;i<pts.length;i++){
  if(!markers[i])markers[i]=document.createElementNS(ns,'circle');
  const c=markers[i],[cx,cy,d,col]=pts[i];
  c.setAttribute('cx',cx.toFixed(2));c.setAttribute('cy',cy.toFixed(2));
  c.setAttribute('stroke',col);c.setAttribute('r',size);
  c.setAttribute('opacity',((held?.66:.57)*Math.min(1,Math.sqrt(12/pts.length))*(1-.72*(d/r)**2)).toFixed(2));
  if(!c.parentNode)targets.append(c);
 }
 while(targets.children.length>pts.length)targets.lastElementChild.remove();
 const wave=$('pulse');
 const age=study.age;
 const moving=held&&running&&!mq.matches&&['burst','pull','cool','heat'].includes(mode);
 if(moving){
  const f=(age*1.85)%1;
  const advance=(mode==='pull'||mode==='cool')?1-f:f;
  wave.setAttribute('r',r*(.24+.7*advance));
  wave.setAttribute('opacity',(.48*Math.sin(Math.PI*f)).toFixed(2));
 }else wave.setAttribute('opacity',0);
}

function wake(){
 document.body.classList.add('awake');
 clearTimeout(away);away=setTimeout(()=>document.body.classList.remove('awake'),1900);
}
const cell=(symbol,value,unit='',tone='')=>'<span><b class="'+tone+'">'+symbol+'</b> '+value+(unit?' <small>'+unit+'</small>':'')+'</span>';
const signed=(x,n=2)=>(x>=0?'+':'−')+digits(Math.abs(x),n);
const text=(el,x)=>{if(el.textContent!==x)el.textContent=x};
const html=(el,x)=>{if(el.innerHTML!==x)el.innerHTML=x};
function describe(){
 const v=study.values(),k=v.kind,g=v.game,over=g&&g.status!=='playing';
 const hasParticles=v.N0>0,binary=hasParticles&&k!=='gas',showGame=!!g;
 if(over){running=false;simLast=null}
 let name=sceneNames[k],hint='',items='',notice='Play or seek restores film';
 if(k==='gas'){
  items=cell('P*',digits(v.P),'kPa')+cell('V',digits(v.V,3),'L','gold')+cell('T*',digits(v.T),'K','hot');
  hint=toolHints[mode]||'Slide the piston';
  notice='* Equilibrium equivalent';
 }else if(k==='engine'||k==='handoff'&&v.tool!=='brush'){
  items=cell('θ',digits(v.angle*180/Math.PI)+'°','','blue')+cell('P',digits(v.P),'kPa')+cell('v',digits(v.v,3),'m³/kg','gold');
  hint=time<6.4?'Slide the piston to turn the crank.':'Turn the rim or slide a piston.';
 }else{
  const left=k==='mixing';
  items=cell('Gold',left?v.la+'/'+v.na:v.na,'','gold')+cell('Blue',left?v.lb+'/'+v.nb:v.nb,'','blue');
  items+=left?cell('ln Ω / N',v.log===null?'—':digits(v.log,4),'','blue'):
   k==='finale'?cell('Hits',v.impacts):cell('N',v.N);
  hint=toolHints[mode]||(k==='handoff'?'Turn the rim or stir the dots':'Drag to stir');
  if(k==='mixing'){
   notice='<span class="gold">Recorded</span> · <span class="blue">Live</span> · Left / total';
   if(!v.N)hint='Empty · Add to start again';
  }else if(time<20)notice='Gate closed until 20 s';
 }
 if(g){
  const label=({playing:'Sort',won:'Sorted!',budget:'Effort spent',timeout:'Time up'})[g.status];
  name=label;
  text(score,g.correct+' / '+v.N+' correct');
  Object.assign(score.dataset,{score:g.correct,goal:g.goal,status:g.status,credits:g.credits});
  items=cell('ln Ω / N',digits(v.log,4),'','blue')+cell('Effort',digits(g.credits,1)+' left','','gold');
  hint=over?'Reset to replay · Exit to return':v.filter==='gold'?'Sweep gold left · Switch to blue':v.filter==='blue'?'Sweep blue right · Switch to gold':'Gold left · Blue right';
  if(!over&&mode!=='stir')hint=toolHints[mode]||hint;
  notice=over?(g.status==='won'?'Target reached':'Try sorting with Stir'):'Goal ≥ 168 correct · ln Ω / N ≤ 0.35';
  if(over&&terminal!==g.status){terminal=g.status;setTimeout(announce,0)}
 }else{
  delete score.dataset.status;
  terminal='';
 }
 if(!running&&toolHints[mode]&&!over){
  hint=({stir:'Drag to carry · Tap to swirl',pull:'Tap or drag to attract',burst:'Tap or drag to repel',heat:'Tap a pair to heat',cool:'Tap a pair to cool',remove:'Tap to remove up to three'})[mode]||hint;
  if(g&&mode==='stir')hint=v.filter==='gold'?'Sweep gold left · Switch to blue':v.filter==='blue'?'Sweep blue right · Switch to gold':'Gold left · Blue right';
 }
 if(binary&&!v.N)hint='Empty · Add to start again';
 else if(!over&&v.message)hint=v.message;
 else if(!over&&v.capped&&['burst','heat','add'].includes(mode))hint='Energy limit · Try Cool';
 score.hidden=!g;
 text($('scene-name'),name);html($('hint'),hint);html($('notice'),notice);html($('reading'),items);
 const d=energy.dataset;
 for(const key of ['K','K0','N','N0','work','Win','Wout','thermal','Q','Qin','Qout','Ein','Eout','added','removed','fluctuation'])d[key.toLowerCase()]=v[key];
 let budget='';
 if(k==='gas'){
  budget='U '+digits(v.U)+' J · Stroke '+signed(v.thermal*v.joules,1)+' · W '+signed(v.work*v.joules,1)+' · Q '+signed(v.Q*v.joules,1)+' J';
 }else if(hasParticles){
  budget='K/K₀ '+digits(v.K/v.K0,2)+' · W '+signed(v.work/v.K0)+' · Q '+signed(v.Q/v.K0);
  if(v.added||v.removed)budget+=' · Flow '+signed((v.Ein-v.Eout)/v.K0,3);
  else if(g)budget+=' · 96 + 96 fixed';
  else if(k==='mixing'||k==='finale')budget+=' · N '+v.N;
 }else budget='90° lead · 900 K / 300 K';
 energy.title=k==='gas'?'Energy terms in joules. Open help for the ledger.':hasParticles?'All energy terms use the initial kinetic energy K₀. Open help for the ledger.':'';
 html(energy,budget);
 text($('elapsed'),g?digits(g.remaining)+' s left':digits(v.elapsed)+' s');
 text(run,running?'Pause sim':'Run sim');run.disabled=!!over;
 run.setAttribute('aria-label',running?'Pause simulation':'Run simulation');
 for(const el of modeButtons){
  el.hidden=!hasParticles||(!v.canExchange&&['add','remove'].includes(el.id))||(showGame&&el.id==='auto');
  el.disabled=!!over||el.hidden;
  el.setAttribute('aria-pressed',String((el.id==='heat-tool'?'heat':el.id)===mode));
 }
 $('tools').hidden=!hasParticles;$('pick').hidden=!binary;
 if(species.value!==v.filter)species.value=v.filter;
 species.disabled=!!over||!binary;
 species.dataset.filter=v.filter;
 challenge.hidden=showGame;exit.hidden=!showGame;
 reset.disabled=!g&&!study.edited;
 reset.title=g?'Restart the game (R)':'Restore the paused frame (R)';
 reset.setAttribute('aria-label',g?'Restart game':'Reset this frame');
 document.body.classList.toggle('game',showGame);
 root.dataset.scene=k;root.dataset.mode=mode;root.dataset.species=v.filter;
 if(!root.matches(':hover')||pointer||!root.dataset.tool)root.dataset.tool=v.tool;
}
function announce(){
 if(!study||playing)return;
 $('status').textContent=[$('scene-name').textContent,score.hidden?'':score.textContent,
  $('elapsed').textContent,...Array.from($('reading').children,n=>n.textContent),
  $('energy').textContent,$('hint').textContent,$('notice').textContent].join(', ');
}
function ledger(){
 const v=study.values(),container=$('ledger');
 if(!v.N0){text(container,'The current engine model uses a prescribed phase.');return}
 const unit=v.joules?'J':'K₀',f=v.joules||1/v.K0;
 const row=(label,x)=>'<div><span>'+label+'</span><b>'+digits(f*x,4)+' '+unit+'</b></div>';
 html(container,row('Initial energy',v.K0)+row('Work supplied',v.Win)+row('Work recovered',v.Wout)+row('Net work W',v.work)+row('Heat in',v.Qin)+row('Heat out',v.Qout)+
 (v.joules?row('Stroke',v.thermal):row('Particles in ('+v.added+')',v.Ein)+row('Particles out ('+v.removed+')',v.Eout))+
 row('Current energy',v.K)+row('Of which, fluctuations',v.fluctuation)+
 (v.joules?'':'<div><span>RMS speed</span><b>'+(v.N?digits(Math.sqrt(2*v.K/v.N),4)+' widths/s':'—')+'</b></div>'));
}
function display(q){
 deck.setUser(0,{heat:q});
 // A stable focus target survives redraws of the closing SVG.
 repo.hidden=q.time<26.35;
 activeComponent().inert=q.time>=26.35;
}
function timing(){
 slider.value=time;
 slider.style.setProperty('--pos',100*time/end+'%');
 slider.setAttribute('aria-valuetext',digits(time,2)+' of '+end+' seconds');
 $('clock').textContent='0:'+String(Math.floor(time)).padStart(2,'0');
}
function transport(){
 document.body.classList.toggle('playing',playing);
 const title=playing?'Pause film':(saved?.time??time)>=end?'Replay film':'Play film';
 toggle.setAttribute('aria-label',title);
 toggle.title=title+' (Space)';
 if(playing){
  delete root.dataset.tool;delete root.dataset.scene;reset.disabled=true;
  root.setAttribute('aria-label','ThermoKit film. Press Space to pause.');
 }else{
  root.setAttribute('aria-label','Interactive frame at '+digits(time,2)+' seconds');
  describe();
 }
}
let paint=0;
function queuePaint(){
 if(paint)return;
 paint=requestAnimationFrame(()=>{
  paint=0;
  if(!playing&&study&&pointer)redraw();
 });
}
function release(){
 if(paint){cancelAnimationFrame(paint);paint=0}
 if(keyGrip){study?.drop(false);keyGrip=false}

 if(pointer&&root.hasPointerCapture(pointer.id))root.releasePointerCapture(pointer.id);
 pointer=null;delete root.dataset.held;ring(null);
}
function frame(now){
 raf=0;
 if(document.hidden||!seen){last=0;simLast=null;return}
 if(!playing){
  if(!running||!study||notes.open)return;
  if(simLast!==null)simCarry+=Math.min(.1,Math.max(0,(now-simLast)/1000));
  simLast=now;
  // Bounded fixed-step batches. Never catch up by tunneling through a wall.
  const n=Math.min(24,Math.floor(simCarry*240+1e-7));
  if(n>=((pointer||keyGrip)&&root.dataset.tool==='brush'?4:8)){
   if(paint){cancelAnimationFrame(paint);paint=0}
   simCarry-=n/240;study.step(n);display(study.params());describe();
   if(focusPoint)ring(focusPoint);
  }
  schedule();return;
 }
 // Present at the approved film cadence. Keep fractional elapsed time
 // instead of advancing the simulation by one step per monitor refresh.
 if(last)carry+=Math.max(0,now-last)/1000;
 last=now;
 const ticks=Math.floor((carry+.0005)*30);
 if(ticks<1){schedule();return}
 carry-=ticks/30;
 time=Math.min(end,Math.round((time+ticks/30)*3e8)/3e8);
 display({time});timing();
 if(time>=end){pause();return}
 schedule();
}
function schedule(){
 if(!notes.open&&(playing||running&&study)&&!raf&&seen&&!document.hidden)raf=requestAnimationFrame(frame);
}
function stopClock(){
 cancelAnimationFrame(raf);raf=0;last=0;carry=0;simLast=null;simCarry=0;
}
function setRun(on){
 if(study?.values().game?.status&&study.values().game.status!=='playing')return;
 running=on;simLast=null;
 if(!playing&&study){
  if(!on){cancelAnimationFrame(raf);raf=0}
  describe();announce();schedule();
 }
}
function switchMode(id){
 if(playing||!study||!study.values().N0||$(id).disabled)return;
 release();study.drop();mode=id==='heat-tool'?'heat':id;study.mode(mode);
 root.dataset.tool=study.values().tool;describe();announce();ring(study.cursor);
}
function filter(name){
 if(playing||!study||species.disabled)return;
 release();study.drop();study.species(name);if(saved)display(study.params());describe();announce();
}
function showHelp(){
 if(pointer||keyGrip){study?.drop(false);release()}
 pause();wasRunning=running;setRun(false);ledger();notes.showModal();
}
notes.addEventListener('close',()=>{if(wasRunning)setRun(true)});
function startGame(){
 if(!study||playing)return;
 release();stopClock();study.drop();
 if(!saved)saved={time,study,mode,running};
 terminal='';time=23;running=false;mode='stir';
 study=ThermoStudy(component,time,true);
 display(study.params());timing();transport();wake();announce();
 root.focus({preventScroll:true});
}
function exitGame(){
 if(!saved)return;
 release();stopClock();
 ({time,study,mode,running}=saved);saved=null;
 display(study.params());timing();transport();wake();announce();schedule();
 root.focus({preventScroll:true});
}
function restore(){
 if(saved)startGame();else seek(time);
 root.focus({preventScroll:true});
}
function prepare(){
 nextExchange={add:0,remove:0};study=ThermoStudy(component,time);mode='auto';simLast=null;simCarry=0;
 transport();wake();schedule();
}
function pause(){
 if(!playing&&study)return;
 playing=false;stopClock();prepare();
}
function seek(t){
 if(saved){running=saved.running;saved=null}
 release();playing=false;stopClock();
 time=cap(t,0,end);
 display({time});timing();prepare();
}
function play(){
 if(playing)return;
 if(saved){time=saved.time;running=saved.running;saved=null}
 document.body.classList.remove('game');
 release();stopClock();
 // Always return to the filmed state at the same instant before advancing.
 if(time>=end)time=0;
 display({time});timing();
 study=null;playing=true;last=0;carry=0;
 transport();wake();schedule();
}
function flip(){playing?pause():play()}
function redraw(){
 display(study.params());
 describe();
 ring(study.cursor);
}
function point(e){
 const s=activeComponent().querySelector('svg'),m=s.getScreenCTM().inverse();
 const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m);
 return [cap(p.x,0,1280),cap(p.y,0,720)];
}
// Chromium can suppress a compatibility click immediately after a pan,
// even when the next touch starts and ends on a button. Handle that tap
// directly and suppress only its synthetic click. Keep keyboard and mouse
// activation native. Never activate after a drag off the target.
let buttonTap=null;
$('panel').addEventListener('touchstart',e=>{
 const button=e.target.closest('button'),t=e.touches[0];
 buttonTap=button&&!button.disabled&&e.touches.length===1?{button,x:t.clientX,y:t.clientY}:null;
},{passive:true});
$('panel').addEventListener('touchcancel',()=>buttonTap=null);
$('panel').addEventListener('touchend',e=>{
 const tap=buttonTap;buttonTap=null;
 if(!tap||!e.cancelable||e.touches.length)return;
 const {clientX:x,clientY:y}=e.changedTouches[0];
 if(Math.hypot(x-tap.x,y-tap.y)>14||!tap.button.contains(document.elementFromPoint(x,y)))return;
 e.preventDefault();tap.button.click();
},{passive:false});
run.addEventListener('click',()=>setRun(!running));
for(const el of modeButtons)el.addEventListener('click',()=>switchMode(el.id));
toggle.addEventListener('click',flip);
reset.addEventListener('click',restore);
challenge.addEventListener('click',startGame);
exit.addEventListener('click',exitGame);
species.addEventListener('change',()=>filter(species.value));
slider.addEventListener('input',()=>seek(+slider.value));
help.addEventListener('click',showHelp);
root.addEventListener('pointerdown',e=>{
 if(e.button||!e.isPrimary||pointer)return;
 if(e.target.closest('a')){pause();return}
 e.preventDefault();
 root.focus({preventScroll:true});
 const fromPlay=playing;
 if(!fromPlay&&['add','remove'].includes(mode)){
  if(e.timeStamp<nextExchange[mode])return;
  nextExchange[mode]=e.timeStamp+85;
 }
 if(playing)pause();
 if(keyGrip)release();
 const xy=point(e);
 if(saved&&xy[1]<45&&xy[0]>=260&&xy[0]<=1020){
  filter(xy[0]<640?'gold':'blue');return;
 }
 pointer={id:e.pointerId,xy,moved:false,fromPlay};
 root.setPointerCapture(e.pointerId);
 root.dataset.held='';
 root.dataset.tool=study.grab(xy,!fromPlay);
 if(!fromPlay)redraw();
});
root.addEventListener('pointermove',e=>{
 wake();
 if(playing)return;
 if(!pointer){
  if(!e.isPrimary||keyGrip)return;
  const p=point(e),tool=study.choose(p);
  if(saved&&p[1]<45&&p[0]>=260&&p[0]<=1020){root.dataset.tool='pick';ring(null);return}
  root.dataset.tool=tool;
  ring(tool==='brush'&&!e.target.closest('a')?[...p,study.cursor?.[2]||82]:null);
  return;
 }
 if(e.pointerId!==pointer.id)return;
 const p=point(e);
 if(!pointer.moved&&Math.hypot(p[0]-pointer.xy[0],p[1]-pointer.xy[1])<3)return;
 pointer.moved=true;
 if(root.dataset.tool==='brush'){
  // Honor coalesced turns, skipping redundant near-collinear samples. Render
  // the full scene only once per refresh. The lightweight tip updates now.
  const samples=e.getCoalescedEvents?.()||[];
  if(samples.length>1){
   const m=activeComponent().querySelector('svg').getScreenCTM().inverse();
   for(let i=0;i<samples.length-1;i+=Math.ceil(samples.length/8)){
    const v=samples[i],q=new DOMPoint(v.clientX,v.clientY).matrixTransform(m);
    study.move([cap(q.x,0,1280),cap(q.y,0,720)]);
   }
  }
  study.move(p);
  ring(study.cursor);queuePaint();
 }else{study.move(p);redraw()}
});
function drop(e){
 if(!pointer||e.pointerId!==pointer.id)return;
 const tap=e.type==='pointerup'&&!pointer.moved&&!pointer.fromPlay;
 const show=e.type==='pointerup'&&e.pointerType==='mouse'&&root.matches(':hover')&&!pointer.fromPlay;
 if(e.type==='pointerup'&&pointer.moved)study.move(point(e));
 study.drop(tap);release();display(study.params());describe();if(show)ring(study.cursor);announce();
}
for(const event of ['pointercancel','lostpointercapture','pointerup'])root.addEventListener(event,drop);
root.addEventListener('pointerleave',()=>{if(!pointer)ring(null)});
root.addEventListener('blur',()=>{if(keyGrip)release();else if(!pointer)ring(null)});
document.body.addEventListener('click',e=>e.stopPropagation());
window.addEventListener('keydown',e=>{
 if(e.metaKey||e.altKey||e.ctrlKey)return;
 // The default deck keyboard handler also binds Space, arrows and Home.
 // Give the scrubber, buttons and dialogue their native keys exclusively.
 if(notes.open){e.stopPropagation();return}
 if(e.target.closest?.('select')){e.stopPropagation();return}
 const control=e.target.closest?.('button,input,a');
 const key=e.key.toLowerCase();
 if(key==='m')aim=true;
 if(!playing&&!pointer&&['g','b','a'].includes(key)){
  filter(({g:'gold',b:'blue',a:'both'})[key]);e.preventDefault();e.stopPropagation();return;
 }
 if(e.key==='w'||e.key==='W')w=true;
 if(!playing&&!pointer&&['s','1','2','3','4','5','6','7','8'].includes(key)){
  if(!e.repeat){
   if(e.key.toLowerCase()==='s')setRun(!running);
   else switchMode(modeButtons[Number(e.key)-1].id);
  }
  e.preventDefault();e.stopPropagation();return;
 }
 if(!playing&&e.target===root&&['add','remove'].includes(mode)&&['Enter','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)&&(!aim||e.key==='Enter')){
  if(e.timeStamp<nextExchange[mode]){e.preventDefault();e.stopPropagation();return}
  nextExchange[mode]=e.timeStamp+85;
 }
 if(!playing&&e.key==='Enter'&&e.target===root&&study.cursor){
  if(e.repeat||keyGrip||pointer){e.preventDefault();e.stopPropagation();return}
  if(running){
   keyGrip=true;study.grab(study.cursor.slice(0,2));
  }else study.nudge(0,0);
  redraw();announce();e.preventDefault();e.stopPropagation();return;
 }
 if(!playing&&e.key.startsWith('Arrow')&&(e.target===toggle||e.target===reset||e.target===run||modeButtons.includes(e.target))){
  const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
  e.preventDefault();e.stopPropagation();release();root.focus({preventScroll:true});study.nudge(...dir,e.shiftKey,w,aim);redraw();announce();return;
 }
 if(control){
  e.stopPropagation();
  if(e.target===slider&&['PageUp','PageDown'].includes(e.key)){
   e.preventDefault();seek(time+(e.key==='PageUp'?1:-1));
  }
  if(e.key===' '&&e.target===slider){e.preventDefault();if(!e.repeat)flip()}
  if(e.key.toLowerCase()==='r'&&!playing){e.preventDefault();restore()}
  return;
 }
 const d=({ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]})[e.key];
 if(e.key===' '||e.key==='k'){if(!e.repeat)flip()}
 else if(e.key==='Home')seek(0);
 else if(e.key==='End')seek(end);
 else if(e.key==='PageUp'||e.key==='PageDown')seek(time+(e.key==='PageUp'?1:-1));
 else if(e.key.toLowerCase()==='r'&&!playing)restore();
 else if(e.key==='?'&&!e.repeat){showHelp()}
 else if(d){
  if(e.target!==root&&e.key==='ArrowRight'){if(!playing)play()}
  else{
   if(playing)pause();
   release();root.focus({preventScroll:true});study.nudge(...d,e.shiftKey,w,aim);redraw();announce();
  }
 }else {e.stopPropagation();return}
 e.preventDefault();e.stopPropagation();
},true);
window.addEventListener('keyup',e=>{
 if(e.key==='Enter'&&keyGrip&&study){
  study.drop(true);keyGrip=false;redraw();announce();
 }
 if(e.key.toLowerCase()==='w')w=false;if(e.key.toLowerCase()==='m')aim=false});
window.addEventListener('blur',()=>{w=false;aim=false;if(pointer||keyGrip){study.drop();release()}});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&(pointer||keyGrip)){study?.drop(false);release()}
 last=0;simLast=null;schedule()});
new IntersectionObserver(([entry])=>{seen=entry.isIntersecting;last=0;simLast=null;schedule()}).observe(root);
mq.addEventListener('change',e=>{if(e.matches){wasRunning=false;if(saved)saved.running=false;setRun(false);pause()}});
document.addEventListener('physics-kit-reading-change',e=>{if(e.detail?.resolvedMotion==='reduce'){wasRunning=false;if(saved)saved.running=false;setRun(false);pause()}});
window.addEventListener('pointermove',wake,{passive:true});
window.addEventListener('touchstart',wake,{passive:true});
if(direct||mq.matches||time>=end)seek(time);else play();
})();
