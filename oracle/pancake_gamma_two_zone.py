"""Independent high-precision fixed-geometry zone balance and DOP853 traces."""
import math, pathlib, random
import mpmath as mp
import sympy as sp
mp.mp.dps=100
M=mp.mpf
CV=M(1.5);CP=M(2.5)
def geometry(phase,lead,spin,typ=M):
    # Parent fixed geometry only, independent slider expression.
    pi=mp.pi if typ is M else math.pi;sin=mp.sin if typ is M else math.sin;cos=mp.cos if typ is M else math.cos;sqrt=mp.sqrt if typ is M else math.sqrt
    rc,rd,th,hc,cc,dc,dr,rp,pc,pr,cl,duct=map(typ,[.04,.0395,.003,.001,.001,.0015,.02,.006,.0015,.02,.002,.0005])
    ca=pi*rc*rc*1000;pa=pi*rp*rp*1000
    ann=pi*(rc-rd)*(rc+rd)*th*1000;ch=ca*(hc+cc+2*dc)+ann+duct;base=ch+pa*cl
    def slider(a,r,L):
        u=sin(a);root=sqrt(L*L-r*r*u*u)
        return sin(a/2)**2+r*u*u/(2*(L+root)),u*(1+r*cos(a)/root)/2
    p,dp=slider(2*pi*phase,pc,pr);d,dd=slider(2*pi*phase+lead*pi/180,dc,dr)
    vh=ca*(hc+2*dc*d)/base;vc=(ca*(cc+2*dc*(1-d))+ann+duct+pa*(cl+2*pc*p))/base
    dh=2*dc*ca*dd/base*2*pi*spin;dv=2*pc*pa*dp/base*2*pi*spin
    return vh,vc,dh,dv-dh
def reference(data,t=0,x=None,typ=M):
    phase,lead,spin,hb,cb,kh,kc,C,eta,th,tc,tr=map(typ,data)
    if x is not None:th,tc,tr=map(typ,x)
    log=mp.log if typ is M else math.log;cv=typ(1.5);cp=typ(2.5)
    vh,vc,dh,dc=geometry(phase+spin*typ(t),lead,spin,typ);p=1/(vh/th+vc/tc);nh=p*vh/th;nc=p*vc/tc
    Qh=kh*(hb-th);Qc=kc*(cb-tc);Ah=Qh-cp*p*dh;Bc=Qc-cp*p*dc
    # Independent two directional linear solves; choose the one satisfying flow sign.
    candidates=[]
    for source,dest,sign in [(tc,th,1),(th,tc,-1)]:
        exit=source+eta*(tr-source);hs=cp*source;he=cp*exit;hh,hc=(he,hs) if sign==1 else (hs,he)
        if typ is M:dp,dn=mp.lu_solve(mp.matrix([[cv*vh,-hh],[cv*vc,hc]]),mp.matrix([Ah,Bc]))
        else:
            det=cv*(vh*hc+vc*hh)
            dp=(Ah*hc+Bc*hh)/det;dn=(cv*vh*Bc-cv*vc*Ah)/det
        if sign*dn>=0:candidates.append((source,dest,exit,dp,dn))
    if not candidates: # only possible exact zero roundoff ambiguity
        raise ArithmeticError("direction")
    source,dest,exit,dp,dn=candidates[0]
    reg=cp*(source-exit)*abs(dn)
    dhT=th*(dp/p+dh/vh-dn/nh);dcT=tc*(dp/p+dc/vc+dn/nc);drT=reg/C
    Sb=kh*(hb-th)**2/(hb*th)+kc*(cb-tc)**2/(cb*tc)
    if typ is M:
        Sr=cp*abs(dn)*(log(exit/source)+(source-exit)/tr)
        Sm=cp*abs(dn)*(log(dest/exit)+exit/dest-1)
    else:
        # Direct stable entropy rate evaluations for independent ODE integrals.
        x=(exit-dest)/dest;Sm=cp*abs(dn)*(x-math.log1p(x));Sr=cp*abs(dn)*(math.log1p((exit-source)/source)+(source-exit)/tr)
    W=p*(dh+dc)
    return [vh,vc,dh,dc,p,nh,nc,Qh,Qc,W,dn,reg,dp,dhT,dcT,drT,Sb,Sr,Sm,abs(dn)]
