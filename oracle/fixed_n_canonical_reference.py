"""Independent exhaustive canonical occupation reference (not the DP)."""
import math,sys
from pathlib import Path
from random import Random
import mpmath as mp
import sympy as sp
mp.mp.dps=260
M=mp.mpf

def reference(stat,levels,N,kT):
    emin=min(float(e) for e,g in levels)
    x=[(M(float(e))-M(emin))/M(float(kT)) for e,g in levels]
    g=[int(g) for e,g in levels];states=[]
    def walk(prefix,n):
        i=len(prefix)
        if i==len(g):
            if n==0:
                energy=sum(a*b for a,b in zip(prefix,x))
                w=mp.exp(-energy)
                for m,d in zip(prefix,g):
                    if stat=='bose':w*=math.comb(d+m-1,m)
                    elif stat=='fermi':w*=math.comb(d,m)
                    else:w*=M(d)**m/math.factorial(m)
                states.append((prefix,energy,w))
            return
        for k in range(min(n,g[i]) +1 if stat=='fermi' else n+1):
            walk(prefix+[k],n-k)
    walk([],N)
    Z=mp.fsum(w for _,_,w in states)
    mean=[mp.fsum(w*n[i] for n,e,w in states)/Z for i in range(len(g))]
    u=mp.fsum(w*e for n,e,w in states)/Z
    C=[[mp.fsum(w*(n[i]-mean[i])*(n[j]-mean[j])for n,e,w in states)/Z for j in range(len(g))] for i in range(len(g))]
    V=mp.fsum(w*(e-u)**2 for n,e,w in states)/Z
    r=mp.log(Z);a=r-N*M(emin)/M(float(kT));U=M(float(kT))*u+N*M(emin)
    return [r,a,U,u,V,r+u]+mean+[C[i][i]for i in range(len(g))]+[v for row in C for v in row]
def fixtures():
    R=Random(590041);rows=[]
    def enc(v):return ','.join(format(float(x),'.17g')for x in v)
    def add(s,l,n,T):
        a=reference(s,l,n,T);rows.append(s+'|'+enc([n,T]+[x for p in l for x in p])+'|'+enc(a))
    for s in ['bose','fermi','boltzmann']:
        for n in [0,1,2,4]:
            add(s,[(0.,2),(1.,3)],n,1)
        for e in [50.,150.,300.,1e-45]:
            add(s,[(0.,1),(e,1)],1,1)
        add(s,[(-1e90,1),(1e90,1)],1,1e100)
        add(s,[(1.,2),(1.,3),(1.,1)],4,1)
        add(s,[(0.,64),(12.5,64)],24,1)
        for i in range(55):
            L=R.randrange(1,6);g=[R.randrange(1,9)for _ in range(L)];n=R.randrange(0,9)
            if s=='fermi':n=min(n,sum(g))
            T=10**R.uniform(-5,5);E=[R.randrange(-5,6)*T/(n+1) for _ in g]
            add(s,list(zip(E,g)),n,T)
    return '\n'.join(rows)+'\n'
def symbolic():
    q=sp.symbols('q');N=4
    assert sp.expand((1+q)**3*(1+q)**2).coeff(q,N)==math.comb(5,N)
    assert sp.series((1-q)**-3*(1-q)**-2,q,0,N+1).removeO().coeff(q,N)==math.comb(4+N,N)
    assert sp.series(sp.exp(3*q)*sp.exp(2*q),q,0,N+1).removeO().coeff(q,N)==sp.Rational(5**N,math.factorial(N))
    x,y=sp.symbols('x y',positive=True)
    z=(x+y)**N/sp.factorial(N)
    nx=sp.simplify(x*sp.diff(sp.log(z),x));ny=sp.simplify(y*sp.diff(sp.log(z),y))
    assert sp.simplify(nx+ny-N)==0
    assert sp.simplify(x*sp.diff(nx,x)+y*sp.diff(nx,y))==0
    return 5
if __name__=='__main__':
    s=fixtures();p=Path(__file__).with_name('fixed-n-canonical-fixtures.txt')
    if '--write'in sys.argv:p.write_text(s)
    else:assert p.read_text()==s
    print(len(s.splitlines()),'independent 260-digit enumerations and',symbolic(),'SymPy identities')
