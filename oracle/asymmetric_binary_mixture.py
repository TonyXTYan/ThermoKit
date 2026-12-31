"""Independent exact-stored 100-digit derivatives and two-equation coexistence."""
import math,random,pathlib,mpmath as mp
from scipy.optimize import brentq
from sympy import symbols,diff,simplify
mp.mp.dps=100
def state(x,c,a):
 if not x or x==1:
  return [mp.mpf(0),None if x==0 else mp.mpf(0),None if x==1 else mp.mpf(0),None,None,mp.mpf(0),mp.mpf(0 if x==0 else 1),mp.mpf(0 if x==1 else 1)]
 g=lambda z:z*mp.log(z)+(1-z)*mp.log1p(-z)+c*z*(1-z)+a*z*(1-z)*(2*z-1)
 v=g(x);gp=mp.diff(g,x);cur=mp.diff(g,x,2);ma=v+(1-x)*gp;mb=v-x*gp
 return [v,ma,mb,gp,cur,a*x*(1-x)*(2*x-1),mp.exp(ma),mp.exp(mb)]
def phase(c,a):
 cf,af=float(c),float(a)
 d3=lambda x:-1/x**2+1/(1-x)**2-12*af
 xm0=brentq(d3,1e-12,1-1e-12,xtol=1e-14)
 g=lambda z:z*mp.log(z)+(1-z)*mp.log1p(-z)+c*z*(1-z)+a*z*(1-z)*(2*z-1)
 gp=lambda x:mp.log(x/(1-x))+c*(1-2*x)+a*(-6*x*x+6*x-1)
 gpp=lambda x:1/x+1/(1-x)-2*c+6*a*(1-2*x)
 xm=mp.findroot(lambda x: -1/x**2+1/(1-x)**2-12*a,mp.mpf(xm0));mn=gpp(xm)
 if abs(mn)<=mp.mpf('1e-7')*(1+abs(c)+abs(a)):return [2,xm,mn]+[None]*5
 if mn>0:return [0,xm,mn]+[None]*5
 f=lambda x:1/x+1/(1-x)-2*cf+6*af*(1-2*x)
 l0=brentq(f,1e-12,xm0,xtol=1e-14);r0=brentq(f,xm0,1-1e-12,xtol=1e-14)
 l=mp.findroot(gpp,mp.mpf(l0));r=mp.findroot(gpp,mp.mpf(r0))
 d=lambda x:math.log(x/(1-x))+cf*(1-2*x)+af*(-6*x*x+6*x-1)
 h=lambda x:math.log1p(-x)+cf*x*x+af*x*x*(4*x-3)
 L=float(l);R=float(r);low=d(R);high=d(L)
 def branches(s):return brentq(lambda x:d(x)-s,1e-12,L,xtol=1e-14),brentq(lambda x:d(x)-s,R,1-1e-12,xtol=1e-14)
 def balance(s):
  x,y=branches(s);return h(y)-h(x)
 s0=brentq(balance,low,high,xtol=1e-14);x0,y0=branches(s0)
 x,y=mp.findroot(lambda x,y:(gp(x)-gp(y),(g(x)-x*gp(x))-(g(y)-y*gp(y))), (mp.mpf(x0),mp.mpf(y0)),tol=mp.mpf('1e-85'),maxsteps=100)
 assert 0<x<l<xm<r<y<1
 return [1,xm,mn,l,r,x,y,gp(x)]
def pretty(xs):return ' '.join('nan' if x is None else repr(float(x)) for x in xs)
if __name__=='__main__':
 rng=random.Random(36074);p=pathlib.Path(__file__).with_name('asymmetric-binary-mixture-fixtures.txt')
 with p.open('w') as f:
  for i in range(240):
   x=rng.random();c=rng.uniform(-4,8);a=rng.uniform(-2,2)
   if i%7==0:x=10**rng.uniform(-100,-1)
   if i%11==0:x=1-10**rng.uniform(-15,-1)
   if i%13==0:x=0.
   if i%17==0:x=1.
   if i%19==0:a=0.
   f.write('S '+pretty([x,c,a]+state(*map(mp.mpf,[x,c,a])))+'\n')
  params=[(2.,0.),(2+1e-8,0.),(2-1e-8,0.),(3.,1.),(3.,-1.),(0.,2.),(8.,2.),(8.,-2.),(-4.,2.)]
  params+= [(rng.uniform(-4,8),0. if i%9==0 else rng.uniform(-2,2)) for i in range(160)]
  for c,a in params:f.write('C '+pretty([c,a]+phase(*map(mp.mpf,[c,a])))+'\n')
 x,c,a=symbols('x c a');h=x*(1-x)*(2*x-1)
 assert simplify(h+(1-x)*diff(h,x)-(1-x)**2*(4*x-1))==0
 assert simplify(h-x*diff(h,x)-x*x*(4*x-3))==0
 assert simplify(diff(h,x,2)-6*(1-2*x))==0
 assert simplify(diff(h,x,3)+12)==0
 assert simplify(diff(h,x,4))==0
 print('240 independent 100-digit state +169 phase references, 5 symbolic identities')
