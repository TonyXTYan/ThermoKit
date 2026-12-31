"""Independent direct physical temperature ODE and pressure profile."""
import random,math,pathlib
import numpy as np
from scipy.integrate import solve_ivp
import mpmath as mp
import sympy as sp
R=8.31446261815324
def unpack(a):
    ts,p0,M,g,gamma,h1,L1,h2,L2,h0,t0,v0,heat,drag,duration=a
    return ts,p0,M,g,gamma,[(h1,L1),(h2,L2)],h0,t0,v0,heat,drag,duration
def ambient(ts,layers,h):
    t=ts;z=0
    for thickness,L in layers:
        if h<=z+thickness:return t-L*(h-z)
        t-=L*thickness;z+=thickness
    return t
def pressure(ts,p0,M,g,layers,h):
    t=ts;z=0;log=0.
    for thickness,L in layers:
        span=min(thickness,max(0.,h-z))
        log+=(-g*M/R)*(span/t if L==0 else -math.log1p(-L*span/t)/L)
        if h<=z+thickness:break
        t-=L*thickness;z+=thickness
    return p0*math.exp(log)
def rhs(a):
    ts,p0,M,g,gamma,layers,h0,t0,v0,heat,drag,duration=unpack(a)
    cp=gamma/(gamma-1)*R/M;adiabatic=g/cp
    def fun(t,y):
        z,v,T,Q,D,G=y;Ta=ambient(ts,layers,h0+z);q=cp*heat*(Ta-T)
        return [v,g*(T/Ta-1)-drag*v,-adiabatic*(T/Ta)*v+heat*(Ta-T),q,drag*v*v,abs(q)]
    return fun
def reference(a):
    ts,p0,M,g,gamma,layers,h0,t0,v0,heat,drag,duration=unpack(a)
    y0=[0.,v0,t0,0.,0.,0.]
    z=solve_ivp(rhs(a),[0,duration],y0,method='DOP853',rtol=2.3e-14,atol=[1e-13,1e-13,1e-12,1e-10,1e-11,1e-10])
    assert z.success
    x=z.y[:,-1].tolist();p=pressure(ts,p0,M,g,layers,h0+x[0]);rho=p*M/(R*x[2])
    cp=gamma/(gamma-1)*R/M
    terms=[cp*(x[2]-t0),g*x[0],.5*(x[1]**2-v0**2),-x[3],x[4]]
    assert abs(sum(terms))<1e-7+1e-9*sum(abs(t) for t in terms)
    return x+[p,rho]
def high_precision(a,steps):
    mp.mp.dps=60
    ts,p0,M,g,gamma,layers,h0,t0,v0,heat,drag,duration=unpack(list(map(mp.mpf,a)))
    cp=gamma/(gamma-1)*mp.mpf(R)/M;adiabatic=g/cp
    y=[mp.mpf(0),v0,t0,mp.mpf(0),mp.mpf(0),mp.mpf(0)]
    def fun(y):
        z,v,T,Q,D,G=y;Ta=ambient(ts,layers,h0+z);q=cp*heat*(Ta-T)
        return [v,g*(T/Ta-1)-drag*v,-adiabatic*(T/Ta)*v+heat*(Ta-T),q,drag*v*v,abs(q)]
    dt=duration/steps
    for _ in range(steps):
        k1=fun(y);k2=fun([v+dt*k/2 for v,k in zip(y,k1)]);k3=fun([v+dt*k/2 for v,k in zip(y,k2)]);k4=fun([v+dt*k for v,k in zip(y,k3)])
        y=[v+dt*(a+2*b+2*c+d)/6 for v,a,b,c,d in zip(y,k1,k2,k3,k4)]
    return y
def generate():
    rng=random.Random(8428);rows=[]
    for i in range(72):
        ts=rng.uniform(280,320);p0=rng.uniform(90000,110000);M=rng.uniform(.024,.033);g=rng.uniform(5,12);gamma=rng.uniform(1.2,1.6)
        h1=1000.;h2=1200.;L1=rng.uniform(-.002,.014);L2=rng.uniform(-.002,.018)
        h0=h1+rng.uniform(-4,4) if i%4==0 else rng.uniform(300,1600)
        ta=ambient(ts,[(h1,L1),(h2,L2)],h0);t0=ta+rng.uniform(-18,18);v0=rng.uniform(-3,3);heat=0. if i%5==0 else rng.uniform(.02,.3);drag=0. if i%7==0 else rng.uniform(.02,.5);duration=rng.uniform(1,12)
        a=[ts,p0,M,g,gamma,h1,L1,h2,L2,h0,t0,v0,heat,drag,duration]
        rows.append(','.join(map(repr,a))+';'+','.join(map(repr,reference(a))))
    return '\n'.join(rows)+'\n'
if __name__=='__main__':
    path=pathlib.Path(__file__).with_name('dynamic-dry-parcel-fixtures.txt');path.write_text(generate())
    # Independent direct-T high precision refinement on three smooth trajectories.
    for i,(heat,drag) in enumerate([(0.,0.),(.1,.2),(.2,0.)]):
        a=[288.15,101325.,.0289647,9.80665,1.4,1000.,.0065,1000.,.0065,100.,300.,0.,heat,drag,3.]
        y=high_precision(a,600);z=high_precision(a,1200);r=reference(a)
        for x,v,w in zip(y,z,r):assert abs(v-mp.mpf(w))<=max(mp.mpf('1e-10'),abs(v)*mp.mpf('2e-10'));assert abs(v-x)<=max(mp.mpf('1e-9'),abs(v)*mp.mpf('1e-9'))
    cp,g,Ta,Tp,v,k,q=sp.symbols('cp g Ta Tp v k q',positive=True)
    Hdot=q-g*(Tp/Ta)*v;Kdot=v*(g*(Tp/Ta-1)-k*v);Pdot=g*v
    assert sp.simplify(Hdot+Kdot+Pdot-(q-k*v*v))==0
    lam=sp.symbols("lam",nonnegative=True)
    assert sp.simplify(cp*Tp*lam*(Ta/Tp-1)-cp*lam*(Ta-Tp))==0
    print('72 independent DOP853 trajectories,3 60-digit direct RK refinements,2 SymPy identities')

def exact_anchor_checks():
    """Exact mathematical boundary predicate for stored binary64 inputs,
    separate from the independent smooth interior ODE reference."""
    from fractions import Fraction
    f=Fraction.from_float
    def valid(layers,h,z,v,w):
        h1=f(h)+f(z);v1=f(v)+f(w)
        return 0<=h1<=sum(map(f,layers)) and -500<=v1<=500
    dt=1e-6
    for v in [1e-10,1e-9,1e-8]:
        z=v*dt
        assert not valid([10000.],10000.,z,v,0.)
        assert valid([10000.],10000.,-z,-v,0.)
        assert not valid([10000.],0.,-z,-v,0.)
        assert valid([10000.],0.,z,v,0.)
    assert valid([10000.,1.+2**-52],10001.,1e-16,0.,0.)
    assert not valid([10000.,1.5-2**-52],10001.5,0.,0.,0.)
    assert not valid([10000.],1.,0.,500.,1e-16)
    assert not valid([10000.],1.,0.,-500.,-1e-16)
    assert valid([10000.],1.,0.,500.,-1e-16)
    assert valid([10000.],1.,0.,-500.,1e-16)
    return 18
if __name__=='__main__':
    print(exact_anchor_checks(),'exact binary64 anchored domain checks')
