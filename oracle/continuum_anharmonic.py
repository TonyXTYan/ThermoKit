"""Independent arbitrary-precision continuum integration and symbolic response."""
import math,random,pathlib
import mpmath as mp
import sympy as s
mp.mp.dps=90
def reference(a,b,c,t):
    a,b,c,t=map(mp.mpf,(a,b,c,t))
    L=min(mp.sqrt(t/a),mp.root(t/c,4))
    A,B,C=a*L**2/t,b*L**3/t,c*L**4/t
    def fn(y,k,e):
        u=A*y*y+C*y**4
        v=B*y**3
        return y**k*((u+v)**e*mp.exp(-u-v)+(-1)**k*(u-v)**e*mp.exp(-u+v))
    z,m,m2,u,u2,yu=[mp.quad(lambda y:fn(y,k,e),[0,1,2,4,8,16,48,mp.inf]) for k,e in [(0,0),(1,0),(2,0),(0,1),(0,2),(1,1)]]
    m/=z;m2/=z;u/=z;u2/=z;yu/=z
    return [L,z,mp.log(L*z),L*m,L*L*(m2-m*m),u,u2-u*u,L*(yu-m*u)/t]
def cases():
    r=random.Random(91)
    yield (100,-20,10,300)
    for b in [0.,1e-30,-1e-30,1.,-1.]:
        yield (100,b,10,300)
    yield (1e6,1e-30,.001,1.)
    yield (.001,0.,1e6,1e4)
    for i in range(28):
        a,c=10**r.uniform(-3,6),10**r.uniform(-3,6)
        t=10**r.uniform(0,4)
        b=min(1e6,math.sqrt(32*a*c)/3)*r.choice([-1,1])*r.choice([.999999,.5,1e-20,r.random()])
        yield (a,b,c,t)
def fixture():
    return ''.join(','.join(format(float(x),'.17g') for x in [*p,*reference(*p)])+'\n' for p in cases())
def symbolic():
    x,a,b,c,T=s.symbols('x a b c T',real=True,nonzero=True)
    U=a*x*x+b*x**3+c*x**4
    w=s.exp(-U/T)
    assert s.simplify(s.diff(w,T)-U*w/T**2)==0
    assert s.expand(U-(U.subs(x,-x)))==2*b*x**3
    y,z,m=s.symbols('y z m')
    assert s.expand((y-m)**2-(y*y-2*y*m+m*m))==0
if __name__=='__main__':
    import sys
    symbolic()
    p=pathlib.Path(__file__).with_name('continuum-anharmonic-fixtures.txt')
    data=fixture()
    if '--write' in sys.argv:p.write_text(data)
    else:assert p.read_text()==data
    print(len(data.splitlines()),'90-digit continuum fixtures and 3 symbolic identities')
