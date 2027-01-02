import shutil, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
A="http://localhost/thermokit/"; out=Path("shots"); out.mkdir(exist_ok=True)
H=Path("dist/index.html")
log=open(out/"log.txt","w")
def new(b,w,h,phone=False,dark=True):
    p=b.new_page(viewport={"width":w,"height":h},is_mobile=phone,has_touch=phone,color_scheme="dark" if dark else "light",offline=True,device_scale_factor=1)
    p.on("pageerror",lambda e:print("ERROR",p.url,e,file=log)); p.on("console",lambda m: m.type=="error" and print("CONSOLE",m.text,file=log))
    p.route("**/*",lambda r:r.fulfill(path=H,content_type="text/html; charset=utf-8") if r.request.url==A else r.abort())
    return p
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which("chromium"))
    p=new(b,1440,900)
    def go(h): p.goto("about:blank"); p.goto(A+"#"+h); p.wait_for_timeout(500)
    def shot(n,full=False,pg=None): (pg or p).screenshot(path=out/(n+".jpg"),full_page=full,type="jpeg",quality=55)
    say=lambda n:print(n,"|",p.inner_text("#caption"),"|",p.inner_text("#leg"),"|",p.inner_text("#substitution").replace("\n"," "),file=log)
    def pull(dy,steps,wait):
        pb=p.evaluate("(()=>{const b=document.querySelector('#piston .handle').getBoundingClientRect();return {x:b.x,y:b.y,width:b.width}})()"); x,y=pb["x"]+pb["width"]/2,pb["y"]+20
        p.mouse.move(x,y); p.mouse.down()
        for i in range(1,steps+1): p.mouse.move(x,y-dy*i/steps); p.wait_for_timeout(wait)
        p.mouse.up()
    go("first-law?route=hand&goal=loop"); shot("l0",True)
    for i in range(12): p.click("#add-heat")
    say("heated"); pull(70,6,20); say("out")
    for i in range(6): p.click("#remove-heat")
    shot("l1",True)
    go("first-law?route=hand&goal=loop&steps=t1200,v24,t500,v12,t300"); say("loop"); shot("l2",True)
    go("first-law?route=hand&goal=loop&steps=t500,v24,t300,v12,t300&theme=light&plot=energy"); shot("l3")
    go("first-law?route=hand&heating=free"); shot("w0"); p.click("#lighter"); p.wait_for_timeout(350); shot("w1"); say("falling"); p.wait_for_timeout(1200); say("once"); shot("w2",True)
    p.click("#previous"); p.click('#load [value="grains"]'); p.wait_for_timeout(100); p.click("#lighter"); p.wait_for_timeout(1200); shot("w3"); p.wait_for_timeout(2500); say("grains"); shot("w4")
    print("disabled",p.is_disabled("#lighter"),p.is_disabled("#heavier"),file=log); p.click("#heavier"); p.wait_for_timeout(3600); say("heavier")
    go("first-law?route=hand&heating=free&theme=light&depth=3d&steps=d19.2"); shot("w5"); p.click('#projection [value="flat"]'); shot("w6")
    go("first-law?route=hand&walls=leaky"); shot("k0"); pull(75,5,15); say("quick"); shot("k1",True); p.wait_for_timeout(1500); say("wait"); p.wait_for_timeout(4000); say("later"); shot("k2")
    pull(-70,40,150); say("slow back"); shot("k3"); p.wait_for_timeout(2500); print("link",p.evaluate("location.hash"),file=log)
    p.click("#play"); p.wait_for_timeout(800); say("replay"); p.click("#play"); p.click("#stage") if False else None
    p.focus("#stage"); [p.keyboard.press("ArrowUp") for _ in range(4)]; p.wait_for_timeout(200); say("keys")
    go("first-law?route=hand&walls=leaky&theme=light&steps=w24@12"); shot("k4",True)
    go("first-law?route=hand&walls=leaky&model=vdw&dim=2&steps=w8@3"); shot("k5"); go("first-law?route=hand&goal=loop&steps=v24,t900,v12,t300&plot=pv"); shot("l4"); go("ideal-gas"); shot("gas")
    for name in ["goal","heating","load","walls","leak"]:
        loc=p.locator(f'[data-help="{name}"]')
        if loc.count() and loc.is_visible(): loc.hover(); p.wait_for_timeout(600); print("tip",name,p.is_visible("#tip"),file=log)
    q=new(b,390,844,True); q.goto(A+"#first-law?route=hand&walls=leaky&heating=free"); q.wait_for_timeout(400); q.tap("#lighter"); q.wait_for_timeout(1200); shot("p1",False,q); q.goto("about:blank"); q.goto(A+"#first-law?route=hand&goal=loop&steps=t1200,v24,t500,v12,t300&view=plot&theme=light"); q.wait_for_timeout(500); shot("p2",False,q); print("phone",q.evaluate("document.body.scrollWidth"),file=log)
    b.close()
log.close(); print(open(out/"log.txt").read())

import base64
for f in sorted(out.glob("*.jpg")):
    d=base64.b64encode(f.read_bytes()).decode()
    print("@@BEGIN",f.name)
    for i in range(0,len(d),4000): print("@@"+d[i:i+4000])
    print("@@END")
