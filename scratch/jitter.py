import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
A="http://localhost/thermokit/"; H=Path("dist/index.html")
JS="""()=>{const o={};for(const el of document.querySelectorAll('main dt,main dd,main label,main output,main h2,main button,main th,main td,main small,#caption,#leg,#legend>*,#equation,#substitution>*,#state-law>*')){const b=el.getBoundingClientRect();if(!b.width)continue;let p=el,s='';while(p&&p.tagName!=='MAIN'){s=(p.id?'#'+p.id:p.tagName.toLowerCase()+[...p.parentElement.children].indexOf(p))+' '+s;if(p.id)break;p=p.parentElement}o[s]=[b.left.toFixed(1),b.top.toFixed(1),el.textContent.trim().slice(0,30)]}return o}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which("chromium"))
    for size in ((1366,768),(390,844)):
        p=b.new_page(viewport={"width":size[0],"height":size[1]},offline=True,reduced_motion="reduce")
        p.on("pageerror",lambda e:print("ERROR",e))
        p.route("**/*",lambda r:r.fulfill(path=H,content_type="text/html; charset=utf-8") if r.request.url==A else r.abort())
        for link,end in (("first-law?t=0",2),("first-law?t=0&startT=40&model=vdw&a=0",2),("first-law?t=0&pressure=.25&expansion=.5&startT=900",2),("first-law?t=0&dim=2&model=virial",2),("carnot?t=0&model=vdw",4)):
            p.goto("about:blank"); p.goto(A+"#"+link); p.wait_for_timeout(300); seen={}
            for i in range(25):
                p.fill("#time","%g"%round(end*i/24,3))
                for k,v in p.evaluate(JS).items(): seen.setdefault(k,{}).setdefault((v[0],v[1]),v[2])
            print("LAB",size,link)
            for k,v in seen.items():
                if len(v)>1: print("  MOVES",k,list(v.items())[:4])
        import base64
        for n,link in (("a","first-law?t=.1"),("b","first-law?t=1.9&model=vdw")):
            p.goto(A+"#"+link); p.wait_for_timeout(300)
            print("IMG",n,size[0],base64.b64encode(p.screenshot(type="jpeg",quality=55,full_page=True)).decode())
