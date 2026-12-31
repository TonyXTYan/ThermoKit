"""Independent 180-digit exact-stored-input model and symbolic identities."""
import math, random
from pathlib import Path
import mpmath as mp
import sympy as sp
mp.mp.dps=180
def oracle(s,c,b,r,t):
    s,c,b,r,t=map(mp.mpf,(s,c,b,r,t))
    k=-s-1/c
    # Integrate initial temperature contrast along exponential solution.
    x=r*t*k
    j=(1-b)*(r*t if k==0 else mp.expm1(x)/k)
    ts=1-s*j;tb=b+j/c
    if not (mp.mpf('.105')<ts<10.9 and mp.mpf('.011')<tb<99):
        return None
    ent=s*mp.log1p(-s*j)+c*mp.log1p(j/(c*b))
    delta=(1-b)*mp.exp(x)
    return [j,ts,tb,ent,k*r,delta,mp.log(abs(delta)) if delta else -mp.inf]
def generate():
    rng=random.Random(8527);rows=[]
    cases=[]
    for s in [-1,1]:
        for c in [.1,.2,.5,math.nextafter(1,0),1,math.nextafter(1,2),2,10]:
            for b in [.9,1,1.1,math.nextafter(1,0),math.nextafter(1,2)]:
                for r,t in [(0,10),(.2,5),(2,100),(1e-30,1e-30)]:
                    cases.append((s,c,b,r,t))
        for _ in range(100):
            cases.append((s,10**rng.uniform(-1,1),10**rng.uniform(-.4,.4),10**rng.uniform(-8,0),10**rng.uniform(-8,1)))
    for p in cases:
        y=oracle(*p)
        if y is not None:
            rows.append(','.join(format(float(z),'.17g') for z in (*p,*y)))
    return '\n'.join(rows)+'\n'
def identities():
    j,c,b,s,k,r,d=sp.symbols('j c b s k r d',real=True,nonzero=True)
    ts=1-s*j;tb=b+j/c
    # sign s^2=1 represents signed magnitude of constant heat capacity.
    ent=s*sp.log(ts)+c*sp.log(tb)
    assert sp.simplify((sp.diff(ent,j)-(ts-tb)/(ts*tb)).subs(s**2,1))==0
    assert sp.expand(ts-tb-(1-b+(-s-1/c)*j))==0
    assert sp.simplify((s*(ts-1)+c*(tb-b)).subs(s**2,1))==0
    assert sp.simplify((ts-tb)*r*(ts-tb)/(ts*tb)-r*(ts-tb)**2/(ts*tb))==0
if __name__=='__main__':
    identities()
    path=Path(__file__).with_name('finite-bath-gravothermal-fixtures.txt')
    path.write_text(generate())
    print(len(path.read_text().splitlines()),'high precision fixtures + 4 exact symbolic identities')
