"""Independent tuple and arbitrary-precision Gaussian/Jacobi-theta reference."""
from collections import Counter
from itertools import product
from pathlib import Path
from random import Random
import math,sys
import mpmath as mp
import sympy as sp
mp.mp.dps=100
M=mp.mpf
def exact_spectrum(w,c,spin,width):
    shells=Counter(sum(x*n*n for x,n in zip(w,mode)) for mode in product(*(range(1,m+1)for m in c)))
    pairs=[];bins=Counter()
    for e,n in sorted(shells.items()):
        pairs += [e,n*spin];bins[e//width*width]+=n*spin
    first=sum(w)+min(x*((m+1)**2-1)for x,m in zip(w,c))
    # Independently expand each cap by 1 to find the earliest omitted mode.
    outside=[sum(x*n*n for x,n in zip(w,mode))for mode in product(*(range(1,m+2)for m in c))if any(n>m for n,m in zip(mode,c))]
    assert min(outside)==first
    complete=sum(n*spin for e,n in shells.items() if e<first)
    return [sum(w),first,first-1,sum(shells.values())*spin,complete,len(pairs)//2,*pairs,len(bins),*[v for pair in sorted(bins.items())for v in pair]]
def independent_tail(a,m):
    first=(m+1)**2-1
    if a>=M('0.001'):
        # Normalize to first omitted term, avoiding loss at huge exponent.
        s=mp.nsum(lambda k:mp.exp(-a*((m+1+k)**2-(m+1)**2)),[0,mp.inf])
        return mp.exp(-a*first)*s
    # Jacobi theta transformation; wide Gaussian avoids expensive sum.
    full=(mp.sqrt(mp.pi/a)*(1+2*mp.nsum(lambda k:mp.exp(-mp.pi**2*k*k/a),[1,mp.inf]))-1)/2
    finite=mp.fsum(mp.exp(-a*n*n) for n in range(1,m+1))
    return mp.exp(a)*(full-finite)
def partition(w,c,spin,tau):
    T=M(float(tau));axis=[];actual=[]
    for k,m in zip(w,c):
        a=M(k)/T;qs=[k*(n*n-1)for n in range(1,m+1)];weights=[mp.exp(-M(q)/T) for q in qs]
        logS=mp.log1p(mp.fsum(weights[1:]));Z=mp.exp(logS)
        mean=mp.fsum(q*v for q,v in zip(qs,weights))/Z
        var=mp.fsum(v*(q-mean)**2 for q,v in zip(qs,weights))/Z
        tl=mp.exp(-a*((m+1)**2-1));th=tl/(-mp.expm1(-a*(2*m+3)))
        tr=independent_tail(a,m)
        assert tl<=tr*(1+M('1e-90')) and tr<=th*(1+M('1e-90'))
        axis.append([logS,mean,var,mp.log(tl)-logS,mp.log(th)-logS]);actual.append(tr/Z)
    def ratio(col):
        return mp.log(mp.expm1(mp.fsum(mp.log1p(mp.exp(v[col]))for v in axis)))
    lo=ratio(3);hi=ratio(4);act=mp.log(mp.expm1(mp.fsum(mp.log1p(v)for v in actual)))
    spatial=mp.fsum(v[0] for v in axis);shift=mp.log(spin)+spatial;mean=mp.fsum(v[1] for v in axis);var=mp.fsum(v[2] for v in axis);cv=var/T**2
    il=[mp.sqrt(mp.pi*T/k)/2 for k in w];cont=mp.log(spin)+mp.fsum(mp.log(v) for v in il)
    lower=mp.log(spin)+mp.fsum(mp.log(v-1)for v in il) if all(v>1 for v in il) else -mp.inf
    return [spatial,shift,shift-sum(w)/T,lo,hi,act,shift+mp.log1p(mp.exp(lo)),shift+mp.log1p(mp.exp(hi)),-mp.log1p(mp.exp(-lo)),-mp.log1p(mp.exp(-hi)),mean,mp.log(mean),var,mp.log(var),cv,mp.log(cv),cont,lower]
def fixtures():
    rng=Random(600041);rows=[]
    enc=lambda v:','.join(format(float(x),'.17g')for x in v)
    def spec(w,c,s,b):rows.append('S|'+enc([len(w),s,b,*w,*c])+'|'+enc(exact_spectrum(w,c,s,b)))
    def part(w,c,s,t):rows.append('P|'+enc([len(w),s,t,*w,*c])+'|'+enc(partition(w,c,s,t)))
    for d in [1,2,3]:
        for i in range(36):
            w=[rng.randrange(1,12)for _ in range(d)];c=[rng.randrange(1,8)for _ in range(d)];s=rng.randrange(1,5);spec(w,c,s,rng.randrange(1,20))
        for t in [1e-6,.004,.02,.1,1,100,1e5,1e12]:
            part([1]*d,[2]*d,2,t)
            part([1]*d,[1]*d,1,t)
        for i in range(35):
            w=[rng.randrange(1,1025)for _ in range(d)];c=[rng.randrange(1,65)for _ in range(d)];s=rng.randrange(1,65);t=10**rng.uniform(-6,12);part(w,c,s,t)
    part([1],[2],1,3/750)
    part([1,1,1],[2,2,2],1,3/750)
    return '\n'.join(rows)+'\n'
def symbolic():
    n,a=sp.symbols('n a',positive=True)
    assert sp.expand((n+1)**2-n**2)==2*n+1
    assert sp.simplify(sp.exp(-a*((n+1)**2-n**2))/sp.exp(-a*(2*n+1)))==1
    x,y=sp.symbols('x y',nonnegative=True)
    assert sp.expand((1+x)*(1+y)-1)==x+y+x*y
    p,q,u,v=sp.symbols('p q u v',real=True)
    assert sp.expand(p*u*u+q*v*v-(p*u+q*v)**2-p*q*(u-v)**2).subs(q,1-p).expand()==0
    assert sp.integrate(sp.exp(-a*n*n),(n,0,sp.oo))==sp.sqrt(sp.pi)/(2*sp.sqrt(a))
    return 5
if __name__=='__main__':
    data=fixtures();path=Path(__file__).with_name('finite-hard-wall-fixtures.txt')
    if '--write'in sys.argv:path.write_text(data)
    else:assert path.read_text()==data
    print(len(data.splitlines()),'independent exact/high-precision cases;',symbolic(),'SymPy identities')
