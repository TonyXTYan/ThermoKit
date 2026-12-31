"""Independent high-precision direct absolute-state matrix exponential."""
import math, random, pathlib, mpmath as mp
from sympy import symbols, simplify
mp.mp.dps=100
R=mp.mpf(8.31446261815324)
def reference(p):
 n,V0,V1,Tg,Tw,Ta,Cw,Kg,Kb,dt=map(mp.mpf,p); Cg=mp.mpf('1.5')*n*R; a=mp.log(V1/V0); g=Kg*dt/Cg; w=Kg*dt/Cw; b=Kb*dt/Cw
 M=mp.matrix([[-2*a/3-g,g,0,0,0],[w,-w-b,b,0,0],[0,0,0,0,0],[1,0,0,0,0],[0,1,0,0,0]])
 Tg1,Tw1,_,avgG,avgW=mp.expm(M)*mp.matrix([Tg,Tw,Ta,0,0]); dg=Tg1-Tg;dw=Tw1-Tw;Q=Kg*dt*(avgW-avgG);B=Kb*dt*(Ta-avgW);W=n*R*a*avgG
 Sg=Cg*mp.log(Tg1/Tg)+n*R*a;Sw=Cw*mp.log(Tw1/Tw);Sb=-B/Ta
 return [Tg1,Tw1,avgG,avgW,dg,dw,W,Q,B,Cg*dg,Cw*dw,Sg,Sw,Sb,Sg+Sw+Sb]
def fixtures():
 rng=random.Random(26069); rows=[]
 # Ordinary, stiff-but-admitted, weak coupling, zero/isolated, both volume directions.
 for i in range(360):
  n=10**rng.uniform(-2,2); Cg=1.5*n*float(R);Cw=10**rng.uniform(-1,3);dt=10**rng.uniform(-2,2);a=rng.uniform(-5,5); V0=10**rng.uniform(-2,2);V1=V0*math.exp(a)
  g=10**rng.uniform(-12,math.log10(100));w=10**rng.uniform(-12,math.log10(100));Kg=min(g*Cg,w*Cw)/dt;Kb=10**rng.uniform(-12,math.log10(100))*Cw/dt
  if i%9==0:Kg=0
  if i%11==0:Kb=0
  if i%13==0:V1=V0
  Tg,Tw,Ta=[10**rng.uniform(1,4) for _ in range(3)]
  if i%17==0:Tg=Tw=Ta
  rows.append([n,V0,V1,Tg,Tw,Ta,Cw,Kg,Kb,dt])
 return rows
if __name__=='__main__':
 p=pathlib.Path(__file__).with_name('finite-capacity-piston-wall-fixtures.txt')
 with p.open('w') as f:
  for row in fixtures(): f.write(' '.join(repr(float(x)) for x in row+reference(row))+'\n')
 Cg,Cw,Tg,Tw,Ta,Kg,Kb,nR,a=symbols('Cg Cw Tg Tw Ta Kg Kb nR a',positive=True)
 q=Kg*(Tw-Tg);B=Kb*(Ta-Tw);W=nR*a*Tg
 assert simplify((-W+q)+(-q+B)-(B-W))==0
 assert simplify(q/Tg-q/Tw-Kg*(Tw-Tg)**2/(Tw*Tg))==0
 assert simplify(B/Tw-B/Ta-Kb*(Ta-Tw)**2/(Ta*Tw))==0
 print('360 independent matrix exponentials and 3 symbolic identities generated')
