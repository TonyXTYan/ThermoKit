"""Independent 90-digit full EOS coexistence and lever-rule fixtures."""
from pathlib import Path
from functools import lru_cache
import sys,random,mpmath as mp,sympy as sp
from iapws95_reference import coexist,state,encode
from ice_ih_reference import phase_root,ice_state
mp.mp.dps=90
M=mp.mpf
@lru_cache(None)
def endpoints(kind,t):
    if kind==0:
        q=coexist(t);p,l,r=q[:3];a,b=state(t,l),state(t,r)
        return p,l,r,[1/l,a[3],a[4]],[1/r,b[3],b[4]]
    q=phase_root(t,kind==1);p,r=q[:2];a,b=ice_state(t,p),state(t,r);l=1/a[1]
    return p,l,r,[a[1],a[8],a[9]],[1/r,b[3],b[4]]
def fixture():
    rng=random.Random(92)
    ts=[(0,t) for t in [273.16,300.,373.15,450.,635.,646.,646.9]]
    ts += [(1,t) for t in [266.,270.,273.152519,273.16]]
    ts += [(2,t) for t in [230.,250.,270.,273.16]]
    ts += [(0,rng.uniform(273.16,646.9)),(1,rng.uniform(266,273.16)),(2,rng.uniform(230,273.16))]
    lines=[]
    for kind,t in ts:
        p,l,r,a,b=endpoints(kind,t)
        for x in [0.,1e-100,.01,.3,.5,.9,1.]:
            mass=10**rng.uniform(-12,12);X=M(x);massM=M(mass);T=M(t)
            v,u,s=[(1-X)*av+X*bv for av,bv in zip(a,b)]
            h=u+p*v;g=h-T*s
            vals=[p,l,r,v,u,h,s,g,X*b[0]/v,1/v,massM*v,massM*u,massM*h,massM*s,massM*(1-X),massM*X]
            lines.append(encode([kind,t,x,mass])+','+encode(vals))
    return '\n'.join(lines)+'\n'
def symbolic():
    q,v1,v2,u1,u2,s1,s2,P,T,m=sp.symbols('q v1 v2 u1 u2 s1 s2 P T m')
    mix=lambda a,b:(1-q)*a+q*b
    v,u,s=map(lambda p:mix(*p),[(v1,v2),(u1,u2),(s1,s2)])
    h=mix(u1+P*v1,u2+P*v2)
    assert sp.expand(h-u-P*v)==0
    assert sp.simplify((v-v1)/(v2-v1)-q)==0
    assert sp.expand(m*(1-q)+m*q-m)==0
    assert sp.expand(h-T*s-mix(u1+P*v1-T*s1,u2+P*v2-T*s2))==0
if __name__=='__main__':
    symbolic();path=Path(__file__).with_name('water-coexistence-quality-fixtures.txt');data=fixture()
    if '--write' in sys.argv:path.write_text(data)
    else:assert path.read_text()==data
    print(len(data.splitlines()),'90-digit two-EOS/lever-rule fixtures +4 exact symbolic checks')
