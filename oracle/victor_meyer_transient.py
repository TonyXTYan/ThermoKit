"""Independent 340-digit closed-form exact-stored input references."""
import pathlib, random, math, sys
import mpmath as m
import sympy as s
m.mp.dps=340
ROOT=pathlib.Path(__file__).resolve().parent
def ref(x,c,l):
    x,c,l=map(m.mpf,(x,c,l)); y=c+l
    C=m.exp(-x)
    converted=-m.expm1(-x)
    V=x*m.exp(-x) if x==y else x*(m.exp(-x)-m.exp(-y))/(y-x)
    if not y: return C,converted,0,0,converted
    A=converted-V
    return C,V,A*c/y,A*l/y,converted
def cases():
    rows=[(0,0,0),(0,1,2),(1,0,0),(1,1,0),(1,.25,.75),(80,80,0),(1e-100,1e-100,0),(1e-100,40,40),(80,1e-100,1e-100),(1,math.nextafter(1,0),0),(1,math.nextafter(1,2),0)]
    r=random.Random(102)
    for _ in range(160):
        x=10**r.uniform(-100,math.log10(80))
        y=10**r.uniform(-100,math.log10(79))
        f=r.random()
        c,l=y*f,y*(1-f)
        if c<1e-100 or l<1e-100: continue
        rows.append((x,c,l))
    for _ in range(80):
        x=r.uniform(.001,80); y=r.uniform(.001,80);f=r.random()
        rows.append((x,y*f,y*(1-f)))
    return rows
def generate():
    return '\n'.join(' '.join(format(float(v),'.17g') for v in (*a,*ref(*a))) for a in cases())+'\n'
def transient_cases():
    r=random.Random(102102); rows=[]
    for i in range(100):
        t=10**r.uniform(-2,1); x=r.uniform(0,35); y=r.uniform(0,35); f=r.random()
        rates=[x/t,y*f/t,y*(1-f)/t,r.uniform(0,40)/t]
        T=r.uniform(274,500); Tf=r.uniform(T,850)
        if i%10==0: Tf=T
        a=[t,*rates,T,Tf,10**r.uniform(-10,0),10**r.uniform(-7,-2),r.uniform(.01,.5),r.uniform(250,400),r.uniform(1e4,2e5)]
        rows.append(a)
    rows += [[1,1e-100,1e-100,0,1e-100,300,400,1e-100,1e-9,.05,300,1e5],[1,0,0,0,0,300,400,0,.001,.05,300,1e5]]
    return rows
def transient_ref(a):
    t,kv,kc,kl,kT,T,Tf,n0,mass,M,Tc,p=map(m.mpf,a)
    C,V,A,L,F=ref(t*kv,t*kc,t*kl)
    dT=(Tf-T)*(-m.expm1(-kT*t));Th=T+dT;n=mass/M
    R=m.mpf(float(6.02214076e23*1.380649e-23))
    unit=R*Tc/p;sample=n*A*unit;blank=n0*dT/Th*unit
    return dT,Th,n,C*n,V*n,A*n,L*n,sample,blank,sample+blank,V*n*R*Th/p
def transient_generate():
    return '\n'.join(' '.join(format(float(v),'.17g') for v in (*a,*transient_ref(a))) for a in transient_cases())+'\n'
def symbolic():
    x,y,t,c,l=s.symbols('x y t c l',positive=True)
    C=s.exp(-x*t);V=x*(s.exp(-x*t)-s.exp(-y*t))/(y-x);A=1-C-V
    assert s.simplify(s.diff(C,t)+x*C)==0
    assert s.simplify(s.diff(V,t)-x*C+y*V)==0
    assert s.simplify(s.diff(A,t)-y*V)==0
    assert s.simplify(s.limit(V,y,x)-x*t*s.exp(-x*t))==0
    assert s.simplify(C+V+A*c/(c+l)+A*l/(c+l)-1)==0
    print('5 symbolic identities')
if __name__=='__main__':
    p=ROOT/'victor-meyer-transient-fixtures.txt'; data=generate()
    if '--check' in sys.argv: assert p.read_text()==data
    else:p.write_text(data)
    q=ROOT/'victor-meyer-transient-measurements.txt';data=transient_generate()
    if '--check' in sys.argv: assert q.read_text()==data
    else:q.write_text(data)
    print(len(cases()),len(transient_cases()),'340-digit fixtures');symbolic()
