"""100+ digit independent finite grand-canonical and photon cavity references."""
import math,random,sys
from pathlib import Path
import mpmath as mp
import sympy as sp
mp.mp.dps=360;M=mp.mpf
def stored(x):return M(float(x))
stats=['bose','fermi','classical']
def inputs(p):
 kt,c,*flat=map(stored,p);levels=list(zip(flat[::2],flat[1::2]));e0=min(e for e,g in levels)
 return kt,c,levels,e0
def mode(stat,x):
 z=mp.exp(-x)
 if stat==0:n=1/mp.expm1(x);v=z/(-mp.expm1(-x))**2;l=-mp.log(-mp.expm1(-x));s=x*n+l;hole=M(0)
 elif stat==1:
  n=z/(1+z);hole=1/(1+z);v=n*hole;l=mp.log1p(z);s=mp.log1p(mp.exp(-abs(x)))+abs(x)/(1+mp.exp(abs(x)))
 else:n=z;v=n;l=n;s=n*(1+x);hole=M(0)
 return n,v,l,s,hole
def calc(stat,p,coordinate=None):
 kt,c,levels,e0=inputs(p)
 if coordinate is not None:c=coordinate
 mu=-mp.exp(c) if stat==0 else c
 modes=[]
 for e,g in levels:
  x=(e-e0)/kt-mu;m=mode(stat,x);modes.append((e,g,x,*m))
 N=mp.fsum(g*n for e,g,x,n,v,l,s,h in modes);V=mp.fsum(g*v for e,g,x,n,v,l,s,h in modes)
 H=mp.fsum(g*h for e,g,x,n,v,l,s,h in modes);U=mp.fsum(g*n*e for e,g,x,n,v,l,s,h in modes);Ur=mp.fsum(g*n*(e-e0)for e,g,x,n,v,l,s,h in modes);EV=mp.fsum(g*v*e*e for e,g,x,n,v,l,s,h in modes);ERV=mp.fsum(g*v*(e-e0)**2 for e,g,x,n,v,l,s,h in modes);cov=mp.fsum(g*v*(e-e0)for e,g,x,n,v,l,s,h in modes)
 center=mp.fsum(g*v*(e-e0)/kt for e,g,x,n,v,l,s,h in modes)/V
 C=mp.fsum(g*v*((e-e0)/kt-center)**2 for e,g,x,n,v,l,s,h in modes)
 S=mp.fsum(g*s for e,g,x,n,v,l,s,h in modes);L=mp.fsum(g*l for e,g,x,n,v,l,s,h in modes)
 frac=mp.fsum(g*n for e,g,x,n,v,l,s,h in modes if e==e0)/N
 return [N,mp.log(N),H,mp.log(H) if H>0 else M(0),V,mp.log(V),V/kt,Ur,U,EV,ERV,cov,C,S,L,-L*kt,frac,mu]
def root(stat,p):
 kt,target,levels,e0=inputs(p);capacity=sum(g for e,g in levels)
 if stat==2:return mp.log(target/mp.fsum(g*mp.exp(-(e-e0)/kt) for e,g in levels))
 holes=stat==1 and target>capacity/2;wanted=capacity-target if holes else target
 def metric(c):
  mu=-mp.exp(c) if stat==0 else c
  return mp.fsum(g*mode(stat,(e-e0)/kt-mu)[4 if holes else 0] for e,g in levels)
 lo,hi=(M(-40),mp.log(1e6)) if stat==0 else (M(-1e6),M(1e6))
 for _ in range(220):
  mid=(lo+hi)/2;r=metric(mid)-wanted
  if r==0:return mid
  if (r<0) != (stat==0 or holes):lo=mid
  else:hi=mid
 return (lo+hi)/2
