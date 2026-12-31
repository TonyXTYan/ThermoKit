"""Independent 220-digit implicit angular and hybrid single-step references."""
import math, pathlib, random
import mpmath as mp
import sympy as sp
mp.mp.dps=220
M=mp.mpf
def motion(data):
    g,s,I,damp,load,a,w,f,dt=map(M,data);A=g-s*f;c=damp+load
    def G(d):return A*mp.sin(a+d/2)*(mp.sin(d/2)/(d/2) if d else 1)
    def fn(d):return d*(1+c*dt/(2*I))-dt*w+dt*dt*G(d)/(2*I)
    if dt==0:d=M(0);omega=w
    else:
        d=mp.findroot(fn,dt*w,solver='newton');omega=2*d/dt-w
    end=a+d;K=I*omega**2/2;U=g*(1-mp.cos(end))+s*f*(1+mp.cos(end))
    dK=I*(omega**2-w**2)/2;dU=A*(mp.cos(a)-mp.cos(end))
    mid=d/dt if dt else 0;D=damp*dt*mid**2;W=load*dt*mid**2
    assert abs(dK+dU+D+W)<M('1e-190')*max(abs(dK)+abs(dU)+D+W,1)
    return [end,omega,d,-A*mp.sin(end),U,K,dK,dU,D,W]
def fmt(a):return ','.join(repr(float(x)) for x in a)
def gen_mechanics():
    rng=random.Random(10033);rows=[]
    for i in range(100):
        g=10**rng.uniform(-3,1);s=10**rng.uniform(-3,1.3);I=10**rng.uniform(-1.25,1)
        damp=rng.uniform(0,2);load=rng.uniform(0,1);a=rng.uniform(-2.6,2.6);w=rng.uniform(-4,4);f=rng.random();dt=10**rng.uniform(-6,math.log10(.02))
        if i%11==0:damp=load=0.
        if i%13==0:a=w=0.
        if i%17==0:dt=0.
        if i%19==0:f=0.
        if i==99:a=w=2e-80;g=.025;s=.08;I=.1;damp=.025;load=.01;f=0.;dt=.02
        data=[g,s,I,damp,load,a,w,f,dt];v=motion(data)
        rows.append('|'.join([fmt(data),fmt(v)]))
    return '\n'.join(rows)+'\n'
def node(T,A,C,K,S,dt):
    z=K*dt/C
    return T+(K*(A-T)-S)*dt/C*(-mp.expm1(-z)/z if z else 1)
def hybrid(data):
    # Default thermal and angular constants, all exact stored binary64 inputs.
    h,b,wet,a,w,f,dt,rh,phase=map(M,data)
    ambient,ch,cb,kh,kb,evap,latent,rate,sens,g,s,I,damp,load,tip,reset=map(M,[1.,1.,2.,.8,1.,.18,2.,3.,2.,.025,.08,.1,.025,.01,1.1,.2])
    er=evap*(1-rh);wettime=min(dt,wet/er) if er else 0;used=er*wettime;qe=latent*used
    ht=node(h,ambient,ch,kh,latent*er,wettime) if wettime else h
    ht=node(ht,ambient,ch,kh,0,dt-wettime);bt=node(b,ambient,cb,kb,0,dt)
    Qh=ch*(ht-h)+qe;Qb=cb*(bt-b)
    price=2*s*mp.cos(a/2)**2;capacity=price*(1-f);work=M(0);paid=M(0)
    # Exact reversible substep, including the specified cap reduction policy.
    if phase==0 and capacity>0 and bt>ht:
        time=dt
        for _ in range(16):
            se=ch*cb/(ch+cb)*mp.log(bt/ht);tr=se*(-mp.expm1(-rate*time*sens*(bt-ht)))
            h1=ht*mp.exp(tr/ch);b1=bt*mp.exp(-tr/cb);wk=-ch*(h1-ht)-cb*(b1-bt)
            if wk<=capacity:break
            time*=M(.9)*capacity/wk
        if 0<wk<=capacity:ht=h1;bt=b1;f+=wk/price;work=paid=wk
    end,omega,d,torque,U,K,dK,dU,D,W=motion([g,s,I,damp,load,a,w,f,dt])
    release=M(0);event=0
    if phase==0 and abs(end)>=tip:
        release=2*s*f*mp.cos(end/2)**2;f=0;phase=1;event=1
    elif phase==1 and (abs(end)<=reset or a*end<=0):
        phase=0;event=2
    return [ht,bt,wet-used,end,omega,f,phase,event,Qh,Qb,qe,work,paid,D,W,release]
def gen_hybrid():
    rng=random.Random(333);rows=[]
    for i in range(45):
        h=rng.uniform(.6,.95);b=rng.uniform(1.05,1.4);wet=rng.uniform(.001,3);a=rng.uniform(-.8,.8);w=rng.uniform(-.5,.5);f=rng.uniform(0,.8);dt=rng.uniform(.005,.02);rh=rng.uniform(0,1);phase=0
        if i%9==0:a=1.09;w=1.;f=.7
        if i%11==0:a=.21;w=-2.;f=0.;phase=1
        if i%13==0:wet=0.;rh=1.
        if i%17==0:f=.99999
        if phase==1:f=0.
        data=[h,b,wet,a,w,f,dt,rh,phase];rows.append('|'.join([fmt(data),fmt(hybrid(data))]))
    return '\n'.join(rows)+'\n'
def gen_ode():
    # Independent physical ODE integration for fixed redistribution, no discrete gradient.
    from scipy.integrate import solve_ivp
    rng=random.Random(10004);rows=[]
    for i in range(16):
        g=rng.uniform(.01,.2);s=rng.uniform(.02,.3);I=rng.uniform(.5,2);damp=rng.uniform(0,.2);load=rng.uniform(0,.1);a=rng.uniform(-.8,.8);w=rng.uniform(.4,1.2);f=rng.random();duration=.4
        def rhs(t,y):
            theta,omega,D,W=y
            return [omega,(-(g-s*f)*math.sin(theta)-(damp+load)*omega)/I,damp*omega*omega,load*omega*omega]
        z=solve_ivp(rhs,[0,duration],[a,w,0.,0.],method='DOP853',rtol=2.5e-14,atol=1e-15)
        assert z.success
        rows.append('|'.join([fmt([g,s,I,damp,load,a,w,f,duration]),fmt(z.y[:,-1])]))
    return '\n'.join(rows)+'\n'
def symbolic():
    I,w,z,d,dt,G,c,D,U,s,price,df,release=sp.symbols('I w z d dt G c D U s price df release')
    # Discrete-gradient work and kinetic energy; assume midpoint kinematics.
    assert sp.expand(I*(z*z-w*w)/2-I*(z-w)*(z+w)/2)==0
    assert sp.expand((-dt*(G+c*(z+w)/2))*(z+w)/2+G*dt*(z+w)/2+c*dt*((z+w)/2)**2)==0
    assert sp.expand(-price*df+price*df)==0
    assert sp.expand((U-release)+release-U)==0
    assert sp.trigsimp(sp.cos(w)-sp.cos(z)-2*sp.sin((z+w)/2)*sp.sin((z-w)/2))==0
if __name__=='__main__':
    p=pathlib.Path(__file__);p.with_name('virtual-bird-angular-mechanics.txt').write_text(gen_mechanics());p.with_name('virtual-bird-angular-hybrid.txt').write_text(gen_hybrid());p.with_name('virtual-bird-angular-ode.txt').write_text(gen_ode());symbolic();print('100 220-digit angular roots +45 hybrid steps +16 independent DOP853 +5 SymPy identities')
