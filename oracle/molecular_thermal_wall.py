"""Independent 120-digit stationary wall flux transform/reference."""
from pathlib import Path
from random import Random
import math,sys
import mpmath as mp
import sympy as sp
mp.mp.dps=120
def calc(m,kt,wall,v,alpha,u):
    M,T=mp.mpf(m),mp.mpf(kt);a=[mp.mpf(float(x)) for x in v];bb=[mp.mpf(float(x)) for x in u]
    k=wall//2;sign=1 if wall%2==0 else -1; tang=[i for i in range(3) if i!=k];diffuse=u[0]<alpha
    if not diffuse:
        out=a.copy();out[k]=-a[k]
    else:
        s=mp.sqrt(T/M);out=[mp.mpf(0)]*3;out[k]=sign*s*mp.sqrt(-2*mp.log(bb[1]))
        rad=s*mp.sqrt(-2*mp.log(bb[2]));phi=2*mp.pi*bb[3]
        # Exact quadrants have exact zero, not arbitrary precision pi artifacts.
        if bb[3]*4==int(bb[3]*4):
            c,d=[(1,0),(0,1),(-1,0),(0,-1)][int(bb[3]*4)%4]
        else:c,d=mp.cos(phi),mp.sin(phi)
        out[tang[0]]=rad*c;out[tang[1]]=rad*d
    # Reference uses exact stored output for ledger, separate from mathematical transform.
    rounded=list(map(float,out));stored=[mp.mpf(x) for x in rounded]
    heat=M/2*mp.fsum(x*x-y*y for x,y in zip(stored,a))
    momentum=[M*(x-y) for x,y in zip(stored,a)]
    return [int(diffuse),*rounded,float(heat),*map(float,momentum),float(sign*momentum[k])]
def main():
    rng=Random(20261231);rows=[]
    for j in range(360):
        wall=j%6;k=wall//2;sign=1 if wall%2==0 else -1;m=rng.randint(1,20)/4;kt=rng.choice([1e-100,1e-20,.125,1.,10.,100.]);v=[rng.randint(-8,8)/4 for _ in range(3)];v[k]=-sign*rng.randint(1,12)/4
        alpha=rng.choice([0.,.25,.75,1.]);u=[rng.random(),max(rng.random(),1e-15),max(rng.random(),1e-15),rng.choice([rng.random(),0.,.25,.5,.75])]
        r=calc(m,kt,wall,v,alpha,u)
        rows.append(' '.join(map(str,[m,kt,wall,alpha,*v,*u,*r])))
    path=Path(__file__).with_name('molecular-thermal-wall-fixtures.txt')
    data='\n'.join(rows)+'\n'
    if '--write' in sys.argv:path.write_text(data)
    else:assert path.read_text()==data
    z=sp.symbols('z',positive=True);sigma=sp.symbols('sigma',positive=True)
    density=z/sigma**2*sp.exp(-z*z/(2*sigma*sigma))
    assert sp.integrate(density,(z,0,sp.oo))==1
    assert sp.integrate(z*z*density,(z,0,sp.oo))==2*sigma*sigma
    assert sp.integrate(z*density,(z,0,sp.oo))==sigma*sp.sqrt(sp.pi/2)
    print(len(rows),'high precision transform/rounded-output ledger fixtures; three exact flux moments')
if __name__=='__main__':main()
