"""Independent polylog thermodynamics at exact stored reduced coordinates."""
import pathlib,random,math
import mpmath as mp
import sympy as sp
from scipy.optimize import brentq
mp.mp.dps=90
def gas(stat,s,e):
    if stat=='boltzmann':return (mp.exp(e),)*3
    z=mp.exp(e)
    return tuple(mp.re(mp.polylog(k,z) if stat=='bose' else -mp.polylog(k,-z)) for k in [s,s+1,s-1])
def response(stat,d,eta,D=None,condensed=False):
    s=mp.mpf(d)/2;e=mp.mpf(eta)
    if condensed:
        A=mp.zeta(s);B=mp.zeta(s+1);R=None
    else:A,B,R=gas(stat,s,e)
    D=A if D is None else mp.mpf(D);v=B/D;r=0 if condensed else D/R;dp=(s+1)*v-s*r;cv=s*dp;ks=(1+1/s)*v
    f=e-v;mt=e-s*r
    cp=None if condensed else cv+dp**2/r
    return [v,(s+1)*v-e,cv,cp,dp,r,ks,None if condensed else 1/r,1/ks,None if condensed else dp/r,f,mt,-s*r]
def fmt(v):return ','.join('null' if x is None else repr(float(x)) for x in v)
def generate():
    rng=random.Random(8241);rows=[]
    for stat in ['boltzmann','bose','fermi']:
        for d in [1,2,3]:
            if stat=='boltzmann':es=[-80,-40,-10,-5]+[rng.uniform(-80,-5) for _ in range(8)]
            elif stat=='bose':es=[-80,-20,-1,-.01,-1e-8,-1e-16]+[-10**rng.uniform(-16,1.8) for _ in range(12)]
            else:
                es=[-80,-20,0,1,10,40,80]+[rng.uniform(-80,80) for _ in range(6)]
                s=mp.mpf(d)/2
                f=lambda e:e-gas(stat,s,e)[1]/gas(stat,s,e)[0]
                m=lambda e:e-s*gas(stat,s,e)[0]/gas(stat,s,e)[2]
                for fun in ([f,m] if d==1 else [f]):
                    with mp.workdps(30):
                        approx=brentq(lambda x:float(fun(mp.mpf(x))),0,5,xtol=1e-14)
                    with mp.workdps(50):
                        rt=float(mp.findroot(fun,(mp.mpf(approx),mp.mpf(approx)+mp.mpf('1e-7')),tol=mp.mpf('1e-38'),maxsteps=20))
                    es += [rt,math.nextafter(rt,-math.inf),math.nextafter(rt,math.inf)]
            for e in es:
                rows.append('|'.join(['C',stat,str(d),repr(e),fmt(response(stat,d,e))]))
    for n in [float(mp.zeta(mp.mpf('1.5'))),3,4,10,1e8,1e36]:
        rows.append('|'.join(['D','bose','3',repr(n),fmt(response('bose',3,0,n,True))]))
    return '\n'.join(rows)+'\n'
def finite_difference():
    # Independent actual constant-density thermal derivative, not the formula under test.
    rows=[]
    for stat in ['bose','fermi']:
        for d in [1,2,3]:
            s=mp.mpf(d)/2
            for e0 in ([-1] if stat=='bose' else [0]):
                e=mp.mpf(e0);A=gas(stat,s,e)[0];h=mp.mpf('1e-16')
                def U(t):
                    target=A/t**s
                    en=mp.findroot(lambda x:gas(stat,s,x)[0]-target,(e,e+mp.mpf('.00001')))
                    B=gas(stat,s,en)[1]
                    return s*t*B/target
                cv=(U(1+h)-U(1-h))/(2*h)
                assert abs(cv/response(stat,d,e)[2]-1)<mp.mpf('1e-27')
                rows.append((stat,d,e0,float(A),float(cv)))
    return rows
if __name__=='__main__':
    path=pathlib.Path(__file__).with_name('continuum-fixed-density-fixtures.txt');path.write_text(generate());print('polylog fixtures generated',flush=True)
    fd=finite_difference()
    pathlib.Path(__file__).with_name('continuum-fixed-density-derivatives.txt').write_text('\n'.join('|'.join(map(str,x)) for x in fd)+'\n')
    s,v,r=sp.symbols('s v r',positive=True)
    dp=(s+1)*v-s*r;cv=s*dp;cp=cv+dp**2/r;ks=(1+1/s)*v
    assert sp.simplify(cp-cv*ks/r)==0
    assert sp.simplify(cp-cv-dp**2/r)==0
    assert sp.simplify(cv.subs({v:1,r:1})-s)==0
    assert sp.simplify(cp.subs({v:1,r:1})-(s+1))==0
    print(len(path.read_text().splitlines()),'polylog response fixtures,',len(fd),'constant-density numerical derivatives and 4 symbolic identities')
