"""Offline Chromium tests of the Workshop controls. Use CHROME, optionally pass 1280 or 390."""
import math
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

URL = Path(__file__).with_name("ThermoKit-Flow.html").resolve().as_uri()
# Read a coherent snapshot in a single JS task, even while the simulation runs.
SNAP = """()=>{
 const q=TeXCast.deck.user(0).heat,c=TeXCast.components['thermo-take'],l=q.live||{};
 const e=document.querySelector('#energy').dataset,d=document.querySelector('#score').dataset;
 const points=l.particles||c.launch(q.time)||[];
 const data=[e.k,e.work,e.thermal,e.q,e.ein,e.eout].map(Number);
 return {t:q.time,elapsed:l.elapsed||0,phi:q.phase??c.drivePhase(q.time),points,data,
   status:d.status,score:Number(d.score),goal:Number(d.goal),history:l.history||[],
   species:document.querySelector('#species').value,mode:document.querySelector('#deck').dataset.mode,
   read:document.querySelector('#reading').innerText,
   visible:document.querySelectorAll('.box-gas circle, .closing-gas circle').length};
}"""


def close(a, b):
    assert math.isclose(a,b,abs_tol=2e-8,rel_tol=2e-8),(a,b)


def balance(s, initial):
    k,w,thermal,q,arrivals,departures=s['data']
    assert all(math.isfinite(x) for x in s['data']),s['data']
    direct=sum((p['vx']**2+p['vy']**2)/2 for p in s['points'])
    close(k,direct)
    close(k-initial['data'][0],w+thermal+q+arrivals-departures)


def selected(s, gold):
    return [(p['u'],p['v'],p['vx'],p['vy']) for p in s['points'] if bool(p['a'])==gold]


def counts(s):
    pts=s['points']
    assert all(0<=p['u']<=1 and 0<=p['v']<=1 for p in pts)
    ng=len(selected(s,True))
    nb=len(pts)-ng
    a,b=[sum(p['u']<.5 and bool(p['a'])==tag for p in pts) for tag in (True,False)]
    value=math.log(math.comb(ng,a)*math.comb(nb,b))/len(pts)
    return ng,nb,a+nb-b,value


def check_challenge(s):
    ng,nb,correct,value=counts(s)
    assert (s['t'],ng,nb,s['visible'])==(23,96,96,192)
    assert s['score']==correct and s['goal']==168,(s['score'],s['goal'],correct)
    if s['history']:
        close(value,s['history'][-1][1])
    assert (s['status']=='won')==(correct>=168 and value<=.35),(s['status'],correct,value)
    return correct,value


