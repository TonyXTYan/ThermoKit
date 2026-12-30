"""Independent 100-digit thermodynamic oracle and exact symbolic identities."""
from pathlib import Path
import math
import mpmath as mp
import sympy as sp
mp.mp.dps=100
M=mp.mpf
def f(x):return format(float(x),'.17g')
def row(xs):return ','.join(f(x) for x in xs)
def canonical(E,g,t):
    E=list(map(M,E));t=M(t);ground=min(E);d=[e-ground for e in E];x=[v/t for v in d]
    weights=[M(k)*mp.exp(-a) for k,a in zip(g,x)];j=max(range(len(weights)),key=weights.__getitem__);w=weights[j]
    lz=mp.log(w)+mp.log1p(mp.fsum(v/w for i,v in enumerate(weights) if i!=j))
    lp=[mp.log(k)-a-lz for k,a in zip(g,x)];p=[mp.exp(v) for v in lp]
    mean=mp.fsum(pi*di for pi,di in zip(p,d));mx=mp.fsum(pi*xi for pi,xi in zip(p,x))
    var=mp.fsum(pi*(di-mean)**2 for pi,di in zip(p,d));C=mp.fsum(pi*(xi-mx)**2 for pi,xi in zip(p,x))
    return [lz-ground/t,lz,ground-t*lz,-t*lz,ground+mean,mean,var,lz+mx,-mp.fsum(pi*li for pi,li in zip(p,lp)),C],p,lp
cases=[]
def C(name,E,g,t):
    # Reconstruct the actual IEEE binary operands exactly.
    E=[M(float(e)) for e in E];t=M(float(t));v,p,lp=canonical(E,g,t)
    cases.append('|'.join(['C',name,row([t]),row(E),','.join(map(str,g)),row(v),row(p),row(lp)]))
C('ordinary',[-2,0,3],[2,4,1],.7)
C('equal',[4,4,4],[1,3,5],2)
C('single',[-3],[9],8)
C('cold-tail',[0,745],[1,1],1)
C('scaled-tail',[0,745e100],[1,1],1e100)
C('extreme-cold',[-1e120,1e120],[1,2],1e-120)
C('extreme-hot',[0,1,2],[1,2,3],1e120)
C('large-offset',[1e16,1e16+2],[1,1],2)
C('huge-degeneracy',[0,40,2],[9007199254740991,1,7],.5)
C('negative-energy',[-1000,-999,-998],[1,1,1],.001)
C('large-symmetric',[-1e100,1e100],[1,1],1e120)
C('large-degeneracy-signed-cancellation',[-1e100,1e100],[9007199254740990,9007199254740991],1e120)
C('six-level',[0,250,500,750,1000,1250],[1,3,1,1,1,1],400)
for t in [.001,.1,1,10,1000]:
    C('six-'+str(t),[0,1,2,3,4,5],[1,3,1,1,1,1],t)
def oscillator(spacing,t):
    s,t=M(spacing),M(t);x=s/t;q=mp.exp(-x)
    ld=mp.log(-mp.expm1(-x)) if x<mp.log(2) else mp.log1p(-q)
    n=mp.exp(-x-ld);L=-ld;u=s*n;F=-t*L;S=L+x*n;cv=x*x*q/(-mp.expm1(-x))**2
    return [L-x/2,L,n,-x-ld,u,s/2,u+s/2,F,F+s/2,S,cv]
for s,t in [(1,1),(1,.001),(745,1),(745e100,1e100),(1e-120,1e120),(1e120,1e-120),(1,1e8),(.01,100),(2,.02),(1,1e-120),(1,1e120)]:
    s,t=M(float(s)),M(float(t));cases.append('|'.join(['E','osc-'+f(s)+'-'+f(t),row([s,t]),row(oscillator(s,t))]))
def cap(x):
    return M(1) if x==0 else x*x*mp.exp(-x)/(-mp.expm1(-x))**2
for x0 in [1e-240,1e-8,.01,.1,1,2,5,10,30,64,100,1e4,1e240]:
    x=M(float(x0));theta=M(1);t=1/x
    # input t must be within declared domain: choose theta,t extremes instead.
    if x< M('1e-120'):theta=M(float(1e-120));t=M(float(1e120))
    elif x>M('1e120'):theta=M(float(1e120));t=M(float(1e-120))
    else:t=M(float(t))
    a=theta/t
    if a<=1:cv=9*mp.quad(lambda u:u*u*cap(a*u),[0,1])
    elif a>100:cv=12*mp.pi**4/(5*a**3) # tail < exp(-100)*polynomial for minimum a here
    else:cv=9/a**3*mp.quad(lambda z:z*z*cap(z),[0,1,min(a,5),min(a,20),a] if a>5 else [0,a])
    cases.append('|'.join(['D','debye-'+f(a),row([theta,t]),f(cv)]))
def spin(B,mu,t):
    h=B*mu;x=h/t;a=abs(x);q=mp.exp(-2*a);ld=mp.log1p(q)
    up=(1 if x>=0 else q)/(1+q);down=(q if x>=0 else 1)/(1+q)
    mag=mu*mp.tanh(x);u=-h*mp.tanh(x);S=ld+2*a*q/(1+q);cv=4*a*a*q/(1+q)**2;chi=4*mu*mu*q/(t*(1+q)**2)
    return [a+ld,up,down,(-ld if x>=0 else -2*a-ld),(-2*a-ld if x>=0 else -ld),mag,u,S,cv,chi,-abs(h)-t*ld]
