"""Run through the native single take, its handoffs and controls in a real browser."""
from pathlib import Path
import os,time,sys
from playwright.sync_api import sync_playwright
out=Path('verification')
src=Path('ThermoKit-Flow.html').resolve().as_uri()
errors=[]
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROME') or None)
 width,height=map(int,sys.argv[1:]) if len(sys.argv)>1 else (1280,850)
 p=browser.new_page(viewport=dict(width=width,height=height),reduced_motion='no-preference')
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.route('https://**/*',lambda r:r.abort())
 p.add_init_script("""window.events=[];window.bugs=[];
 const track=()=>{
  const tc=window.TeXCast;
  if(!tc?.deck||!document.querySelector('#panel'))return requestAnimationFrame(track);
  const draw=tc.deck.setUser.bind(tc.deck);
  tc.deck.setUser=(i,o)=>{
    draw(i,o);
    if(!o.heat)return;
    const {time,phase,particles}=o.heat;
    if(phase!==undefined||particles)bugs.push("leaked manual parameter");
    const s=document.querySelector('[data-component=heat] svg');
    if(!s||s.viewBox.baseVal.width!==1280)bugs.push('missing scene');
    const has=q=>!!s.querySelector(q);
    if(has('.gamma-engine')!==(time>5.72&&time<15.45))bugs.push('engine '+time);
    if(has('.box-gas')!==(time>=16.9&&time<25))bugs.push('experiment '+time);
    if(has('.closing-gas')!==(time>=25))bugs.push('finale '+time);
    events.push([performance.now(),time]);
  };
 };requestAnimationFrame(track);""")
 start=time.monotonic();p.goto(src)
 p.wait_for_function("document.body.classList.contains('playing')")
 p.wait_for_function("document.getElementById('seek').valueAsNumber>=30 && !document.body.classList.contains('playing')",timeout=54000)
 ts=p.evaluate('events')
 assert not p.evaluate("bugs"),p.evaluate("bugs")[:10]
 assert not errors,errors
 assert len(ts)>60 and all(b[1]>=a[1] for a,b in zip(ts,ts[1:])) and ts[-1][1]==30
 times=[b[1]-a[1] for a,b in zip(ts,ts[1:])]
 print('PASS uninterrupted native playback,',round(time.monotonic()-start,3),'s including load,',len(ts),'observed updates. Median and largest time gap in this browser',round(sorted(times)[len(times)//2],4),round(max(times),4),flush=True)
 print('Time gaps in seconds, 95th/99th percentiles',*[round(sorted(times)[int(i*len(times))],4) for i in (.95,.99)],'largest at',round(ts[times.index(max(times))][1],3),flush=True)
 assert p.locator('#toggle').get_attribute('aria-label')=='Replay film'
 assert p.locator('#repo').get_attribute('href')=='https://github.com/TonyXTYan/ThermoKit'
 p.locator('#toggle').click()
 p.wait_for_function("seek.valueAsNumber>.15&&seek.valueAsNumber<10")
 p.emulate_media(reduced_motion='reduce')
 p.wait_for_function("!document.body.classList.contains('playing')")
 t=p.locator('#seek').input_value();p.wait_for_timeout(350)
 assert p.locator('#seek').input_value()==t
 print("PASS replay and immediate pause on changing reduced motion",t)
 assert not errors,errors
 browser.close()
