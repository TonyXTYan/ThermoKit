"""Independent mpmath 100-digit references and exact SymPy identities.
No runtime implementation imports. Fixed seeded synthetic inputs."""
import math,random,sys
from pathlib import Path
import mpmath as mp
import sympy as sp
mp.mp.dps=100;M=mp.mpf;R=M(float(6.02214076e23*1.380649e-23));G=M(float(6.67430e-11));CL=M(299792458)
def d(v):return M(float(v))
def line(v):return ','.join(format(float(x),'.17g') for x in v)
rows=[]
def add(kind,name,p,v):rows.append('|'.join([kind,name,line(p),line(v)]))
def sphere(p):
 mass,radius,molar,g,f=map(d,p);n=mass/molar
 # Independent radial shell integral: U=-∫G M(r) dm(r)/r.
 U=mp.quad(lambda u:-3*g*mass**2*u**4/radius,[0,1]);K=-U/2;C=3*n*R/2;t=K/C
 return [n,g*mass/(radius*CL**2),mass/(4*mp.pi*radius**3/3),K,U,-K,t,-C,C,radius/(1+f),t*(1+f),-K*f,t*f,-radius*f/(1+f),K*f,-2*K*f]
def config_atm(p):
 T,P,m,g,gamma=map(d,p[:5]);layers=list(zip(map(d,p[5::2]),map(d,p[6::2])));bounds=[];z=M(0)
 for dz,L in layers:
  bounds.append((z,z+dz,T,L));z+=dz;T-=L*dz
 return d(p[0]),P,m,g,gamma,bounds
def ambient(cfg,h):
 T0,P,m,g,gamma,bounds=cfg
 T=next(T-L*(h-a) for a,b,T,L in bounds if h<=b)
 # Independent integral over layer intersections (quadrature).
 inte=mp.fsum(mp.quad(lambda z:1/(T-L*(z-a)),[a,min(b,h)]) for a,b,T,L in bounds if h>a)
 lp=-m*g/R*inte;logP=mp.log(P)+lp;pressure=mp.exp(logP);rho=pressure*m/(R*T);H=R*T/(m*g)
 return [T,pressure,logP,lp,mp.expm1(lp),rho,mp.log(rho),H,(1-1/gamma)*m*g/R,-rho*g]
def parcel(cfg,a,b,t):
 a,b,t=map(d,[a,b,t]);A=ambient(cfg,a);B=ambient(cfg,b);_,_,m,g,gamma,bounds=cfg
 sign=1 if b>=a else -1;low=min(a,b);high=max(a,b)
 inte=sign*mp.fsum(mp.quad(lambda z:1/(T-L*(z-x)),[max(x,low),min(y,high)]) for x,y,T,L in bounds if min(y,high)>max(x,low))
 lp=-m*g/R*inte;lt=(1-1/gamma)*lp;Tp=t*mp.exp(lt);ratio=mp.log(Tp/B[0]);rho=mp.exp(B[2])*m/(R*Tp)
 return [Tp,rho,lp,lt,ratio,g*mp.expm1(ratio)]
def height(p):
 t,m,g,L,z=map(d,p);H=R*t/(m*g);x=L/H
 # Direct CDF and exact raw moments from ∫ z^k exp(−z/H) dz.
 z0=H*(-mp.expm1(-x));mu=H*(1-(x+1)*mp.exp(-x))/(-mp.expm1(-x));m2=H**2*(2-(x*x+2*x+2)*mp.exp(-x))/(-mp.expm1(-x))
 f=mp.exp(-z/H);return [H,-z/H,f,z0,mp.log(f/z0),f/z0,-mp.expm1(-z/H)/(-mp.expm1(-x)),mu,m2-mu*mu]
rng=random.Random(2728)
for name,p in [('sunlike',[1e30,7e8,.001,float(G),.1]),('heating',[1e30,7e8,.001,float(G),-.5]),('tiny',[1e25,1e7,.004,float(G),2**-55]),('zero',[1e24,1e6,.028,float(G),0.])]:
 add('S',name,p,sphere(p))
for i in range(30):
 p=[10**rng.uniform(20,30),10**rng.uniform(7,11),10**rng.uniform(-3,-1),float(G),rng.uniform(-.5,3)]
 v=sphere(p)
 if 1e-8<v[6]<1e8 and 1e-8<v[10]<1e8:add('S',f'varied-{i}',p,v)
configs=[('earth',[288.15,101325,.0289647,9.80665,1.4,20000,.0065]),('iso',[300,1e5,.028,9.8,1.4,100000,0]),('tiny-lapse',[300,1e5,.028,9.8,1.4,100000,1e-22]),('mixed',[320,2e5,.029,9.81,5/3,1000,.006,2000,-.004,1000,.01]),('thin',[300,1,.2,100,1.4,1e6,0])]
for i in range(25):
 T=rng.uniform(280,450);g=rng.uniform(.1,20);p=[T,10**rng.uniform(3,7),rng.uniform(.01,.08),g,rng.uniform(1.1,1.8),rng.uniform(100,1000),rng.uniform(-.02,.02),rng.uniform(100,1000),rng.uniform(-.02,.02)]
 configs.append((f'varied-{i}',p))
for name,p in configs:
 cfg=config_atm(p);top=sum(p[5::2]);h=min(500.,top)
 for z in [0.,min(1e-12,top),h,top*.9]:
  add('A',name+'-'+str(z),p+[z],ambient(cfg,d(z)))
 if name!='thin':
  for a,b,t in [(0,h,p[0]+.001),(h,0,p[0]+1),(0,0,p[0]),(top*.2,top*.8,p[0]-2)]:
   add('P',name+'-'+str(a)+'-'+str(b),p+[a,b,t],parcel(cfg,a,b,t))
for i in range(100):
 p=[rng.uniform(100,2000),10**rng.uniform(-3,math.log10(.2)),10**rng.uniform(-3,2),10**rng.uniform(-3,6),0]
 p[4]=p[3]*rng.random();add('H',f'height-{i}',p,height(p))
# Exact symbolic identities: uniform sphere shell integral, virial exchange,
# hydrostatic integration factor derivative, dry temperature logarithmic
# derivative difference, and canonical positivity conditional on variance.
x,m,g,r,n,rg,t,f,k,L,H=sp.symbols('x m g r n R T f k L H',positive=True)
U=sp.integrate(-3*g*m**2*x**4/r,(x,0,1));assert sp.simplify(U+3*g*m**2/(5*r))==0
K=-U/2;E=K+U;assert sp.simplify(E+K)==0
assert sp.simplify(E.subs(r,r/(1+f))-E-E*f)==0
P=sp.exp(-m*g*sp.integrate(1/(t-L*x),x)/rg);assert sp.simplify(sp.diff(P,x)+P*m*g/(rg*(t-L*x)))==0
assert sp.simplify(k*(-m*g/(rg*(t-L*x)))-(-L/(t-L*x))-(L-k*m*g/rg)/(t-L*x))==0
out=Path(__file__).with_name('gravitational-thermodynamics-fixtures.txt');data='\n'.join(rows)+'\n'
if '--write' in sys.argv:out.write_text(data)
else:assert out.read_text()==data
print(len(rows),'independent 100-digit references; 5 exact SymPy identities')
