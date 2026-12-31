"""Independent high precision synthetic logits and conditional support oracle."""
from pathlib import Path
import random, math, sys
import mpmath as mp
import sympy as sp
from fractions import Fraction
mp.mp.dps=180
def m(x): return mp.mpf(float(x))
def calc(logits,t,k,p):
    ranks=sorted(range(len(logits)),key=lambda i:(-logits[i],i))
    a=[(m(logits[i])-m(logits[ranks[0]]))/m(t) for i in ranks]
    w=[mp.exp(x) for x in a]
    z=mp.fsum(w[:k]); level=m(p)
    if level==1: n=k
    elif all(logits[i]==logits[ranks[0]] for i in ranks[:k]):
        n=next(i for i in range(1,k+1) if Fraction(i,k)>=Fraction(p))
    else:n=next(i for i in range(1,k+1) if mp.fsum(w[:i])>=level*z)
    q=[x/mp.fsum(w[:n]) for x in w[:n]]
    h=-mp.fsum(x*mp.log(x) for x in q)
    kept=mp.fsum(w[:n]);om=mp.fsum(w[n:])
    lr=-mp.log1p(om/kept);le=mp.log(om/kept)+lr if om else None
    kl=-lr;lk=mp.log(kl) if kl else None
    return ranks[:n],h,lr,le,lk,q
def fmt(x):return "nan" if x is None else repr(float(x))
def main():
    rng=random.Random(20261231);cases=[]
    for _ in range(300):
        n=rng.randint(2,12);logits=[rng.randint(-40,40)/8 for _ in range(n)];t=rng.choice([.25,.5,1.,2.,4.,10.]);k=rng.randint(1,n);p=rng.choice([.19,.37,.53,.71,.89,.97,1.]);cases.append((logits,t,k,p))
    for n in range(2,20):
        for p in [1/n,math.nextafter(1/n,math.inf),math.nextafter(1/n,0),1.]:
            cases.append(([0.]*n,1.,n,p))
    for q in [1e-10,1,36,37,50,700,745,750,1000]:
        cases.append(([0.,-q,-q],1.,1,1.))
    lines=[]
    for logits,t,k,p in cases:
        ids,h,lr,le,lk,q=calc(logits,t,k,p)
        lines.append(' '.join(map(str,[len(logits),t,k,p,len(ids),*logits,*ids,fmt(h),fmt(lr),fmt(le),fmt(lk),*[fmt(x) for x in q]])))
    path=Path(__file__).with_name('synthetic-token-fixtures.txt')
    if '--write' in sys.argv:path.write_text('\n'.join(lines)+'\n')
    else: assert path.read_text()=='\n'.join(lines)+'\n'
    z,a,b=sp.symbols('z a b',positive=True)
    assert sp.simplify(a/(a+b)+b/(a+b)-1)==0
    # Conditional two-state q/p ratio is reciprocal retained support.
    assert sp.simplify((a+b+z)/(a+b)-(1/(a/(a+b+z)+b/(a+b+z))))==0
    print(len(lines),'independent support rows; two exact symbolic identities')
if __name__=='__main__':main()
