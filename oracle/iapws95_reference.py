"""Independent numerical differentiation of full R6-95(2018) Helmholtz EOS.

Uses exact decimal IAPWS constants, mpmath 75-digit arbitrary precision and
actual stored input floats. Production uses analytic derivative recurrences.
The independent coexistence solver is mpmath findroot on raw densities.
"""
from pathlib import Path
from collections import defaultdict
import math,random,sys
import mpmath as mp
import sympy as sp
mp.mp.dps=75
M=mp.mpf
R=M('461.51805');TC=M('647.096');RC=M(322)
rows=defaultdict(list)
for line in Path(__file__).with_name('iapws95-coefficients.txt').read_text().splitlines():
    if not line or line.startswith('#'):continue
    k,*r=line.split();rows[k].append(list(map(M,r)))
def ideal(d,t):
    i=rows['I']
    return mp.log(d)+i[0][0]+i[1][0]*t+i[2][0]*mp.log(t)+mp.fsum(n*mp.log1p(-mp.exp(-g*t)) for n,g in i[3:])
def residual(d,t):
    return mp.fsum(n*d**a*t**b*(mp.exp(-d**c) if c else 1) for n,a,b,c in rows['P'])+mp.fsum(n*d**di*t**ti*mp.exp(-al*(d-e)**2-be*(t-ga)**2) for n,di,ti,al,be,ga,e in rows['G'])+mp.fsum(n*d*((1-t+A*((d-1)**2)**(1/(2*beta)))**2+B*((d-1)**2)**a)**b*mp.exp(-C*(d-1)**2-D*(t-1)**2) for n,a,b,B,C,D,A,beta in rows['N'])
def diffvec(f,d,t):
    return [f(d,t),mp.diff(lambda x:f(x,t),d),mp.diff(lambda x:f(d,x),t),mp.diff(lambda x:f(x,t),d,2),mp.diff(lambda x:f(d,x),t,2),mp.diff(f,(d,t),(1,1))]
def state(T,rho):
    T,rho=M(T),M(rho);d,t=rho/RC,TC/T
    i,r=diffvec(ideal,d,t),diffvec(residual,d,t)
    phi=i[0]+r[0];tt=i[2]+r[2];ttt=i[4]+r[4];z=1+d*r[1];k=1+2*d*r[1]+d*d*r[3]
    cv=-R*t*t*ttt;thermal=z-d*t*r[5];pressure=rho*R*T*z
    return [pressure,R*T*phi,R*T*(phi+z),R*T*t*tt,R*(t*tt-phi),R*T*(t*tt+z),cv,cv+R*thermal**2/k,R*T*k,rho*R*thermal]+i+r
def p_and_g(T,rho):
    d,t=rho/RC,TC/T
    r=residual(d,t);z=1+d*mp.diff(lambda x:residual(x,t),d)
    return rho*R*T*z,R*T*(ideal(d,t)+r+z)
# Independent ancillary values only as initial approximate densities.
A=list(map(M,['1.99274064','1.09965342','-.510839303','-1.75493479','-45.5170352','-674694.450']))
B=list(map(M,['-2.03150240','-2.68302940','-5.38626492','-17.2991605','-44.7586581','-63.9201063']))
def guesses(T):
    t=1-T/TC
    return RC*(1+mp.fsum(a*t**(M(k)/3) for a,k in zip(A,[1,2,5,16,43,110]))),RC*mp.exp(mp.fsum(b*t**(M(k)/6) for b,k in zip(B,[2,4,8,18,37,71])))
def coexist(T):
    T=M(T);l0,v0=guesses(T)
    def f(l,v):
        pl,gl=p_and_g(T,l);pv,gv=p_and_g(T,v)
        return (pl-pv)/(RC*R*T),(gl-gv)/(R*T)
    l,v=mp.findroot(f,(l0,v0),tol=M('1e-58'),verify=True)
    L,V=state(T,l),state(T,v);ds=V[4]-L[4];dh=V[5]-L[5];dv=1/v-1/l
    return [V[0],l,v,L[5],V[5],L[4],V[4],dh,ds,dv,ds/dv]
