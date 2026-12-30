"""Independent SymPy derivatives and 100-digit state/mixture references."""
from pathlib import Path
import math
import mpmath as mp
import sympy as sp
mp.mp.dps=100;M=mp.mpf
def f(x):
    if x is None:return '-'
    v=float(x)
    return '-' if not math.isfinite(v) else format(v,'.17g')
def row(xs):return ','.join(f(x) for x in xs)
def stored(xs):return [M(float(v)) for v in xs]
S,V,N,T,P,c,T0,v0,s0=sp.symbols('S V N T P c T0 v0 s0',real=True)
sTV=s0+c*sp.log(T/T0)+sp.log(V/(N*v0))
sTP=s0+(c+1)*sp.log(T/T0)+sp.log(T0/(P*v0))
tSV=T0*sp.exp((S/N-s0-sp.log(V/(N*v0)))/c)
tSP=T0*sp.exp((S/N-s0-sp.log(T0/(P*v0)))/(c+1))
pot=[(c*N*tSV,[S,V,N]),((c+1)*N*tSP,[S,P,N]),(N*T*(c-sTV),[T,V,N]),(N*T*(c+1-sTP),[T,P,N])]
functions=[]
for expr,variables in pot:
    grad=[sp.diff(expr,z) for z in variables];hess=sp.hessian(expr,variables)
    for i in range(3):
        for j in range(3):assert sp.simplify(sp.diff(grad[i],variables[j])-sp.diff(grad[j],variables[i]))==0
    functions.append(sp.lambdify([*variables,c,T0,v0,s0],[expr,*grad,*list(hess)],'mpmath'))
# Analytic EOS/differential identities derived with SymPy; no synthetic Z.
assert sp.simplify(sp.diff(pot[0][0],S)-tSV)==0
assert sp.simplify(sp.diff(pot[0][0],V)+N*tSV/V)==0
assert sp.simplify(sp.diff(pot[0][0],N)-tSV*(c+1-S/N))==0
assert sp.simplify(sp.diff(pot[2][0],T)+N*sTV)==0
assert sp.simplify(sp.diff(pot[3][0],P)-N*T/P)==0
cases=[]
for name,args in [
 ('ordinary',[2,3,4,1.5,1,1,0]),('plane',[3,5,2,1,2,3,.25]),('reference',[2,6,3,1.5,2,2,0]),
 ('negative-s',[.01,2,3,2,1,.5,-2]),('different-reference',[.7,4.3,5.2,2.75,1.3,.4,3.2]),
 ('high-scale',[1e40,1e-40,1e40,1.5,1,1,0]),('low-scale',[1e-40,1e40,1e-40,1.5,1,1,0]),
 ('near-reference',[1+2**-40,1+2**-39,1,1.5,1,1,0]),
 ('noninteger-amount',[5,.25,.01,1.2,2,3,-1]),('gas-large-v0',[1e-30,1e30,1e-10,3,1e20,1e30,5])
]:
    t,v,n,cv,t0,vr,sr=stored(args)
    ss=n*(sr+cv*mp.log(t/t0)+mp.log(v/(n*vr)));p=n*t/v
    states=[[ss,v,n],[ss,p,n],[t,v,n],[t,p,n]]
    allp=[fun(*a,cv,t0,vr,sr) for fun,a in zip(functions,states)]
    mu=allp[0][3]
    cases.append('|'.join(['I',name,row([t,v,n,cv,t0,vr,sr]),row([ss,p,mu]),*(row(a) for a in allp)]))