K=M('1.380649e-23');H=M('6.62607015e-34');C0=M(299792458)
# Independent continuum Bose integral.
I3=mp.quad(lambda x:x**3/mp.expm1(x),[0,1,10,mp.inf]);I2=mp.quad(lambda x:x*x/mp.expm1(x),[0,1,10,mp.inf])
assert abs(I3-mp.pi**4/15)<M('1e-340');assert abs(I2-2*mp.zeta(3))<M('1e-340')
def photon(T,V):
 T,V=map(stored,[T,V]);den=8*mp.pi*(K*T/(H*C0))**3;nd=den*I2;u=den*K*T*I3;U=u*V;N=nd*V
 return [u,u/3,U,nd,N,4*U/(3*T),-U/3,U/(3*K*T),4*U/T,C0*u/4,K*T*T*(4*U/T),N*mp.zeta(2)/mp.zeta(3)]
rows=[]
def out(v):return ','.join(format(float(x),'.17g') for x in v)
def add(kind,name,p,v):rows.append('|'.join([kind,name,out(p),out(v)]))
for stat in range(3):
 for name,p in [('single',[1,math.log(math.log(3)) if stat==0 else (-math.log(2) if stat==2 else 0),0,4]),('ordinary',[.7,-1 if stat!=0 else -2,-2,2,-.1,3,4,1]),('dilute',[1,math.log(20) if stat==0 else -20,0,1,1,4]),('shift',[.01,-10 if stat==0 else 10,1e16,2,1e16+2,1]),('cold-tail',[1,math.log(750) if stat==0 else -750,0,1000000]),('equal',[1,.1,2,3,2,4])]:
  add('F',stats[stat]+'-'+name,[stat]+p,calc(stat,p))
 for name,p in [('single-half',[1,2,0,4]),('multi',[.7,2.2,-2,2,-.1,3,4,1]),('small',[1,1e-100,0,3,10,1]),('near-capacity',[1,math.nextafter(4,0),0,4]),('large',[1,1e6,1e16,2,1e16+2,1])]:
  if stat==1 and p[1]>=sum(p[3::2]):continue
  c=root(stat,p);add('R',stats[stat]+'-'+name,[stat]+p,[c]+calc(stat,p,c))
rng=random.Random(4142)
for i in range(60):
 stat=i%3;kt=10**rng.uniform(-2,2);e0=rng.uniform(-10,10)*kt;levels=[]
 for j in range(4):levels.extend([e0+j*rng.uniform(.1,3)*kt,rng.randint(1,20)])
 c=rng.uniform(-5,4) if stat!=0 else rng.uniform(-12,3)
 p=[kt,c]+levels;add('F',f'varied-{i}',[stat]+p,calc(stat,p))
for T,V in [(2.725,1),(300,1),(5800,.1),(1e-3,1e-18),(1e8,1e18),(300,1e-18)]:
 add('P',f'photon-{T}-{V}',[T,V],photon(T,V))
for T,V,F in [(300,1,8),(5800,.1,.0125),(2.725,1,1.0000000000000002)]:
 t,v,f=map(stored,[T,V,F]);finalT=t*(v/f)**(M(1)/3);U=photon(T,V)[2]
 add('A',f'adiabatic-{T}-{F}',[T,V,F],[finalT,U*(1-(v/f)**(M(1)/3))])
# Exact symbolic derivative and fluctuation identities.
z,x,n,v,a,b,w1,w2,T,V0,V1=sp.symbols('z x n v a b w1 w2 T V0 V1',positive=True)
assert sp.simplify(z*sp.diff(-sp.log(1-z),z)-z/(1-z))==0
assert sp.simplify(z*sp.diff(sp.log(1+z),z)-z/(1+z))==0
assert sp.simplify(z*sp.diff(z/(1-z),z)-z/(1-z)**2)==0
assert sp.simplify(z*sp.diff(z/(1+z),z)-z/(1+z)**2)==0
center=(w1*a+w2*b)/(w1+w2);assert sp.simplify(w1*(a-center)**2+w2*(b-center)**2-w1*w2*(a-b)**2/(w1+w2))==0
assert sp.simplify(T**3*(V0/V1)*V1-T**3*V0)==0
assert sp.simplify(sp.diff(a*V0*T**4,T)-4*a*V0*T**3)==0
path=Path(__file__).with_name('quantum-photon-fixtures.txt');data='\n'.join(rows)+'\n'
if '--write' in sys.argv:path.write_text(data)
else:assert path.read_text()==data
print(len(rows),'independent finite and photon cases, 7 exact SymPy identities, 2 Planck integrals')
