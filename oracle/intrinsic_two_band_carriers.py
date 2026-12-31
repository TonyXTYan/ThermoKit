"""Independent 100-digit polylog two-band charge-neutrality reference."""
from fractions import Fraction as Q
from pathlib import Path
import random,math,sys,mpmath as mp,sympy as sp
mp.mp.dps=100
M=mp.mpf
KB,EV,ME,H=map(lambda x:M(float(x)),[1.380649e-23,1.602176634e-19,9.1093837139e-31,6.62607015e-34])
def F(s,eta):return mp.re(-mp.polylog(s,-mp.exp(eta)))
def reference(T,gap,me,mh,ge,gh,x):
    T,gap,me,mh,ge,gh,x=map(M,(T,gap,me,mh,ge,gh,x));kt=KB*T;ktev=kt/EV;g=gap/ktev
    wave=H/mp.sqrt(2*mp.pi*ME*kt);nc=ge*me**M('1.5')/wave**3;nv=gh*mh**M('1.5')/wave**3
    sym=int(ge)**2*Q(float(me))**3==int(gh)**2*Q(float(mh))**3
    mb=(mp.log(nv)-mp.log(nc))/2
    def fn(z):return mp.log(nc*F(M('1.5'),z-g/2))-mp.log(nv*F(M('1.5'),-z-g/2))
    z=M(0) if sym else mp.findroot(fn,(mb-M('.1'),mb+M('.1')),tol=M('1e-85'),verify=True)
    ec,eh=z-g/2,-z-g/2;fc,fh=F(M('1.5'),ec),F(M('1.5'),eh)
    n,p=nc*fc,nv*fh;pc=nc*kt*F(M('2.5'),ec);ph=nv*kt*F(M('2.5'),eh)
    slope=F(M('.5'),ec)/fc+F(M('.5'),eh)/fh
    occc,occh=1/(mp.exp(x-ec)+1),1/(mp.exp(x-eh)+1)
    dos=mp.sqrt(x)/mp.gamma(M('1.5'))
    return [int(sym),g,ktev,wave,nc,nv,ec,eh,z,n,p,(n+p)/2,pc,ph,slope,mb,mp.sqrt(nc*nv)*mp.exp(-g/2),occc,occh,nc*dos/ktev,nv*dos/ktev,nc*dos*occc/ktev,nv*dos*occh/ktev]
def cases():
    yield (300.,1.1,1.,1.,2,2,20.)
    yield (300.,1.1,.2,.8,2,2,0.)
    yield (300.,1.1,4.,1.,1,8,1.)
    yield (300.,1.1,.5625,1.,64,27,200.)
    yield (300.,1.1,2.25,1.,8,27,50.)
    yield (300.,1.1,math.nextafter(4.,math.inf),1.,1,8,20.)
    yield (300.,1.1,math.nextafter(1.,math.inf),1.,2,2,20.)
    yield (300.,1.1,math.nextafter(1.,0),1.,2,2,20.)
    yield (1000.,.01,.01,10.,1,64,20.)
    yield (1000.,.01,10.,.01,64,1,200.)
    yield (300.,3.09,.01,10.,1,64,0.)
    yield (1500.,4.,.01,10.,64,1,200.)
    r=random.Random(96)
    for _ in range(34):
        T=r.uniform(50,1500);gap=r.uniform(.001,min(4.,119*float(KB*T/EV)))
        me,mh=10**r.uniform(-2,1),10**r.uniform(-2,1);ge,gh=r.randrange(1,65),r.randrange(1,65);x=r.choice([0.,1.,20.,200.,r.uniform(0,200)])
        yield T,gap,me,mh,ge,gh,x
def fixture():
    return '\n'.join(','.join(format(float(x),'.17g') for x in [*p,*reference(*p)]) for p in cases())+'\n'
def symbolic():
    a,b,m,n=sp.symbols('a b m n',positive=True)
    assert sp.expand((a*m**sp.Rational(3,2))**2-a*a*m**3)==0
    z,g,sc,sv=sp.symbols('z g sc sv',real=True,positive=True)
    mb=sp.log(sv/sc)/2
    assert sp.simplify(sc*sp.exp(mb-g/2)-sv*sp.exp(-mb-g/2))==0
    t=sp.symbols('t',real=True)
    assert sp.simplify(1/(1+sp.exp(t))+1/(1+sp.exp(-t))-1)==0
    assert sp.simplify(sp.diff(sp.log(sc*sp.exp(z-g/2))-sp.log(sv*sp.exp(-z-g/2)),z)-2)==0
if __name__=='__main__':
    symbolic();p=Path(__file__).with_name('intrinsic-two-band-carriers-fixtures.txt');data=fixture()
    if '--write' in sys.argv:p.write_text(data)
    else:assert p.read_text()==data
    print(len(data.splitlines()),'100-digit independent polylog neutrality and occupation fixtures +4 symbolic identities')
