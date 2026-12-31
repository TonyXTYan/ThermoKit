"""Independent high-precision geometry/isothermal and frozen-panel two-bath reference.
Continuous ODE comparator: SciPy DOP853 with separate RHS, no production calls.
"""
from pathlib import Path
import math,random
import mpmath as mp
import sympy as sp
from scipy.integrate import solve_ivp
mp.mp.dps=75;M=mp.mpf;R=M(float(6.02214076e23*1.380649e-23))
DEFAULT=[.04,.0395,.003,.001,.001,.0015,.02,.006,.0015,.02,.002,.0005,90,330,300,.001]
def cfg(**kw):
 a=DEFAULT[:]
 for k,v in kw.items():a[{'rc':0,'rd':1,'th':2,'hc':3,'cc':4,'dc':5,'dr':6,'rp':7,'pc':8,'pr':9,'cl':10,'duct':11,'lead':12,'hot':13,'cold':14,'n':15}[k]]=v
 return a
def stored(v):return [M(float(x)) for x in v]
def row(v):return ','.join(format(float(x),'.17g') for x in v)
def geom(c,theta,lib=mp):
 rc,rd,th,hc,cc,dc,dr,rp,pc,pr,cl,duct,lead,*_=c
 def slider(t,r,l):
  co=lib.cos(t);si=lib.sin(t);pr=lib.sqrt(l*l-(r*si)**2)
  return (l+r-r*co-pr)/(2*r),si*(1+r*co/pr)/2
 power,dp=slider(theta,pc,pr);disp,dd=slider(theta+lead*lib.pi/180,dc,dr)
 A=lib.pi*rc*rc*1000;AP=lib.pi*rp*rp*1000;ann=lib.pi*(rc*rc-rd*rd)*th*1000
 hg=hc+2*dc*disp;cg=cc+2*dc*(1-disp);pg=cl+2*pc*power
 vh=A*hg;ccv=A*cg;vp=AP*pg;vc=ccv+vp+ann+duct;V=vh+vc;dh=2*dc*A*dd;dV=2*pc*AP*dp;fh=vh/(vh+ccv)
 return [power,disp,hg,cg,pg,vh,ccv,vp,ann,duct,V,vc,dh,dV-dh,dV,fh,1-fh]
def state(c,theta):
 a=geom(c,theta);vh,vc,V,dh,dvc,dv=a[5],a[11],a[10],a[12],a[13],a[14];hot,cold,n=c[-3:]
 P=n*R/(vh/hot+vc/cold);T=P*V/(n*R);nh=P*vh/(R*hot);nc=P*vc/(R*cold)
 # derivative of normalized hot mole fraction via quotient rule.
 d=vh/hot+vc/cold;flow=n*((dh/hot)*d-(vh/hot)*(dh/hot+dvc/cold))/d**2
 return a+[P,T,nh,nc,flow,P*dv,P*dh]
def ideal(c):
 hot,cold,n=c[-3:];w=mp.quad(lambda t:state(c,t)[-2],[0,mp.pi,2*mp.pi]);qh=mp.quad(lambda t:state(c,t)[-1],[0,mp.pi,2*mp.pi])
 if c[12]==0 or abs(c[12])==180:w=qh=M(0)
 if hot==cold:w=M(0)
 return [w,qh,w-qh,1-cold/hot]
def finite(c,controls,N):
 rpm,kh,kc,leak,ins=controls;hot,cold,n=c[-3:];C=M('2.5')*n*R;period=60/rpm;h=2*mp.pi/N;dt=period/N;V0=geom(c,M(0))[10]
 panels=[];A=M(1);B=M(0)
 for i in range(N):
  g0=geom(c,i*h);g1=geom(c,(i+1)*h);gm=geom(c,(i+M('.5'))*h);L=mp.log(g1[10]/g0[10]);a=L/M('2.5');bh=kh*gm[15]*dt/C;bc=kc*gm[16]*dt/C;b=bh+bc;z=a+b;source=bh*hot+bc*cold
  if z==0:e=M(1);p1=M(1);p2=M('.5')
  else:e=mp.exp(-z);p1=-mp.expm1(-z)/z;p2=(z+mp.expm1(-z))/z**2
  A*=e;B=B*e+source*p1;panels.append((g0,g1,a,bh,bc,z,e,p1,p2,source))
 init=ins if kh==0 and kc==0 else B/(1-A);T=init;W=Qh=Qc=M(0);minT=maxT=T
 for g0,g1,a,bh,bc,z,e,p1,p2,source in panels:
  avg=T*p1+source*p2;W+=C*a*avg;Qh+=C*bh*(hot-avg);Qc+=C*bc*(cold-avg);T=T*e+source*p1;minT=min(minT,T);maxT=max(maxT,T)
 S=C*mp.log(T/init)-Qh/hot-Qc/cold
 if kh==0 and kc==0:W=Qh=Qc=S=M(0)
 leakH=leak*(hot-cold)*period;leakS=leakH*(1/cold-1/hot)
 return [init,T,minT,maxT,W,Qh,Qc,Qh+leakH,Qc-leakH,S,S+leakS,leakH]