def exercise(browser,width,height):
    touch=width==390
    ctx=browser.new_context(viewport=dict(width=width,height=height),is_mobile=touch,
                            has_touch=touch,reduced_motion='reduce')
    page=ctx.new_page()
    page.set_default_timeout(9000)
    cdp=ctx.new_cdp_session(page) if touch else None
    errors=[]
    page.on('pageerror',lambda exc:errors.append(str(exc)))
    def offline(route):
        errors.append(route.request.url)
        route.abort()
    ctx.route("https://**/*",offline)

    def log(*msg):
        print('PASS',width,*msg,flush=True)

    def state():
        assert not errors,errors
        return page.evaluate(SNAP)

    def button(name):
        el=page.locator('#'+name)
        assert el.is_visible() and el.is_enabled(),name
        el.tap() if touch else el.click()

    def unavailable(name):
        el=page.locator('#'+name)
        assert el.is_hidden() or el.is_disabled(),name

    def choose(color):
        el=page.locator('#species')
        el.select_option(color)
        assert el.input_value()==color

    def seek(t):
        page.eval_on_selector('#seek',"""(s,t)=>{s.value=t;
          s.dispatchEvent(new Event('input',{bubbles:true}))}""",t)
        s=state()
        close(s['t'],t)
        return s

    def still():
        s=state()
        page.wait_for_timeout(180)
        check=state()
        assert (check['elapsed'],check['points'],check['phi'])==(s['elapsed'],s['points'],s['phi'])
        return check

    def screen(pt):
        # Project in the same task that locates the current SVG.
        return page.evaluate("""pt=>{
         const svg=document.querySelector('[data-component=heat] svg');
         const p=new DOMPoint(...pt).matrixTransform(svg.getScreenCTM());
         return [p.x,p.y]}""",pt)

    def tap(x,y):
        (page.touchscreen.tap if touch else page.mouse.click)(*screen([x,y]))

    def drag(x,y,end):
        a,b=screen([x,y]),screen([end,y])
        if touch:
            def send(event,p=None):
                points=[] if p is None else [dict(id=1,x=p[0],y=p[1])]
                cdp.send('Input.dispatchTouchEvent',dict(type=event,touchPoints=points))
            send('touchStart',a)
            for i in range(1,9):
                send('touchMove',[a[0]+(b[0]-a[0])*i/8,a[1]])
            send('touchEnd')
        else:
            page.mouse.move(*a)
            page.mouse.down()
            page.mouse.move(*b,steps=8)
            page.mouse.up()

    def verify_reset(s):
        current=still()
        close(current['t'],s['t'])
        close(current['elapsed'],0)
        close(current['phi'],s['phi'])
        assert current['points']==s['points']
        return current

    page.goto(URL+'?t=0')
    assert not page.locator('body.playing').count()
    for t in [0,9]:
        seek(t)
        unavailable('add')
        unavailable('remove')
        page.locator('#deck').focus()
        page.keyboard.press('ArrowLeft')
        prior=still()
        button('challenge')
        game=still()
        check_challenge(game)
        assert game['status']=='playing'
        unavailable('add')
        unavailable('remove')
        button('exit')
        restored=still()
        for field in ['t','phi','points','elapsed','data']:
            assert restored[field]==prior[field],field
    log('reduced motion, challenge entry and exact return to edited gas and engine')

    # Exercise both thermal tools, the energy carried in/out by particles,
    # and species-selective operations at a fixed camera and clock.
    start=seek(22)
    assert counts(start)[:2]==(96,96)
    choose('gold')
    button('heat-tool')
    tap(508,220)
    hot=state()
    balance(hot,start)
    assert hot['data'][3]>0 and hot['data'][0]>start['data'][0]
    assert selected(hot,False)==selected(start,False)
    button('cool')
    tap(508,220)
    cold=state()
    balance(cold,start)
    assert cold['data'][3]<hot['data'][3] and cold['data'][0]<hot['data'][0]
    assert selected(cold,False)==selected(start,False)
    button('burst')
    tap(563,280)
    pushed=state()
    balance(pushed,start)
    assert pushed['data'][1]>0
    button('pull')
    tap(445,260)
    pulled=state()
    balance(pulled,start)
    assert pulled['points']!=pushed['points']
    assert selected(pulled,False)==selected(start,False)
    log('Heat and Cool, Push and Pull, blue particles untouched, K ledger',pulled['data'])

    choose('blue')
    button('add')
    tap(795,227)
    added=state()
    balance(added,start)
    ng,nb,_,level=counts(added)
    assert ng==96 and nb>96 and added['visible']==ng+nb
    assert added['data'][4]>0 and selected(added,True)==selected(pulled,True)
    close(added['history'][-1][1],level)
    button('remove')
    tap(795,227)
    removed=state()
    balance(removed,start)
    ng2,nb2,_,level=counts(removed)
    assert ng2==96 and nb2<nb and removed['visible']==ng2+nb2
    assert removed['data'][5]>0 and selected(removed,True)==selected(added,True)
    close(removed['history'][-1][1],level)
    log('open gas counts',192,'to',ng+nb,'to',ng2+nb2,'live multiplicity',round(level,6))
    button('challenge')
    button('exit')
    restored=still()
    assert restored['points']==removed['points'] and restored['data']==removed['data']
    button('reset')
    verify_reset(start)

    if not touch:
        page.locator('#deck').focus()
        for key,color in [('g','gold'),('b','blue'),('a','both')]:
            page.keyboard.press(key)
            assert state()['species']==color
        for key,mode in enumerate(['auto','stir','burst','pull','heat-tool','cool','add','remove'],1):
            page.keyboard.press(str(key))
            assert page.locator('#'+mode).get_attribute('aria-pressed')=='true',mode
        page.keyboard.press('7')
        page.keyboard.press('Enter')
        new=state()
        assert len(new['points'])>192
        balance(new,start)
        page.keyboard.press('r')
        verify_reset(start)
        log('keyboard shortcuts, both species, add and reset')

    # The game is played with actual drags only. No model state is injected.
    choose('both')
    button('challenge')
    seed=still()
    score,level=check_challenge(seed)
    assert seed['species']=='gold' and seed['mode']=='stir'
    assert score<168 and level>.35
    drag(987,218,470)
    partial=state()
    check_challenge(partial)
    assert selected(partial,False)==selected(seed,False)
    button('reset')
    s=verify_reset(seed)
    check_challenge(s)
    attempts=[]
    for x in (987,925,830):
        if s['status']!='playing':
            break
        for y in (218,362,105,297,153):
            for color,begin,end in [('gold',x,470),('blue',1280-x,810)]:
                choose(color)
                old=s
                drag(begin,y,end)
                s=state()
                score,level=check_challenge(s)
                balance(s,seed)
                assert selected(old,color=='blue')==selected(s,color=='blue')
                attempts.append(score)
                if s['status']!='playing':
                    break
            if s['status']!='playing':
                break
    assert s['status']=='won',(s['status'],attempts,level)
    log('won by species-selective drags',attempts,'ln Ω / N',round(level,5))
    button('reset')
    check_challenge(verify_reset(seed))
    seek(25)
    unavailable('exit')
    assert len(still()['points'])==192
    seek(9)
    button('challenge')
    page.evaluate("""()=>document.querySelector('#toggle').addEventListener('click',()=>{
     const q=TeXCast.deck.user(0).heat;
     window.resumeCheck=[q.time,Object.keys(q)];
    },{once:true})""")
    button('toggle')
    page.wait_for_function("window.resumeCheck!==undefined")
    assert page.evaluate("window.resumeCheck")==[9,['time']]
    page.wait_for_function("TeXCast.deck.user(0).heat.time>9.06")
    tap(474,224)
    page.wait_for_function("!document.body.classList.contains('playing')")
    assert not errors,errors
    log('challenge reset, seek exits, canonical film resumes from original 9 s')
    ctx.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROME') or None)
        for width,height in [(1280,850),(390,844)]:
            if len(sys.argv)<2 or width==int(sys.argv[1]):
                exercise(browser,width,height)
        browser.close()
