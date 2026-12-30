"""Independent high-precision constant logarithmic strain ideal gas reference."""
from pathlib import Path
import math,random
import mpmath as mp
import sympy as sp
mp.mp.dps=100;M=mp.mpf;R=M(float(6.02214076e23*1.380649e-23))
# Derive analytic ODE/integral and algebraic energy ledger independently.
u,z,b,a,t0,ta,P1,P2,C=sp.symbols('u z b a T0 Ta P1 P2 C',real=True)
T=t0*sp.exp(-z*u)+b*ta*(1-sp.exp(-z*u))/z
assert sp.simplify(sp.diff(T,u)+z*T-b*ta)==0
assert sp.simplify(T.subs(u,0)-t0)==0
# z=a+b, phi1+z phi2=1: exact integrated first law.
dU=C*(b*(ta-t0)-a*t0)*P1
W=C*a*(t0*P1+b*ta*P2)
Q=C*b*((ta-t0)*P1+a*ta*P2)
assert sp.simplify(dU-Q+W)==0
assert sp.simplify(sp.diff(T,u).subs(u,0)-(b*(ta-t0)-a*t0)).subs(z,a+b).simplify()==0
# Inputs n,T0,V0,dim,V1,duration,K,Ta.
def reference(args,f=1):
    n,t0,v0,dim,v1,dt,K,ta=[M(float(x)) for x in args]
    f=M(float(f));cv=dim/2;C=cv*n*R;l=mp.log(v1/v0)*f;a=l/cv;b=K*dt*f/C;z=a+b
    if z==0:
        t=t0+b*ta;avg=t0+b*ta/2
    else:
        t=t0*mp.exp(-z)+b*ta*(-mp.expm1(-z))/z
        avg=t0*(-mp.expm1(-z))/z+b*ta*(z+mp.expm1(-z))/z**2
    dT=t-t0;v=v0*mp.exp(l)
    W=n*R*l*avg;Q=K*dt*f*(ta-avg);dU=C*dT
    g=C*mp.log(t/t0)+n*R*l;res=-Q/ta;total=g+res
    # Clean analytic exact limits, not tolerance-rounding generic cases.
    if K==0:Q=M(0);g=total=res=M(0)
    if v1==v0:W=M(0);Q=dU;res=-Q/ta;total=g+res
    if t0==ta and v0==v1: dT=dU=Q=g=res=total=M(0)
    h=K*(ta-t);w=n*R*mp.log(v1/v0)/dt*t
    return [t,v,n*R*t/v,C*t,dT,avg,Q,W,dU,g,res,total,h,w,mp.log(v1/v0)/dt*v]
def row(x):return ','.join(format(float(v),'.17g') for v in x)
cases=[]
samples=[
 ('isothermal-fixed',[1,300,1,3,1,1,2,300]),
 ('relax-hot',[1,600,1,3,1,2,3,300]),
 ('relax-cold',[1,100,1,2,1,2,3,300]),
 ('adiabatic-expand',[1,300,1,3,2,1,0,300]),
 ('adiabatic-compress',[1,300,2,3,1,1,0,300]),
 ('finite-expand',[1,300,1,3,2,1,1,300]),
 ('finite-compress',[1,300,2,3,1,1,1,300]),
 ('warm-wall',[.2,400,3,3,5,12,4,650]),
 ('cold-wall',[.2,400,3,2,2,12,4,150]),
 ('strong',[1,300,1,3,2,1,1e9,300]),
 ('extreme-strong',[1e-6,300,1,3,2,1e9,1e9,300]),
 ('tiny-conductance',[1,300,1,3,2,1,1e-20,301]),
 ('tiny-time',[1,300,1,3,1,1e-12,1e-20,301]),
 ('tiny-delta',[1,300,1,3,1,1,2,math.nextafter(300,math.inf)]),
 ('tiny-size',[1,300,math.nextafter(1,math.inf),3,1,1,1,300]),
 ('zero-z',[1,300,2,3,1,1,math.log(2)*float(R),300]),
 ('near-steady',[1,300,1,3,2,1,1,300+math.log(2)*float(R)*300]),
 ('tiny-step-compress',[1,400,1,3,math.nextafter(1,0),1,1,400]),
 ('wide-volume',[1,1000,1e-4,3,1e2,1e5,1e3,300]),
 ('large-amount',[1e3,500,1e3,3,500,1e-3,1e6,500]),
]
rng=random.Random(2649)
while len(samples)<100:
    args=[10**rng.uniform(-3,2),rng.uniform(100,1000),10**rng.uniform(-2,2),rng.choice([2,3]),0,10**rng.uniform(-3,3),10**rng.uniform(-5,5),rng.uniform(100,1000)]
    args[4]=args[2]*math.exp(rng.uniform(-2,2))
    v=reference(args)
    if 1<=v[0]<=1e4:samples.append((f"random-{len(samples)}",args))
for name,args in samples:
    ref=reference(args)
    assert 1<=ref[0]<=1e4,(name,ref[0])
    cases.append('|'.join(['S',name,row(args),'1',row(ref)]))
    if name in ['finite-expand','finite-compress','strong','zero-z','warm-wall']:
        for f in [.125,.5,.875]:
            cases.append('|'.join(['T',name+'-'+str(f),row(args),row([f]),row(reference(args,f))]))
path=Path(__file__).with_name('finite-rate-piston-fixtures.txt');data='\n'.join(cases)+'\n'
if '--write' in __import__('sys').argv:path.write_text(data)
else:assert path.read_text()==data
print(f'{len(cases)} independent 100-digit finite-rate piston states/trace points; 4 exact SymPy identities')
