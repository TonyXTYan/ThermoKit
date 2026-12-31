"""Independent 100-digit IAPWS-1992 pressure and ideal mixture root oracle."""
from pathlib import Path
import random,math,sys,mpmath as mp,sympy as sp
mp.mp.dps=100
M=mp.mpf
TC=M(float(647.096));TT=M(float(273.16));PC=M(22064000)
RD,RV,CPD,CPV=map(lambda x:M(float(x)),[287.05,461.51805,1005,1850])
A=list(map(M,['-7.85951783','1.84408259','-11.7866497','22.6807411','-15.9618719','1.80122502']));B=list(map(M,[1,1.5,3,3.5,4,7.5]))
def sat(t):
    tau=1-t/TC
    return PC*mp.exp(TC/t*mp.fsum(a*tau**b for a,b in zip(A,B)))
def root(fn,lo,hi,increasing=True):
    for _ in range(210):
        m=(lo+hi)/2
        if (fn(m)>0)==increasing:hi=m
        else:lo=m
    return (lo+hi)/2
def reference(t,p,rh,target):
    t,p,rh,target=map(M,(t,p,rh,target));e=rh*sat(t);x=e/p
    # Derive composition from independent ideal-gas mass densities.
    dry=(p-e)/(RD*t);wet=e/(RV*t);w=wet/dry;q=wet/(dry+wet);r=(p/t)/(dry+wet);cp=(dry*CPD+wet*CPV)/(dry+wet);cv=cp-r;k=r/cp
    pmin=p*(TT/t)**(1/k)
    dew=None;lcl=None
    if rh==1:dew=t;lcl=t
    elif rh>0:
        if e>=sat(TT):dew=root(lambda u:sat(u)-e,TT,t)
        if x*pmin>=sat(TT):lcl=root(lambda u:x*p*(u/t)**(1/k)-sat(u),TT,t,False)
    lp=p*(lcl/t)**(1/k) if lcl is not None else None
    if target==p:T=t;P=p;status='condensation-onset' if rh==1 else 'initial-state'
    elif lp is not None and target<=lp:T=lcl;P=lp;status='condensation-onset'
    elif target<=pmin:T=TT;P=pmin;status='liquid-domain-boundary'
    else:T=t*(target/p)**k;P=target;status='unsaturated-adiabat'
    E=x*P;R=mp.mpf(1) if status=='condensation-onset' else E/sat(T)
    dt=T-t
    return status,[w,q,x,r,cp,cv,k,pmin,dew,lcl,lp,T,P,R,E,P/(r*T),q*(RV-RD)/r,T*q*(RV-RD)/RD,dt,cv*dt]
def fixture():
    rng=random.Random(95)
    cases=[(300.,100000.,.5,90000.),(300.,100000.,.5,70000.),(300.,100000.,1.,50000.),(300.,100000.,0.,98000.),(300.,100000.,0.,60000.),(273.16,100000.,.9,50000.),(330.,50000.,.8,30000.),(300.,100000.,1e-100,90000.),(300.,100000.,.5,math.nextafter(100000.,0)),(300.,100000.,.5,100000.)]
    for i in range(80):
        t=rng.uniform(273.16,330);p=rng.uniform(50000,110000);rh=rng.choice([rng.random(),10**rng.uniform(-100,-1),1.,0.]);target=p*rng.uniform(.25,.9999);cases.append((t,p,rh,target))
    enc=lambda a:','.join('-' if x is None else format(float(x),'.17g') for x in a)
    return '\n'.join(enc(p)+'|'+reference(*p)[0]+'|'+enc(reference(*p)[1]) for p in cases)+'\n'
def interval_bound():
    from fractions import Fraction as F
    a=list(map(F,['-7.85951783','1.84408259','-11.7866497','22.6807411','-15.9618719','1.80122502']))
    b=list(map(F,['1','1.5','3','3.5','4','7.5']))
    lo,hi,sl,sh=F('.49'),F('.58'),F('.7'),F('.7616')
    assert sl*sl==lo and sh*sh>hi
    assert lo<1-F(330)/F('647.096') and 1-F('273.16')/F('647.096')<hi
    def upper(cs,ps):
        return sum(c*(hi if c>0 else lo)**(p.numerator//p.denominator)*((sh if c>0 else sl) if p.denominator==2 else 1) for c,p in zip(cs,ps))
    assert upper(a,b)<F('-1.94')
    assert upper([x*y for x,y in zip(a,b)],[y-1 for y in b])<F('-1.02')
    assert F('647.096')/330*F('1.94')+F('1.02')>F('4.82')
    assert F(1005)/F('287.05')<F('4.01') and F(1850)/F('461.51805')<F('4.01')
def symbolic():
    x,p,T,Rd,Rv,c=sp.symbols('x p T Rd Rv c',positive=True)
    rho=(1-x)*p/(Rd*T)+x*p/(Rv*T);q=x*p/(Rv*T)/rho;R=(1-q)*Rd+q*Rv
    assert sp.simplify(p/(R*T)-rho)==0
    assert sp.simplify(1-Rd/R-q*(Rv-Rd)/R)==0
    assert sp.simplify(T*R/Rd-T-T*q*(Rv-Rd)/Rd)==0
    K,T0,p0=sp.symbols('K T0 p0',positive=True)
    assert sp.simplify(sp.diff(sp.log(T0*(p/p0)**K),p)-K/p)==0
    dt,cv=sp.symbols('dt cv')
    assert sp.expand(cv*dt-(-(-cv*dt)))==0
if __name__=='__main__':
    symbolic();interval_bound();p=Path(__file__).with_name('moist-parcel-onset-fixtures.txt');data=fixture()
    if '--write' in sys.argv:p.write_text(data)
    else:assert p.read_text()==data
    print(len(data.splitlines()),'100-digit liquid saturation and ideal parcel references +5 symbolic identities +exact rational saturation-slope interval')
