"""Independent 100-digit finite PEC covariance and deterministic quantile fixtures."""
import itertools, math, pathlib, random
import mpmath as mp
import sympy as sp
mp.mp.dps=100
M=mp.mpf
def modes(L,t,cap):
    L=list(map(M,L)); t=M(t)
    for n in itertools.product(range(cap+1),repeat=3):
        g=sum(k!=0 for k in n)-1
        if g<1: continue
        y=[M(k)/ell for k,ell in zip(n,L)]
        r2=mp.fsum(k*k for k in y); x=mp.sqrt(r2)/t
        yield g,x,[M(1),x,*[x*k*k/r2 for k in y]]
def reference(L,t,cap,rows):
    mu=[M(0)]*5; cov=[[M(0)]*5 for _ in range(5)]
    sample=[[M(0)]*5 for _ in rows]
    k=0
    for g,x,a in modes(L,t,cap):
        f=1/mp.expm1(x);v=g*f*(1+f)
        for i in range(5):
            mu[i]+=g*f*a[i]
            for j in range(5):cov[i][j]+=v*a[i]*a[j]
        for r,u in enumerate(rows):
            n=sum(int(mp.floor(-mp.log1p(-M(z))/x)) for z in u[k:k+g])
            for i in range(5):sample[r][i]+=n*a[i]
        k+=g
    assert abs(mu[1]-sum(mu[2:]))<=M('1e-95')*mu[1]
    assert abs(cov[1][1]-sum(sum(r[2:]) for r in cov[2:]))<=M('1e-95')*cov[1][1]
    return mu,cov,sample
def fmt(a):return ','.join(repr(float(x)) for x in a)
def generate():
    rng=random.Random(9742);out=[]
    for i in range(52):
        L=[rng.uniform(.25,4) for _ in range(3)];t=10**rng.uniform(math.log10(.02),math.log10(8));cap=rng.randrange(1,5)
        if i%9==0:L=[.25,.25,.25];t=.02
        if i%11==0:L=[4,4,4];t=8
        if i%13==0:cap=0
        g=2*cap**3+3*cap**2
        seed=9742+i
        state=seed
        rows=[]
        for _ in range(3):
            row=[]
            for _ in range(g):
                state=(1664525*state+1013904223)%2**32
                row.append((state+.5)/2**32)
            rows.append(row)
        mu,cov,s=reference(L,t,cap,rows)
        flat=[v for r in cov for v in r];logs=[mp.log(x) if x else -mp.inf for x in flat]
        out.append('|'.join([fmt(L),repr(t),str(cap),fmt(mu),fmt(flat),fmt(logs),str(seed),fmt(v for r in s for v in r)]))
    return '\n'.join(out)+'\n'
def symbolic():
    z=sp.symbols('z',positive=True);G=1/(1-z);mean=z*sp.diff(G,z)/G;second=z*sp.diff(z*sp.diff(G,z),z)/G
    assert sp.simplify(mean-z/(1-z))==0
    assert sp.simplify(second-mean**2-z/(1-z)**2)==0
    a,b,c,w=sp.symbols('a b c w')
    assert sp.expand(w*(a+b+c)**2-sum(w*i*j for i in [a,b,c] for j in [a,b,c]))==0
    assert sp.expand(w*(a+b+c)*a-sum(w*i*a for i in [a,b,c]))==0
if __name__=='__main__':
    p=pathlib.Path(__file__).with_name('finite-photon-joint-fixtures.txt')
    p.write_text(generate());symbolic();print('52 independent 100-digit covariance and 156 sample fixtures,4 symbolic checks')
