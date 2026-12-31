"""Independent exact stored-binary photon ray event reference and sampling."""
from fractions import Fraction as F
from random import Random
from pathlib import Path
import math,sys
import mpmath as mp
import sympy as sp
mp.mp.dps=100
R=Random(620042)
def exact(x):return F(float(x))
def axis(L,x,v,t):
    l,p,u,dt=map(exact,(L,x,v,t))
    if u>0 and p==l or u<0 and p==0:raise ValueError
    minus=plus=0
    if u==0 or dt==0:return p,u,minus,plus,p in (0,l)
    # Independent event-time stepping for modest hit counts.
    expected_steps=int(abs(u)*dt/l)
    if expected_steps<=512:
        remain=dt
        while remain>0:
            event=(l-p)/u if u>0 else -p/u
            if event>remain:p+=u*remain;remain=0
            else:
                p=l if u>0 else F(0)
                if u>0:plus+=1
                else:minus+=1
                u=-u;remain-=event
    else:
        # Closed form via first contact time and exact remaining whole crossings.
        first=(l-p)/u if u>0 else -p/u
        if dt<first:p+=u*dt
        else:
            after=dt-first
            period=l/abs(u);subsequent,rem=divmod(after,period);n=int(subsequent)+1
            far=(n+1)//2;near=n//2
            plus,minus=(far,near)if u>0 else(near,far)
            if n%2:u=-u
            p=abs(u)*rem if u>0 else l-abs(u)*rem
    if p not in (0,l) and float(p) in (0,float(l)):raise ValueError
    return p,u,minus,plus,p in(0,l)