def encode(xs):return ','.join(format(float(x),'.17g') for x in xs)
def fixtures():
    rng=random.Random(560038)
    data=[]
    temps=[273.16,275.,300.,373.1243,450.,500.,600.,625.,635.]+[rng.uniform(273.16,635.) for _ in range(24)]
    for t in temps:
        v=coexist(t);data.append(f'C|{encode([t])}|{encode(v)}')
    for i in range(50):
        t=rng.uniform(273.16,635.);l,v=guesses(M(t))
        branch=i%2;rho=float(l*M(rng.uniform(1.001,min(1.08,1200/float(l)))) if branch else v*M(rng.uniform(.05,.98)))
        vals=state(t,rho)
        if vals[0]<=1e9 and vals[0]>0: data.append(f'S|{encode([t,rho,branch])}|{encode(vals)}')
    return '\n'.join(data)+'\n'
def symbolic():
    # Analytic derivative identities for any differentiable specific f(T,rho).
    T,rho=sp.symbols('T rho',positive=True)
    f=sp.Function('f')(T,rho);p=rho**2*sp.diff(f,rho);s=-sp.diff(f,T);u=f+T*s;g=f+p/rho;h=u+p/rho
    assert sp.simplify(sp.diff(g,rho)-sp.diff(p,rho)/rho)==0
    assert sp.simplify(sp.diff(u,T)-T*sp.diff(s,T))==0
    assert sp.simplify(h-g-T*s)==0
    assert sp.simplify(sp.diff(p,T)+rho**2*sp.diff(s,rho))==0
    L,V,dl,dv,fl,fg=sp.symbols('L V dl dv fl fg',nonzero=True)
    dx=(-fl+V*fg)/((L-V)*dl);dy=(-fl+L*fg)/((L-V)*dv)
    assert sp.simplify(L*dl*dx-V*dv*dy+fl)==0
    assert sp.simplify(dl*dx-dv*dy+fg)==0
    return 6
def optional_coolprop():
    try:from CoolProp.CoolProp import PropsSI
    except ImportError:return None
    return [PropsSI('P','T',t,'Q',0,'Water') for t in [275,450,625]]
def validate_runtime():
    # Inspect actual returned *stored densities*, not just high precision
    # reference roots. JS source remains independent of this Python oracle.
    import subprocess,json
    code="""import {iapws95Coexistence as c} from './js/iapws95-water.js';
    const ts=[273.16,...Array.from({length:100},(_,i)=>273.16+i*.3),
      ...Array.from({length:50},(_,i)=>273.16+10**(-10+i/10))];
    const fine=Array.from({length:2001},(_,i)=>273.16+.1*i/2000);
    const selected=fine.map(t=>c(t)).filter(a=>a.polished);
    console.log(JSON.stringify([...ts.map(t=>c(t)),...selected].map(a=>[a.T,a.liquid.rho,a.vapour.rho,a.pressureComparisonTolerance])))"""
    root=Path(__file__).resolve().parent.parent
    values=json.loads(subprocess.check_output(['node','--input-type=module','-e',code],cwd=root,text=True))
    largest=0.
    for t,l,v,tol in values:
        pl,gl=p_and_g(M(t),M(l));pv,gv=p_and_g(M(t),M(v))
        greatest=float(abs(pl-pv));largest=max(largest,greatest)
        assert greatest<=tol,(t,greatest,tol)
        assert abs(gl-gv)<=max(M('3e-7'),M(t)*R*M('2e-12')),(t,gl-gv)
    print(len(values),'near-triple actual JS stored-density exact-decimal comparisons; largest |delta p| Pa',largest)
if __name__=='__main__':
    if '--validate-runtime' in sys.argv:
        validate_runtime();sys.exit(0)
    v=fixtures();out=Path(__file__).with_name('iapws95-water-fixtures.txt')
    if '--write' in sys.argv:out.write_text(v)
    else:assert out.read_text()==v
    print(len(v.splitlines()),'independent 75-digit cases;',symbolic(),'SymPy identities; optional actual CoolProp',optional_coolprop())
