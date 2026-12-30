"""Independent exact SymPy collision/impulse oracle and seeded preparation fixtures."""
from pathlib import Path
import math
import itertools
import sympy as sp
R=sp.Rational
def dot(a,b):return sum(x*y for x,y in zip(a,b))
def sub(a,b):return [x-y for x,y in zip(a,b)]
def particle(m,r,x,y,vx,vy,species=0,side=0):return list(map(R,[m,r,x,y,vx,vy,species,side]))
def partition(x,v,m,lo=0,hi=10):return list(map(R,[x,v,m,lo,hi]))
def solve(size,parts,q,dt,budget):
    p=[a.copy() for a in parts];q=q.copy() if q else None;t=R(0);events=[];wall=[R(0)]*4;piston=[R(0)]*2;boundary=[R(0)]*2;status='complete'
    def drift(d):
        nonlocal t
        for a in p:a[2]+=d*a[4];a[3]+=d*a[5]
        if q:q[0]+=d*q[1]
        t+=d
    while dt>0 and t<=dt:
        es=[]
        def add(gap,closing,k,i,j,n,w):
            if closing>0:
                d=max(R(0),gap)/closing
                if d<=dt-t:es.append((d,k,i,j,n,w))
        for i,(m,r,x,y,vx,vy,species,side) in enumerate(p):
            add(x-r,-vx,'wall',i,-1,[1,0],0);add(size[0]-r-x,vx,'wall',i,-1,[-1,0],1)
            add(y-r,-vy,'wall',i,-1,[0,1],2);add(size[1]-r-y,vy,'wall',i,-1,[0,-1],3)
            if q:add(side*(x-q[0])-r,-side*(vx-q[1]),'partition',i,-1,[side,0],0 if side==-1 else 1)
        if q:
            add(q[0]-q[3],-q[1],'stop',-1,-1,[1,0],0);add(q[4]-q[0],q[1],'stop',-1,-1,[-1,0],1)
        for i,a in enumerate(p):
            for j,b in enumerate(p[i+1:],i+1):
                if a[7]!=b[7]:continue
                x=sub(a[2:4],b[2:4]);v=sub(a[4:6],b[4:6]);rad=a[1]+b[1]
                aa,bb,cc=dot(v,v),2*dot(x,v),dot(x,x)-rad**2
                if aa==0 or bb>=0:continue
                discriminant=bb**2-4*aa*cc
                if discriminant<=0:continue
                d=(-bb-sp.sqrt(discriminant))/(2*aa)
                if d<0 or d>dt-t:continue
                n=[sp.simplify((x[k]+d*v[k])/rad) for k in range(2)]
                es.append((d,'pair',i,j,n,-1))
        if not es:drift(dt-t);break
        if len(events)>=budget:status='budget';break
        order={'wall':0,'stop':1,'partition':2,'pair':3}
        es.sort(key=lambda e:(e[0],order[e[1]],e[2],e[3],e[5]));e=es[0];d,k,i,j,n,w=e
        def resources(e):return {e[2],e[3]} if e[1]=='pair' else {e[2],-1} if e[1]=='partition' else {-1} if e[1]=='stop' else {e[2]}
        drift(d)
        touch=[]
        def contact(gap,kind,i,j=-1,w=-1):
            if sp.simplify(gap)==0:touch.append((R(0),kind,i,j,None,w))
        for z,a in enumerate(p):
            _,r,x,y,*_=a
            contact(x-r,'wall',z,w=0);contact(size[0]-r-x,'wall',z,w=1)
            contact(y-r,'wall',z,w=2);contact(size[1]-r-y,'wall',z,w=3)
            if q:contact(a[7]*(x-q[0])-r,'partition',z,w=0 if a[7]==-1 else 1)
            for zz,b in enumerate(p[z+1:],z+1):
                if a[7]==b[7]:contact(dot(sub(a[2:4],b[2:4]),sub(a[2:4],b[2:4]))-(a[1]+b[1])**2,'pair',z,zz)
        if q:contact(q[0]-q[3],'stop',-1,w=0);contact(q[4]-q[0],'stop',-1,w=1)
        if any((c[1],c[2],c[3],c[5])!=(k,i,j,w) and resources(e)&resources(c) for c in touch):
            status='ambiguous';break
        if k=='stop':
            old=q[1];q[1]=-old;impulse=[q[2]*(q[1]-old),R(0)];boundary[0]+=impulse[0]
        else:
            a=p[i];av=a[4:6];b=p[j] if k=='pair' else None;bv=b[4:6] if b else [q[1],R(0)] if k=='partition' else [R(0),R(0)]
            inv=1/a[0]+(1/b[0] if b else 1/q[2] if k=='partition' else 0)
            J=-2*dot(sub(av,bv),n)/inv;impulse=[J*x for x in n];a[4:6]=[av[x]+impulse[x]/a[0] for x in range(2)]
            if b:b[4:6]=[bv[x]-impulse[x]/b[0] for x in range(2)]
            elif k=='partition':q[1]-=impulse[0]/q[2];piston[w]+=abs(impulse[0])
            else:
                wall[w]+=abs(J);boundary=[boundary[x]+impulse[x] for x in range(2)]
        events.append([k,i,j,w,t,*impulse])
    return p,q,t,status,events,wall,piston,boundary
