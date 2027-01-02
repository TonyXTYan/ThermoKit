import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
A="http://localhost/thermokit/"; H=Path("dist/index.html")
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which("chromium"))
    p=b.new_page(viewport={"width":1366,"height":768},offline=True)
    p.on("pageerror",lambda e:print("ERROR",e,(e.stack or "")[:600])); p.on("console",lambda m: m.type=="error" and print("CONSOLE",m.text))
    p.route("**/*",lambda r:r.fulfill(path=H,content_type="text/html; charset=utf-8") if r.request.url==A else r.abort())
    def state(n): print(n,p.evaluate("""()=>({hash:location.hash,goal:!!document.querySelector('#chart .goal'),chart:document.querySelector('#chart').innerHTML.length,plot:document.querySelector('#plot-view').getAttribute('aria-pressed'),hand:document.querySelector('#route [value=hand]')?.getAttribute('aria-pressed'),stage:document.querySelector('.stage').className,sub:document.querySelector('#substitution').textContent,cap:document.querySelector('#caption').textContent})"""))
    p.goto(A+"#first-law?t=2"); p.wait_for_selector(".energy-bands"); p.click("#energy-view")
    p.click('#route [value="hand"]'); p.click("#plot-view"); state("hand")
    g=p.locator("#piston circle").bounding_box(); x,y=g["x"]+g["width"]/2,g["y"]+g["height"]/2
    p.mouse.move(x,y); p.mouse.down(); p.mouse.move(x,y-15,steps=4); p.mouse.move(x,y-400,steps=4); p.mouse.up()
    p.click("#add-heat"); p.focus("#stage"); p.keyboard.press("ArrowDown"); p.click('#heating [value="free"]'); p.click("#remove-heat"); state("moved")
    p.click("#export-options"); p.click("#export-menu #share"); link=p.input_value("article input"); print(link)
    p.keyboard.press("Escape"); p.click("#reset"); state("reset")
    p.goto(link); p.wait_for_timeout(500); state("linked")
    p.goto("about:blank"); p.goto(link); p.wait_for_timeout(500); state("fresh")
