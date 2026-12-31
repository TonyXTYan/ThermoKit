"""Independent direct crank projection, high precision RK4 and continuum ODE."""
from pathlib import Path
import math,random,json,subprocess,sys
import mpmath as mp
import sympy as sp
mp.mp.dps=80
M=mp.mpf
DEFAULT=(.04,.0395,.003,.001,.001,.0015,.02,.006,.0015,.02,.002,.0005)
def geometry(q,lead,lib=mp):
    rc,rd,th,hc,cc,dc,dr,rp,pc,pr,cl,duct=(map(M,DEFAULT) if lib==mp else DEFAULT)
    def slider(t,r,l):
        pr=lib.sqrt(l*l-(r*lib.sin(t))**2)
        return (l+r-r*lib.cos(t)-pr)/(2*r),lib.sin(t)*(1+r*lib.cos(t)/pr)/2
    theta=2*lib.pi*q
    p,dp=slider(theta,pc,pr);d,_=slider(theta+lead*lib.pi/180,dc,dr)
    A=lib.pi*rc*rc*1000;AP=lib.pi*rp*rp*1000
    ann=lib.pi*(rc*rc-rd*rd)*th*1000
    hv=A*(hc+2*dc*d);cv=A*(cc+2*dc*(1-d))
    V=hv+cv+ann+duct+AP*(cl+2*pc*p)
    dV=0 if q*2==int(q*2) else 2*lib.pi*2*pc*AP*dp
    return V,dV,hv/(hv+cv)
def rhs(params,y,lib=mp):
    q,w,t,*_=y
    lead,Th,Tc,H,K,I,Pe,F,L=params
    V,dV,f=geometry(q,lead,lib);base=geometry(0,lead,lib)[0];v=V/base;dv=dV/base
    p=t/v;qh=H*f*(Th-t);qc=K*(1-f)*(Tc-t);W=p*dv*w;D=F*w*w;load=L*w*w
    S=H*f*(Th-t)**2/(Th*t)+K*(1-f)*(Tc-t)**2/(Tc*t)+D/Tc
    return [w,((p-Pe)*dv-(F+L)*w)/I,(qh+qc-W)/2.5,qh,qc,W,D,load,S]
def cases():
    a=[(0.,1.,1.,90.,1.1,1.,.5,.5,.05,1.,.01,.01,2.,32),
       (.5,0.,1.,90.,1.1,1.,.5,.5,.05,1.,.01,.01,1.,16),
       (0.,0.,1.,90.,1.,1.,.5,.5,.05,1.,.01,.01,1.,16),
       (.2,.5,1.,90.,1.1,1.,0.,0.,.05,1.,0.,0.,2.,32),
       (.15,1.,1.,90.,1.,1.,0.,.5,.05,1.,.01,.01,1.,32),
       (-.3,-.5,1.,-90.,1.2,.9,.6,.2,.08,1.05,.02,.01,1.,32)]
    r=random.Random(9035)
    for j in range(36):
        a.append((r.uniform(-.8,.8),r.choice([-1,1])*r.uniform(.2,1.3),r.uniform(.85,1.2),r.uniform(-170,170),r.uniform(1.05,1.3),r.uniform(.8,1.0),0. if j%5==0 else r.uniform(.1,1.),0. if j%4==0 else r.uniform(.1,1.),r.uniform(.04,.3),r.uniform(.85,1.15),r.uniform(.0,.02),r.uniform(.0,.02),r.uniform(.15,1.5),r.choice([16,32,64])))
    return a
def rk4(p):
    y=list(map(M,p[:3]))+[M(0)]*6;params=list(map(M,p[3:12]));steps=2*p[-1];h=M(p[-2])/steps
    def plus(a,b,k):return [x+k*z for x,z in zip(a,b)]
    for _ in range(steps):
        a=rhs(params,y);b=rhs(params,plus(y,a,h/2));c=rhs(params,plus(y,b,h/2));d=rhs(params,plus(y,c,h))
        y=[x+h*(u+2*v+2*w+z)/6 for x,u,v,w,z in zip(y,a,b,c,d)]
    return y
def generate():
    return '\n'.join(','.join(format(float(x),'.17g') for x in (*p,*rk4(p))) for p in cases())+'\n'
def identities():
    v,dv,w,t,th,tc,H,K,I,pe,F,L=sp.symbols('v dv w t th tc H K I pe F L',positive=True)
    p=t/v;qh=H*(th-t);qc=K*(tc-t);work=p*dv*w;d=F*w*w;l=L*w*w
    kdot=w*((p-pe)*dv-(F+L)*w);pdot=pe*dv*w;udot=qh+qc-work
    assert sp.simplify(udot+kdot+pdot-(qh+qc-d-l))==0
    assert sp.simplify(kdot+pdot-(work-d-l))==0
    ent=udot/t+dv*w/v-qh/th-qc/tc+d/tc
    assert sp.simplify(ent-(H*(th-t)**2/(th*t)+K*(tc-t)**2/(tc*t)+d/tc))==0
def validate_runtime():
    from scipy.integrate import solve_ivp
    root=Path(__file__).resolve().parent.parent
    payload=json.dumps([list(p) for p in cases()])
    code="""import {simulatePancakeGammaFlywheel as f} from './js/pancake-gamma-flywheel.js';let ps=JSON.parse(process.argv[1]);console.log(JSON.stringify(ps.map(p=>{let [phaseTurns,spin,temperature,lead,hotTemperature,coldTemperature,hotConductance,coldConductance,inertia,externalPressure,friction,load,duration,steps]=p;let r=f({initial:{phaseTurns,spin,temperature},lead,hotTemperature,coldTemperature,hotConductance,coldConductance,inertia,externalPressure,friction,load,duration,steps});return r.status==='complete'?[r.final.phaseTurns,r.final.spin,r.final.temperature,r.ledger.rawHeatHot,r.ledger.rawHeatCold,r.ledger.rawGasWork,r.ledger.frictionHeat,r.ledger.loadWork,r.ledger.entropyProduction,r.refinementIndicator]:null})));"""
    rows=json.loads(subprocess.check_output(['node','--input-type=module','-e',code,payload],cwd=root,text=True))
    maxerr=0.;ratio=0.
    for p,a in zip(cases(),rows):
        assert a is not None,p
        ref=solve_ivp(lambda _,s:rhs(p[3:12],s,math),(0,p[-2]),list(p[:3])+[0.]*6,method='DOP853',rtol=2e-13,atol=2e-15)
        assert ref.success
        err=max(abs(x-y)/max(1,abs(x),abs(y)) for x,y in zip(a[:9],ref.y[:,-1]))
        assert err<=max(5*a[9],2e-11),(p,err,a[9])
        maxerr=max(maxerr,err);ratio=max(ratio,err/max(a[9],2e-11))
    print(len(rows),'independent DOP853 nine-state trajectories; max scaled discrepancy',maxerr,'max ratio to refinement',ratio)
if __name__=='__main__':
    if '--validate-runtime' in sys.argv:validate_runtime()
    else:
        identities();p=Path(__file__).with_name('pancake-gamma-flywheel-fixtures.txt');p.write_text(generate());print(len(p.read_text().splitlines()),'80-digit discrete RK4 fixtures + 3 symbolic identities')