def enc(x):return ','.join(format(float(y),'.17g') for y in x)
def rows(xs):return ';'.join(enc(x) for x in xs) if xs else '-'
def fixture(name,size,p,q,dt,budget=1000):
    size=list(map(R,size));dt=R(dt);end,qp,t,status,events,w,b,z=solve(size,p,q,dt,budget)
    ev=';'.join(','.join([e[0],str(e[1]),str(e[2]),str(e[3]),enc(e[4:])]) for e in events) or '-'
    return '|'.join([name,enc(size),enc(q) if q else '-',rows(p),enc([dt,budget]),status,enc([t]),ev,rows(end),enc(qp) if qp else '-',enc(w+b+z)])
cases=[]
for ma in [1,2,5]:
 for mb in [1,3,7]:
    cases.append(fixture(f'head-{ma}-{mb}',[20,12],[particle(ma,.5,4,5,2,0),particle(mb,.5,7,5,-1,0)],None,2))
    cases.append(fixture(f'piston-left-{ma}-{mb}',[20,12],[particle(ma,.5,5,5,2,0,0,-1)],partition(9,0,mb,1,19),2))
    cases.append(fixture(f'piston-right-{ma}-{mb}',[20,12],[particle(ma,.5,13,5,-2,0,1,1)],partition(9,0,mb,1,19),2))
cases.append(fixture('oblique',[30,20],[particle(2,2,3,8,4,1),particle(3,3,10,5,1,1)],None,4))
cases.append(fixture('wall',[10,10],[particle(2,.5,2,5,-4,0)],None,4))
cases.append(fixture('stops',[10,10],[],partition(5,3,5,1,9),4))
cases.append(fixture('both-gases',[20,20],[particle(2,.5,5,5,2,0,0,-1),particle(3,.5,15,15,-1,0,1,1)],partition(10,0,5,1,19),4))
cases.append(fixture('grazing',[15,10],[particle(1,.5,2,6,2,0),particle(1,.5,5,5,0,0)],None,2))
cases.append(fixture('ambiguous-corner',[10,10],[particle(1,.5,1.5,1.5,-1,-1)],None,2))
cases.append(fixture('ambiguous-partition',[10,10],[particle(1,.5,2.5,3,1,0,0,-1),particle(1,.5,7.5,7,-1,0,0,1)],partition(5,0,2,1,9),3))
symmetric=[particle(1,.25,3,3,1,0,0,-1),particle(1,.25,7,7,-1,0,1,1)]
cases.append(fixture('symmetric-tie-left-first',[10,10],symmetric,partition(5,0,2,1,9),2))
cases.append(fixture('symmetric-tie-right-first',[10,10],list(reversed(symmetric)),partition(5,0,2,1,9),2))
cases.append(fixture('independent-endpoint',[10,10],[particle(1,.5,1.5,3,-1,0),particle(2,.5,8.5,7,1,0)],None,1))
cases.append(fixture('budget',[10,10],[particle(1,.5,5,5,10,0)],None,3,1))
cases.append(fixture('initial-wall-contact',[10,10],[particle(1,.5,.5,5,-1,0)],None,1))
cases.append(fixture('initial-pair-contact',[10,10],[particle(1,.5,3,5,1,0),particle(2,.5,4,5,-1,0)],None,1))
cases.append(fixture('near-grazing',[15,10],[particle(1,.5,2,R(5)+R(999999,1000001),2,0),particle(1,.5,5,5,0,0)],None,2))
cases.append(fixture('zero-duration',[10,10],[particle(1,.5,.5,5,-1,0)],None,0))
chain=[particle(1,.5,1,2,1,0,0),particle(1,.5,3,2,0,0,1),particle(1,.5,4,2,0,0,2)]
for n,ps in enumerate(itertools.permutations(chain)):
    cases.append(fixture(f'dormant-chain-{n}',[10,5],list(ps),None,2))
