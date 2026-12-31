"""Independent decimal-coefficient upper-subcritical phase roots and checks.
Reuse the previously independently reviewed full Helmholtz mpmath reference,
not production analytic derivative code. Exact stored binary64 T/rho inputs."""
from pathlib import Path
import math,random,json,subprocess,sys
import mpmath as mp
import sympy as sp
try:
    from .iapws95_reference import coexist,p_and_g,R,encode
except ImportError:
    from iapws95_reference import coexist,p_and_g,R,encode
mp.mp.dps=90

def generate():
    rng=random.Random(8838)
    ts=[635.,math.nextafter(635.,math.inf),636.,638.,640.,642.,644.,645.,646.,646.5,646.8,646.89,math.nextafter(646.9,-math.inf),646.9]
    ts += [rng.uniform(635,646.9) for _ in range(18)]
    ts += [646.9-rng.uniform(0,.1) for _ in range(10)]
    return '\n'.join(f"{encode([t])}|{encode(coexist(t))}" for t in ts)+'\n'

def identities():
    l,v,sl,sv,p,g,rt,rc=sp.symbols('l v sl sv p g rt rc',positive=True)
    # Absolute inverse-Jacobian majorants follow by triangle inequality.
    fp,fg=sp.symbols('fp fg',real=True)
    dl=(-fp+v*fg)/((l-v)*sl);dv=(-fp+l*fg)/((l-v)*sv)
    assert sp.simplify(l*sl*dl-v*sv*dv+fp)==0
    assert sp.simplify(sl*dl-sv*dv+fg)==0
    H1,H2,G1,G2,S1,S2,T=sp.symbols('H1 H2 G1 G2 S1 S2 T')
    assert sp.expand((H2-H1-T*(S2-S1)).subs({H1:G1+T*S1,H2:G2+T*S2}))==G2-G1

def validate_runtime():
    code="""import {iapws95UpperSubcriticalCoexistence as c} from './js/iapws95-water.js';
const ts=[...Array.from({length:101},(_,i)=>635+11.9*i/100),...Array.from({length:60},(_,i)=>646.9-.1*i/59)];
console.log(JSON.stringify(ts.map(t=>{let z=c(t);return [t,z.liquid.rho,z.vapour.rho,z.pressureComparisonTolerance,z.gibbsComparisonTolerance]})));"""
    root=Path(__file__).resolve().parent.parent
    states=json.loads(subprocess.check_output(['node','--input-type=module','-e',code],cwd=root,text=True))
    maxp=maxg=0.
    for t,l,v,pt,gt in states:
        pl,gl=p_and_g(mp.mpf(t),mp.mpf(l));pv,gv=p_and_g(mp.mpf(t),mp.mpf(v))
        dp,dg=float(abs(pl-pv)),float(abs(gl-gv))
        assert dp<=pt and dg<=gt,(t,dp,dg,pt,gt)
        maxp=max(maxp,dp);maxg=max(maxg,dg)
    print(len(states),'actual stored-density decimal-coefficient residuals, max |delta p|',maxp,'Pa, |delta g|',maxg,'J/kg')

if __name__=='__main__':
    if '--validate-runtime' in sys.argv:validate_runtime()
    else:
        identities();p=Path(__file__).with_name('iapws95-upper-subcritical-fixtures.txt');p.write_text(generate());print(len(p.read_text().splitlines()),'90-digit phase roots + 3 symbolic identities')
