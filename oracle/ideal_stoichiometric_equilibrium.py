"""Independent high-precision ideal mixture stationary point and free-energy minimization."""
from pathlib import Path
import math,random
import mpmath as mp
import sympy as sp
mp.mp.dps=520
def parts(z):
    if z==mp.inf:return mp.mpf(0),mp.mpf(1),-mp.inf,mp.mpf(0)
    if z==-mp.inf:return mp.mpf(1),mp.mpf(0),mp.mpf(0),-mp.inf
    la=-mp.log1p(mp.exp(z));lb=-mp.log1p(mp.exp(-z))
    return mp.exp(la),mp.exp(lb),la,lb
def oracle(p):
    m,n,I,kT,a,b,z0=map(mp.mpf,p)
    def delta(z):
        _,_,la,lb=parts(z)
        return n*(b+lb)-m*(a+la)
    if m==n:z=a-b
    else:
        # Newton reference (strict positive derivative, bounded step).
        z=mp.mpf(0)
        for _ in range(120):
            x,y,la,lb=parts(z)
            dz=delta(z)/(n*x+m*y)
            dz=max(-100,min(100,dz))
            if not dz:break
            zz=z-dz
            if zz==z:break
            z=zz
    x,y,la,lb=parts(z);x0,y0,la0,lb0=parts(z0)
    N=I/(n*x+m*y);N0=I/(n*x0+m*y0)
    # Direct Gibbs difference at high precision, independently of runtime KL.
    def G(N,x,y,la,lb):
        return N*kT*((x*(a+la) if x else 0)+(y*(b+lb) if y else 0))
    # Exact reduced free-energy gap; high precision direct expression is
    # also checked in ordinary regimes, where cancellation is resolvable.
    gap=N0*kT*((x0*(la0-la) if x0 else 0)+(y0*(lb0-lb) if y0 else 0))
    direct=G(N0,x0,y0,la0,lb0)-G(N,x,y,la,lb)
    assert abs(gap-direct)<mp.mpf('1e-470')*max(1,abs(gap),abs(G(N,x,y,la,lb)))
    extent=(N*y-N0*y0)/n
    delta0=delta(z0) if mp.isfinite(z0) else mp.inf
    deriv=n*x0+m*y0 if mp.isfinite(z0) else mp.inf
    curv=(n*x0+m*y0)**2/(N0*x0*y0) if x0 and y0 else mp.inf
    return [z,x,y,N*x,N*y,extent,gap,delta0,deriv,curv]
def generate():
    rng=random.Random(8736);rows=[];cases=[]
    for m in range(1,5):
        for n in range(1,5):
            for z in [-math.inf,-400,-100,-.3,0,100,400,math.inf]:
                cases.append((m,n,1,1,-10,20,z))
    for _ in range(96):
        cases.append((rng.randrange(1,5),rng.randrange(1,5),10**rng.uniform(-8,8),10**rng.uniform(-19,19),rng.uniform(-20,20),rng.uniform(-20,20),rng.uniform(-390,390)))
    for d in [1e-12,1e-100,1e-150,1e-170,1e-200]:
        for sign in [-1,1]:cases.append((1,1,1e9,1e20,sign*d,0,0))
    for p in cases:
        v=oracle(p)
        # Clamp only reference noise at exact zero in the HP oracle; no
        # production runtime values imported.
        rows.append(','.join(format(float(x),'.17g') for x in (*p,*v)))
    return '\n'.join(rows)+'\n'
def identities():
    A,B,m,n,I,t,z=sp.symbols('A B m n I t z',positive=True)
    x=B/(A+B);G=A*sp.log(1-x)+B*sp.log(x)
    D=lambda f:sp.diff(f,B)*n-sp.diff(f,A)*m
    assert sp.simplify(D(G)-(n*sp.log(x)-m*sp.log(1-x)))==0
    assert sp.simplify(D(D(G))-(n*A+m*B)**2/(A*B*(A+B)))==0
    assert sp.simplify(D(n*A+m*B))==0
    f=n*(z-sp.log(1+sp.exp(z)))+m*sp.log(1+sp.exp(z))
    assert sp.simplify(sp.diff(f,z)-(n+m*sp.exp(z))/(1+sp.exp(z)))==0
    assert sp.simplify(sp.diff(-f,z)+(n+m*sp.exp(z))/(1+sp.exp(z)))==0
if __name__=='__main__':
    identities();p=Path(__file__).with_name('ideal-stoichiometric-fixtures.txt');p.write_text(generate());print(len(p.read_text().splitlines()),'520-digit fixtures + 5 exact identities')
