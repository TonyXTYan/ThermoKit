"""A real-time sequence in one stationary shot, plus the end-card link check."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
src=Path('ThermoKit-Flow.html').resolve().as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME') or None)
 for width,height in [(1120,805),(390,844)]:
  phone=width<700
  ctx=b.new_context(viewport=dict(width=width,height=height),has_touch=phone,is_mobile=phone,reduced_motion='reduce')
  links=[]
  def intercept(r):
   links.append(r.request.url);r.fulfill(status=200,body='Offline test')
  ctx.route('https://**/*',intercept)
  p=ctx.new_page()
  p.goto(src+'?t=20.5')
  def tap(id):
   btn=p.locator('#'+id)
   btn.tap() if phone else btn.click()
  def shot(n):
   p.mouse.move(1,1)
   assert p.locator('#seek').input_value()=='20.5'
   p.screenshot(path=f'verification/clock-{width}-{n}.jpg',quality=94)
   print(width,n,p.locator('#elapsed').text_content(),p.locator('#energy').text_content(),p.locator('#reading').inner_text().replace('\n',' '),flush=True)
  def advance(sec):
   tap('run')
   p.wait_for_function("sec=>TeXCast.deck.user(0).heat.live?.elapsed>sec",arg=sec)
   tap('run')
  shot(0);advance(.42);shot(1)
  tap('burst')
  a=p.locator('#deck').bounding_box()
  at=(a['x']+.45*a['width'],a['y']+.35*a['height'])
  if phone:p.touchscreen.tap(*at)
  else:p.mouse.click(*at)
  assert p.evaluate("TeXCast.deck.user(0).heat.live.marks.length>0")
  shot(2)
  advance(3.7);shot(3)
  tap('reset')
  for t in (5.85,5.86,14.1,14.11,15.44,15.45,16.89,16.9,19.99,20,24.99,25,26.35,30):
   p.eval_on_selector('#seek',"(s,t)=>{s.value=t;s.dispatchEvent(new Event('input'))}",t)
   assert p.evaluate("t=>TeXCast.deck.user(0).heat.time===t&&Object.keys(TeXCast.deck.user(0).heat).length===1",t)
   tap('run')
   p.wait_for_function("()=>TeXCast.deck.user(0).heat.live?.elapsed>.045")
   tap('run')
   assert p.evaluate("t=>TeXCast.deck.user(0).heat.time===t",t)
  tap('run')
  link=p.locator('#repo')
  with ctx.expect_page(timeout=6000) as pop:
   if phone:link.tap()
   else:link.focus();p.keyboard.press('Enter')
  target=pop.value;target.wait_for_load_state('load')
  assert target.url=='https://github.com/TonyXTYan/ThermoKit' and links==[target.url]
  assert target.evaluate('window.opener===null')
  print('PASS',width,'14 direct boundary tests and live end link with GitHub intercepted',flush=True)
  ctx.close()
 b.close()
