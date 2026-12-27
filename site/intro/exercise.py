"""Offline controls and real-time motion tests. Run with Python Playwright and CHROME."""
import math
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

URL = Path(__file__).with_name("ThermoKit-Flow.html").resolve().as_uri()

# Capture all values from one animation update, never across two frames.
READ = """() => {
 const q=TeXCast.deck.user(0).heat, live=q.live||{}, c=TeXCast.components['thermo-take'];
 const pic=document.querySelector('[data-component=heat] svg');
 const assembled=document.createElement('div');
 if(q.time===9)assembled.innerHTML=c.svg({time:q.time,phase:q.phase},{width:160.14,height:90.14});
 const d=document.querySelector('#energy').dataset;
 const gas=q.time<5.86?c.gasState(q.time,q.phase??c.drivePhase(q.time),live.heat):null;
 const track=pic.querySelector('.live-history .trace path');
 const trace=track?.getAttribute('d'),recorded=pic.querySelector('.live-history .recorded path')?.getAttribute('d');
 const level=pic.querySelector('.live-history circle[r="8"]')?.getAttribute('cy');
 const vals=document.querySelector('#reading').innerText.replace(/\\s+/g,' ');
 const snow=pic.querySelector('path[stroke="#a4eaff"]');
 const circles=[...pic.querySelectorAll('circle')].map(p=>p.getAttribute('cx')+','+p.getAttribute('cy'));
 return {t:q.time,s:+document.querySelector('#seek').value,clock:live.elapsed||0,
  gas,trace,recorded,level,phi:q.phase??c.drivePhase(q.time),p:live.particles||[],history:live.history||[],
  K:+d.k,W:+d.work,H:+d.thermal,vals,energy:document.querySelector('#energy').innerText,
  snow:snow?.parentElement?.parentElement?.getAttribute('transform'),
  rods:[...pic.querySelectorAll('.crank-link')].map(p=>p.innerHTML),
  expected:[...assembled.querySelectorAll('.crank-link')].map(p=>p.innerHTML),
  dots:circles,cranks:[...pic.querySelectorAll('.crank-pin')].map(p=>p.outerHTML),
  playing:document.body.classList.contains('playing')};
}"""
# Compare the actual drawing at the instant of resume, before the next RAF.
EXACT = """() => {
 const q=TeXCast.deck.user(0).heat, el=document.querySelector('[data-component=heat]');
 const expected=document.createElement('div');
 expected.innerHTML=TeXCast.components['thermo-take'].svg({time:q.time},{width:160.14,height:90.14});
 return Object.keys(q).length===1 && el.firstChild.innerHTML===expected.firstChild.innerHTML;
}"""


def close(a, b, tol=2e-8):
    assert math.isclose(a, b, rel_tol=tol, abs_tol=tol), (a,b)


def check_counts(state):
    points = state['p']
    assert len(points) == 192 and sum(bool(p['a']) for p in points) == 96
    assert all(0 <= p['u'] <= 1 and 0 <= p['v'] <= 1 for p in points)
    a,b = [sum(bool(p['a']) == side and p['u'] < .5 for p in points)
           for side in (True,False)]
    if state['t'] < 20:
        assert (a,b) == (96,0), (a,b)
    elif state['t'] < 25:
        level = math.log(math.comb(96,a) * math.comb(96,b))/192
        assert f"{level:.4f}" in state['vals'], (level,state['vals'])
        close(float(state['level']),659-259*level,.00001)
        assert state['history']
        when, last = state['history'][-1]
        assert 0 <= state['clock']-when < .101
        if abs(state['clock']-when) < 1e-6:
            close(last,level)
    computed = sum((p['vx']**2+p['vy']**2)*.5 for p in points)
    close(computed,state['K'])
    return a,b


def ledger(first, second):
    close(second['K']-first['K'], second['W']-first['W']+second['H']-first['H'])


