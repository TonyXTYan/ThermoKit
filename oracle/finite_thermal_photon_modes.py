"""Independent 90-digit rectangular thermal eigenmode sums and geometric moments."""
import itertools,math,pathlib,random
import mpmath as mp
import sympy as sp
mp.mp.dps=90
M=mp.mpf
def thermo(L,t,cap):
    L=list(map(M,L));t=M(t)
    N=Z=U=C=W=mp.mpf(0);S=[mp.mpf(0)]*3;triples=modes=0
    for n in itertools.product(range(cap+1),repeat=3):
        positive=sum(v!=0 for v in n)
        if positive<2:continue
        g=positive-1;triples+=1;modes+=g
        a=[M(v)/ell for v,ell in zip(n,L)];norm2=sum(x*x for x in a);x=mp.sqrt(norm2)/t
        f=1/mp.expm1(x);energy=g*x*f
        N+=g*f;Z-=g*mp.log1p(-mp.exp(-x));U+=energy;C+=g*x*x*f*(1+f);W+=g*f*(1+f)
        for j in range(3):S[j]+=energy*a[j]*a[j]/norm2
    assert triples==cap**3+3*cap**2 and modes==2*cap**3+3*cap**2
    assert abs(sum(S)-U)<=abs(U)*M('1e-80')+M('1e-120')
    return [N,Z,U,Z+U,C,W,*S]
def tail(L,t,cap):
    # Independent tensor-product geometric moment formula with shifted lower index.
    L=list(map(M,L));t=M(t);c=[1/(mp.sqrt(3)*v*t) for v in L];m=cap+1
    den=-mp.expm1(-M(m)/(max(L)*t));z=u=cv=nv=mp.mpf(0)
    for j in range(3):
        G0=[];G1=[];G2=[]
        for i,r in enumerate(c):
            qi=mp.exp(-r);first=m if i==j else 0;G=qi**first/(1-qi)
            G0.append(G);G1.append(G*(first+qi/(1-qi)));G2.append(G*(first**2+2*first*qi/(1-qi)+qi*(1+qi)/(1-qi)**2))
        product=mp.fprod(G0)
        a=sum(c[i]*G1[i]*mp.fprod(G0[k] for k in range(3) if k!=i) for i in range(3))
        b=sum(c[i]**2*G2[i]*mp.fprod(G0[k] for k in range(3) if k!=i) for i in range(3))
        b+=sum(2*c[i]*c[k]*G1[i]*G1[k]*G0[3-i-k] for i in range(3) for k in range(i+1,3))
        z+=2*product/den;u+=2*mp.sqrt(3)*a/den;cv+=6*b/den**2;nv+=2*product/den**2
    return list(map(mp.log,[z,z,u,z+u,cv,nv,u]))
def fmt(a):return ','.join(repr(float(x)) for x in a)
def generate():
    rng=random.Random(8342);rows=[]
    for i in range(64):
        L=[rng.uniform(.25,4) for _ in range(3)];t=10**rng.uniform(math.log10(.02),math.log10(8));cap=rng.randrange(1,9)
        if i%11==0:L=[.25,.25,.25];t=.02;cap=1+i%8
        if i%13==0:L=[4,4,4];t=8;cap=i%9
        if i%17==0:cap=0
        v=thermo(L,t,cap);b=tail(L,t,cap)
        if i<18:
            high=thermo(L,t,cap+3)
            for a,h,u in zip(v,high,[mp.exp(b[j]) for j in [0,1,2,3,4,5,6,6,6]]):assert 0<=h-a+M('1e-85')*abs(h)<=u+M('1e-85')*abs(h)
        rows.append('|'.join([fmt(L),repr(t),str(cap),fmt(v),fmt(b)]))
    return '\n'.join(rows)+'\n'
if __name__=='__main__':
    path=pathlib.Path(__file__).with_name('finite-thermal-photon-fixtures.txt');path.write_text(generate())
    # Actual finite retained partition derivatives against analytic directional stress.
    L=[M('.8'),M('1.1'),M('1.4')];t=M('1.2');cap=4;v=thermo(L,t,cap);h=M('1e-20')
    for i in range(3):
        a=L[:];b=L[:];a[i]*=mp.exp(h);b[i]*=mp.exp(-h)
        d=(thermo(a,t,cap)[1]-thermo(b,t,cap)[1])/(2*h)
        assert abs(d/v[6+i]-1)<M('1e-35')
    x,y,z=sp.symbols('x y z',positive=True);n=x*x+y*y+z*z
    assert sp.simplify(sum(v*v/n for v in [x,y,z])-1)==0
    assert sp.expand(3*n-(x+y+z)**2-((x-y)**2+(x-z)**2+(y-z)**2))==0
    assert sp.expand((x+y+z)**2-n-2*(x*y+x*z+y*z))==0
    q=sp.symbols('q',positive=True);G=1/(1-q)
    assert sp.simplify(q*sp.diff(q*sp.diff(G,q),q)-q*(1+q)/(1-q)**3)==0
    print('64 90-digit cavities,18 explicit omitted shells,3 independent derivatives,4 symbolic identities')
