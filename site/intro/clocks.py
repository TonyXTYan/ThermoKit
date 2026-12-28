"""Verify explicitly running game, paused heat ledger and return to a moving sandbox."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
url=Path('ThermoKit-Flow.html').resolve().as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME') or None)
 for w,h in [(1280,850),(390,844)]:
  touch=w<500
  p=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,reduced_motion='no-preference')
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.route('https://**/*',lambda r:r.abort())
  p.goto(url+'?t=22')
  def tap(id):
   el=p.locator('#'+id)
   el.tap() if touch else el.click()
  def point(x,y):
   r=p.locator('#deck').bounding_box()
   (p.touchscreen.tap if touch else p.mouse.click)(r['x']+r['width']*x/1280,r['y']+r['height']*y/720)
  def wait(t):
   p.wait_for_function("n=>TeXCast.deck.user(0).heat.live?.elapsed>n",arg=t)
  def clock():
   return p.evaluate("TeXCast.deck.user(0).heat.live?.elapsed||0")
  def energy():
   return p.eval_on_selector('#energy','e=>({...e.dataset})')
  wait(.3)
  tap('add');point(741,197)
  assert int(energy()['n'])==194
  tap('challenge')
  assert p.locator('#run').get_attribute('aria-label')=='Run simulation'
  point(832,26)
  assert p.locator('#species').input_value()=='blue'
  point(441,26)
  assert p.locator('#species').input_value()=='gold'
  tap('run');wait(.45)
  tap('heat-tool');point(650,241)
  wait(.67)
  tap('run')
  assert float(energy()['q'])>0
  assert int(energy()['n'])==192
  t=clock();p.wait_for_timeout(150);assert t==clock()
  g=p.evaluate("TeXCast.deck.user(0).heat.live.game")
  assert abs(g['remaining']-(60-t))<1e-8 and 0<g['credits']<99
  tap('exit')
  assert p.locator('#seek').input_value()=='22' and p.locator('#run').get_attribute('aria-label')=='Pause simulation'
  assert int(energy()['n'])==194 and int(energy()['added'])==2
  wait(clock()+.25)
  tap('cool');point(653,241)
  assert float(energy()['qout'])>0
  tap('help')
  t=clock();p.wait_for_timeout(160);assert t==clock()
  rows=p.locator('#ledger').inner_text()
  assert 'Particles in (2)' in rows and 'Heat out' in rows and 'NaN' not in rows
  p.keyboard.press('Escape')
  wait(t+.15)
  print('PASS',w,'running game, species headings, heat budget, return to moving 194-particle experiment, cooling and ledger freeze',flush=True)
  tap('challenge');tap('run');wait(.25)
  p.emulate_media(reduced_motion='reduce')
  p.wait_for_function("document.querySelector('#run').innerText==='Run sim'")
  t=clock();p.wait_for_timeout(180);assert t==clock()
  tap('exit')
  t=clock();p.wait_for_timeout(180);assert t==clock()
  assert not errors,errors
  print('PASS',w,'motion preference change stops both game and saved model until explicit input',flush=True)
  p.close()
 b.close()