def fold(L,p,v,E,t):
    a=[axis(l,x,n,t)for l,x,n in zip(L,p,v)]
    counts=[k for z in a for k in z[2:4]];e=exact(E);imp=[2*e*abs(exact(v[i//2]))*n for i,n in enumerate(counts)]
    wall=[imp[2*i+1]-imp[2*i]for i in range(3)];change=[e*(a[i][1]-exact(v[i]))for i in range(3)]
    assert all(x+y==0 for x,y in zip(wall,change))
    return counts,[z[0]for z in a],[z[1]for z in a],imp,wall,change,[int(z[4])for z in a]
def ensemble(L,photons,t):
    totals=[F(0)]*6;counts=[0]*6;changes=[F(0)]*3;E=F(0);exp=[F(0)]*3;env=[F(0)]*3;esq=F(0)
    for p,v,e in photons:
        cnt,_,_,imp,_,ch,_=fold(L,p,v,e,t)
        e=exact(e);totals=[x+y for x,y in zip(totals,imp)];counts=[x+y for x,y in zip(counts,cnt)];changes=[x+y for x,y in zip(changes,ch)]
        E+=e;esq+=e*e
        for i in range(3):exp[i]+=e*exact(v[i])**2;env[i]+=2*e*abs(exact(v[i]))
    lx=list(map(exact,L));V=math.prod(lx);area=[lx[(i+1)%3]*lx[(i+2)%3]for i in range(3)]
    pressure=[a/(area[i//2]*exact(t))for i,a in enumerate(totals)]if t else []
    expected=[a/V for a in exp];envelope=[env[i]/(area[i]*exact(t))for i in range(3)]if t else[]
    for i,a in enumerate(pressure):assert abs(a-expected[i//2])<=envelope[i//2]
    se=mp.sqrt(mp.mpf(esq.numerator)/esq.denominator*4/45)/ (mp.mpf(V.numerator)/V.denominator)
    return [*counts,*totals,*changes,E,*pressure,*expected,*envelope,E/(3*V),se]
def planck(kmax,u):
    ks=range(1,kmax+1);weights=[mp.mpf(k)**-3 for k in ks];Z=mp.fsum(weights)
    target=mp.mpf(float(u[0]))*Z;c=mp.mpf(0);k=kmax
    for j,w in enumerate(weights,1):
        c+=w
        if target<c:k=j;break
    x=-mp.fsum(mp.log(mp.mpf(float(v)))for v in u[1:])/k
    return [k,x,3*mp.fsum(mp.mpf(k)**-4 for k in ks)/Z,3*mp.zeta(4)/mp.zeta(3),1/(2*(kmax+1)**2*mp.zeta(3)),1/(2*kmax**2*mp.zeta(3))]
def isotropic(u,v):
    a,b=mp.mpf(float(u)),mp.mpf(float(v));z=2*a-1;r=2*mp.sqrt(a*(1-a))
    if b==0:return[r,0,z]
    if b==mp.mpf('.25'):return[0,r,z]
    if b==mp.mpf('.5'):return[-r,0,z]
    if b==mp.mpf('.75'):return[0,-r,z]
    return [r*mp.cos(2*mp.pi*b),r*mp.sin(2*mp.pi*b),z]
def fixtures():
    rows=[];enc=lambda a:','.join(format(float(x),'.17g')for x in a)
    def add(tag,ins,outs):rows.append(tag+'|'+enc(ins)+'|'+enc(outs))
    def f(L,p,v,E,t):
        ins=[*L,*p,*v,E,t]
        try:a=fold(L,p,v,E,t);add('F',ins,[z for q in a for z in q])
        except ValueError:add('R',ins,[0])
    for v in [[1.,0.,0.],[-1.,0.,0.],[.6,.8,0.],[-.6,-.8,0.]]:
        for t in [0.,.25,.75,1.,2.75,1e5]:f([1.,1.,1.],[.25,.5,.75],v,2.,t)
    for e in [1.,1e-300,5e-324]:
        for n in [.6,.8]:
            x=1-n
            for z in [math.nextafter(x,0.),x,math.nextafter(x,1.)]:f([1.,1.,1.],[z,.3,.5],[n,math.sqrt(1-n*n),0.],e,1.)
    f([1,1,1],[1,.5,.5],[1,0,0],1,1)
    f([1,1,1],[0,.5,.5],[-1,0,0],1,1)
    f([1,1,1],[0,.5,.5],[1,0,0],1,1)
    f([1,1,1],[1,.5,.5],[-1,0,0],1,1)
    for i in range(260):
        L=[10**R.uniform(-3,3)for _ in range(3)];p=[R.random()*l for l in L];v=[R.uniform(-1,1)for _ in range(3)];norm=math.hypot(*v);v=[x/norm for x in v]
        f(L,p,v,10**R.uniform(-300,6),10**R.uniform(-8,5))
    for i in range(48):
        L=[10**R.uniform(-2,2)for _ in range(3)];photons=[]
        for j in range(R.randrange(1,8)):
            p=[R.random()*l for l in L];v=[R.uniform(-1,1)for _ in range(3)];norm=math.hypot(*v);v=[x/norm for x in v];photons.append((p,v,10**R.uniform(-10,6)))
        t=10**R.uniform(-6,4);add('P',[*L,t,len(photons),*[z for p,v,e in photons for z in [*p,*v,e]]],ensemble(L,photons,t))
    for k in [1,2,8,64,1024,4096]:
        for i in range(8):
            u=[R.random(),R.uniform(.01,.99),R.uniform(.01,.99),R.uniform(.01,.99)];add('S',[k,*u],planck(k,u))
    for u in [0.,math.nextafter(0.,1.),1e-20,.25,.5,.75,math.nextafter(1.,0.)]:
        for v in [0.,.25,math.nextafter(.25,0.),.5,.75,math.nextafter(1.,0.)]:add('D',[u,v],isotropic(u,v))
    return '\n'.join(rows)+'\n'
def symbolic():
    e,c,L,t,A=sp.symbols('e c L t A',positive=True)
    V=A*L
    assert sp.simplify(2*e*c*(c/(2*L))/A-e*c*c/V)==0
    z=sp.symbols('z',real=True)
    assert sp.integrate(z*z/2,(z,-1,1))==sp.Rational(1,3)
    assert sp.integrate(z**4/2,(z,-1,1))==sp.Rational(1,5)
    assert sp.Rational(1,5)-sp.Rational(1,3)**2==sp.Rational(4,45)
    x,k=sp.symbols('x k',positive=True)
    assert sp.integrate(k**3*x*x*sp.exp(-k*x)/2,(x,0,sp.oo))==1
    assert sp.integrate(k**3*x**3*sp.exp(-k*x)/2,(x,0,sp.oo))==3/k
    return 6
if __name__=='__main__':
    data=fixtures();p=Path(__file__).with_name('photon-wall-fixtures.txt')
    if '--write'in sys.argv:p.write_text(data)
    else:assert p.read_text()==data
    print(len(data.splitlines()),'independent exact event/high-precision sampling fixtures;',symbolic(),'SymPy identities')
