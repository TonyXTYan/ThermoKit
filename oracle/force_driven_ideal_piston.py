"""Independent normalized force-driven ideal gas references.

100-digit exact split formulas (no production/parent imports); independent
continuous seven-state DOP853 reference in optional runtime validation.
"""
from pathlib import Path
import random,sys,json,subprocess
import mpmath as mp
import sympy as sp
mp.mp.dps=100
M=mp.mpf;C=M('1.5')
def cases():
    p=[(1.,0.,1.,1.,1.,1.,.2,.5,1.,1.,16),
       (.8,.2,1.2,1.,1.,1.,0.,0.,1.,1.,32),
       (1.,0.,1.2,1.,1.,1.,.2,.5,1.,1.,32),
       (1.,0.,1.,1.,1.,1.,0.,.5,1.5,.5,32)]
    rng=random.Random(8926)
    for i in range(48):
        p.append((rng.uniform(.8,1.2),rng.uniform(-.3,.3),rng.uniform(.8,1.3),rng.uniform(.7,1.8),rng.uniform(.8,1.2),rng.uniform(.2,1.7),
                  0. if i%5==0 else rng.uniform(.1,.8),0. if i%4==0 else rng.uniform(.1,.9),rng.uniform(.8,1.2),rng.uniform(.15,.9),rng.choice([16,32,64])))
    return p
def split(p):
    v,w,T,m,pe,k,d,h,Ta,duration=map(M,p[:10])
    Q=W=D=S=M(0);count=2*p[10];dt=duration/count
    for _ in range(count):
        for first in [True,False]:
            if first:
                Tnew=Ta+(T-Ta)*mp.exp(-h*dt/(2*C))
                q=C*(Tnew-T);Q+=q;S+=C*mp.log(Tnew/T)-q/Ta;T=Tnew
            wnew=w*mp.exp(-d*dt/(2*m));dd=m*(w*w-wnew*wnew)/2;D+=dd;S+=dd/Ta;w=wnew
            if first:
                w+=dt/2*(T/v-pe-k*(v-1))/m
                vn=v+dt*w;Tnew=T*(v/vn)**(M(2)/3);W+=C*(T-Tnew);T=Tnew;v=vn
                w+=dt/2*(T/v-pe-k*(v-1))/m
            else:
                Tnew=Ta+(T-Ta)*mp.exp(-h*dt/(2*C))
                q=C*(Tnew-T);Q+=q;S+=C*mp.log(Tnew/T)-q/Ta;T=Tnew
    e=C*(T-M(p[2]))+m*(w*w-M(p[1])**2)/2+pe*(v-M(p[0]))+k*((v-1)**2-(M(p[0])-1)**2)/2
    return [v,w,T,Q,W,D,S,e-Q+D]
def generate():
    return '\n'.join(','.join(format(float(x),'.17g') for x in (*p,*split(p))) for p in cases())+'\n'
def identities():
    v,w,T,m,pe,k,d,h,Ta=sp.symbols('v w T m pe k d h Ta',positive=True)
    Q=h*(Ta-T);W=T/v*w;D=d*w*w;acc=(T/v-pe-k*(v-1)-d*w)/m
    dU=Q-W;dK=m*w*acc;dP=(pe+k*(v-1))*w
    assert sp.simplify(dU+dK+dP-(Q-D))==0
    assert sp.simplify(dK+dP-(W-D))==0
    ds=dU/T+w/v-Q/Ta+D/Ta
    assert sp.simplify(ds-(h*(Ta-T)**2/(Ta*T)+D/Ta))==0
def validate_runtime():
    from scipy.integrate import solve_ivp
    root=Path(__file__).resolve().parent.parent
    payload=json.dumps([list(p) for p in cases()])
    code="""import {simulateForceDrivenIdealPiston as f} from './js/force-driven-ideal-piston.js';
let ps=JSON.parse(process.argv[1]);console.log(JSON.stringify(ps.map(p=>{let [volume,velocity,temperature,inertia,externalPressure,spring,damping,heatConductance,ambientTemperature,duration,steps]=p;
let r=f({initial:{volume,velocity,temperature},inertia,externalPressure,spring,damping,heatConductance,ambientTemperature,duration,steps});
return r.status==='complete'?[r.final.volume,r.final.velocity,r.final.temperature,r.ledger.rawHeatIntoGas,r.ledger.rawWorkByGas,r.ledger.dampingEnergyToBath,r.entropyProduction,r.refinementIndicator]:null;})));"""
    out=json.loads(subprocess.check_output(['node','--input-type=module','-e',code,payload],cwd=root,text=True))
    maxerr=0.;ratio=0.
    for p,a in zip(cases(),out):
        assert a is not None,p
        V,u,T,m,pe,k,d,h,Ta,duration,_=p
        def rhs(_,s):
            v,w,t,*_=s;q=h*(Ta-t);work=t/v*w;loss=d*w*w
            return [w,(t/v-pe-k*(v-1)-d*w)/m,(q-work)/1.5,q,work,loss,h*(Ta-t)**2/(Ta*t)+loss/Ta]
        ref=solve_ivp(rhs,(0,duration),[V,u,T,0,0,0,0],method='DOP853',rtol=2e-13,atol=2e-15)
        assert ref.success
        err=max(abs(x-y)/max(1,abs(x),abs(y)) for x,y in zip(a[:7],ref.y[:,-1]) if x is not None)
        assert err<=max(5*a[7],1e-11),(p,err,a[7])
        maxerr=max(maxerr,err);ratio=max(ratio,err/max(a[7],1e-11))
    print(len(out),'independent continuous DOP853 cases, max scaled discrepancy',maxerr,'max ratio to path refinement indicator',ratio)
if __name__=='__main__':
    if '--validate-runtime' in sys.argv:validate_runtime()
    else:
        identities();path=Path(__file__).with_name('force-driven-ideal-piston-fixtures.txt');path.write_text(generate());print(len(path.read_text().splitlines()),'100-digit exact split fixtures + 3 symbolic identities')
