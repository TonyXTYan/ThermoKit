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
    go("first-law?t=1.6"); shot("d1",True)
    go("first-law?t=2&plot=energy&theme=light&depth=3d"); 
    box=p.locator("#chart").bounding_box(); p.mouse.move(box["x"]+box["width"]*.5,box["y"]+box["height"]*.5); p.wait_for_timeout(200); shot("d2")
    go("first-law?route=hand"); shot("h0")
    # drag the piston up
    for depth in ("iso","flat","3d"):
        p.click(f'#projection [value="{depth}"]'); p.wait_for_timeout(200)
        pb=p.locator("#piston .handle").bounding_box(); x,y=pb["x"]+pb["width"]/2,pb["y"]+20
        before=p.inner_text("#substitution")
        p.mouse.move(x,y); p.mouse.down(); p.mouse.move(x,y-30,steps=5); p.mouse.up(); p.wait_for_timeout(100)
        print(depth,before,"->",p.inner_text("#substitution"),file=log)
    p.click('#projection [value="iso"]')
    for i in range(4): p.click("#add-heat")
    p.wait_for_timeout(100); print("heat",p.inner_text("#substitution"),p.inner_text("#caption"),p.inner_text("#leg"),file=log); shot("h1",True)
    p.click('#heating [value="free"]'); p.click("#add-heat"); print("free",p.inner_text("#caption"),p.inner_text("#leg"),file=log)
    p.click("#play"); p.wait_for_timeout(600); print("play",p.input_value("#time"),p.get_attribute("#time","max"),file=log); p.click("#play"); 
    p.click("#export") if p.locator("#export").count() else None
    p.keyboard.press("Escape")
    go("first-law?route=hand&steps=v24,t1200&theme=light"); shot("h2")
    for name in ["route","heating","pressure","expansion","startT","model","colour","labels"]:
        loc=p.locator(f'[data-help="{name}"]')
        if loc.count() and loc.is_visible():
            loc.scroll_into_view_if_needed(); loc.hover(); p.wait_for_timeout(700); print("tip",name,p.is_visible("#tip"),p.inner_text("#tip")[:60] if p.is_visible("#tip") else "",file=log)
    shot("tip")
    go("first-law?t=1.5&model=vdw&pressure=.5&expansion=.6"); shot("d3",True)
    go("first-law?play=on"); 
    p.click('#pace [value="10"]'); p.wait_for_timeout(1200); print("pace end",p.input_value("#time"),p.inner_text("#play"),file=log)
    go("carnot?t=1.5"); shot("carnot"); go("ideal-gas"); shot("gas")
    p.click("#lab-picker") if False else None
    p.evaluate("document.querySelector('#gallery-open, #open-gallery, [aria-controls=gallery]')?.click()"); p.wait_for_timeout(800); shot("gallery")
    q=new(b,390,844,True)
    q.goto(A+"#first-law?t=1.6"); q.wait_for_timeout(500); shot("p1",True,q)
    q.goto("about:blank"); q.goto(A+"#first-law?route=hand&theme=light"); q.wait_for_timeout(500); q.tap("#add-heat"); q.wait_for_timeout(200); shot("p2",False,q)
    print("phone width",q.evaluate("document.body.scrollWidth"),file=log)
    b.close()
log.close(); print(open(out/"log.txt").read())

import base64
for f in sorted(out.glob("*.jpg")):
    d=base64.b64encode(f.read_bytes()).decode()
    print("@@BEGIN",f.name)
    for i in range(0,len(d),4000): print("@@"+d[i:i+4000])
    print("@@END")
