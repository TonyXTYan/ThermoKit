"""Independent exact rational finite walks and high precision spin reference."""
from fractions import Fraction as F
from pathlib import Path
from random import Random
import itertools, math
import mpmath as mp
import sympy as sp
mp.mp.dps=120
rng=Random(550031)
def q(x):
    n,d=float(x).as_integer_ratio();return mp.mpf(n)/d
def flat(a): return ','.join(str(x) for x in a)
def graph_case(n):
    allowed=[rng.randrange(4)>0 for _ in range(n)]
    allowed[0]=True
    den=rng.randrange(1,21)
    rows=[]
    for i in range(n):
        r=[0]*n
        if allowed[i]:
            for _ in range(den):r[rng.choice([j for j in range(n) if allowed[j]])]+=1
        rows.append(r)
    start=rng.choice([i for i in range(n) if allowed[i]])
    # Exact Warshall transitive closure, independent of production BFS.
    r=[[i==j or rows[i][j]>0 for j in range(n)] for i in range(n)]
    for k in range(n):
        for i,j in itertools.product(range(n),repeat=2):r[i][j]|=r[i][k] and r[k][j]
    reachable=[i for i in range(n) if r[start][i]]
    comp=[i for i in reachable if r[i][start]]
    closed=comp==reachable
    period=0
    if closed:
        # All simple directed cycles of the closed communicating class.
        for l in range(1,len(comp)+1):
            for cyc in itertools.permutations(comp,l):
                if all(rows[cyc[j]][cyc[(j+1)%l]]>0 for j in range(l)):period=math.gcd(period,l)
    w=[rng.randrange(0,9) if a else 0 for a in allowed];w[start]+=1
    residual=[sum(w[i]*rows[i][j] for i in range(n))-w[j]*den for j in range(n)]
    currents=[w[i]*rows[i][j]-w[j]*rows[j][i] for i,j in itertools.product(range(n),repeat=2)]
    p=[F(int(i==start)) for i in range(n)]; tickets=[rng.randrange(den) for _ in range(rng.randrange(0,40))]
    history=[start]
    for ticket in tickets:
        p=[sum(p[i]*F(rows[i][j],den) for i in range(n)) for j in range(n)]
        # Expanded finite ticket space (not subtraction selector).
        history.append([j for j in range(n) for _ in range(rows[history[-1]][j])][ticket])
    return '|'.join(map(str,['G',n,flat(map(int,allowed)),den,start,flat(itertools.chain.from_iterable(rows)),flat(w),flat(reachable),flat(comp),period if closed else -1,flat(residual),flat(currents),flat(tickets),flat(history),flat(float(v) for v in p)]))
def spin_case(field,old,moment,kt,rate,time,n,m):
    f,o,mu,T,g,t,M=map(q,[field,old,moment,kt,rate,time,m])
    x=mu*f/T;z=g*t;target=mp.tanh(x);a=-mp.expm1(-z)
    delta=a*(target-M);new=M+delta
    up=a/(1+mp.exp(-2*x));down=a/(1+mp.exp(2*x))
    # At |x|<=40, 120 digits resolves stable spin tails.
    work=-mu*(f-o)*M*n;heat=-mu*f*delta*n
    return '|'.join(map(str,['S',field,old,moment,kt,rate,time,n,m,float(new),float(delta),float(up),float(down),float(work),float(heat),float(work+heat)]))
def golden():
    lines=[graph_case(rng.randrange(1,7)) for _ in range(96)]
    h=math.log(2)
    lines += [spin_case(-h,h,1,1,1,0,1,.6),spin_case(-h,-h,1,1,1,100,1,.6),spin_case(40,40,1,1,1,1,1,1),spin_case(-40,-40,1,1,1,1,1,-1)]
    for _ in range(120):
        moment=10**rng.uniform(-20,20);kt=10**rng.uniform(-20,20)
        x=rng.choice([0,rng.uniform(-38,38),rng.choice([-1,1])*10**rng.uniform(-25,-1)])
        field=x*kt/moment
        if abs(field)>1e30:continue
        old=field*rng.uniform(-1,1)
        rate=10**rng.uniform(-10,10);time=10**rng.uniform(-10,10)
        lines.append(spin_case(field,old,moment,kt,rate,time,rng.randrange(1,1025),rng.choice([-1.,1.,0.,rng.uniform(-1,1)])))
    return '\n'.join(lines)+'\n'
def symbolic():
    p,a,q=sp.symbols('p a q');h0,h1,m,n=sp.symbols('h0 h1 m n')
    P=sp.Matrix([[1-a*p,a*p],[a*(1-p),1-a*(1-p)]])
    pi=sp.Matrix([[1-p,p]])
    assert P*sp.ones(2,1)==sp.ones(2,1)
    assert sp.simplify(pi*P-pi)==sp.zeros(1,2)
    assert sp.expand((1-p)*P[0,1]-p*P[1,0])==0
    assert sp.expand((sp.Matrix([[1-q,q]])*P)[1]-(q+a*(p-q)))==0
    assert sp.expand(-m*n*(h1-h0)-h1*n*a*(2*p-1-m)-(-h1*n*(m+a*(2*p-1-m))+h0*n*m))==0
    return 5
if __name__=='__main__':
    out=golden();dest=Path(__file__).with_name('microstates-paramagnet-fixtures.txt')
    import sys
    if '--write' in sys.argv: dest.write_text(out)
    else: assert dest.read_text()==out
    print(f'{len(out.splitlines())} independent graph/spin cases; {symbolic()} exact SymPy identities')
