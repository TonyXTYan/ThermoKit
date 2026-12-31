"""Independent exact stored-coordinate packing and 100-digit Maxwell references."""
from fractions import Fraction as F
import math, pathlib, random
import mpmath as mp
import sympy as sp
mp.mp.dps=100
M=mp.mpf
MASK=(1<<32)-1
def step(s):
    s^=(s<<13)&MASK;s^=s>>17;s^=(s<<5)&MASK
    return s&MASK
def block(s):
    u=[]
    for _ in range(4):
        s=step(s);u.append((s+.5)/(1<<32))
    return u,s
def clear(a,b,margin):
    return sum((F(x)-F(y))**2 for x,y in zip(a['x'],b['x']))>(F(a['r'])+F(b['r'])+F(margin))**2
def reference(box,groups,seed,attempts,mode,com):
    margin=512*2**-52*max(box);ps=[];volume={}
    for n,m,r,kT,species,side in groups:
        if not n:continue
        lo=[box[0]*.5 if mode==1 and side==1 else 0.,0.,0.]
        hi=[box[0]*.5 if mode==1 and side==-1 else box[0],box[1],box[2]]
        width=[b-a for a,b in zip(lo,hi)]
        if any(d<=2*(r+margin) for d in width):return None
        volume[side]=volume.get(side,0)+n*4*math.pi/3*r**3
        if volume[side]>math.prod(width)*(1+512*2**-52):return None
        for _ in range(n):ps.append(dict(id=len(ps),m=m,r=r,kT=kT,species=species,side=side,lo=lo,hi=hi))
    placed=[];tries=0
    for p in sorted(ps,key=lambda p:(-p['r'],p['id'])):
        for _ in range(attempts):
            u,seed=block(seed);tries+=1
            low=[a+p['r']+margin for a in p['lo']];high=[b-p['r']-margin for b in p['hi']]
            p['x']=[a+(b-a)*u[k] for k,(a,b) in enumerate(zip(low,high))]
            if all(p['side']!=q['side'] or clear(p,q,margin) for q in placed):placed.append(p);break
        else:return None
    for p in ps:
        u,seed=block(seed);sigma=mp.sqrt(M(p['kT'])/M(p['m']))
        a=sigma*mp.sqrt(-2*mp.log(M(u[0])));b=sigma*mp.sqrt(-2*mp.log(M(u[2])))
        p['v']=[a*mp.cos(2*mp.pi*M(u[1])),a*mp.sin(2*mp.pi*M(u[1])),b*mp.cos(2*mp.pi*M(u[3]))]
        for x,l,h in zip(p['x'],p['lo'],p['hi']):assert F(x)-F(l)>F(p['r']) and F(h)-F(x)>F(p['r'])
    mass=sum(M(p['m']) for p in ps)
    def center():return [sum(M(p['m'])*p['v'][k] for p in ps)/mass if mass else M(0) for k in range(3)]
    def energy():return sum(M(p['m'])*sum(v*v for v in p['v'])/2 for p in ps)
    before=center();E0=energy()
    if com:
        for p in ps:p['v']=[v-w for v,w in zip(p['v'],before)]
    after=center();E1=energy();removed=before if com else [M(0)]*3;drift=mass*sum(v*v for v in removed)/2
    assert abs(E0-E1-drift)<M('1e-90')*max(E0,1)
    return seed,tries,tries+len(ps),[v for p in ps for v in p['x']],[v for p in ps for v in p['v']],[*before,*after,E0,E1,drift]
def fmt(xs):return ','.join(repr(float(x)) for x in xs)
def generate():
    rng=random.Random(9934);rows=[]
    for i in range(64):
        box=[rng.uniform(2,9) for _ in range(3)];groups=[];mode=i%3;com=i%2;seed=rng.randrange(1,2**32);attempts=64
        for j in range(2):
            n=rng.randrange(0,13);m=10**rng.uniform(-2,2);r=rng.uniform(.015,.2);kT=10**rng.uniform(-8,2);side=(-1 if j==0 else 1) if mode==1 else 0
            if i%9==0:kT=0.
            if i%13==0:n=0
            groups.append((n,m,r,kT,j,side))
        if i>=56:
            box=[1.,1.,1.];mode=0;attempts=1;groups=[(2,1.,.49,1.,0,0)] if i%2==0 else [(128,1.,.4,1.,0,0)]
        q=reference(box,groups,seed,attempts,mode,com)
        head=[fmt(box),','.join(map(str,[seed,attempts,mode,com])),';'.join(f'{n},{m!r},{r!r},{t!r},{s},{side}' for n,m,r,t,s,side in groups)]
        if q is None:rows.append('|'.join([*head,'R','','','']))
        else:
            out,tries,draws,x,v,z=q;rows.append('|'.join([*head,','.join(map(str,[out,tries,draws])),fmt(x),fmt(v),fmt(z)]))
    return '\n'.join(rows)+'\n'
def symbolic():
    m,n,u,v,w=sp.symbols('m n u v w')
    assert sp.expand(m*(u-w)+n*(v-w)-(m*u+n*v-(m+n)*w))==0
    assert sp.expand(m*(u-w)**2+n*(v-w)**2-(m*u*u+n*v*v-2*w*(m*u+n*v)+(m+n)*w*w))==0
    assert sp.simplify((m*u+n*v)-(m+n)*(m*u+n*v)/(m+n))==0
if __name__=='__main__':
    pathlib.Path(__file__).with_name('molecular-3d-preparation-fixtures.txt').write_text(generate());symbolic();print('64 exact stored-coordinate/100-digit Maxwell fixtures and3 SymPy identities')
