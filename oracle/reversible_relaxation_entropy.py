"""Independent Fraction probability evolution and 150-digit path-log oracle."""
from fractions import Fraction as F
from pathlib import Path
import math,random,sys,mpmath as mp,sympy as sp
from reversible_microstate_sampling import model
mp.mp.dps=150
M=lambda x:mp.mpf(x.numerator)/x.denominator
def kl(p,q):
    if p==q:return mp.mpf(0)
    return mp.fsum(M(a)*mp.log(M(a)/M(b)) for a,b in zip(p,q) if a)
def state(p,target):
    den=math.lcm(*(x.denominator for x in p));nums=[int(x*den) for x in p]
    return den,nums,[kl(p,target),-mp.fsum(M(x)*mp.log(M(x)) for x in p if x),sum(abs(a-b) for a,b in zip(p,target))/2]
def reference(w,edges,start,initial,steps):
    result=model(w,edges,start,[])
    if result is None or steps>128:return None
    D,T,target,*_=result;n=len(w)
    if not sum(initial) or any(x and not target[i] for i,x in enumerate(initial)):return None
    P=[[F(x,D) for x in row] for row in T]
    p=[F(x,sum(initial)) for x in initial];states=[state(p,target)];hist=[]
    for j in range(steps):
        den=states[-1][0];common=den*D*D
        if common>2**120:return None
        nxt=[sum((p[i]*P[i][k] for i in range(n)),F(0)) for k in range(n)]
        if math.lcm(*(x.denominator for x in nxt))>2**100:return None
        f=[p[i]*P[i][k] for i in range(n) for k in range(n)]
        r=[nxt[k]*P[k][i] for i in range(n) for k in range(n)]
        assert sum(f)==sum(r)==1 and all(not a or b for a,b in zip(f,r))
        prod=kl(f,r);z=state(nxt,target);prev=states[-1]
        assert abs(prod-(prev[2][0]-z[2][0]))<mp.mpf('1e-135')
        hist.append((common,prod,prev[2][0]-z[2][0],z[2][1]-prev[2][1]))
        states.append(z);p=nxt
    return D,T,states,hist
def graph(w,links,start,init,steps):
    n=len(w);e=[[False]*n for _ in w]
    for i,j in links:e[i][j]=e[j][i]=True
    return w,e,start,init,steps
def cases():
    yield graph([1,2],[(0,1)],0,[0,1],50)
    yield graph([1,2],[(0,1)],0,[0,1],51)
    yield graph([1,2],[(0,1)],0,[1,1],1) # Shannon decreases
    yield graph([1,2],[(0,1)],0,[1,2],128) # exact stationary
    yield graph([1,2],[(0,1)],0,[1,2],129)
    yield graph([2,3,5,7,0],[(0,1),(1,2)],0,[1,0,0,0,0],8)
    yield graph([2,3,5,7,0],[(0,1),(1,2)],0,[1,0,0,1,0],3)
    yield graph([2,8,0],[],0,[2,0,0],128)
    yield graph([1,30000],[(0,1)],0,[1,0],20)
    yield graph([1,999983],[(0,1)],0,[1,0],1)
    r=random.Random(94)
    for _ in range(74):
        n=r.randint(1,9);w=[r.choice([0,1,2,3,4,6,8,12,24])for _ in range(n)];start=r.randrange(n);w[start]=max(1,w[start])
        links=[(i,j)for i in range(n)for j in range(i+1,n)if w[i] and w[j] and r.random()<.4]
        comp={start}
        for _ in range(n):
            for i,j in links:
                if i in comp or j in comp:comp|={i,j}
        init=[r.randrange(1,100) if i in comp and r.random()<.7 else 0 for i in range(n)];init[start]=max(1,init[start])
        yield graph(w,links,start,init,r.randrange(0,12))
def enc(xs):return ','.join(map(str,xs))
def floatenc(xs):return ','.join(format(float(x),'.17g') for x in xs)
def fixtures():
    rows=[]
    for w,e,start,init,steps in cases():
        pref='|'.join([enc(w),''.join(str(int(x))for row in e for x in row),str(start),enc(init),str(steps)])
        v=reference(w,e,start,init,steps)
        if v is None:rows.append(pref+'|0');continue
        D,T,states,hist=v
        rows.append('|'.join([pref,str(D),enc(x for row in T for x in row),';'.join(f'{den}:{enc(nums)}:{floatenc(vals)}' for den,nums,vals in states),';'.join(f'{den}:{floatenc([p,d,s])}'for den,p,d,s in hist)]))
    return '\n'.join(rows)+'\n'
def identities():
    a,b,p,q,A=sp.symbols('a b p q A',positive=True)
    # Detailed-balance ratio: p P_ij/(q P_ji)=(p/pi_i)/(q/pi_j)
    assert sp.simplify(p*A/(q*(a*A/b))-(p/a)/(q/b))==0
    x,y,d=sp.symbols('x y d')
    assert sp.expand((x+y)*d-x*d-y*d)==0
    assert sp.simplify(x/(x+y)+y/(x+y)-1)==0
    z=sp.symbols('z',positive=True)
    assert sp.simplify(sp.diff(z*sp.log(z)-z+1,z,2)-1/z)==0
if __name__=='__main__':
    identities();p=Path(__file__).with_name('reversible-relaxation-entropy-fixtures.txt');data=fixtures()
    if '--write' in sys.argv:p.write_text(data)
    else:assert p.read_text()==data
    print(len(data.splitlines()),'exact Fraction trajectories / 150-digit path log references +4 symbolic checks')
