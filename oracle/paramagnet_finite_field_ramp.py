"""Independent continuous ODE integral reference and exact panel oracle."""
import math,random,pathlib,mpmath as mp
from sympy import symbols,simplify
mp.mp.dps=90
def entropy(m):
 p=(1-abs(m))/2
 return 0 if p==0 else -p*mp.log(p)-(1-p)*mp.log1p(-p)
def continuous(x0,x1,z,m):
 dx=x1-x0
 if z==0:return mp.mpf(0),mp.mpf(0)
 # Exponentially weighted backward time for endpoint, deterministic splits
 # around boundary layer. Direct average integral retains tiny z.
 cuts=sorted(set([mp.mpf(0),z]+[mp.mpf(x) for x in (1,8,64,200) if x<z]))
 D=mp.quad(lambda v:mp.exp(-v)*(mp.tanh(x1-dx*v/z)-m),cuts)
 cuts2=sorted(set([mp.mpf(0),mp.mpf(1),mp.mpf('.5')]+[1-mp.mpf(v)/z for v in (1,8,64,200) if v<z]))
 I=mp.quad(lambda u:-mp.expm1(-z*(1-u))*(mp.tanh(x0+dx*u)-m),cuts2)
 return D,I
def panel(x0,x1,z,m,p):
 # Independent exact panel state in absolute coordinates (not compensated offsets).
 if z==0:return mp.mpf(0),mp.mpf(0)
 if x0==x1:p=1
 h=z/p; a=-mp.expm1(-h);b=1-a/h;c=mp.mpf('.5')-b/h;r=m;avg=mp.mpf(0);q0=mp.tanh(x0)
 for j in range(p):
  q1=mp.tanh(x0+(x1-x0)*(j+1)/p)
  avg+=((1-b)*r+(b-c)*q0+c*q1)/p
  r=(1-a)*r+(a-b)*q0+b*q1;q0=q1
 return r-m,avg-m
def values(x0,x1,D,I,m,scale):
 dx=x1-x0;u=-(dx*m+x1*D);w=-dx*(m+I);q=-x1*D+dx*I
 return [m+D,D,m+I,I,u*scale,w*scale,q*scale,(mp.log(mp.cosh(x0))-mp.log(mp.cosh(x1)))*scale,entropy(m+D)-entropy(m)-q]
def fixtures():
 rng=random.Random(31073);rows=[]
 for i in range(160):
  x0=rng.uniform(-8,8);x1=rng.uniform(-8,8);z=10**rng.uniform(-20,4);m=rng.uniform(-1,1);n=rng.randint(1,1024);kT=10**rng.uniform(-25,25);p=rng.choice([1,2,4,16,64,128,512,1024])
  if i%11==0:x1=x0
  if i%13==0:x1=-x0
  if i%17==0:z=0.
  if i%19==0:m=rng.choice([-1.,1.])
  if i%23==0:m=math.tanh(x0)
  if i%29==0:x0=x1=0.
  row=[x0,x1,z,m,n,kT,p];a,b,zz,mm,nn,kt,pp=map(mp.mpf,row);scale=nn*kt
  D,I=continuous(a,b,zz,mm)
  d,j=panel(a,b,zz,mm,int(p))
  rows.append((row,values(a,b,D,I,mm,scale),values(a,b,d,j,mm,scale)))
 return rows
if __name__=='__main__':
 p=pathlib.Path(__file__).with_name('paramagnet-finite-field-ramp-fixtures.txt')
 with p.open('w') as fp:
  for row,c,d in fixtures():fp.write(' '.join(repr(float(x)) for x in row+c+d)+'\n')
 a,b,c,m,q0,q1,x0,x1,D,I=symbols('a b c m q0 q1 x0 x1 D I')
 assert simplify((1-a)+(a-b)+b-1)==0
 assert simplify((1-b)+(b-c)+c-1)==0
 assert simplify(-(x1-x0)*m-x1*D-(-(x1-x0)*(m+I))-(-x1*D+(x1-x0)*I))==0
 print('160 independent continuous quadrature and 160 panel references; 3 SymPy identities')
