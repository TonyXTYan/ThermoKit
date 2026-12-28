"""Real mouse and touch holds in the Flow entry point. Launch with CHROME if needed."""
import math
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

BASE=Path(__file__).resolve().parent
URL=(BASE/'ThermoKit-Flow.html').as_uri()+'?t=22'
OUT=BASE/'verification'

# All readings and SVG coordinates come from one rendered state. The component
# replaces its SVG while moving, so never reuse a stale SVG element handle.
SNAP="""()=>{
 const q=TeXCast.deck.user(0).heat,l=q.live||{},e=document.querySelector('#energy').dataset;
 const d=document.querySelector('#deck'),r=document.querySelector('#ring');
 const shown=el=>!!el&&el.getClientRects().length>0&&getComputedStyle(el).visibility==='visible'
   && +getComputedStyle(el).opacity>0;
 function pos(el){
   const p=new DOMPoint(el.cx.baseVal.value,el.cy.baseVal.value).matrixTransform(el.getScreenCTM());
   return [p.x,p.y];
 }
 const marks=[...r.querySelectorAll('g#targets circle')].filter(shown).map(pos);
 const points=[...d.querySelectorAll('.box-gas circle')];
 const gold=points.filter(el=>el.getAttribute('fill')==='#ffcf55').map(pos);
 return {time:q.time,elapsed:l.elapsed||0,mode:d.dataset.mode,held:d.hasAttribute('data-held'),
  visible:shown(r),marks,gold,points:points.map(pos),K:+e.k,W:+e.work,Q:+e.q,
  text:document.querySelector('#energy').innerText,playing:document.body.classList.contains('playing')};
}"""


def near(a,b):
    assert math.isclose(a,b,abs_tol=2e-8,rel_tol=2e-8),(a,b)


def view(browser,width,height):
    touch=width==390
    ctx=browser.new_context(viewport=dict(width=width,height=height),has_touch=touch,
                            is_mobile=touch,reduced_motion='reduce')
    errors=[]
    def block(r):
        errors.append(r.request.url)
        r.abort()
    ctx.route('https://**/*',block)
    page=ctx.new_page()
    page.on('pageerror',lambda exc:errors.append(str(exc)))
    page.set_default_timeout(12000)
    cdp=ctx.new_cdp_session(page) if touch else None
    page.goto(URL)

    def log(*args):
        print('PASS',width,*args,flush=True)

    def state():
        assert not errors,errors
        s=page.evaluate(SNAP)
        assert s['time']==22 and not s['playing']
        assert len(s['points'])==192 and len(s['gold'])==96
        return s

    def button(name):
        el=page.locator('#'+name)
        el.tap() if touch else el.click()

    def location(x,y):
        return page.evaluate("""a=>{
         const s=document.querySelector('[data-component=heat] svg');
         const p=new DOMPoint(...a).matrixTransform(s.getScreenCTM());
         return [p.x,p.y]}""",[x,y])

    def press(x=630,y=232):
        a,b=location(x,y)
        if touch:
            cdp.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=a,y=b,id=1)]))
        else:
            page.mouse.move(a,b)
            page.mouse.down()

    def release():
        if touch:
            cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        else:
            page.mouse.up()
        page.wait_for_function("!document.getElementById('deck').hasAttribute('data-held')")

    def advance(start,seconds):
        page.wait_for_function("t=>(TeXCast.deck.user(0).heat.live?.elapsed||0)>=t",
                               arg=start['elapsed']+seconds,timeout=20000)
        return state()

    def still():
        first=state()
        page.wait_for_timeout(310)
        last=state()
        for k in ['elapsed','points','K','W','Q']:
            assert first[k]==last[k],k
        return first

    def preview(held):
        page.wait_for_function("""()=>{
         const r=document.querySelector('#ring');
         return !!r.getClientRects().length && r.querySelector('g#targets circle')!==null
        }""",timeout=3400)
        s=state()
        assert s['visible'] and s['held']==held and s['marks']
        # The viewBox of the TeXCast component extends fractionally past the
        # deck, hence the two CSS pixel allowance when comparing projections.
        for marker in s['marks']:
            assert min(math.dist(marker,p) for p in s['gold'])<2,(marker,'wrong species or stale preview')
        return s

    s=still()
    near(s['elapsed'],0)
    page.locator('#species').select_option('gold')
    button('pull')
    if not touch:
        page.mouse.move(*location(610,224))
        hovered=preview(False)
        assert hovered['points']==s['points']
        near(hovered['K'],s['K'])
        log('hover exposes',len(hovered['marks']),'gold targets without editing')
    press()
    down=preview(True)
    still()
    release()
    still()
    log('visible brush on contact, reduced motion, idle hold applies no continuing work')

    page.locator('#species').select_option('both')
    button('run')
    advance(state(),.24)
    for tool,field,sign in [('pull','W',0),('heat-tool','Q',1),('cool','Q',-1)]:
        # Use a fresh 22 s sandbox for each action to keep its energy budget independent.
        button('reset')
        button(tool)
        before=advance(state(),.12)
        press()
        start=state()
        assert start['visible'] and start['held'],tool
        # No pointermove events between down and up. A mere click cannot pass.
        held=advance(start,.68)
        assert held['visible'] and held['held'] and held['marks'],tool
        # Damped attraction can recover mechanical energy. Require ongoing exchange in either direction.
        change=held[field]-start[field]
        assert (sign*change if sign else abs(change))>1e-7,(tool,start[field],held[field])
        assert held['points']!=start['points'] and held['text']!=before['text']
        near(held['K']-before['K'],held['W']-before['W']+held['Q']-before['Q'])
        page.screenshot(path=str(OUT/f'held-{width}-{tool}.jpg'),quality=94)
        release()
        lifted=state()
        after=advance(lifted,.42)
        assert not after['held'] and lifted['points']!=after['points']
        for key in ('K','W','Q'):
            near(lifted[key],after[key])
        log(tool,'stationary hold',round(held['elapsed']-start['elapsed'],3),'s',
            field,round(start[field],6),'to',round(held[field],6),'constant after release')

    button('run')
    still()
    press(586,253)
    assert still()['held']
    release()
    assert not still()['held']
    log('explicit simulation stop suppresses sustained thermal input')

    button('reset')
    button('pull')
    button('run')
    advance(state(),.12)
    press()
    assert advance(state(),.24)['held']
    # Simulate losing focus before the physical up event. A held gesture must
    # end immediately, even while Chromium still has the mouse/finger down.
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    blurred=state()
    assert not blurred['held']
    later=advance(blurred,.4)
    near(later['W'],blurred['W'])
    release()
    press(687,245)
    fresh=advance(state(),.26)
    assert fresh['held'] and abs(fresh['W']-later['W'])>1e-7
    release()
    log('window blur clears pointer and input work, next press accepted')
    assert not errors,errors
    ctx.close()


if __name__=='__main__':
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('CHROME') or None)
        for size in [(1280,850),(390,844)]:
            if len(sys.argv)==1 or int(sys.argv[1])==size[0]:
                view(b,*size)
        b.close()