def exercise(ctx, width, touch):
    page = ctx.new_page()
    page.set_default_timeout(12000)
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    def offline(route):
        requests.append(route.request.url)
        route.abort()
    page.route("https://**/*", offline)
    cdp = ctx.new_cdp_session(page) if touch else None

    def log(*args):
        print('PASS', width, *args, flush=True)

    def press(button):
        target = page.locator('#'+button)
        assert target.is_enabled() and target.is_visible(), button
        target.tap() if touch else target.click()

    def read(t):
        assert not errors, errors
        state = page.evaluate(READ)
        assert not state['playing']
        close(state['t'],t)
        close(state['s'],t)
        return state

    def screen(point):
        # Resolve and project in the same JS call. A frame update can
        # detach a Playwright element handle before getScreenCTM runs.
        return page.evaluate("""p=>{
          const svg=document.querySelector('[data-component=heat] svg');
          const q=new DOMPoint(...p).matrixTransform(svg.getScreenCTM());
          return [q.x,q.y]}""",point)

    def click(p):
        (page.touchscreen.tap if touch else page.mouse.click)(*screen(p))

    def drag(a,b):
        a,b = screen(a),screen(b)
        if touch:
            def dispatch(name,xy=None):
                pts=[] if xy is None else [dict(x=xy[0],y=xy[1],id=1)]
                cdp.send('Input.dispatchTouchEvent',dict(type=name,touchPoints=pts))
            dispatch('touchStart',a)
            for i in range(1,7):
                dispatch('touchMove',[x+(y-x)*i/6 for x,y in zip(a,b)])
            dispatch('touchEnd')
        else:
            page.mouse.move(*a)
            page.mouse.down()
            page.mouse.move(*b,steps=6)
            page.mouse.up()

    def seek(t):
        page.eval_on_selector('#seek',"""(s,t)=>{
          s.value=t;s.dispatchEvent(new Event('input',{bubbles:true}))}""",t)
        return read(t)

    def advance(t, duration):
        goal=read(t)['clock']+duration
        page.wait_for_function("goal=>(TeXCast.deck.user(0).heat.live?.elapsed||0)>=goal",
                               arg=goal,timeout=25000)
        return read(t)

    def frozen(t):
        first=read(t)
        page.wait_for_timeout(220)
        second=read(t)
        assert first['p']==second['p'] and first['dots']==second['dots']
        close(first['clock'],second['clock'])
        return second

    def resume(t):
        page.evaluate("""()=>{document.querySelector('#toggle').addEventListener('click',()=>{
          window.resumed=[TeXCast.deck.user(0).heat.time,("""+EXACT+""")()]
        },{once:true})}""")
        press('toggle')
        page.wait_for_function("()=>window.resumed!==undefined")
        assert page.evaluate("window.resumed")==[t,True],page.evaluate("window.resumed")
        page.wait_for_function("t=>TeXCast.deck.user(0).heat.time>t+.06",arg=t)
        click([425,310])
        page.wait_for_function("!document.body.classList.contains('playing')",timeout=2500)
        assert not errors,errors
        page.evaluate("delete window.resumed")

    # Normal-motion direct entry. Run long enough for wall bounces and new
    # multiplicities. Explicit simulation pause isolates the input effects.
    page.goto(URL+'?t=22')
    first=advance(22,.16)
    second=advance(22,2.15)
    assert first['dots']!=second['dots'] and first['p']!=second['p']
    press('run')
    still=frozen(22)
    check_counts(still)
    ledger(first,still)
    assert still['trace'] and still['recorded'] and still['trace'].count('L')>=20
    assert len(still['history'])>=20 and len({v for _,v in still['history']})>2
    press('stir')
    drag([525,225],[755,225])
    stirred=read(22)
    assert stirred['dots']!=still['dots']
    check_counts(stirred)
    ledger(still,stirred)
    press('burst')
    click([652,266])
    burst=read(22)
    assert burst['W']>stirred['W'] and burst['K']>stirred['K']
    assert burst['energy']!=stirred['energy']
    ledger(stirred,burst)
    drag([435,200],[775,320])
    hotter=read(22)
    assert hotter['W']>burst['W']
    ledger(burst,hotter)
    press('run')
    advance(22,1.24)
    press('run')
    moved=frozen(22)
    check_counts(moved)
    ledger(hotter,moved)
    assert moved['trace']!=still['trace'] and moved['recorded']
    assert moved['history'][-1][0]>hotter['clock']+1
    assert len({v for t,v in moved['history'] if t>hotter['clock']})>1
    log('camera at 22 s, live elapsed',round(moved['clock'],3),'s,',
        len(moved['history']),'samples, K',round(first['K'],5),'to',round(moved['K'],5),
        'burst work',round(moved['W'],5))
    press('reset')
    reset=frozen(22)
    close(reset['clock'],0)
    assert page.evaluate(EXACT.replace('Object.keys(q).length===1 && ',''))

    press('run')
    advance(22,.25)
    press('reset')
    advance(22,.15)
    resume(22)
    log('reset stopped and running, exact film handoff, play and click-to-pause')

    # Reduced motion requires explicit simulation start. Do not fast-forward
    # browser time. Verify the real SVG updates, including the cold-side cue.
    page.emulate_media(reduced_motion='reduce')
    page.goto(URL+'?t=0')
    initial=frozen(0)
    close(initial['clock'],0)
    press('auto')
    drag([875,427],[740,427])
    pushed=read(0)
    assert pushed['vals']!=initial['vals'] and pushed['phi']!=initial['phi']
    if not touch:
        page.locator('#deck').focus()
        page.keyboard.press('ArrowLeft')
        assert read(0)['vals']!=pushed['vals']
    press('burst')
    pre=read(0)
    click([515,405])
    post=read(0)
    ledger(pre,post)
    assert post['K']>pre['K'] and post['W']>pre['W']
    assert post['gas']['T']>pre['gas']['T'] and post['gas']['P']>pre['gas']['P']
    close(post['gas']['V'],pre['gas']['V'])
    for state in [pushed,post]:
        gas=state['gas']
        close(gas['V']*gas['P'],8.31446261815324*gas['T']/30)
        assert all(f"{gas[k]:.{n}f}" in state['vals'] for k,n in [('P',1),('V',3),('T',1)]),state['vals']
    if not touch:
        page.locator('#deck').focus()
        # The first tap can spend the entire opening burst budget.
        page.keyboard.press('r')
        post=read(0)
        page.keyboard.press('2')
        assert page.locator('#stir').get_attribute('aria-pressed')=='true'
        page.keyboard.press('Enter')
        moved=read(0)
        assert moved['dots']!=post['dots']
        ledger(post,moved)
        page.keyboard.press('3')
        assert page.locator('#burst').get_attribute('aria-pressed')=='true'
        page.keyboard.press('Enter')
        kicked=read(0)
        assert kicked['W']>moved['W']
        ledger(moved,kicked)
        page.keyboard.press('s')
    else:
        press('run')
    flow=advance(0,.55)
    assert flow['dots']!=(post if touch else kicked)['dots']
    press('run')
    frozen(0)
    log('reduced motion, piston input, live tracer motion and simulation pause')
    seek(9)
    crank=frozen(9)
    press('run')
    snow=advance(9,.55)
    assert snow['snow'] and snow['snow']!=crank['snow']
    assert snow['cranks']!=crank['cranks']
    close(snow['phi'],(crank['phi']+1.06*snow['clock'])%4)
    assert snow['rods']==snow['expected']
    press('run')
    stopped=frozen(9)
    o,x,y=page.evaluate("TeXCast.components['thermo-take'].snapshot(9).geometry.wheel")
    rim=lambda end:[a+.88*(b-a) for a,b in zip(o,end)]
    if not touch:
        press('run')
        page.mouse.move(*screen(rim(x)))
        page.mouse.down()
        held=read(9)
        during=advance(9,.3)
        close(held['phi'],during['phi'])
        assert held['snow']!=during['snow']
        page.mouse.up()
        press('run')
        stopped=frozen(9)
    drag(rim(x),rim(y))
    turned=read(9)
    close((turned['phi']-stopped['phi'])%4,1,.07)
    assert len(turned['cranks'])==2 and all(a!=b for a,b in zip(turned['cranks'],stopped['cranks']))
    assert turned['rods']==turned['expected'] and turned['vals']!=stopped['vals']
    resume(9)
    log('animated snow, advancing crank, coupled quarter-turn and resume')

    for t in [15.6,19.99,20,24.99,25,28.5,30]:
        before=seek(t)
        press('run')
        advance(t,1.35 if t==28.5 else .35)
        press('run')
        actual=read(t)
        assert actual['dots']!=before['dots']
        check_counts(actual)
        if t in (20,28.5):
            press('burst')
            click([632,230] if t==20 else [307,190])
            kicked=read(t)
            assert kicked['W']>actual['W']
            ledger(actual,kicked)
            press('run')
            advance(t,.5)
            press('run')
            after=frozen(t)
            check_counts(after)
            ledger(kicked,after)
    log('sleeves, closed and open gate, chart-to-finale boundary, bursts and end frame')
    assert not errors and not requests,(errors,requests)


with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROME') or None)
    for width,height in [(1280,850),(390,844)]:
        if len(sys.argv)>1 and int(sys.argv[1])!=width:
            continue
        touch=width<700
        context=browser.new_context(viewport=dict(width=width,height=height),
                                    is_mobile=touch,has_touch=touch,reduced_motion='no-preference')
        exercise(context,width,touch)
        context.close()
    browser.close()
