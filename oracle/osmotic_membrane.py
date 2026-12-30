"""Independent 100-digit dilute osmotic state, equilibrium and BE roots."""
from pathlib import Path
import random
import mpmath as mp
import sympy as sp
mp.mp.dps=100
M=mp.mpf; RG=M(float(8.31446261815324))
# Configuration: L0,R0,soluteL,soluteR,iL,iR,T,areaL,areaR,density,g,pL,pR,k,Vm
DEFAULT=[1,1,0,0,1,1,298.15,.01,.01,1000,9.80665,101.325,101.325,.001,.01801528]
def cfg(**kw):
    a=DEFAULT[:]
    for k,v in kw.items():a[dict(L=0,R=1,a=2,b=3,i=4,j=5,T=6,AL=7,AR=8,rho=9,g=10,pL=11,pR=12,k=13,Vm=14)[k]]=v
    return a
def stored(v):return [M(float(x)) for x in v]
def vals(c,q):
    l0,r0,a,b,i,j,T,al,ar,rho,g,pl,pr,k,vm=c
    l=l0-q;r=r0+q;rt=RG*T
    cl=a*i/l;cr=b*j/r;hl=l/(1000*al);hr=r/(1000*ar);pL=pl+rho*g*hl/1000;pR=pr+rho*g*hr/1000
    ol=rt*cl;orr=rt*cr;p=pL-pR;o=ol-orr;d=p-o
    return [l,r,a,b,cl,cr,hl,hr,pL,pR,ol,orr,p,o,d,d*vm,k*d]
def driving(c,q):return vals(c,q)[14]
def energy(c,a,b):
    l0,r0,nl,nr,i,j,T,al,ar,rho,g,pl,pr,*_=c
    l1=l0-a;l2=l0-b;r1=r0+a;r2=r0+b
    return -(pl-pr)*(b-a)+rho*g/(2*10**6)*((l2*l2-l1*l1)/al+(r2*r2-r1*r1)/ar)-RG*T*(nl*i*mp.log(l2/l1)+nr*j*mp.log(r2/r1))
def row(a):return ','.join(format(float(x),'.17g') for x in a)
# Symbolic derivation and monotonicity (negative sum of positive terms).
q,l,r,a,b,rt,kl,kr,e=sp.symbols('q l r a b rt kl kr e',real=True)
D=e+kl*(l-q)-kr*(r+q)-rt*(a/(l-q)-b/(r+q))
Phi=-e*q+(kl*(l-q)**2+kr*(r+q)**2)/2-rt*(a*sp.log(l-q)+b*sp.log(r+q))
assert sp.simplify(sp.diff(Phi,q)+D)==0
assert sp.simplify(sp.diff(D,q)+kl+kr+rt*(a/(l-q)**2+b/(r+q)**2))==0
assert sp.simplify((l-q)+(r+q)-l-r)==0
cases=[]
samples=[("iso",cfg(a=.01,b=.01),0),("forward",cfg(b=.01),0),("reverse",cfg(b=.01,pR=150),0),
 ("hydro",cfg(L=2,R=1,AL=.002,AR=.005),0),("vanthoff",cfg(a=.003,i=2,b=.002,j=3),0),
 ("dilute-cap",cfg(a=.5,b=.1),.4),("offset",cfg(L=2,R=3,a=.1,b=.03,pL=105,pR=100),-.5),
 ("extreme-scale",cfg(L=1e6,R=1e-6,a=1,b=1e-8,AL=1e6,AR=1e-6,g=30,rho=2000),0)]
rng=random.Random(371048)
for n in range(64):
    L=rng.uniform(.1,5);R=rng.uniform(.1,5);a=rng.uniform(.0001,.03)*L;b=rng.uniform(.0001,.03)*R
    p=cfg(L=L,R=R,a=a,b=b,T=rng.uniform(260,390),AL=rng.uniform(.001,.1),AR=rng.uniform(.001,.1),pL=rng.uniform(90,130),pR=rng.uniform(90,130),i=rng.uniform(1,3),j=rng.uniform(1,3))
    q=rng.uniform(-.15,.15)*min(L,R)
    samples.append((f"random-{n}",p,q))
for name,p,q0 in samples:
    c=stored(p);q=M(float(q0));cases.append('|'.join(['S',name,row(p),row([q]),row(vals(c,q))]))
# Strictly interior equilibria and independent implicit update roots.
def bisect(f,lo,hi):
    assert f(lo)>=0 and f(hi)<=0
    for _ in range(400):
        mid=(lo+hi)/2
        if f(mid)>0:lo=mid
        else:hi=mid
    return (lo+hi)/2
for name,p in [('osmotic',cfg(a=.01,b=.02,g=0)),('hydraulic',cfg(L=2,R=1,AL=.01,AR=.02)),('both',cfg(a=.001,b=.002,AL=.001,AR=.001)),('reverse',cfg(a=.001,b=.002,pR=104,AL=.001,AR=.001)),('pressure-osmotic',cfg(a=.01,b=.02,g=0,pL=110))]:
    c=stored(p);lo=max(M('0.000001'),c[3]*c[5])-c[1];hi=c[0]-max(M('0.000001'),c[2]*c[4]);root=bisect(lambda q:driving(c,q),lo,hi)
    cases.append('|'.join(['E',name,row(p),'0',row([root])]))
    for q0,dt0 in [(0,.01),(0,.1),(0,1),(.001,.5)]:
        q=M(float(q0));dt=M(float(dt0));k=c[13]
        r=bisect(lambda z:q-z+dt*k*driving(c,z),lo,hi)
        cases.append('|'.join(['A',name+f'-{q0}-{dt0}',row(p),row([q,dt]),row([r,r-q,driving(c,r),energy(c,q,r)])]))
path=Path(__file__).with_name('osmotic-membrane-fixtures.txt');data='\n'.join(cases)+'\n'
if '--write' in __import__('sys').argv:path.write_text(data)
else:assert path.read_text()==data
print(len(cases),'100-digit independent osmotic state, equilibrium and implicit-step fixtures; 3 exact SymPy identities')
