"""Independent exact-stored-input high precision tensor solve."""
import math, random, pathlib, mpmath as mp
from sympy import symbols, simplify
mp.mp.dps=120
def reference(row):
 y,nu,t0,t1=map(mp.mpf,row[:4]); laws=[list(map(mp.mpf,row[4+3*i:7+3*i])) for i in range(3)]; flags=row[13:16]; imposed=list(map(mp.mpf,row[16:19]))
 logs=[(t1-t0)*(a+b*((t0+t1)/2-r)) for a,b,r in laws]; thermal=[mp.expm1(x) for x in logs]
 G=y/(2*(1+nu));K=y/(3*(1-2*nu));l=K-2*G/3;C=mp.matrix([[l+(2*G if i==j else 0) for j in range(3)] for i in range(3)])
 locked=[i for i in range(3) if flags[i]];free=[i for i in range(3) if not flags[i]];mech=[mp.mpf(0)]*3
 for i in locked:mech[i]=imposed[i]-thermal[i]
 if free:
  A=mp.matrix([[C[i,j] for j in free] for i in free]); b=mp.matrix([-sum(C[i,j]*mech[j] for j in locked) for i in free]);z=mp.lu_solve(A,b)
  for i,x in zip(free,z):mech[i]=x
 tot=[(imposed[i] if flags[i] else thermal[i]+mech[i]) for i in range(3)]
 if max(map(abs,thermal))>mp.mpf('.01') or max(map(abs,tot))>mp.mpf('.01') or max(map(abs,mech))>mp.mpf('.02'):return None
 st=C*mp.matrix(mech)
 for i in free:st[i]=0
 tr=sum(mech);u=sum(mech[i]*st[i] for i in range(3))/2;dv=G*sum((x-tr/3)**2 for x in mech);vol=K*tr*tr/2
 return logs+thermal+mech+tot+list(st)+[tr,sum(tot),sum(st)/3,dv,vol,u]
def fixtures():
 rng=random.Random(22071); rows=[]
 while len(rows)<500:
  k=len(rows);y=10**rng.uniform(3,13);nu=rng.uniform(-.79,.489);t0=rng.uniform(280,330);t1=t0+rng.uniform(-40,40)
  if k%17==0:t1=t0
  laws=[]
  for j in range(3):
   if k%13==0:alpha=(1 if j%2==0 else -1)*1e-21;slope=0.;ref=293.15
   else:alpha=rng.choice([-1,1])*10**rng.uniform(-27,-4);slope=rng.choice([-1,1])*10**rng.uniform(-29,-7);ref=rng.uniform(280,330)
   laws.extend([alpha,slope,ref])
  if k%9==0: laws=laws[:3]*3
  flags=[(k>>j)&1 for j in range(3)];imp=[rng.uniform(-.003,.003) if flags[j] else 0. for j in range(3)]
  if k%4==0:imp=[0.]*3
  if k%11==0:
   for j in range(3):
    a,b,r=laws[3*j:3*j+3];imp[j]=math.expm1((t1-t0)*(a+b*((t0+t1)/2-r))) if flags[j] else 0.
  row=[y,nu,t0,t1]+laws+flags+imp
  ref=reference(row)
  if ref is not None:rows.append((row,ref))
 return rows
if __name__=='__main__':
 p=pathlib.Path(__file__).with_name('mixed-thermoelastic-constraints-fixtures.txt')
 with p.open('w') as f:
  for row,ref in fixtures():f.write(' '.join(repr(float(x)) for x in row+ref)+'\n')
 nu,S,f,E=symbols('nu S f E');G=E/(2*(1+nu));K=E/(3*(1-2*nu));lam=K-2*G/3;ef=-nu*S/(1+(f-2)*nu)
 assert simplify(2*G*ef+lam*(S+f*ef))==0
 assert simplify(S+f*ef-S*(1-2*nu)/(1+(f-2)*nu))==0
 a,b,c=symbols('a b c');m=(a+b+c)/3
 assert simplify(sum((x-m)**2 for x in [a,b,c])-((a-b)**2+(a-c)**2+(b-c)**2)/3)==0
 assert simplify(G*(a*a+b*b+c*c)+lam*(a+b+c)**2/2-(G*sum((x-m)**2 for x in [a,b,c])+K*(a+b+c)**2/2))==0
 print('500 independent high-precision tensor solutions, 4 exact SymPy identities')
