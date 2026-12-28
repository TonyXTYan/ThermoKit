from playwright.sync_api import sync_playwright
import os
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME') or None)
 for width,height in [(1280,900),(390,844)]:
  phone=width<700
  p=b.new_page(viewport=dict(width=width,height=height),is_mobile=phone,has_touch=phone)
  p.on('pageerror',lambda e:print(e,flush=True))
  p.goto(Path('ThermoKit-Flow.html').resolve().as_uri()+'?t=22')
  for t in [22,0,9,14.7,18,20,28]:
   p.eval_on_selector('#seek',"(e,t)=>{e.value=t;e.dispatchEvent(new Event('input'))}",t)
   def activate(id):
    target=p.locator('#'+id)
    target.tap() if phone else target.click()
   if t!=9:
    activate('burst')
    box=p.locator('#deck').bounding_box()
    u,v={22:(.48,.38),0:(.42,.56),14.7:(.25,.54),18:(.30,.51),20:(.40,.3),28:(.83,.25)}[t]
    x,y=box['x']+box['width']*u,box['y']+box['height']*v
    if phone:p.touchscreen.tap(x,y)
    else:
     p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+box['width']*.12,y+box['height']*.07,steps=4);p.mouse.up()
   p.wait_for_function("n=>(TeXCast.deck.user(0).heat.live?.elapsed||0)>n",arg=3 if t in [20,22] else .42)
   activate('run')
   p.mouse.move(width-2,height-2)
   p.screenshot(path=f'verification/review-{width}-{t}.jpg',quality=94)
   print(width,t,p.locator('#energy').inner_text(),p.locator('#reading').inner_text().replace('\n',' '),flush=True)
   activate('run')
  p.close()
 b.close()
