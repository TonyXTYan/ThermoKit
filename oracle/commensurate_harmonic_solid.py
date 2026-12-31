"""Independent exact occupation recursion and high precision oscillator products."""
import functools,math,random,pathlib
import mpmath as mp
import sympy as sp
mp.mp.dps=400
def compositions(w,q):
    if not w:
        if q==0:yield ()
    else:
        for n in range(q//w[0]+1):
            for tail in compositions(w[1:],q-n*w[0]):yield (n,)+tail
@functools.lru_cache(None)
def count(w,q):
    if q<0:return 0
    if not w:return int(q==0)
    return sum(count(w[1:],q-n*w[0]) for n in range(q//w[0]+1))
def shell(w,q,split):
    n=count(tuple(w),q)
    if len(w)<=6 and q<=24:
        states=list(compositions(w,q))
        assert len(states)==n
        marginals=[[sum(x[i]==k for x in states) for k in range(q//v+1)] for i,v in enumerate(w)]
        partition=[sum(sum(x[j]*w[j] for j in range(split))==k for x in states) for k in range(q+1)]
    else:
        marginals=[[count(tuple(w[:i]+w[i+1:]),q-v*k) for k in range(q//v+1)] for i,v in enumerate(w)]
        partition=[count(tuple(w[:split]),k)*count(tuple(w[split:]),q-k) for k in range(q+1)]
    assert all(sum(a)==n for a in marginals) and sum(partition)==n
    assert sum(v*sum(k*c for k,c in enumerate(a)) for v,a in zip(w,marginals))==q*n
    return n,marginals,partition
def canonical(w,q,kt):
    t=mp.mpf(kt);z=[mp.exp(-v/t) for v in w];occ=[x/(1-x) for x in z]
    logz=-sum(mp.log1p(-x) for x in z);u=sum(v*n for v,n in zip(w,occ));cv=sum((v/t)**2*x/(1-x)**2 for v,x in zip(w,z));s=logz+u/t
    logp=[mp.log(count(tuple(w),i))-i/t-logz if count(tuple(w),i) else mp.ninf for i in range(q+1)]
    captured=sum(mp.exp(x) for x in logp);omitted=1-captured
    upper=min(mp.mpf(1),sum(mp.exp(-v*(q//(len(w)*v)+1)/t) for v in w))
    zp=mp.mpf(sum(w))/2
    return [logz,u,cv,s,captured,omitted,upper,logz-zp/t,zp-t*logz]
def ints(v):return ','.join(map(str,v))
def generate():
    rng=random.Random(8129);rows=[]
    for i in range(100):
        w=[rng.randrange(1,9) for _ in range(rng.randrange(1,7))];q=rng.randrange(0,25)
        if i%13==0:w=[rng.randrange(1,5)]*rng.randrange(12,25);q=rng.randrange(80,193)
        split=rng.randrange(len(w)+1);n,m,p=shell(w,q,split)
        rows.append('|'.join(['S',ints(w),str(q),str(split),str(n),';'.join(ints(x) for x in m),ints(p)]))
    for i in range(120):
        w=[rng.randrange(1,65) for _ in range(rng.randrange(1,25))];q=rng.randrange(193);t=.25 if i%7==0 else 1e6 if i%11==0 else 10**rng.uniform(math.log10(.25),6)
        rows.append('|'.join(['C',ints(w),str(q),repr(t),','.join(repr(float(x)) for x in canonical(w,q,t))]))
    return '\n'.join(rows)+'\n'
if __name__=='__main__':
    pathlib.Path(__file__).with_name('commensurate-harmonic-fixtures.txt').write_text(generate())
    x=sp.symbols('x',positive=True);z=sp.exp(-x)
    L=-sp.log(1-z)
    assert sp.simplify(-sp.diff(L,x)-z/(1-z))==0
    assert sp.simplify(sp.diff(L,x,2)-z/(1-z)**2)==0
    assert sp.simplify(sp.limit(x*x*z/(1-z)**2,x,0,dir='+')-1)==0
    print('100 exact shell and 120 400-digit canonical fixtures, 3 SymPy checks')
