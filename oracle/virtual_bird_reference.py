"""Independent arbitrary precision reference for synthetic virtual bird.

No chemical, geometry or real apparatus parameters. Thermal solutions exact
closed forms and independent positive mpmath integration; reversible drive
from finite entropy balance, not production remainder polynomial.
"""
from pathlib import Path
from random import Random
import math,sys
import mpmath as mp
import sympy as sp
mp.mp.dps=100
M=mp.mpf
rng=Random(580033)
def exact(x):return M(float(x))
def thermal(inputs):
    T,A,C,K,L,t=map(exact,inputs)
    if K:
        z=K*t/C;rate=K*(A-T)-L
        d=rate/K*(-mp.expm1(-z))
        # Positive entropy integral, high precision independent quadrature.
        def temperature(u):return T+rate/K*(-mp.expm1(-K*u/C))
        # Resolve boundary layer when z is large.
        grid=[0,t]
        if z>4:grid=[0]+[u*C/K for u in [M('.01'),M('.1'),M('.5'),M(1),M(2),M(4),M(8),M(16),M(32),M(64)] if u<z]+[t]
        se=mp.quad(lambda u:K*(A-temperature(u))**2/(A*temperature(u)),grid) if t else M(0)
    else:d=-L*t/C;se=M(0)
    return [T+d,d,C*d+L*t,L*t,se]
def drive(inputs):
    h,b,ch,cb,r,s,t=map(exact,inputs)
    if b<=h or r==0 or s==0 or t==0:return [h,b,0,0,0]
    q=ch*cb/(ch+cb)*mp.log(b/h)*(-mp.expm1(-r*t*s*(b-h)))
    hn=h*mp.exp(q/ch);bn=b*mp.exp(-q/cb)
    w=ch*(h-hn)+cb*(b-bn)
    return [hn,bn,w,q,s*(b-h)]
def trace_reference(inputs):
    # Independent exact finite step sequence (no FP guard); not a continuum
    # event model. Chosen fixtures are away from work-threshold ambiguity.
    A,H,ch,cb,kh,kb,rate,L,r,s,tip,dwell,damp,head,body,wet,dt,n=map(exact,inputs)
    lift=M(0);time=M(0);rem=M(0);tips=[];resets=[];qa=qb=qe=ev=wo=do=M(0)
    def node(T,C,K,sink,t):
        d=(K*(A-T)-sink)/K*(-mp.expm1(-K*t/C)) if K else -sink*t/C
        return T+d,C*d+sink*t,sink*t
    def thermal_part(t):
        nonlocal head,body,wet,qa,qb,qe,ev
        v=rate*(1-H);w=min(t,wet/v) if v and wet else M(0);used=v*w
        if w:
            head,q,e=node(head,ch,kh,L*v,w);qa+=q;qe+=e;wet-=used;ev+=used
        if t>w:
            head,q,e=node(head,ch,kh,0,t-w);qa+=q
        body,q,e=node(body,cb,kb,0,t);qb+=q
    for _ in range(int(n)):
        remain=dt;elapsed=M(0)
        if rem:
            q=min(rem,remain);thermal_part(q);rem-=q;remain-=q;elapsed=q
            if rem==0:resets.append(time+elapsed)
        if remain:
            thermal_part(remain)
            if body>head and r and s:
                q=ch*cb/(ch+cb)*mp.log(body/head)*(-mp.expm1(-r*remain*s*(body-head)))
                hn=head*mp.exp(q/ch);bn=body*mp.exp(-q/cb);w=ch*(head-hn)+cb*(body-bn)
                head=hn;body=bn;lift+=w
                if lift>=tip:
                    tips.append(time+dt);wo+=lift*(1-damp);do+=lift*damp;lift=0;rem=dwell
        time+=dt
    return [head,body,wet,lift,time,rem,qa,qb,qe,ev,wo,do,len(tips),len(resets)]+tips[:8]
def fixtures():
    rows=[]
    enc=lambda v:','.join(format(float(x),'.17g')for x in v)
    def add(tag,ins,outs):rows.append(f'{tag}|{enc(ins)}|{enc(outs)}')
    for T in [.25,.5,2.]:
        for K,L,t in [(10,0,1),(10,.1,1),(0,0,1),(1,0,.2)]:
            x=[T,1,.1,K,L,t];v=thermal(x)
            if .25<=v[0]<=4:add('T',x,v)
    for i in range(72):
        x=[rng.uniform(.3,3.8),rng.uniform(.5,2),10**rng.uniform(-1,1),10**rng.uniform(-6,1),10**rng.uniform(-6,1),10**rng.uniform(-5,0)]
        v=thermal(x)
        if .25<=v[0]<=4:add('T',x,v)
    # Steady-state cancellation cases: sink is rounded from actual exact
    # stored conductance and temperature gap, then moved by adjacent ULPs.
    for i in range(80):
        T=rng.uniform(.3,.9);A=rng.uniform(1,2);C=10**rng.uniform(-1,1);K=10**rng.uniform(-12,1);t=10**rng.uniform(-8,0)
        L=float(exact(K)*(exact(A)-exact(T)));L=math.nextafter(L,rng.choice([0.,math.inf])) if i%2 else L
        x=[T,A,C,K,L,t];v=thermal(x)
        if L<=10:add('T',x,v)
    for x in [[.9,1,1,1,.1,1],[1.1,1,1,1,.17182818284590465,1],[.6359337415592987,1.1964915324933827,8.45754946009256,2.4076283178028838e-11,1.3496148112179292e-11,5.706101079578526e-7]]:
        add('T',x,thermal(x))
    for i in range(100):
        h=rng.uniform(.25,3.);b=min(4.,h+10**rng.uniform(-12,0));x=[h,b,10**rng.uniform(-1,1),10**rng.uniform(-1,1),10**rng.uniform(-8,1),rng.uniform(0,4),10**rng.uniform(-8,0)]
        add('D',x,drive(x))
    default=[1,.25,1,2,.8,1,.18,2,3,2,.015,.1,.5]
    for cfg,h,b,wet,dt,n in [(default,1,1,.5,.05,400),(default,1,1,1,.025,400),(default[:1]+[1]+default[2:],.8,1.2,1,.05,200),(default[:12]+[1],1,1,.12,.04,200)]:
        x=cfg+[h,b,wet,dt,n];add('H',x,trace_reference(x))
    return '\n'.join(rows)+'\n'
def symbolic():
    C,T0,A,K,L,t,W,old,damping=sp.symbols('C T0 A K L t W old damping',positive=True)
    z=K*t/C;eq=A-L/K;temp=eq+(T0-eq)*sp.exp(-z)
    qa=C*(A-T0)*(1-sp.exp(-z))+L*t-L*C/K*(1-sp.exp(-z))
    assert sp.simplify(C*sp.diff(temp,t)-(K*(A-temp)-L))==0
    assert sp.simplify(sp.diff(qa,t)-K*(A-temp))==0
    assert sp.simplify(C*(temp-T0)-qa+L*t)==0
    released=old+W;out=(1-damping)*released;diss=damping*released
    assert sp.expand(-old-(W-out-diss))==0
    assert sp.simplify(K*(A-T0)*(1/T0-1/A)-K*(A-T0)**2/(A*T0))==0
    return 5
if __name__=='__main__':
    data=fixtures();path=Path(__file__).with_name('virtual-bird-fixtures.txt')
    if '--write' in sys.argv:path.write_text(data)
    else:assert path.read_text()==data
    print(len(data.splitlines()),'independent 100-digit thermal/drive references and',symbolic(),'SymPy identities')
