"""Independent 300-digit finite ideal allocation and reversible relaxation."""
import math, pathlib, random
import mpmath as mp
import sympy as sp
mp.mp.dps=300
M=mp.mpf
def ref(L,R,T,t,n,p0,bias,rate):
    L,R,T,t,p0,bias,rate=map(M,[L,R,T,t,p0,bias,rate]);r0=1-p0
    wl=L;wr=R*mp.exp(-bias);q=wl/(wl+wr);qr=wr/(wl+wr);d=p0-q
    z=rate*t;decay=mp.exp(-z);a=-mp.expm1(-z);dt=d*decay;p=p0*decay+q*a;r=r0*decay+qr*a
    # Direct high precision divergence with zero endpoint convention.
    def D(p,r):return (p*mp.log(p/q) if p else 0)+(r*mp.log(r/qr) if r else 0)
    g0=n*T*D(p0,r0);g1=n*T*D(p,r)
    if bias==0 and p0*(L+R)==L: d=dt=0;g0=g1=0
    loss=g0-g1
    mu=mp.nan if n==0 or p==0 or r==0 else T*(mp.log(p/q)-mp.log(r/qr))
    if bias==0 and p0*(L+R)==L:mu=M(0) if n else mp.nan
    def pmf(p,r):return [M(math.comb(n,j))*p**j*r**(n-j) for j in range(n+1)]
    return [q,qr,p,r,d,dt,-n*d*a,-n*rate*dt,mu,g0,g1,loss,mp.log(wl+wr),n*p*r],pmf(p,r),pmf(q,qr)
def fmt(xs):return ','.join(repr(float(x)) for x in xs)
def generate():
    rng=random.Random(9836);rows=[]
    for i in range(96):
        L=10**rng.uniform(-3,3);R=10**rng.uniform(-3,3);T=10**rng.uniform(-6,6);t=10**rng.uniform(-12,1);n=rng.randrange(0,65);p0=rng.random();bias=rng.uniform(-16,16);rate=min(10**rng.uniform(-12,2),79/t)
        if i%5==0:bias=0
        if i%7==0:p0=0.
        if i%11==0:p0=1.
        if i%13==0:t=0.
        if i%17==0:rate=0.
        if i%19==0:L,R,p0,bias=3.,29.,.09375,0.
        if i%23==0:L,R,p0,bias=1.,3.,math.nextafter(.25,1.),0.
        if i%29==0:L,R,p0,bias=3.,1.,.44982254494180235,-1.3
        if i==95:L,R,T,t,n,p0,bias,rate=126.27785355377627,.004224088624450059,.00273110702383277,1.0062170606070664e-10,50,.999999999999,0.,7.02104802792937e-5
        v,p,q=ref(L,R,T,t,n,p0,bias,rate)
        rows.append('|'.join([fmt([L,R,T,t,p0,bias,rate]),str(n),fmt(v),fmt(p),fmt(q)]))
    return '\n'.join(rows)+'\n'
def symbolic():
    p,q,u,c,rate=sp.symbols('p q u c rate',positive=True)
    # Bernoulli divergence and Bregman difference (formal logarithm algebra).
    D=lambda a,b:a*sp.log(a/b)+(1-a)*sp.log((1-a)/(1-b))
    assert sp.simplify(sp.diff(D(p,q),p)-(sp.log(p/q)-sp.log((1-p)/(1-q))))==0
    assert sp.simplify(sp.diff(D(p,q),p,2)-1/(p*(1-p)))==0
    assert sp.expand(q*rate*(1-q)-(1-q)*rate*q)==0
    # Check expanded log coefficients, avoiding unproved log branch manipulations.
    a,b,d,e,f,g=sp.symbols('a b d e f g')
    D1=p*(a-f)+(1-p)*(b-g);D2=u*(d-f)+(1-u)*(e-g)
    assert sp.expand(D1-D2-(p*(a-d)+(1-p)*(b-e)+(p-u)*(d-f-e+g)))==0
    assert sp.expand(q+(p-q)*c+(1-q)-(p-q)*c)==1
if __name__=='__main__':
    pathlib.Path(__file__).with_name('finite-ideal-reservoir-fixtures.txt').write_text(generate());symbolic();print('96 independent 300-digit cases,5 SymPy identities')
