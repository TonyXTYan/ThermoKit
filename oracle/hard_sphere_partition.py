"""Independent exact Fraction scheduler for one/two opposite-side spheres,
all six 3D walls and finite-mass translating partition with stops."""
from fractions import Fraction as F
from random import Random
from pathlib import Path
import sys
import sympy as sp
def solve(box,parts,plane,dt):
    ps=[[m,r,side,x[:],v[:]] for m,r,side,x,v in parts];M,Q,V,lo,hi=plane
    t=F(0);wall=[F(0)]*6;partition=[F(0)]*2;stop=[F(0)]*2;events=[]
    while t<dt:
        cs=[]
        def add(g,closing,i,w):
            if closing>0:
                u=g/closing
                if 0<=u<=dt-t:cs.append((u,i,w))
        for i,(m,r,s,x,v) in enumerate(ps):
            for k in range(3):
                add(x[k]-r,-v[k],i,2*k);add(box[k]-r-x[k],v[k],i,2*k+1)
            add(s*(x[0]-Q)-r,-s*(v[0]-V),i,6+(s>0))
        add(Q-lo,-V,-1,8);add(hi-Q,V,-1,9)
        cs.sort();d=cs[0][0] if cs else dt-t
        for p in ps:p[3]=[x+u*d for x,u in zip(p[3],p[4])]
        Q+=V*d;t+=d
        if not cs:break
        if len(cs)>1 and cs[1][0]==d:return None
        _,i,w=cs[0]
        # Exclude dormant shared constraints in exact oracle, not an error in runtime.
        if w>=6:
            touching=[j for j,p in enumerate(ps) if p[2]*(p[3][0]-Q)==p[1]]
            if any(j!=i for j in touching) or w<8 and Q in [lo,hi]:return None
        if i>=0:
            p=ps[i];m,r,s,x,v=p
            touching=sum(x[k] in [r,box[k]-r] for k in range(3))+(s*(x[0]-Q)==r)
            if touching>1:return None
        if w>=8:stop[w-8]+=2*M*abs(V);V=-V
        elif w>=6:
            m,r,s,x,v=ps[i]
            j=-2*(v[0]-V)/(1/m+1/M)
            v[0]+=j/m;V-=j/M;partition[w-6]+=abs(j)
        else:
            m,r,s,x,v=ps[i];wall[w]+=2*m*abs(v[w//2]);v[w//2]*=-1
        events.append((t,i,w))
        if len(events)>100:return None
    return [Q,V,len(events),*wall,*partition,*stop,*[a for p in ps for a in p[3]+p[4]]]
def main():
    rng=Random(380125);rows=[]
    for j in range(700):
        box=[F(10),F(9),F(8)];n=j%3;Q=F(rng.randrange(16,25),4);V=F(rng.randrange(-3,4),4);M=F(rng.randrange(2,9),2);plane=[M,Q,V,F(2),F(8)]
        ps=[]
        for i in range(n):
            side=-1 if i==0 else 1
            x=Q-F(1,4)-F(rng.randrange(1,10),4) if side<0 else Q+F(1,4)+F(rng.randrange(1,10),4)
            ps.append([F(rng.randrange(2,9),2),F(1,4),side,[x,F(rng.randrange(4,30),4),F(rng.randrange(4,27),4)],[F(rng.randrange(-9,10),4) for _ in range(3)]])
        dt=F(rng.randrange(1,81),8)
        result=solve(box,ps,plane,dt)
        if result is None:continue
        vals=[n,*box,*plane,dt,*[a for p in ps for a in p[:3]+p[3]+p[4]],*result]
        rows.append(' '.join(str(float(x)) for x in vals))
    path=Path(__file__).with_name('hard-sphere-partition-fixtures.txt')
    if '--write' in sys.argv:path.write_text('\n'.join(rows)+'\n')
    else:assert path.read_text()=='\n'.join(rows)+'\n'
    m,M,u,V=sp.symbols('m M u V',positive=True);j=-2*(u-V)/(1/m+1/M);up=u+j/m;Vp=V-j/M
    assert sp.simplify(m*up+M*Vp-m*u-M*V)==0
    assert sp.simplify(m*up**2+M*Vp**2-m*u**2-M*V**2)==0
    assert sp.simplify(up-Vp+u-V)==0
    print(len(rows),'exact partition/stop/wall schedules; three symbolic invariants')
if __name__=='__main__':main()
