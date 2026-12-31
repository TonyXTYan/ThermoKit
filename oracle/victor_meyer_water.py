"""Independent 100-digit IAPWS-1992 ancillary and synthetic displacement.
Official SR1-86(1992) Eq.1–3, Table1:
https://iapws.org/public/documents/6dGkr/Supp-sat.pdf
Constants are transcribed numerical facts; references use the stored
temperature endpoints and exact decimal coefficients/exponents."""
from pathlib import Path
import math,random,sys
import mpmath as mp
import sympy as sp
mp.mp.dps=100;M=mp.mpf;R=M(float(6.02214076e23*1.380649e-23))
Tc=M(float(647.096));Tt=M(float(273.16));pc=M(22064000);rhoc=M(322)
A=list(map(M,['-7.85951783','1.84408259','-11.7866497','22.6807411','-15.9618719','1.80122502']));AP=[M(1),M('1.5'),M(3),M('3.5'),M(4),M('7.5')]
B=list(map(M,['1.99274064','1.09965342','-.510839303','-1.75493479','-45.5170352','-6.74694450e5']));BP=[M(i)/3 for i in [1,2,5,16,43,110]]
C=list(map(M,['-2.03150240','-2.68302940','-5.38626492','-17.2991605','-44.7586581','-63.9201063']));CP=[M(i)/6 for i in [2,4,8,18,37,71]]
def d(x):return M(float(x))
def satp(T):
 tau=1-T/Tc
 return pc*mp.exp(Tc/T*mp.fsum(a*tau**k for a,k in zip(A,AP)))
def water(T):
 T=d(T)
 tau=(Tc-T)/Tc;p=satp(T);dp=-pc*A[0]/Tc if T==Tc else mp.diff(satp,T,direction=-1)
 ld=rhoc*(1+mp.fsum(b*tau**k for b,k in zip(B,BP)));vd=rhoc*mp.exp(mp.fsum(c*tau**k for c,k in zip(C,CP)));dv=1/vd-1/ld
 return [tau,p,mp.log(p/pc),pc-p,dp,dp/p,ld,vd,1/ld,1/vd,dv,dp*dv,T*dp*dv]
def water_internal(T):
 return satp(T)
def pressure(p,water_offset=M(0)):
 wet,T,ambient,h,rho,g=p[:6];head=rho*g*h;P=ambient+head;water=water_internal(T)+water_offset if wet else M(0)
 return [head,P,water,P-water,mp.diff(satp,T) if wet else M(0)]
def forward(raw):
 p=list(map(d,raw));wet,T,ambient,h,rho,g,m,H,Hp,fv,fc,Mol=p
 head,P,w,dry,der=pressure(p);n=m/Mol;vap=n*fv;rec=vap*fc;V=rec*R*T/dry
 return [head,P,w,dry,der,n,vap,rec,n-vap,vap-rec,vap*R*H/Hp,V,V*w/(R*T),Mol/(fv*fc) if fv*fc else M(0),Mol if fv*fc else M(0)]
def infer_func(v):
 wet,m,V,T,ambient,h,rho,g,fv,fc,offset=v
 P=ambient+rho*g*h-(satp(T)+offset if wet else 0)
 return m*fv*fc*R*T/(V*P)
def unc(raw):
 p=list(map(d,raw));wet,T,ambient,h,rho,g,m,Hot,Hp,fv,fc,V=p[:12];sig=p[12:]
 vals=[wet,m,V,T,ambient,h,rho,g,fv,fc,M(0)];mass=infer_func(vals);_,_,_,dry,der=pressure([wet,T,ambient,h,rho,g])
 grad=[(mp.diff(lambda x:infer_func(vals[:i]+[x]+vals[i+1:]),vals[i])/mass) for i in range(1,11)]
 terms=[a*b for a,b in zip(grad,sig)];relative=mp.sqrt(mp.fsum(x*x for x in terms));pU=mp.sqrt(sig[3]**2+(rho*g*sig[4])**2+(g*h*sig[5])**2+(rho*h*sig[6])**2+(der*sig[2])**2+sig[9]**2)
 return [mass,mass/(fv*fc),dry*V/(R*T),relative,mass*relative,pU]+grad+terms
rows=[]
def out(v):return ','.join(format(float(x),'.17g') for x in v)
def add(k,n,p,v):rows.append('|'.join([k,n,out(p),out(v)]))
for name,T in [('triple',273.16),('boil',373.1243),('critical',647.096),('near-critical',math.nextafter(647.096,-math.inf)),('near-triple',math.nextafter(273.16,math.inf)),('room',298.15)]:
 add('S',name,[T],water(T))
rng=random.Random(2538)
for i in range(100):
 T=rng.uniform(273.16,647.096);add('S',f'water-{i}',[T],water(T))
