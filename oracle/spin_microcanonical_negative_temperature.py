"""Independent arbitrary precision exact combinatorics and canonical bounded beta."""
import math,random,pathlib,mpmath as mp
from fractions import Fraction
from sympy import symbols,simplify,exp,log,diff
mp.mp.dps=280
def logratio(a,b):return mp.log(mp.mpf(a)/b)
def fmt(x):return 'nan' if x is None else repr(float(x))
def diffs(a,k):
 return [logratio(a[k+1],a[k]) if k+1<len(a) else None,logratio(a[k],a[k-1]) if k>0 else None,logratio(a[k+1],a[k-1])/2 if 0<k<len(a)-1 else None]
def micro(n,k):
 shell=[math.comb(n,j) for j in range(n+1)];vol=[sum(shell[:j+1]) for j in range(n+1)];total=2**n
 return 'M '+' '.join(map(str,[n,k,shell[k],vol[k],total,total-vol[k]]))+' '+' '.join(map(fmt,[mp.log(shell[k]),mp.log(vol[k]),logratio(total,vol[k])]+diffs(shell,k)+diffs(vol,k)))
def exchange(n,m,k):
 N=n+m;lo=max(0,k-m);hi=min(n,k);den=math.comb(N,k);weights=[math.comb(n,j)*math.comb(m,k-j) for j in range(lo,hi+1)]
 assert sum(weights)==den
 mean=sum(Fraction(j*w,den) for j,w in zip(range(lo,hi+1),weights));var=sum(Fraction(w,den)*(j-mean)**2 for j,w in zip(range(lo,hi+1),weights))
 modes=[j for j,w in zip(range(lo,hi+1),weights) if w==max(weights)]
 f=[logratio(weights[i+1],w) if i+1<len(weights) else None for i,w in enumerate(weights)];b=[logratio(w,weights[i-1])*-1 if i>0 else None for i,w in enumerate(weights)]
 return 'E '+' '.join(map(str,[n,m,k,den,lo,hi]))+' '+fmt(mean)+' '+fmt(var)+' '+','.join(map(str,modes))+' '+','.join(map(str,weights))+' '+','.join(map(fmt,f))+' '+','.join(map(fmt,b))
def canonical(n,b):
 z=mp.mpf(b);p=1/(1+mp.exp(z));q=1/(1+mp.exp(-z));u=n*(p-mp.mpf('.5'));v=n*p*q;L=n*mp.log(2*mp.cosh(z/2));r=n*mp.log(mp.cosh(z/2));tail=n*mp.log1p(mp.exp(-abs(z)));s=-n*(p*mp.log(p)+q*mp.log(q));d=n*mp.log(2)-s;c=z*z*v
 return 'C '+str(n)+' '+repr(b)+' '+' '.join(map(fmt,[p,q,mp.log(p),mp.log(q),n*p,n*q,u,v,L,r,tail,s,d,c,None if z==0 else -L/z]))
if __name__=='__main__':
 rng=random.Random(31076);p=pathlib.Path(__file__).with_name('spin-microcanonical-negative-temperature-fixtures.txt')
 with p.open('w') as f:
  for i in range(280):
   n=rng.randint(1,120);k=rng.randint(0,n)
   if i%7==0:n=120
   if i%11==0:k=0
   if i%13==0:k=n
   if i%17==0:k=n//2
   f.write(micro(n,k)+'\n')
  for i in range(120):
   n=rng.randint(1,119);m=rng.randint(1,120-n);k=rng.randint(0,n+m)
   if i%7==0:k=0
   if i%11==0:k=n+m
   if i%13==0:k=(n+m)//2
   f.write(exchange(n,m,k)+'\n')
  for i in range(240):
   n=rng.randint(1,120);b=rng.choice([-1,1])*10**rng.uniform(-100,2)
   if i%7==0:b=0.
   if i%11==0:b=100.
   if i%13==0:b=-100.
   f.write(canonical(n,b)+'\n')
 b=symbols('b');Z=exp(b/2)+exp(-b/2);p=1/(1+exp(b));q=1-p
 assert simplify(-diff(log(Z),b)-(p-1/2))==0
 assert simplify(diff(log(Z),b,2)-p*q)==0
 assert simplify(p*exp(b)-q)==0
 n,k=symbols('n k')
 assert simplify((n-k)*(n-k+1)-k*(k+1)-(n+1)*(n-2*k))==0
 print('280 exact shell +120 exact exchange +240 independent 280-digit canonical references; 4 symbolic identities')
