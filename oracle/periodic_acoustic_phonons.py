"""90-digit direct signed wave-vector enumeration, independent Debye integral."""
from pathlib import Path
import itertools,random,math,sys,mpmath as mp,sympy as sp
from functools import lru_cache
mp.mp.dps=90
M=mp.mpf
@lru_cache(None)
def frequencies(d,n):
    # Enumerate full Brillouin grid without folded tuple/permutation grouping.
    axis=[mp.sin(mp.pi*j/n)**2 for j in range(n)]
    return [2*mp.sqrt(mp.fsum(axis[j] for j in k)) for k in itertools.product(range(n),repeat=d) if any(k)]
def reference(d,n,base,kt):
    base,kt=M(base),M(kt)
    es=[base*f for f in frequencies(d,n)]
    v=[]
    for e in es:
        x=e/kt;den=-mp.expm1(-x);p=mp.exp(-x);occ=p/den;l=-mp.log1p(-p);u=e*occ;c=x*x*p/den**2
        v.append((l,u,e/2,-kt*l,l+x*occ,c))
    l,u,zp,ft,s,c=map(mp.fsum,zip(*v));A=l-zp/kt;F=zp+ft
    m=len(es);theta=base*mp.root(6*mp.pi**2*m/(n**d),3) if d==3 else M(0)
    def fn(y):
        if y==0:return M(0)
        x=theta*y/kt;p=mp.exp(-x);den=-mp.expm1(-x)
        return 3*m*y*y*x*x*p/den**2
    debye=mp.quad(fn,[0,.01,.1,.5,1]) if d==3 else M(0)
    return [m,min(es),max(es),l,u,zp,ft,s,c,A,F,c/m,theta,debye]
def fixture():
    r=random.Random(93)
    cases=[(d,n,1.,t) for d in [1,2,3] for n in [2,3,4,9] for t in [.01,1.,1e4]]
    cases += [(r.randrange(1,4),r.randrange(2,13),1.,10**r.uniform(-1.99,3.99)) for _ in range(18)]
    # x where single oscillator total logZ crosses zero; adjacent temperatures.
    center=float(1/(2*mp.asinh(mp.mpf('0.5')))*2) # e=2, kt=e/x
    # x = 2 asinh(1/2); kt = 2/x.
    cases += [(1,2,1.,t) for t in [math.nextafter(center,0),center,math.nextafter(center,math.inf)]]
    lines=[]
    for d,n,b,t in cases:
        lines.append(','.join(format(float(x),'.17g') for x in [d,n,b,t,*reference(d,n,b,t)]))
    return '\n'.join(lines)+'\n'
def symbolic():
    x,y=sp.symbols('x y',positive=True)
    lp=-sp.log(1-sp.exp(-x))
    assert sp.simplify(-sp.diff(lp,x)-1/(sp.exp(x)-1))==0
    assert sp.simplify(x*x*sp.diff(lp,x,2)-x*x*sp.exp(x)/(sp.exp(x)-1)**2)==0
    assert sp.simplify(sp.limit(x*x*sp.exp(x)/(sp.exp(x)-1)**2,x,0)-1)==0
    assert sp.expand((y+1)**3-y**3)==3*y*y+3*y+1
if __name__=='__main__':
    symbolic();p=Path(__file__).with_name('periodic-acoustic-phonons-fixtures.txt');data=fixture()
    if '--write' in sys.argv:p.write_text(data)
    else:assert p.read_text()==data
    print(len(data.splitlines()),'90-digit direct Brillouin-grid/Debye fixtures and 4 symbolic checks')
