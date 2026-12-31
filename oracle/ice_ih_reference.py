"""Independent complex arbitrary-precision Ice Ih and fluid-Gibbs root reference.

Primary IAPWS R10-06(2009), equation (1), Tables 1–6:
https://iapws.org/public/documents/S1atB/Ice-Rev2009.pdf
IAPWS R14-08(2011), equations (1),(6),(7a-b), Table 3:
https://iapws.org/public/documents/MdUFK/MeltSub2011.pdf
International Association for the Properties of Water and Steam, attribution.
"""
from pathlib import Path
import math,random,sys
import mpmath as mp
import sympy as sp
from iapws95_reference import p_and_g,state as fluid_state,R
mp.mp.dps=75
M=mp.mpf
TT=M('273.16');PT=M('611.657');P0=M('101325');S0=M('-3327.33756492168')
G=list(map(M,['-632020.233335886','.655022213658955','-1.89369929326131e-8','3.39746123271053e-15','-5.56464869058991e-22']))
def C(a,b):return mp.mpc(M(a),M(b))
T1=C('.0368017112855051','.0510878114959572');T2=C('.337315741065416','.335449415919309')
R1=C('44.7050716285388','65.6876847463481');R20=C('-72.5974574329220','-78.1008427112870');R21=C('-5.57107698030123e-5','4.64578634580806e-5');R22=C('2.34801409215913e-11','-2.85651142904972e-11')
MA=list(map(M,['1195393.37','80818.3159','3338.26860']));MB=list(map(M,['3','25.75','103.75']))
SA=list(map(M,['-21.2144006','27.3203819','-6.10598130']));SB=list(map(M,['.00333333333','1.20666667','1.70333333']))
def g_ice(T,p):
    x=(p-P0)/PT;tau=T/TT
    def f(t):return (t-tau)*mp.log(t-tau)+(t+tau)*mp.log(t+tau)-2*t*mp.log(t)-tau**2/t
    return mp.polyval(G[::-1],x)-S0*T+TT*mp.re(R1*f(T1)+(R20+R21*x+R22*x*x)*f(T2))
def ice_state(T,p):
    T,p=M(T),M(p)
    g=g_ice(T,p);gt=mp.diff(lambda x:g_ice(x,p),T);gp=mp.diff(lambda x:g_ice(T,x),p)
    gtt=mp.diff(lambda x:g_ice(x,p),T,2);gpp=mp.diff(lambda x:g_ice(T,x),p,2);gtp=mp.diff(g_ice,(T,p),(1,1))
    h=g-T*gt
    return [g,gp,gt,gpp,gtp,gtt,h,g-p*gp,h-p*gp,-gt,-T*gtt,1/gp,gtp/gp,-gtp/gpp,-gpp/gp,(gtp**2-gtt*gpp)/(gp*gtt)]
def melt(T):
    theta=T/TT;return PT*(1+mp.fsum(a*(1-theta**b) for a,b in zip(MA,MB)))
def sub(T):
    theta=T/TT;return PT*mp.exp(mp.fsum(a*theta**b for a,b in zip(SA,SB))/theta)
def sub_u(T):
    x=TT/T;z=130/T
    return mp.sqrt(M('1.1e-5')**2+(M('.01')*(x-1))**2+(M('4e-4')*(x-1-mp.log(x)) if T>130 else M('1.4e-4')+M('.04')*(z-1-mp.log(z)))**2)
def phase_root(T,k):
    T=M(T);p0=(melt if k else sub)(T);rho0=M(1030) if k else p0/(R*T)
    # Two independent full equations on raw pressure and density; no production
    # nested bracket or analytic derivative recurrence is reused.
    def residual(p,rho):
        pf,gf=p_and_g(T,rho)
        return (pf-p)/(R*T*322),(gf-g_ice(T,p))/(R*T)
    p,rho=mp.findroot(residual,(p0,rho0),tol=M('1e-55'),verify=True)
    f=fluid_state(T,rho);i=ice_state(T,p);ds=f[4]-i[9];dh=f[5]-i[6];dv=1/rho-i[1]
    return [p,rho,i[0],f[2],dh,ds,dv,ds/dv]
def encoded(a):return ','.join(format(float(x),'.17g') for x in a)
def fixtures():
    rows=[];rng=random.Random(570038)
    def add(k,ins,outs):rows.append(f'{k}|{encoded(ins)}|{encoded(outs)}')
    for t,p in [(273.16,611.657),(273.152519,101325),(100,1e8)]+[(rng.uniform(100,273.16),10**rng.uniform(-20,8)) for _ in range(36)]+[(rng.uniform(100,273.16),rng.uniform(0,1e8))for _ in range(24)]:
        add('I',[t,p],ice_state(t,p))
    for i in range(48):
        k=i%2;t=rng.uniform(251.165 if k else 50,273.16);T=M(t);f=melt if k else sub
        p=f(T);add('B',[t,k],[p,mp.diff(f,T),M('.02') if k else sub_u(T),mp.log(p/PT)])
    for k,temps in [(1,[266.,270.,273.,273.152519,273.159999,273.16]+[rng.uniform(266,273.16)for _ in range(10)]),(0,[230.,250.,260.,273.15,273.16]+[rng.uniform(230,273.16)for _ in range(10)])]:
        for t in temps:add('G',[t,k],phase_root(t,k))
    return '\n'.join(rows)+'\n'
