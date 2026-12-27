"""Render the sorting challenge through user gestures. Check control geometry."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
url=Path("ThermoKit-Flow.html").resolve().as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get("CHROME") or None)
 for width,height in [(1120,850),(390,844),(320,640),(600,375),(844,390),(768,1024),(800,600),(1024,768),(1366,768)]:
  p=b.new_page(viewport=dict(width=width,height=height),reduced_motion="reduce")
  p.route('https://**/*',lambda r:r.abort())
  p.goto(url+'?t=22')
  def capture(label):
   p.mouse.move(width-1,0)
   errors=p.evaluate("""()=>{
    const all=[...document.querySelectorAll('#panel button,#species,#panel #energy,#score,#scene-name,#panel #notice,#panel #elapsed,#reading,#hint,#seek')];
    const bad=[];
    for(const el of all){
     const r=el.getBoundingClientRect();
     if(!r.width)continue;
     if(r.x<-.5||r.y<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+1||el.scrollWidth>r.width+1)bad.push([el.id,Math.round(r.x),Math.round(r.right),Math.round(r.bottom),el.scrollWidth]);
    }
    const ids=[...document.querySelectorAll('[id]')].map(x=>x.id);
    if(new Set(ids).size!==ids.length)bad.push(ids.filter((v,i)=>ids.indexOf(v)!=i));
    return bad;
   }""")
   if width in (1120,390) or errors or width in (320,600) and label=='playing':
    p.screenshot(path=f'verification/game-{width}-{label}.jpg',quality=94)
   print(width,label,errors or 'OK',flush=True)
  capture('open')
  p.locator('#challenge').click()
  capture('playing')
  a=p.locator('#deck').bounding_box()
  def drag(x,y,x2):
   p.mouse.move(a['x']+a['width']*x/1280,a['y']+a['height']*y/720); p.mouse.down()
   p.mouse.move(a['x']+a['width']*x2/1280,a['y']+a['height']*y/720,steps=7);p.mouse.up()
  for y in (218,362,105,297,153):
   for gold in (True,False):
    if p.locator('#score').get_attribute('data-status')=='won':break
    p.locator('#species').select_option('gold' if gold else 'blue')
    drag(987 if gold else 293,y,470 if gold else 810)
   if y==218:capture('partial')
  assert p.locator('#score').get_attribute('data-status')=='won'
  capture('won')
  p.close()
 b.close()
