"""Independent symbolic natural derivatives and high precision coexistence checks."""
import math,random,pathlib,subprocess,mpmath as mp,sympy as sp
mp.mp.dps=100
Z=mp.mpf(8)/3
t,V,N,C,S=sp.symbols('t V N C S', positive=True)
z=sp.Rational(8,3);v=V/N
entropy=C*sp.log(t)+sp.log((3*v-1)/2)
F=N*(z*C*t-3/v-z*t*entropy)
T=sp.exp((S/N-sp.log((3*v-1)/2))/C)
U=N*(z*C*T-3/v)
def compile(p,coords):
 return sp.lambdify(coords+[C],[p,*[sp.diff(p,x) for x in coords],*list(sp.hessian(p,coords))],'mpmath')
ff=compile(F,[t,V,N]);uu=compile(U,[S,V,N])
def transformed(vals,V):
 p=vals[0];grad=vals[1:4];h=mp.matrix(3,3)
 for i in range(3):
  for j in range(3):h[i,j]=vals[4+i*3+j]
 # Natural Legendre transform V -> P=-dpotential/dV, independent
 # Schur complement of directly differentiated primary potential.
 out=[p-grad[1]*V,grad[0],V,grad[2]]
 if h[1,1]==0:return out+[None]*9
 for i in range(3):
  for j in range(3):
   if i==1 and j==1: x=-1/h[1,1]
   elif i==1 or j==1:x=-h[1,j if i==1 else i]/h[1,1]
   else:x=h[i,j]-h[i,1]*h[1,j]/h[1,1]
   out.append(x)
 return out
def state(row):
 tt,vv,nn,cc=map(mp.mpf,row);vvv=nn*vv;ss=nn*(cc*mp.log(tt)+mp.log((3*vv-1)/2))
 f=ff(tt,vvv,nn,cc);u=uu(ss,vvv,nn,cc);g=transformed(f,vvv);h=transformed(u,vvv)
 p=-f[2];pt=-f[5];pv=-nn*f[8];sv=pt/Z;mu=f[3]
 # Hessian positions 4+3*i+j; G_TT=4, G_TP=5, G_PP=8
 if abs(pv)<mp.mpf('1e-90'):pv=mp.mpf(0)
 response=[None]*6
 if pv<0:
  cp=-tt*g[4]/(Z*nn);response=[cp,-g[8]/vvv,g[5]/vvv,-h[8]/vvv,g[5]/nn,g[8]/nn]
 return [p,pt,pv,sv,ss/nn,mu]+u+f+h+g+response
def states():
 rng=random.Random(32078);rows=[]
 for i in range(240):
  tt=rng.uniform(.8,5);vv=math.exp(rng.uniform(math.log(.34),math.log(20)));nn=10**rng.uniform(-3,6);cc=rng.uniform(.5,10)
  if i%11==0:tt=1.;vv=math.nextafter(1.,1.1 if i%2 else .9)
  if i%13==0:tt=1.;vv=1.
  if i%17==0:
   vv=rng.uniform(.7,1.7);tt=(3*vv-1)**2/(4*vv**3);tt=math.nextafter(tt,2. if i%2 else .5)
  if i%19==0:
   tt=1.;vv=3/(float(Z)*cc)
   if not .34<=vv<=20:vv=1.
  if .8<=tt<=5 and .34<=vv<=20:rows.append([tt,vv,nn,cc])
 return rows
def coex(row):
 tt,ll,rr,pp=map(mp.mpf,row);p=lambda v:8*tt/(3*v-1)-3/v**2
 l,r,s=mp.findroot(lambda l,r,s:(p(l)-s,p(r)-s,Z*tt*mp.log((3*r-1)/(3*l-1))-3*(1/l-1/r)-s*(r-l)),(ll,rr,pp),tol=mp.mpf('1e-85'),maxsteps=150)
 assert l<1<r
 ds=mp.log((3*r-1)/(3*l-1));return [l,r,s,ds,Z*tt*ds,Z*ds/(r-l)]
def fmt(x):return 'nan' if x is None else repr(float(x))
if __name__=='__main__':
 out=pathlib.Path(__file__).with_name('vdw-thermodynamic-response-fixtures.txt');rows=states()
 with out.open('w') as f:
  for row in rows:f.write('S '+' '.join(map(fmt,row+state(row)))+'\n')
  seeds=subprocess.check_output(['node','--input-type=module','-e',"import {coexistence} from './js/phases.js';let ts=Array.from({length:60},(_,i)=>.8+.199*i/59).concat([.9999,.99999,.999999,.9999999,.999999999,.999999999999]);for(let t of ts){const s=coexistence(t);console.log(t,s.liquid,s.vapour,s.p)}"],cwd=pathlib.Path(__file__).resolve().parent.parent,text=True)
  for line in seeds.splitlines():
   row=list(map(float,line.split()));f.write('C '+' '.join(map(fmt,row+coex(row)))+'\n')
 assert sp.simplify(sp.diff(F,V)+8*t/(3*V/N-1)-3/(V/N)**2)==0
 assert sp.simplify(sp.diff(F,t)+z*N*entropy)==0
 assert sp.simplify(sp.diff(F,t,V)-sp.diff(F,V,t))==0
 assert sp.simplify(sp.diff(U,S)-z*T)==0
 print(len(rows),'100-digit state derivatives, 66 full coexistence solves, 4 SymPy identities')
