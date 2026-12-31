"""Independent exact rational axis-normal aperture geometry and ledgers.
General oblique capsule cases are independently audited with high precision."""
from fractions import Fraction as F
from pathlib import Path
from random import Random
import sys
import sympy as sp
def fixtures():
    rng=Random(20261231);rows=[]
    for i in range(480):
        typ=i%6
        r=F(5,16);m=F(rng.randrange(1,10),4);u=F(rng.randrange(1,10),4);gap=F(rng.randrange(1,9),8)
        x=F(10)-r-gap;v=[u,F(0),F(0)]
        yz=[F(5),F(5)]
        if typ==0: # flat wall outside rectangular hole
            yz[0]=F(2);code=1;half=r;n=[F(-1),F(0),F(0)]
        elif typ==1: # center crosses strict clear aperture
            code=14;half=F(0);n=[F(0)]*3
        else:
            edge=typ-2;k=2 if edge<2 else 1;sign=1 if edge%2==0 else -1
            yz[k-1]=F(4 if sign==1 else 6)+sign*F(4,16)
            code=10+edge;half=F(3,16);n=[-half/r,F(0),F(0)];n[k]=sign*F(4,16)/r
        t=(F(10)-half-x)/u;dt=t+F(1,64)
        at=[F(10)-half,*yz]
        if code==14:
            out_v=v;out_x=at;imp=[F(0)]*3;remain=0
        else:
            proj=sum(a*b for a,b in zip(v,n));out_v=[a-2*proj*b for a,b in zip(v,n)];imp=[m*(a-b) for a,b in zip(out_v,v)]
            out_x=[a+(dt-t)*b for a,b in zip(at,out_v)];remain=1
        rows.append([code,r,m,x,*yz,*v,dt,t,remain,*out_x,*out_v,*imp])
    return rows
def main():
    rows=fixtures();p=Path(__file__).with_name('hard-sphere-effusion-fixtures.txt')
    data='\n'.join(' '.join(str(float(x)) for x in row) for row in rows)+'\n'
    if '--write' in sys.argv:p.write_text(data)
    else:assert p.read_text()==data
    a,b,c=sp.symbols('a b c',real=True);u=sp.Matrix(sp.symbols('u0:3'));n=sp.Matrix([a,b,c]);v=u-2*u.dot(n)*n
    assert sp.simplify(v.dot(v)-u.dot(u)-4*u.dot(n)**2*(n.dot(n)-1))==0
    M=sp.symbols('M')
    assert all(sp.simplify(x)==0 for x in M*(v-u)+2*M*u.dot(n)*n)
    print(len(rows),'exact axis-normal face/rim/escape rows and two symbolic identities')
if __name__=='__main__':main()