# Symbolic checks of volume conservation, common ideal pressure, two-bath heat identity,
# and the periodic Carnot/work/entropy formula.
v,p,dh,dc,du,Vh,Vc,n,Rg,Th,Tc=sp.symbols('v p dh dc du Vh Vc n R Th Tc',nonzero=True)
assert sp.simplify((dh+(du-dh))-du)==0
P=n*Rg/(Vh/Th+Vc/Tc);assert sp.simplify(P*Vh/(Rg*Th)+P*Vc/(Rg*Tc)-n)==0
C,a,bh,bc,T0,phi1,phi2=sp.symbols('C a bh bc T0 phi1 phi2')
W=C*a*(T0*phi1+(bh*Th+bc*Tc)*phi2);Qh=C*bh*((Th-T0)*phi1+(a*Th+bc*(Th-Tc))*phi2);Qc=C*bc*((Tc-T0)*phi1+(a*Tc+bh*(Tc-Th))*phi2);dU=C*(bh*(Th-T0)+bc*(Tc-T0)-a*T0)*phi1
assert sp.simplify(dU-Qh-Qc+W)==0
H,C0=sp.symbols('H C0');S=-H/Th-C0/Tc;assert sp.simplify(H+C0-((1-Tc/Th)*H-Tc*S))==0
cases=[]
def add(k,name,p,v,ref):cases.append('|'.join([k,name,row(p),row(v),row(ref)]))
samples=[('default',cfg()),('reverse',cfg(lead=-90)),('zero',cfg(lead=0)),('half',cfg(lead=180)),('equal',cfg(hot=300,cold=300)),('variant',cfg(rc=.06,rd=.058,th=.004,hc=.002,cc=.003,dc=.002,dr=.016,rp=.01,pc=.003,pr=.024,cl=.003,duct=.002,lead=60,hot=320,cold=295,n=.003))]
for name,p in samples:
 c=stored(p)
 for ang in [0,12.5,90,180,273,360]:
  theta=M(0) if ang==360 else M(ang)*mp.pi/180;add('S',name+str(ang),p,[ang],state(c,theta))
 add('I',name,p,[128],ideal(c))
rng=random.Random(3551)
for i in range(32):
 p=cfg(rc=rng.uniform(.02,.09),rd=.015,lead=rng.uniform(-180,180),hot=rng.uniform(310,350),cold=rng.uniform(260,310),n=rng.uniform(.0002,.01))
 ang=rng.uniform(0,360);add('S',f'random-{i}',p,[ang],state(stored(p),M(float(ang))*mp.pi/180))
for name,p,c0 in [
 ('default',cfg(),[60,.1,.1,0,315]),('reverse',cfg(lead=-90),[60,.1,.1,0,315]),('equal',cfg(hot=300,cold=300),[60,.1,.1,0,300]),
 ('insulated',cfg(),[60,0,0,0,315]),('leak',cfg(),[60,.1,.1,.1,315]),('one-bath',cfg(),[60,.1,0,0,315]),
 ('other-bath',cfg(),[60,0,.1,0,315]),('slow',cfg(),[15,.4,.5,0,315]),('weak',cfg(),[600,1e-5,2e-5,0,315]),
 ('variant',samples[-1][1],[120,.2,.05,.01,310])]:
 N=256;add('F',name,p,c0+[N//2],finite(stored(p),stored(c0),N))
# Separate continuous normalized-time ODE with full instantaneous geometry.
def continuous(c,ctl):
 rpm,kh,kc,leak,ins=ctl;hot,cold,n=c[-3:];r=float(R);C=2.5*n*r;period=60/rpm
 def constants(u):
  g=geom(c,u*2*math.pi,math);V=g[10];dV=g[14]*2*math.pi;h=kh*g[15]*period;co=kc*g[16]*period
  return V,dV,h,co
 def affine(u,y):
  V,dV,h,co=constants(u);z=(h+co+n*r*dV/V)/C;return [-z*y[0],-z*y[1]+(h*hot+co*cold)/C]
 A,B=solve_ivp(affine,(0,1),[1,0],method='DOP853',rtol=1e-12,atol=1e-13).y[:,-1];initial=B/(1-A)
 def rhs(u,y):
  V,dV,h,co=constants(u);T=y[0];P=n*r*T/V;Qh=h*(hot-T);Qc=co*(cold-T);W=P*dV
  return [(Qh+Qc-W)/C,W,Qh,Qc,h*(hot-T)**2/(T*hot)+co*(cold-T)**2/(T*cold)]
 rec=solve_ivp(rhs,(0,1),[initial,0,0,0,0],method='DOP853',rtol=2e-12,atol=1e-14).y[:,-1]
 return [initial,rec[0],rec[1],rec[2],rec[3],rec[4]]
for name,p,ctl in [('continuous-default',cfg(),[60,.1,.1,0,315]),('continuous-reverse',cfg(lead=-90),[60,.1,.1,0,315]),('continuous-variant',samples[-1][1],[120,.2,.05,0,310])]:
 add('C',name,p,ctl,continuous(p,ctl))
path=Path(__file__).with_name('pancake-gamma-fixtures.txt');data='\n'.join(cases)+'\n'
if '--write' in __import__('sys').argv:path.write_text(data)
else:assert path.read_text()==data
print(len(cases),'independent reference cases (75-digit geometry/isothermal/frozen panels; SciPy continuous reference); 4 SymPy identities')