for i,P in enumerate([700,1000,3169,101325,1e6,1e7,22063999,math.nextafter(22064000,0)]):
 target=d(P);lo=Tt;hi=Tc
 for _ in range(180):
  m=(lo+hi)/2
  if satp(m)<target:lo=m
  else:hi=m
 T=(lo+hi)/2;add('I',f'inverse-{i}',[P],[T])
defaults=[1,298.15,101325,0,997,9.80665,.0001,400,101325,1,1,.046]
for name,p in [('default',defaults),('dry',[0,300,98000,.1,1000,9.81,.001,500,100000,.9,.8,.04]),('wet-positive-head',[1,330,90000,.2,997,9.81,.0001,450,100000,.95,.9,.028]),('wet-negative-head',[1,310,101325,-.2,997,9.81,.0002,400,100000,.2,.4,.05]),('none',[0,300,101325,0,997,9.81,.0001,400,101325,0,1,.04]),('tiny',[1,290,100000,0,997,9.81,1e-9,400,100000,1e-12,1e-12,.5])]:
 add('F',name,p,forward(p))
for i in range(60):
 wet=i%2;T=rng.uniform(280,340);ambient=rng.uniform(80000,180000);h=rng.uniform(-.3,.3);p=[wet,T,ambient,h,rng.uniform(900,1100),rng.uniform(8,12),10**rng.uniform(-8,-2),rng.uniform(350,500),rng.uniform(90000,150000),rng.uniform(.1,1),rng.uniform(.1,1),rng.uniform(.01,.2)]
 vals=forward(p);add('F',f'varied-{i}',p,vals)
 if i<24:
  V=float(vals[11]);sig=[p[6]*.01,V*.01,.1,10,.001,1,.01,.001,.002,2 if wet else 0];q=p[:11]+[V]+sig;add('U',f'unc-{i}',q,unc(q))
# Official table anchors are rounded as published, not exact empirical values.
for T,P,dp,ld,vd in [(273.16,611.657,44.436693,999.789,.00485426),(373.1243,101325,3616,958.365,.597586),(647.096,22064000,268000,322,322)]:
 v=water(T)
 for a,b,tol in [(v[1],P,2e-6),(v[4],dp,2e-4),(v[6],ld,2e-6),(v[7],vd,2e-6)]:assert abs(a-b)<=tol*abs(b)
# Exact gas law model and derivative identities; ancillary log transformation.
m,f,c,Rg,T,V,P,h,rho,g,w,wp=sp.symbols('m f c R T V P h rho g w wp',positive=True)
D=P+rho*g*h-w;N=D*V/(Rg*T);mass=m*f*c/N
assert sp.simplify(m*f*c/(D*(m*f*c*Rg*T/(mass*D))/(Rg*T))-mass)==0
assert sp.simplify(sp.diff(mass,P)/mass+1/D)==0
assert sp.simplify(sp.diff(mass,h)/mass+rho*g/D)==0
assert sp.simplify(sp.diff(mass,w)/mass-1/D)==0
assert sp.simplify(sp.diff(mass,T)/mass+sp.diff(mass,w)*wp/mass-(1/T+wp/D))==0
assert sp.simplify(sp.diff(mass,f)/mass-1/f)==0
F=sp.Function('F');tc=sp.symbols('tc',positive=True);tau=1-T/tc;glog=tc/T*F(tau)
assert sp.simplify(sp.diff(glog,T)+tc*F(tau)/T**2+sp.Subs(sp.diff(F(sp.Symbol('x')),sp.Symbol('x')),sp.Symbol('x'),tau)/T)==0
path=Path(__file__).with_name('victor-meyer-water-fixtures.txt');data='\n'.join(rows)+'\n'
if '--write' in sys.argv:path.write_text(data)
else:assert path.read_text()==data
print(len(rows),'independent 100-digit cases; 7 SymPy identities; 3 official IAPWS anchor rows')
try:
 from CoolProp.CoolProp import PropsSI
except ImportError:
 print('CoolProp runtime unavailable locally; existing saved table comparison is tested separately.')
else:
 maxerr=[0.,0.,0.]
 for T in [280.,298.15,373.1243,500.,600.,640.]:
  v=water(T);actual=[PropsSI('P','T',T,'Q',0,'Water'),PropsSI('D','T',T,'Q',0,'Water'),PropsSI('D','T',T,'Q',1,'Water')]
  maxerr=[max(a,abs(float(b)/c-1)) for a,b,c in zip(maxerr,[v[1],v[6],v[7]],actual)]
 assert maxerr[0]<.001 and maxerr[1]<.01 and maxerr[2]<.01
 print('Independent runtime CoolProp reference max relative errors',maxerr)