def fmt(a):return ','.join(repr(float(x)) for x in a)
def gen_rates():
    rng=random.Random(10135);rows=[]
    for i in range(128):
        phase=rng.uniform(-1,1);lead=rng.uniform(-180,180);spin=rng.uniform(-1,1);cold=rng.uniform(.8,1);hot=rng.uniform(cold,1.4);kh=rng.uniform(0,2);kc=rng.uniform(0,2);C=rng.uniform(.2,5);eta=rng.random();th=rng.uniform(.6,1.4);tc=rng.uniform(.6,1.4);tr=rng.uniform(.6,1.4)
        if i%9==0:eta=0
        if i%11==0:eta=1
        if i%13==0:spin=0
        if i%17==0:th=tc=tr=cold=hot=1.;spin=0
        if i%23==0:tr=math.nextafter(th,2.)
        data=[phase,lead,spin,hot,cold,kh,kc,C,eta,th,tc,tr];rows.append('|'.join([fmt(data),fmt(reference(data))]))
    return '\n'.join(rows)+'\n'
def gen_traces():
    from scipy.integrate import solve_ivp
    rng=random.Random(101351);rows=[]
    for i in range(36):
        phase=rng.uniform(-.7,.7);lead=rng.uniform(-170,170);spin=rng.uniform(-.5,.5);cold=rng.uniform(.85,1);hot=rng.uniform(cold,1.3);kh=rng.uniform(0,.8);kc=rng.uniform(0,.8);C=rng.uniform(.5,3);eta=rng.random();th=rng.uniform(.9,1.2);tc=rng.uniform(.85,1.1);tr=rng.uniform(.9,1.15);duration=rng.uniform(.2,1.2)
        if i%9==0:eta=0
        if i%13==0:eta=1
        data=[phase,lead,spin,hot,cold,kh,kc,C,eta,th,tc,tr]
        def rhs(t,x):
            a=reference(data,t,x[:3],float)
            return [*a[13:16],a[7],a[8],a[9],a[10],a[11],a[16],a[17],a[18],a[19]]
        sol=solve_ivp(rhs,[0,duration],[th,tc,tr]+[0.]*9,method='DOP853',rtol=2e-12,atol=2e-13)
        assert sol.success
        rows.append('|'.join([fmt([*data,duration]),fmt(sol.y[:,-1])]))
    return '\n'.join(rows)+'\n'
def symbolic():
    v,h,p,dp,dv,Q,H,n,cp,cv=sp.symbols('v h p dp dv Q H n cp cv')
    assert sp.expand(cv*(v*dp+p*dv)+p*dv-(cv*v*dp+(cv+1)*p*dv))==0
    ah,ac,Vh,Vc,hh,hc=sp.symbols('ah ac Vh Vc hh hc')
    D=Vh*hc+Vc*hh;dn=(Vh*ac-Vc*ah)/D;dp=(ah+ac+(hh-hc)*dn)/(cv*(Vh+Vc))
    assert sp.simplify(cv*Vh*dp-hh*dn-ah)==0
    assert sp.simplify(cv*Vc*dp+hc*dn-ac)==0
    assert sp.expand(hh*dn-hc*dn+(hc-hh)*dn)==0
    u,v,w=sp.symbols('u v w',positive=True)
    assert sp.expand((w/v-1)+(u-w)/v-(u/v-1))==0
if __name__=='__main__':
    p=pathlib.Path(__file__);p.with_name('pancake-gamma-two-zone-rates.txt').write_text(gen_rates());p.with_name('pancake-gamma-two-zone-traces.txt').write_text(gen_traces());symbolic();print('128 independent 100-digit zone rates +36 DOP853 traces +5 SymPy')