for B,mu,t in [(0,1,1),(1,2,3),(-1,2,3),(350,1,1),(373,1,1),(1e60,1e60,1e-120),(1e-120,1e-60,1e120),(1e-6,1,1e6),(1,1,.01),(0,1e60,1e-120),(1e-100,1e60,1e120)]:
    B,mu,t=map(lambda x:M(float(x)),[B,mu,t]);cases.append('|'.join(['P','spin-'+f(B)+'-'+f(mu)+'-'+f(t),row([B,mu,t]),row(spin(B,mu,t))]))
# Adversarial independent cancellation/aggregate regression certificates.
for k in [28,32,40,48,52,53]:
    d=2.**(-k);t=M(float(1e100));q=[M(.5+d),M(.5-d)]
    D=mp.fsum(v*mp.log(2*v) for v in q)
    cases.append('|'.join(['K','KL-'+str(k),row([t,*q]),row([D,t*D])]))
# Exact two-level uniform-trial gap: log cosh(log weight ratio/2).
# log1p and sinh preserve tiny true gaps below the precision of p itself.
for t0,E,g in [(1e16,[0,1],[1,1]),(1e120,[0,1],[1,1]),(1,[0,0],[9007199254740990,9007199254740991])]:
    t=M(float(t0));delta=mp.log1p(M(g[1]-g[0])/g[0])-(M(E[1])-M(E[0]))/t
    D=mp.log1p(2*mp.sinh(delta/4)**2)
    cases.append('|'.join(['M','model-KL-'+f(t),row([t,*E]),','.join(map(str,g)),row([D,t*D])]))
t=M(float(1e120));energy=M(float(math.log(2)*1e120));true_log=mp.log(2)-energy/t;true_free=-t*true_log
cases.append('|'.join(['A','absolute-canonical',row([energy,t]),row([true_log,true_free,mp.log(2),-t*mp.log(2)])]))
x=M(float(2*math.asinh(.5)));o=oscillator(x,M(1))
cases.append('|'.join(['A','absolute-oscillator',row([x,1]),row([o[0],o[8],o[1],o[7]])]))
t=M(float(1/750));v,p,lp=canonical([0,1],[1,1023],t)
cases.append('|'.join(['T','repeated-degeneracy-tail',f(t),row([v[5],v[6],v[7],v[9],p[1]])]))
n=M(10**9);theta=M(float(1e110));debye=12*mp.pi**4/(5*theta**3)
cases.append('|'.join(['N','scaled-Debye',row([theta,1,n]),row([n*debye])]))
o=oscillator(M(770),M(1));cases.append('|'.join(['N','scaled-Einstein','770,1,1000000000',row([n*o[4],n*o[7],n*o[9],n*o[10]])]))
p=spin(M(385),M(1),M(1));cases.append('|'.join(['N','scaled-paramagnet','385,1,1000000000',row([n*p[7],n*p[8],n*p[9]])]))
text='\n'.join(cases)+'\n';path=Path(__file__).with_name('canonical-thermodynamics-fixtures.txt')
if '--write' in __import__('sys').argv:path.write_text(text)
else:assert path.read_text()==text
# Exact symbolic partition and derivative checks including arbitrary degeneracies.
b,e0,e1,g0,g1=sp.symbols('b e0 e1 g0 g1', positive=True)
Z=g0*sp.exp(-b*e0)+g1*sp.exp(-b*e1)
U=(g0*e0*sp.exp(-b*e0)+g1*e1*sp.exp(-b*e1))/Z
V=(g0*e0**2*sp.exp(-b*e0)+g1*e1**2*sp.exp(-b*e1))/Z-U**2
assert sp.simplify(sp.diff(sp.log(Z),b)+U)==0
assert sp.simplify(sp.diff(U,b)+V)==0
s=sp.symbols('s',positive=True)
Zosc=sp.exp(-b*s/2)/(1-sp.exp(-b*s))
Uosc=s/2+s/(sp.exp(b*s)-1)
assert sp.simplify(sp.diff(sp.log(Zosc),b)+Uosc)==0
assert sp.simplify(-b**2*sp.diff(Uosc,b)-(b*s)**2*sp.exp(b*s)/(sp.exp(b*s)-1)**2)==0
h,mu,B,t=sp.symbols('h mu B t',real=True,positive=True)
Zp=2*sp.cosh(mu*B/t);F=-t*sp.log(Zp);mag=mu*sp.tanh(mu*B/t)
assert sp.simplify(-sp.diff(F,B)-mag)==0
assert sp.simplify(sp.diff(mag,B)-mu**2/(t*sp.cosh(mu*B/t)**2))==0
# Debye integral and mode count independently from the positive exponential series.
u=sp.symbols('u',positive=True)
assert sp.integrate(9*u**2,(u,0,1))==3
assert sp.factorial(4)*sp.zeta(4)==4*sp.pi**4/15
print(f'{len(cases)} independent 100-digit reference cases; 8 exact symbolic canonical/oscillator/spin/Debye identities')

# Independent exact integer thresholds: p=(1/4,1/2,1/4), same xorshift recurrence.
seed=123456789;counts=[0,0,0]
for _ in range(100000):
    seed ^= (seed<<13)&0xffffffff;seed ^= seed>>17;seed ^= (seed<<5)&0xffffffff
    counts[0 if seed<2**30 else 1 if seed<3*2**30 else 2]+=1
assert counts==[24774,50139,25087] and seed==2034735925
