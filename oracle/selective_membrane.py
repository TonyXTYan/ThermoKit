"""Independent stored-input reference for sequential BE at 100 decimal digits."""
import random, pathlib
import mpmath as mp
import sympy as sp
mp.mp.dps=100
M=mp.mpf; Rg=M(float(8.31446261815324))
def root(f,lo,hi):
    assert f(lo)<=0<=f(hi)
    for _ in range(350):
        mid=(lo+hi)/2
        if f(mid)<0:lo=mid
        else:hi=mid
    return (lo+hi)/2
def reference(vals):
    L,R,a,b,T,k,m,grav,pL,pR,q,s,dt=map(M,vals)
    rt=Rg*T; h=M(1000)*grav/(M(10)**6*M(float(.01)))
    def F(q,s):
        l=L-q;r=R+q;A=a-s;B=b+s
        return -(pL-pR)*q+h*(l*l+r*r)/2+rt*(A*mp.log(A/l)-A+B*mp.log(B/r)-B)
    def drive(q):return pL-pR+h*(L-R-2*q)-rt*((a-s)/(L-q)-(b+s)/(R+q))
    q1=q if k==0 else root(lambda x:x-q-dt*k*drive(x),-R+b+s+M('1e-12'),L-a+s-M('1e-12'))
    def logdiff(x):return mp.log((a-x)/(L-q1))-mp.log((b+x)/(R+q1))
    lo=max(-b+M('1e-12'),a-(L-q1));hi=min(a-M('1e-12'),R+q1-b)
    s1=s if m==0 else root(lambda x:x-s-dt*m*logdiff(x),lo,hi)
    return [q1,s1,F(q1,s)-F(q,s),F(q1,s1)-F(q1,s),F(q1,s1)-F(q,s)]
def generate():
    rng=random.Random(7937)
    rows=[]
    for i in range(180):
        L,R=[rng.uniform(.7,3) for _ in range(2)];a,b=[rng.uniform(.005,.07) for _ in range(2)]
        T=rng.uniform(273,355);k=0. if i%7==0 else 10**rng.uniform(-5,-2.7)
        m=0. if i%11==0 else 10**rng.uniform(-5,-2.7)
        v=[L,R,a,b,T,k,m,rng.uniform(0,10),rng.uniform(90,110),rng.uniform(90,110),rng.uniform(-.03,.03),rng.uniform(-.002,.002),rng.uniform(.05,1)]
        rows.append(','.join(map(repr,v))+';'+','.join(repr(float(x)) for x in reference(v)))
    return '\n'.join(rows)+'\n'
if __name__=='__main__':
    pathlib.Path(__file__).with_name('selective-membrane-fixtures.txt').write_text(generate())
    L,R,a,b,q,s,T,h,p=sp.symbols('L R a b q s T h p',positive=True)
    F=-p*q+h*((L-q)**2+(R+q)**2)/2+T*((a-s)*sp.log((a-s)/(L-q))-(a-s)+(b+s)*sp.log((b+s)/(R+q))-(b+s))
    assert sp.simplify(sp.diff(F,q)-(-p-h*(L-R-2*q)+T*((a-s)/(L-q)-(b+s)/(R+q))))==0
    assert sp.simplify(sp.diff(F,s)-T*(sp.log((b+s)/(R+q))-sp.log((a-s)/(L-q))))==0
    assert sp.simplify(sp.diff(F,s,2)-T*(1/(a-s)+1/(b+s)))==0
    print('180 independent 100-digit split roots + 3 symbolic identities')

def continuous_refinement_reference():
    """Optional independent continuous ODE comparison, not a split root."""
    from scipy.integrate import solve_ivp
    import math
    rt=8.31446261815324*298.15;h=1000*3/(1e6*.01)
    def ode(t,y):
        q,s=y;L=1-q;r=1.7+q;a=.04-s;b=.01+s
        return [.001*(4+h*(L-r)-rt*(a/L-b/r)),.01*math.log((a/L)/(b/r))]
    z=solve_ivp(ode,[0,.5],[0,0],method='DOP853',rtol=2.3e-14,atol=2.3e-16)
    assert z.success
    return tuple(z.y[:,-1])
