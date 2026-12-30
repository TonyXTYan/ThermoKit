"""Independent direct-quadratic isolated aperture references and Maxwell flux.
No use of the runtime scheduler or its projected half-chord implementation.
"""
from pathlib import Path
import math
import sympy as S
R=S.Rational
def vec(v):return S.Matrix(list(map(R,v)))
def fmt(v):return format(float(v),'.17g')
def enc(v):return ','.join(map(fmt,v))
def fixture(name,xy,v,r,m,dt,ap=(4,6)):
    x,u=vec(xy),vec(v);lo,hi=map(R,ap);r,m,dt=map(R,(r,m,dt));W=R(10)
    candidates=[]
    if u[0]>0:
        t=(W-r-x[0])/u[0];y=x[1]+t*u[1]
        if 0<=t<=dt and (y<=lo or y>=hi):candidates.append((t,'wall',vec([-1,0]),1))
        t=(W-x[0])/u[0];y=x[1]+t*u[1]
        if 0<=t<=dt and lo+r<=y<=hi-r:candidates.append((t,'escape',vec([1,0]),-1))
    for k,tip in enumerate([lo,hi]):
        d=x-vec([W,tip]);aa=u.dot(u);bb=2*d.dot(u);cc=d.dot(d)-r*r
        if aa==0:continue
        D=bb**2-4*aa*cc
        if D<=0:continue
        t=(-bb-S.sqrt(D))/(2*aa)
        if 0<=t<=dt:
            y=x[1]+t*u[1]
            if (y>tip if k==0 else y<tip):candidates.append((t,'rim',(d+t*u)/r,k))
    kind='none';wall=-1;t=dt;imp=vec([0,0]);status='complete';end=x+dt*u;vout=u;escaped=0
    if candidates:
        candidates.sort(key=lambda a:float(a[0]));t,kind,n,wall=candidates[0]
        hit=x+t*u
        coupled=any(S.simplify(c[0]-t)==0 for c in candidates[1:])
        if kind=='escape' and (S.simplify(hit[1]-(lo+r))==0 or S.simplify(hit[1]-(hi-r))==0):coupled=True
        if coupled:status='ambiguous';kind='none';wall=-1;end=hit
        elif kind=='escape':end=hit;escaped=1
        else:
            imp=-2*m*u.dot(n)*n;vout=u+imp/m;end=hit+(dt-t)*vout
            assert S.simplify(vout.dot(vout)-u.dot(u))==0
    return '|'.join([name,enc([lo,hi]),enc([m,r,*x,*u,dt]),status,kind,str(wall),fmt(t),enc([*end,*vout]),enc(imp),str(escaped)])
cases=[]
for m in [1,2,5]:
    for r in [R(1,4),R(1,2),R(3,4)]:
        cases.append(fixture(f'escape-{m}-{r}',[8,5],[2,0],r,m,1))
        cases.append(fixture(f'wall-{m}-{r}',[8,2],[2,0],r,m,1))
    for k in [0,1]:
        # Pythagorean normal [-4/5, ±3/5], exact independent quadratic entry.
        y=R(23,5) if k==0 else R(27,5)
        cases.append(fixture(f'rim-{m}-{k}',[R(41,5),y],[1,0],1,m,R(5,4)))
cases.append(fixture('partial-protrusion',[R(46,5),5],[1,0],R(1,2),1,R(3,5)))
cases.append(fixture('tangent-lower',[8,R(9,2)],[2,0],R(1,2),1,1))
cases.append(fixture('tangent-upper',[8,R(11,2)],[2,0],R(1,2),1,1))
cases.append(fixture('narrow-coupled',[8,5],[2,0],R(3,4),1,1,(R(9,2),R(11,2))))
text='\n'.join(cases)+'\n';path=Path(__file__).with_name('effusion-fixtures.txt')
if '--write' in __import__('sys').argv:path.write_text(text)
else:assert path.read_text()==text
# Unit thermal energy, unit mass: flux weighting of independent Maxwell
# components, d=2 or 3. General scaling follows v -> sqrt(kT/m)*v.
v=S.symbols('v',positive=True)
f=S.exp(-v*v/2)/S.sqrt(2*S.pi)
J=S.integrate(v*f,(v,0,S.oo));E=S.integrate(v**3*f/2,(v,0,S.oo))/J
assert S.simplify(J-1/S.sqrt(2*S.pi))==0
assert E==1
assert E+R(1,2)==R(3,2) and E+1==2
z=S.symbols('z',nonnegative=True)
chi=S.sqrt(2/S.pi)*z*z*S.exp(-z*z/2)
cdf=S.integrate(chi,(z,0,v))
assert S.simplify(cdf-(S.erf(v/S.sqrt(2))-S.sqrt(2/S.pi)*v*S.exp(-v*v/2)))==0
assert S.integrate(chi,(z,0,S.oo))==1
assert S.integrate(z*z*chi/2,(z,0,S.oo))==R(3,2)
chi4=z**3*S.exp(-z*z/2)/2
assert S.integrate(chi4,(z,0,S.oo))==1 and S.integrate(z*z*chi4/2,(z,0,S.oo))==2
print(f'{len(cases)} exact direct-quadratic aperture fixtures, Maxwell flux J={J}, normal energy={E}, 2D/3D escape energy=3/2 and 2 kT; CDF {[float(cdf.subs(v,k)) for k in (1,2,3)]}')