for n,ps in enumerate(itertools.permutations([particle(1,.5,7,2,1,0),particle(1,.5,9.5,2,0,0)])):
    cases.append(fixture(f'dormant-wall-{n}',[10,5],list(ps),None,2))
piston=[particle(1,.5,2,2,1,0,0,-1),particle(1,.5,5.5,3,0,0,1,1)]
for n,ps in enumerate(itertools.permutations(piston)):
    cases.append(fixture(f'dormant-piston-{n}',[10,5],list(ps),partition(5,0,2,1,9),3))
cases.append(fixture('dormant-stop',[10,5],[particle(1,.5,2,2,1,0,0,-1)],partition(5,0,2,1,5),3))
cases.append(fixture('stored-near-graze',[10,5],[particle(1,.5,2,R(3)-R(1,2**50),2,0),particle(1,.5,5,2,0,0)],None,2))
cases.append(fixture('rational-endpoint-wall',[23,18],[particle(3.5,.25,3.25,2.25,.75,1.75)],None,26))
m,M,u,v=sp.symbols('m M u v',positive=True)
j=-2*(u-v)/(1/m+1/M);up=u+j/m;vp=v-j/M
assert sp.simplify(m*up+M*vp-m*u-M*v)==0
assert sp.simplify(m*up**2+M*vp**2-m*u**2-M*v**2)==0
assert sp.simplify(up-vp+u-v)==0
path=Path(__file__).with_name('molecular-fixtures.txt');text='\n'.join(cases)+'\n'
if '--write' in __import__('sys').argv:path.write_text(text)
else:assert path.read_text()==text
state=42
def uniform():
    global state
    state ^= (state << 13)&0xffffffff
    state ^= state >> 17
    state ^= (state << 5)&0xffffffff
    return (state+.5)/4294967296
prepared=[]
for side,lo,hi,m,kt,species in [(-1,0,5,1,1,0),(1,5,10,4,2,1)]:
    for i in range(4):
        u,v=uniform(),uniform();speed=math.sqrt(-2*math.log(u)*kt/m);angle=2*math.pi*v
        prepared.append([m,.125,lo+(i%2+.5)*(hi-lo)/2,(i//2+.5)*10/2,speed*math.cos(angle),speed*math.sin(angle),species,side])
prep=Path(__file__).with_name('molecular-prepare.txt');prep_text=rows(prepared)+'\n'
if '--write' in __import__('sys').argv:prep.write_text(prep_text)
else:assert prep.read_text()==prep_text
print(f'{len(cases)} exact SymPy event fixtures, 3 symbolic elastic invariants, 8 seeded preparation rows')

# Independent exact rational sign oracle for the dyadic non-axis tangent
# families and one-stored-ULP perturbations. No floating projection is used.
from fractions import Fraction as F
def discriminant_sign(A,B,v,r):
    x=[F(a)-F(b) for a,b in zip(A,B)];u=list(map(F,v));rad=2*F(r)
    cross=x[0]*u[1]-x[1]*u[0]
    return rad**2*sum(t*t for t in u)-cross*cross
for id in range(1000):
    exp=-6+id%16;W=2.**exp;large=id//16%2==1
    p=(1 if id%4<2 else -1)*(5 if large else 3);q=(1 if id%8<4 else -1)*(12 if large else 4);h=13 if large else 5
    b=2.**min(-20+id//32%13,exp-8);r=h*b/2;v=[p*W/64,q*W/64];B=[W*(3/8 if id%3==0 else 5/8),W/2]
    make=lambda f:[B[0]-v[0]+q*b*f,B[1]-v[1]-p*b*f]
    A=make(1);assert discriminant_sign(A,B,v,r)==0
    inward=[math.nextafter(A[0],-math.inf if q>0 else math.inf),A[1]]
    outward=[math.nextafter(A[0],math.inf if q>0 else -math.inf),A[1]]
    assert discriminant_sign(inward,B,v,r)>0>discriminant_sign(outward,B,v,r)
    assert discriminant_sign(make(15/16),B,v,r)>0>discriminant_sign(make(17/16),B,v,r)
assert discriminant_sign([497.00000381469727,595.999997138977],[500.,600.],[3.,4.],5*2.**-21)==0
print("5001 exact stored-float rational discriminant-sign certificates")