def symbolic():
    T,p=sp.symbols('T p',positive=True);g=sp.Function('g')(T,p);v=sp.diff(g,p);s=-sp.diff(g,T);h=g+T*s;u=h-p*v;f=g-p*v
    assert sp.simplify(h-g-T*s)==0
    assert sp.simplify(u-f-T*s)==0
    assert sp.simplify(sp.diff(s,p)+sp.diff(v,T))==0
    assert sp.simplify(sp.diff(h,T)-T*sp.diff(s,T))==0
    assert sp.simplify(sp.diff(h,p)-(v-T*sp.diff(v,T)))==0
    return 5
def check_stored(values):
    max_p=max_g=0.
    for t,p,rho,tol in values:
        pf,gf=p_and_g(M(t),M(rho));gi=g_ice(M(t),M(p))
        dp=float(abs(pf-M(p)));dg=float(abs(gf-gi));max_p=max(max_p,dp);max_g=max(max_g,dg)
        assert dp<=tol,(t,p,dp,tol)
        assert dg<=1e-5,(t,p,dg)
    print(len(values),'actual stored-density roots: max pressure residual Pa',max_p,'max Gibbs residual J/kg',max_g)
def validate_runtime():
    import subprocess,json
    code="""import {iceIhGibbsCoexistence as c} from './js/ice-ih.js';
    const pts=[];for(let i=0;i<=200;i++)pts.push(['melting',266+(273.16-266)*i/200],['sublimation',230+(273.16-230)*i/200]);
    for(let i=1;i<=400;i++)pts.push(['melting',273.06+.1*i/400]);
    let count=0;const selected=[];for(let i=0;i<pts.length;i++){
     const [kind,T]=pts[i],a=c(T,kind);count+=a.densityPolishCount;
     if(a.densityPolishCount>0||i%10===0)selected.push([T,a.pressure,a.fluid.rho,a.fluidPressureComparisonTolerance]);
    }console.log(JSON.stringify({count,selected}));"""
    root=Path(__file__).resolve().parent.parent
    result=json.loads(subprocess.check_output(['node','--input-type=module','-e',code],cwd=root,text=True))
    print('Actual JS intermediate density polishes',result['count']);check_stored(result['selected'])
def validate_inverse():
    import subprocess,json
    code="""import {iceIhGibbsBoundaryTemperature as t} from './js/ice-ih.js';
    const pts=[[101325,'melting'],[1e7,'melting'],[100,'sublimation'],[10,'sublimation'],[611.654771007894,'melting'],[611.654771007894,'sublimation']];
    console.log(JSON.stringify(pts.map(([p,k])=>{const a=t(p,k);return [p,k,a.T,a.fluid.rho,a.referenceTemperature,a.fluidPressureComparisonTolerance]})))"""
    root=Path(__file__).resolve().parent.parent
    values=json.loads(subprocess.check_output(['node','--input-type=module','-e',code],cwd=root,text=True))
    for p,k,t,rho,rt,tol in values:
        P=M(p)
        def residual(T,r):
            pf,gf=p_and_g(T,r)
            return (pf-P)/(R*T*322),(gf-g_ice(T,P))/(R*T)
        true_t,true_r=mp.findroot(residual,(M(t),M(rho)),tol=M('1e-55'),verify=True)
        pf,gf=p_and_g(M(t),M(rho));gi=g_ice(M(t),P)
        assert abs(true_t-M(t))<=M('1e-9') and abs(pf-P)<=tol and abs(gf-gi)<=1e-5
        if p==101325:
            tr=mp.findroot(lambda T:melt(T)-P,M(rt),tol=M('1e-55'))
            assert abs(tr-M(rt))<=M('1e-10')
            print('1 atm independent exact-decimal T',mp.nstr(true_t,25),'correlation T',mp.nstr(tr,25),'actual stored-density residuals',float(pf-P),float(gf-gi))
    print(len(values),'fixed-pressure two-EOS independent inverse roots pass')
if __name__=='__main__':
    if '--validate-inverse' in sys.argv:
        validate_inverse();sys.exit(0)
    if '--validate-runtime' in sys.argv:
        validate_runtime();sys.exit(0)
    data=fixtures();path=Path(__file__).with_name('ice-ih-fixtures.txt')
    if '--write' in sys.argv:path.write_text(data)
    else:assert path.read_text()==data
    print(len(data.splitlines()),'independent 75-digit cases and',symbolic(),'SymPy identities')
