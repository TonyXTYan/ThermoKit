"""Check movement following a sustained key and a real drag in the standalone deck."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,math
url=Path('ThermoKit-Flow.html').resolve().as_uri()+'?t=22'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROME') or None)
 for w,h in [(1120,850),(390,844)]:
  touch=w<500
  p=browser.new_page(viewport={'width':w,'height':h},is_mobile=touch,has_touch=touch,reduced_motion='no-preference')
  errors=[]
  p.on('pageerror',lambda e:errors.append(e))
  p.route('https://**/*',lambda r:r.abort())
  p.goto(url)
  cdp=p.context.new_cdp_session(p)
  def snap():
   return p.evaluate("""()=>{
    const e=document.getElementById('energy').dataset,l=TeXCast.deck.user(0).heat.live;
    return {points:l?.particles?.map(p=>[250+780*p.u,45+390*p.v]),t:l?.elapsed||0,
            net:+e.work,supplied:+e.win,recovered:+e.wout,n:+e.n,
            force:document.getElementById('ring').classList.contains('pressed')}
   }""")
  def advance(dt):
   p.wait_for_function("t=>(TeXCast.deck.user(0).heat.live?.elapsed||0)>=t",arg=snap()['t']+dt)
   return snap()
  def choose(id):
   el=p.locator('#'+id)
   el.tap() if touch else el.click()
  def settled():
   state=snap();after=advance(.30)
   for key in ['supplied','recovered','net','n']:
    assert state[key]==after[key],key
   assert state['points']!=after['points']
   assert abs(state['supplied']-state['recovered']-state['net'])<1e-8
  advance(.1)
  if not touch:
   p.locator('#deck').focus()
   p.keyboard.press('4')
   p.keyboard.down('Enter')
   active=advance(.7)
   assert active['force'] and active['supplied']>0 and active['recovered']>0,active['net']
   p.keyboard.up('Enter');settled()
   print('PASS keyboard hold and release with signed mechanical work',flush=True)
   choose('reset')
  choose('pull')
  box=p.locator('#deck').bounding_box()
  def contact(which,x):
   px=box['x']+box['width']*(x/1280)
   py=box['y']+box['height']*(240/720)
   if touch:
    cdp.send('Input.dispatchTouchEvent',{'type':'touch'+which,'touchPoints':[] if which=='End' else [{'id':4,'x':px,'y':py}]})
   else:
    if which=='End':p.mouse.up()
    else:
     p.mouse.move(px,py)
     if which=='Start':p.mouse.down()
  contact('Start',475)
  start=advance(.62)
  cohort=[i for i,q in enumerate(start['points']) if math.dist(q,(475,240))<80]
  assert len(cohort)>8
  for j in range(1,17):
   contact('Move',475+330*j/16);p.wait_for_timeout(35)
  end=advance(.15)
  ids=[i for i in cohort if math.dist(end['points'][i],(805,240))<105]
  assert len(ids)>len(cohort)*.35,(len(cohort),len(ids))
  contact('End',805)
  settled()
  print('PASS',w,'transported',len(ids),'of',len(cohort),'in a real 330-unit drag, free flight after release',flush=True)
  assert not errors,errors
  p.close()
 browser.close()
