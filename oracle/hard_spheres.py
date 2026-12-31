"""Independent rational 3D single-particle wall and isolated pair oracle."""
from fractions import Fraction as F
from pathlib import Path
from random import Random
import argparse
import sympy as sp
def dot(a,b): return sum(x*y for x,y in zip(a,b))
def sub(a,b): return [x-y for x,y in zip(a,b)]
def exact_wall(box,r,m,x,v,t):
    out=[]; vel=[]; impulses=[]
    for L,p,u in zip(box,x,v):
        width=L-2*r; y=p-r; z=y+u*t
        q=z//width
        if z%width==0 and u<0: q-=1
        # Count wall indices crossed in (0,t] with interior initial starts.
        if u>0: ks=range(1,int(z//width)+1)
        elif u<0: ks=range(0,int(-((-z)//width))-1,-1)
        else: ks=[]
        counts=[sum(k%2==i for k in ks) for i in [0,1]]
        out.append(r+(z-q*width if q%2==0 else (q+1)*width-z))
        vel.append(u*(-1 if q%2 else 1))
        impulses.extend(2*m*abs(u)*n for n in counts)
    return out,vel,impulses
def generate():
    rng=Random(20261231); rows=[]
    for i in range(600):
        box=[F(rng.randrange(8,26)) for _ in range(3)]; r=F(1,4);m=F(rng.randrange(1,16),4)
        x=[F(rng.randrange(2,int(L)*4-1),4) for L in box];v=[F(rng.randrange(-9,10),4) for _ in range(3)];t=F(rng.randrange(1,81),4)
        # Reject exact simultaneous corner events (solver intentionally fail-closed).
        ts=[]
        for L,p,u in zip(box,x,v):
            if not u:continue
            w=L-2*r
            for k in range(-90,91):
                a=(k*w-(p-r))/u
                if 0<a<=t:ts.append(a)
        if len(ts)!=len(set(ts)):continue
        o,q,j=exact_wall(box,r,m,x,v,t)
        rows.append([0,*box,r,m,*x,*v,t,*o,*q,*j])
    return rows
def pairs():
    rng=Random(44422);rows=[]
    normals=[[F(3,5),F(4,5),F(0)],[F(2,3),F(2,3),F(1,3)],[F(3,13),F(4,13),F(12,13)]]
    for k in range(180):
        n=normals[k%3].copy();rng.shuffle(n);n=[x*rng.choice([-1,1]) for x in n]
        r=F(1,2);ma=F(rng.randint(1,8),2);mb=F(rng.randint(1,8),2)
        u=[-2*x for x in n];v=[F(0)]*3;t=F(rng.randint(1,8),8)
        x=[F(10)+z*(1+2*t) for z in n];y=[F(10)]*3
        j=-2*dot(sub(u,v),n)/(1/ma+1/mb)
        up=[a+j*z/ma for a,z in zip(u,n)];vp=[a-j*z/mb for a,z in zip(v,n)]
        # End after contact, avoiding endpoint ambiguity.
        dt=t+F(1,16)
        rows.append([ma,mb,r,*x,*y,*u,*v,dt,t,*up,*vp])
    return rows
def main():
    rows=generate(); lines=[' '.join(str(float(x)) for x in row) for row in rows]
    path=Path(__file__).with_name('hard-sphere-walls.txt')
    if '--write' in __import__('sys').argv:path.write_text('\n'.join(lines)+'\n')
    else:assert path.read_text()=='\n'.join(lines)+'\n'
    plines=[' '.join(str(float(x)) for x in row) for row in pairs()]
    pp=path.with_name('hard-sphere-pairs.txt')
    if '--write' in __import__('sys').argv:pp.write_text('\n'.join(plines)+'\n')
    else:assert pp.read_text()=='\n'.join(plines)+'\n'
    # Independent general vector impulse symbolic identities.
    ma,mb,j=sp.symbols('ma mb j',nonzero=True)
    u=sp.Matrix(sp.symbols('u0:3'));v=sp.Matrix(sp.symbols('v0:3'));n=sp.Matrix(sp.symbols('n0:3'))
    up=u+j*n/ma;vp=v-j*n/mb
    assert all(sp.expand(x)==0 for x in ma*up+mb*vp-ma*u-mb*v)
    change=sp.expand(ma*(up.dot(up)-u.dot(u))/2+mb*(vp.dot(vp)-v.dot(v))/2)
    assert sp.simplify(change-j*(u-v).dot(n)-j*j*(1/ma+1/mb)*n.dot(n)/2)==0
    print(len(rows),'exact wall schedules; two symbolic vector identities')
if __name__=='__main__':main()
