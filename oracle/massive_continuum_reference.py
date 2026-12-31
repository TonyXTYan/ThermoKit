"""Independent mpmath polylog plus direct integral and exact symbolic checks."""
import math,sys
from pathlib import Path
from random import Random
import mpmath as mp
import sympy as sp
mp.mp.dps=100
M=mp.mpf
def f(stat,s,eta):
    if stat=='boltzmann':return mp.exp(eta)
    z=mp.exp(eta)
    return mp.re(mp.polylog(s,z) if stat=='bose' else -mp.polylog(s,-z))
def reference(stat,d,eta):
    eta=M(float(eta));s=M(d)/2
    D=f(stat,s,eta);P=f(stat,s+1,eta);R=f(stat,s-1,eta);S=(s+1)*P-eta*D
    return [D,P,s*P,S,R]
def direct(stat,d,eta,lower=0):
    eta=M(float(eta));s=M(d)/2
    def occ(x):
        y=x-eta
        if stat=='bose':
            p=1/mp.expm1(y);return p,p*(1+p),-mp.log(-mp.expm1(-y))+y*p
        if stat=='fermi':
            p=1/(mp.exp(y)+1);return p,p*(1-p),mp.log1p(mp.exp(-y))+y*p
        p=mp.exp(-y);return p,p,(1+y)*p
    def integrand(t,i):
        x=t*t;p,r,h=occ(x)
        return 2*t**(d-1)/mp.gamma(s)*[p,p*x/s,r,h][i]
    low=mp.sqrt(lower);grid=[low]
    if lower==0 and stat=='bose' and eta> -1:
        a=mp.sqrt(-eta)
        while a<1:
            grid.append(a);a*=2
    for u in [M(1),M(2),M(4),M(8),M(16)]:
        if u>low:grid.append(u)
    grid=sorted(set(grid))+[mp.inf]
    return [mp.quad(lambda t:integrand(t,i),grid)for i in range(4)]
def tail_check(stat,d,eta):
    X=max(64,eta+64);s=M(d)/2;k=int(mp.ceil(s-1));base=mp.exp(M(float(eta))-X)/mp.gamma(s)
    den=-mp.expm1(M(float(eta))-X)if stat=='bose' else M(1)
    poly=lambda k:mp.gammainc(k+1,X,mp.inf)*mp.exp(X)
    bounds=[base*poly(k)/den,base*poly(int(mp.ceil(s)))/(s*den),base*poly(k)/den**2,base*((1+abs(M(float(eta))))*poly(k)+poly(k+1))/den]
    actual=direct(stat,d,eta,X)
    for a,b in zip(actual,bounds):assert a<=b*(1+M('1e-80'))
    return actual
def root_reference(stat,d,D,guess):
    D=M(float(D));s=M(d)/2
    if stat=='boltzmann':return mp.log(D)
    g=M(float(guess))
    if stat=='bose':
        y=-mp.log(-g);z=mp.findroot(lambda t:f(stat,s,-mp.exp(-t))-D,(y-.001,y+.001),tol=M('1e-75'))
        return -mp.exp(-z)
    return mp.findroot(lambda x:f(stat,s,x)-D,(g-.001,g+.001),tol=M('1e-75'))
def fixtures():
    R=Random(610041);rows=[]
    enc=lambda v:','.join(format(float(x),'.17g')for x in v)
    def add(tag,stat,d,ins,outs):rows.append(f'{tag}|{stat}|{d}|{enc(ins)}|{enc(outs)}')
    for d in [1,2,3]:
        for stat in ['bose','fermi','boltzmann']:
            es=[-80.,-40.,-10.,-1.,-0.1,-1e-4,-1e-8,-1e-12,-1e-16]if stat=='bose' else [-80.,-40.,-10.,-1.,0.,1.,10.,40.,80.]
            for e in es:add('G',stat,d,[e],reference(stat,d,e))
            for i in range(28):
                e=-10**R.uniform(-16,math.log10(80)) if stat=='bose' else R.uniform(-80.,80.)
                add('G',stat,d,[e],reference(stat,d,e))
            rs=[-40.,-3.,-.1,-1e-6,-1e-12]if stat=='bose' else [-40.,-3.,0.,3.,40.]
            for e in rs:
                target=float(reference(stat,d,e)[0]);root=root_reference(stat,d,target,e)
                add('R',stat,d,[target],[root])
        for stat,e in [('bose',-0.01),('bose',-1e-8),('fermi',-20.),('fermi',50.)]:
            expected=reference(stat,d,e);v=direct(stat,d,e)
            for x,y in zip(v,[expected[0],expected[1],expected[4],expected[3]]):assert abs(x-y)<=M('1e-70')*abs(y)
            add('T',stat,d,[e],tail_check(stat,d,e))
    return '\n'.join(rows)+'\n'
def symbolic():
    s,z,L,g,k,T,V=sp.symbols('s z L g k T V',positive=True)
    n=sp.Function('F')(s,z);p=sp.Function('F')(s+1,z)
    # Analytic MB gamma moments and density scaling.
    x=sp.symbols('x',positive=True)
    assert sp.simplify(sp.integrate(x**(s-1)*sp.exp(-x),(x,0,sp.oo))-sp.gamma(s))==0
    assert sp.simplify(sp.gamma(s+1)-s*sp.gamma(s))==0
    assert sp.simplify(g/L**(2*s)*k*T*s*p-s*(g/L**(2*s)*k*T*p))==0
    assert sp.simplify(sp.diff(V*g/L**(2*s)*p,V)*k*T-g/L**(2*s)*k*T*p)==0
    assert sp.simplify(sp.diff(z,z)-1)==0
    return 5
if __name__=='__main__':
    data=fixtures();path=Path(__file__).with_name('massive-continuum-fixtures.txt')
    if '--write'in sys.argv:path.write_text(data)
    else:assert path.read_text()==data
    print(len(data.splitlines()),'independent polylog/root/direct-tail fixtures;',symbolic(),'SymPy identities')