# Binary regular-solution free energy and chemical potential derivatives.
x,kt,w,mA,mB=sp.symbols('x kt w mA mB',real=True)
g=x*mA+(1-x)*mB+kt*(x*sp.log(x)+(1-x)*sp.log(1-x))+w*x*(1-x)
assert sp.simplify(g+(1-x)*sp.diff(g,x)-(mA+kt*sp.log(x)+w*(1-x)**2))==0
assert sp.simplify(g-x*sp.diff(g,x)-(mB+kt*sp.log(1-x)+w*x*x))==0
assert sp.simplify(sp.diff(g,x,2)-(kt/(x*(1-x))-2*w))==0
for name,args in [('ideal',[.25,2,10,1,-2,0]),('regular',[.2,1,10,-1,2,3]),('attractive',[.7,2,3,0,1,-4]),
 ('pure-A',[1,2,5,3,2,1]),('pure-B',[0,2,5,3,2,1]),('critical',[.5,1,2,0,0,2]),
 ('unstable',[.5,1,2,1,2,4]),('tiny-fraction',[1e-300,1e40,1e40,1,2,0]),
 ('tiny-solute',[1e-200,1e-40,1e40,0,0,1e40]),('huge-chi',[.1,1e-40,10,2,3,1e40])]:
    xx,t,n,ma,mb,om=stored(args);b=1-xx
    la=None if xx==0 else mp.log(xx);lb=None if xx==1 else mp.log1p(-xx)
    entropy=-((0 if la is None else xx*la)+(0 if lb is None else b*lb))
    ip=-t*entropy;ep=om*xx*b;mix=ip+ep
    def comp(l,q,mu):
        if l is None:return [None,0,None,None]
        d=t*l+om*q*q;logact=l+om/t*q*q
        activity=mp.exp(logact) if abs(logact)<1000 else (None if logact>0 else 0)
        return [logact,None if activity is not None and float(activity)==0.0 else activity,d,mu+d]
    curvature=None if xx==0 or xx==1 else t/(xx*b)-2*om
    cases.append('|'.join(['M',name,row([xx,t,n,ma,mb,om]),row(comp(la,b,ma)+comp(lb,xx,mb)+[entropy,n*entropy,ip,ep,mix,n*ip,n*ep,n*mix,n*(xx*ma+b*mb+mix),curvature])]))
for chi0 in [0,1.5,2,2+1e-14,2+1e-10,2.001,2.1,3,5,20,100,700,701]:
    chi=M(float(chi0))
    if abs(chi-2)<=64*M(2)**-52*max(2,abs(chi)):status='critical-unresolved';spino=bino=logit=None
    elif chi<2:status='single-phase';spino=bino=logit=None
    else:
        spino=1/chi/(1+mp.sqrt(1-2/chi))
        if chi>700:status='binodal-unresolved';bino=logit=None
        else:
            status='coexistence';lo=M(0);hi=chi
            for _ in range(400):
                y=(lo+hi)/2
                if y/mp.tanh(y/2)>chi:hi=y
                else:lo=y
            logit=(lo+hi)/2;bino=1/(1+mp.exp(logit))
    cases.append('|'.join(['B','chi-'+f(chi),f(chi),status,row([spino,bino,logit])]))
for name,args in [('ordinary',[1,2,1,100]),('empty',[2,1,.01,100]),('filled',[1,2,.01,100]),('half',[1,1,1,10]),
 ('scaled-tail',[750e30,0,1e30,1e9]),('extreme',[1e40,-1e40,1e-40,1e9]),('hole-tail',[0,750,1,1e9])]:
    e,mu,t,n=stored(args);x=(e-mu)/t;q=mp.exp(-abs(x));ld=mp.log1p(q);lp=-x-ld if x>=0 else -ld;lh=-ld if x>=0 else x-ld;p=mp.exp(lp)
    L=n*(max(0,-x)+ld);ground=n*min(0,e-mu);rel=-n*t*ld
    cases.append('|'.join(['G',name,row([e,mu,t,n]),row([x,p,lp,n*p,n*mp.exp(lp+lh),L,ground+rel,rel,ground,n*mp.exp(lp+lh)/t])]))
for name,args in [('ordinary',[2,3,math.log(4),math.log(5),2]),('vacant',[0,4,math.log(2),math.log(7),1]),('large-count',[10000,1,2,-3,1]),('empty',[0,0,1,-2,1])]:
    na,nb,la,lb,t=stored(args);fa=mp.loggamma(na+1);fb=mp.loggamma(nb+1);L=na*la+nb*lb-fa-fb;lm=mp.loggamma(na+nb+1)-fa-fb
    cases.append('|'.join(['Z',name,row(args),row([L,-t*L,fa,fb,lm,t*(mp.log(na+1)-la),t*(mp.log(nb+1)-lb),None if na==0 else t*(mp.log(na)-la),None if nb==0 else t*(mp.log(nb)-lb)])]))
path=Path(__file__).with_name('thermodynamic-potentials-fixtures.txt');text='\n'.join(cases)+'\n'
if '--write' in __import__('sys').argv:path.write_text(text)
else:assert path.read_text()==text
print(f'{len(cases)} independent SymPy/100-digit state, gradient/Hessian, mixture, binodal and grand model fixtures')
