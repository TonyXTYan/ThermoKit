"""Independent Fraction graph/kernel, exact finite probability propagation."""
from fractions import Fraction as F
from pathlib import Path
import math,random
import sympy as sp
def model(w,edges,start,tickets=None):
    n=len(w);active=sum(x>0 for x in w);Q=2*max(1,active-1)
    # Rational probabilities first, then find the common integer acceptance denominator.
    accept=[[min(F(1),F(w[j],w[i])) if edges[i][j] else F(0) for j in range(n)] for i in range(n)]
    D=Q*math.lcm(*(x.denominator for row in accept for x in row))
    if D>10**6:return None
    P=[[x/Q for x in row] for row in accept]
    for i in range(n):
        if w[i]:P[i][i]=1-sum(P[i])
    T=[[int(x*D) for x in row] for row in P]
    assert all(x*D==int(x*D) for row in P for x in row)
    assert all(w[i]*P[i][j]==w[j]*P[j][i] for i in range(n) for j in range(n))
    # Floyd-Warshall independent of runtime BFS.
    d=[[0 if i==j else 1 if edges[i][j] else 999 for j in range(n)] for i in range(n)]
    for k in range(n):
        for i in range(n):
            for j in range(n):d[i][j]=min(d[i][j],d[i][k]+d[k][j])
    comp=[i for i in range(n) if d[start][i]<999];k=max(d[start][i] for i in comp)
    p=[F(w[i],sum(w[j] for j in comp)) if i in comp else F(0) for i in range(n)]
    m=min(T[i][j] for i in comp for j in range(n) if T[i][j]>0)
    alpha=F(m,D)**k
    # Exact path-minorization validation for every start in component.
    for i in comp:
        current=[F(j==i) for j in range(n)]
        for _ in range(k):current=[sum(current[a]*P[a][j] for a in range(n)) for j in range(n)]
        assert current[start]>=alpha
    if tickets is None:return D
    current=[F(j==start) for j in range(n)];history=[start];counts=[int(i==start) for i in range(n)]
    for t in tickets:
        current=[sum(current[i]*P[i][j] for i in range(n)) for j in range(n)]
        j=next(j for j in range(n) if t<sum(T[history[-1]][:j+1]))
        history.append(j);counts[j]+=1
    tv=lambda x:sum(abs(a-b) for a,b in zip(x,p))/2
    bound=F(0) if k==0 else (1-alpha)**(len(tickets)//k)
    assert tv(current)<=bound
    return D,T,p,k,m,history,current,tv(current),tv([F(x,len(history)) for x in counts]),bound

def generate():
    rng=random.Random(8630);rows=[]
    ints=lambda a:','.join(map(str,a))
    nums=lambda a:','.join(format(float(x),'.17g') for x in a)
    for case in range(160):
        n=rng.randint(1,9);w=[rng.choice((0,1,2,3,4,6,8,12,24,30)) for _ in range(n)]
        if case%4==0:w=[rng.randrange(1,10**6) for _ in range(n)]
        start=rng.randrange(n);w[start]=max(1,w[start]);edges=[[False]*n for _ in w]
        for i in range(n):
            for j in range(i+1,n):edges[i][j]=edges[j][i]=bool(w[i] and w[j] and rng.random()<.5)
        prefix='|'.join([ints(w),''.join(str(int(v)) for row in edges for v in row),str(start)])
        D=model(w,edges,start)
        if D is None:rows.append(prefix+'|0');continue
        tickets=[rng.randrange(D) for _ in range(rng.randint(0,20))]
        D,T,p,k,m,h,dist,tv,h_tv,bound=model(w,edges,start,tickets)
        rows.append('|'.join([prefix,str(D),ints(tickets),ints(x for row in T for x in row),nums(p),str(k),str(m),ints(h),nums(dist),nums([tv,h_tv,bound])]))
    return '\n'.join(rows)+'\n'
def identities():
    a,b,Q=sp.symbols('a b Q',positive=True)
    assert sp.simplify(a*(b/a)/Q-b/Q)==0
    p,q,h=sp.symbols('p q h')
    assert sp.expand((h+(1-h)*p)-(h+(1-h)*q)-(1-h)*(p-q))==0
    x,y=sp.symbols('x y')
    assert sp.simplify(x/(x+y)+y/(x+y)-1)==0
if __name__=='__main__':
    identities();p=Path(__file__).with_name('reversible-microstate-fixtures.txt');p.write_text(generate());print(len(p.read_text().splitlines()),'exact fixtures + 3 symbolic identities')
