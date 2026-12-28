"""Run the packaged entry point over loopback, including narrow and landscape layouts."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import threading,os
from playwright.sync_api import sync_playwright
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/ThermoKit-Flow.html'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROME') or None)
 for w,h in [(320,640),(390,844),(844,390),(600,375),(768,1024),(800,600),(1024,768),(1366,768)]:
  p=browser.new_page(viewport=dict(width=w,height=h),reduced_motion='no-preference')
  p.route('https://**/*',lambda r:r.abort())
  p.goto(url+'?t=9')
  assert p.locator('#seek').input_value()=='9' and p.locator('body.playing').count()==0
  for t in [9,0,4.2,5.86,14.4,15.6,20,22,26.5,30]:
   p.eval_on_selector('#seek',"(s,t)=>{s.value=t;s.dispatchEvent(new Event('input'))}",t)
   size=p.evaluate('''()=>{
    const rect=q=>document.querySelector(q).getBoundingClientRect();
    const {width,height}=rect('#deck');
    const fits=['#panel','#deck','#manual','#hint','#notice','#reading','#clock','#toggle','#seek','#reset','#help','#run','#energy','#elapsed','#stir','#burst','#auto'].every(sel=>{
     const r=rect(sel);return r.right<=innerWidth+.5&&r.left>=-.5&&r.bottom<=innerHeight+.5&&r.y>=-.5
    })
    return [width,height,fits,document.documentElement.scrollWidth,document.documentElement.scrollHeight,
      rect('#seek').width,rect('#reading').width>=document.querySelector('#reading').scrollWidth-1];
   }''')
   assert abs(size[0]/size[1]-16/9)<.001 and size[2] and size[3]<=w and size[4]<=h+1 and size[5]>64 and size[6],(t,w,h,size)
   if t==4.2:
    p.locator('#deck').focus()
    for i in range(20):p.keyboard.press('ArrowLeft')
    x,y=p.evaluate('''()=>{
      const eq=document.querySelector('[data-component=heat] svg').lastElementChild;
      const T=eq.querySelectorAll('g[transform]')[eq.querySelectorAll('g[transform]').length-1];
      const A=T.getScreenCTM(),c=new DOMPoint(4651,-341).matrixTransform(A).matrixTransform(T.ownerSVGElement.getScreenCTM().inverse());
      return [c.x,c.y];
    }''')
    assert abs(x-921)<.005 and abs(y-109)<.005,(x,y)
   if (w,t) in [(320,22),(844,9),(1366,4.2)]:
    p.wait_for_timeout(375)
    p.screenshot(path=f'verification/layout-{w}.jpg',quality=92)
  print('PASS HTTP',w,h,'10 stages, stable 16:9 viewport, control bounds, full-stroke T pivot, direct paused entry',flush=True)
  p.close()
 browser.close()
server.shutdown()
