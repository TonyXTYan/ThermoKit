"""Independent exact symbolic and 100-digit thermal expansion references."""
from pathlib import Path
import random,math
import mpmath as mp
import sympy as sp
mp.mp.dps=100;M=mp.mpf
def stored(v):return [M(float(x)) for x in v]
def row(v):return ','.join('-' if x is None else format(float(x),'.17g') for x in v)
# Independent integral, water response and beam force/moment derivation.
t,f,u,r,a,b=sp.symbols('t f u r a b',real=True)
assert sp.simplify(sp.integrate(a+b*(t-r),(t,f,u))-(u-f)*(a+b*((f+u)/2-r)))==0
tm,aa,cc,dd=sp.symbols('tm aa cc dd',real=True)
df=(t-tm)**2*(t+aa)/(cc*(t+dd))
assert sp.simplify(sp.diff(df,t)-(t-tm)*(2*(t+aa)/(cc*(t+dd))+(t-tm)*(dd-aa)/(cc*(t+dd)**2)))==0
# Independent unit-width integration of stresses through two layers.
z,t1,t2,E1,E2,e1,e2,e0,k=sp.symbols('z t1 t2 E1 E2 e1 e2 e0 k',real=True)
N=sp.integrate(E1*(e0+k*z-e1),(z,-t1,0))+sp.integrate(E2*(e0+k*z-e2),(z,0,t2))
MM=sp.integrate(z*E1*(e0+k*z-e1),(z,-t1,0))+sp.integrate(z*E2*(e0+k*z-e2),(z,0,t2))
A=E1*t1+E2*t2;B=(E2*t2**2-E1*t1**2)/2;D=(E1*t1**3+E2*t2**3)/3
assert sp.simplify(N-(A*e0+B*k-E1*t1*e1-E2*t2*e2))==0
assert sp.simplify(MM-(B*e0+D*k+E1*t1*t1*e1/2-E2*t2*t2*e2/2))==0
def law(a):
    f,t,r,x,s=a
    m=x+s*((f+t)/2-r);return (t-f)*m,x+s*(f-r),x+s*(t-r),m
def solid(a):
    l,af,at,m=law(a[:5]);L,A,V,rho=a[5:];f=mp.expm1(l);g=mp.expm1(2*l);h=mp.expm1(3*l)
    return [l,af,at,m,f,g,h,L*mp.exp(l),A*mp.exp(2*l),V*mp.exp(3*l),L*f,A*g,V*h,rho*mp.exp(-3*l),rho*V]
def liquid(a):
    l,af,at,m=law(a[:5]);V,rho=a[5:];f=mp.expm1(l)
    return [l,af,at,m,f,V*mp.exp(l),V*f,rho*mp.exp(-l),rho*V]
TM,AA,CC,DD,RHO=stored([3.983035,301.797,522528.9,69.34881,999.97495])
def water(t):
    f=(t-TM)**2*(t+AA)/(CC*(t+DD));df=mp.diff(lambda x:(x-TM)**2*(x+AA)/(CC*(x+DD)),t)
    return RHO*(1-f),M(0) if t==TM else df/(1-f),f
def waterexp(a):
    t,u,V=a;r0,b0,f0=water(t);r1,b1,f1=water(u);f=(f1-f0)/(1-f1)
    return [r0,b0,r1,b1,f,1+f,V*f,V*(1+f),r0*V]
def beam(a):
    l1=law(a[:5])[0];l2=law(a[7:12])[0];t1,E1=a[5:7];t2,E2=a[12:14];L=a[14]
    e1=mp.expm1(l1);e2=mp.expm1(l2);A=E1*t1+E2*t2;B=(E2*t2*t2-E1*t1*t1)/2;D=(E1*t1**3+E2*t2**3)/3
    N=E1*t1*e1+E2*t2*e2;M0=(E2*t2*t2*e2-E1*t1*t1*e1)/2
    e0,k=mp.lu_solve(mp.matrix([[A,B],[B,D]]),mp.matrix([N,M0]));
    if e1==e2:e0=e1;k=M(0)
    zb=B/A;neutral=e0+k*zb;ei=D-B*B/A
    stress=[E1*(e0-k*t1-e1),E1*(e0-e1),E2*(e0-e2),E2*(e0+k*t2-e2)]
    angle=k*L;X=L if k==0 else mp.sin(angle)/k;Y=0 if k==0 else (1-mp.cos(angle))/k
    return [e1,e2,e2-e1,zb,neutral,e0,k,ei,*stress,angle,X,Y,None if k==0 else 1/abs(k)]
def bond(a):
    h,b,c,t,S,N=a;N=int(N);dx=S/N;coords=[dx*j for j in range(-N,N+1)]
    weights=[mp.exp(-(h*x*x+b*x**3+c*x**4)/t)*(M('.5') if abs(j)==N else 1) for j,x in zip(range(-N,N+1),coords)]
    Z=mp.fsum(weights);mean=mp.fsum(x*w for x,w in zip(coords,weights))/Z
    sec=mp.fsum(x*x*w for x,w in zip(coords,weights))/Z;var=mp.fsum((x-mean)**2*w for x,w in zip(coords,weights))/Z
    return [mean,var,sec,mp.log(dx*Z),2*max(weights[0],weights[-1]),dx]
cases=[]
def add(kind,name,args,fn):cases.append('|'.join([kind,name,row(args),row(fn(stored(args)))]))
samples=[('ordinary',[293.15,313.15,293.15,23.1e-6,0]),('cool',[320,250,293.15,1e-5,1e-8]),('negative',[100,300,200,-1e-5,1e-8]),('zero',[293.15,293.15,293.15,1e-5,0]),('near',[293.15,math.nextafter(293.15,math.inf),293.15,2e-5,0]),('symmetric',[100,300,200,0,1e-7]),('tiny-alpha',[293.15,300,293.15,1e-30,0]),('nonlinear',[100,400,200,1e-4,1e-6])]
rng=random.Random(2250)
for n in range(40):
    f=rng.uniform(200,400);t=rng.uniform(200,400);a=rng.uniform(-1e-4,1e-4);b=rng.uniform(-1e-7,1e-7)
    samples.append((f'random-{n}',[f,t,293.15,a,b]))
for name,a in samples:
    add('I',name,a+[.1,.01,.001,2700],solid)
    if name in ('ordinary','cool','negative','zero','near','symmetric','tiny-alpha','nonlinear'):add('L',name,a+[.002,1000],liquid)
for name,t,u in [('zero',0,0),('to-maximum',0,3.983035),('near-max-lower',math.nextafter(3.983035,0),3.983035),('near-max-upper',3.983035,math.nextafter(3.983035,math.inf)),('warm',4,40),('cool',40,4),('anomaly',0,4),('asym',2,6),('tiny',10,math.nextafter(10,math.inf))]:
    add('W',name,[t,u,.001],waterexp)
def fit(a):
    sb=law(a[:5])[0];sr=law(a[6:11])[0];bd=a[5];rd=a[11]
    return [bd*mp.exp(sb),rd*mp.exp(sr),bd*mp.expm1(sb),rd*mp.expm1(sr),rd-bd,rd*mp.exp(sr)-bd*mp.exp(sb)]
for name,a,b,bd,rd in [('clear',samples[0][1],samples[1][1],.01,.011),('touch',samples[0][1],samples[0][1],1,1),('interference',samples[0][1],samples[4][1],1,1),('tiny-diff',[293,303,293,1e-5,0],[293,303,293,math.nextafter(1e-5,math.inf),0],1,1)]:
    add('F',name,a+[bd]+b+[rd],fit)
def stress(a):
    l=law(a[:5])[0];th=mp.expm1(l);E,i=a[5:];m=i-th
    return [th,i,m,E*m,E*m*m/2]
for name,a in samples[:7]:add('C',name,a+[100e9,0],stress)
add('C','nonlinear-elastic',[280,320,293.15,1e-5,1e-7,100e9,0],stress)
for name,l1,l2,t1,t2,E1,E2,L in [
 ('equal',[293,303,293,1e-5,0],[293,303,293,1e-5,0],.001,.001,1e11,1e11,.1),
 ('bimetal',[293,303,293,1e-5,0],[293,303,293,2e-5,0],.001,.001,1e11,1e11,.1),
 ('asymmetric',[280,320,293,1e-5,1e-8],[280,320,293,3e-5,-1e-8],.002,.0005,8e10,2e11,.1),
 ('tiny',[293,303,293,1e-5,0],[293,303,293,math.nextafter(1e-5,math.inf),0],.001,.001,1e11,1e11,.1),
 ('contrast',[293,303,293,1e-5,0],[293,303,293,2e-5,0],1e-6,.01,1e3,1e13,.1)]:
    add('B',name,l1+[t1,E1]+l2+[t2,E2,L],beam)
for name,p in [('sym',[100,0,10,300,5,256]),('asym',[100,-20,10,300,5,256]),('mirror',[100,20,10,300,5,256]),('fine',[100,-20,10,300,5,512]),('cold',[100,-20,10,1,5,256]),('tiny-asym',[100,1e-20,10,300,5,256]),('truncated',[100,-20,10,300,1,64]),('unresolved-grid',[1e6,0,1,1,10,64])]:add('H',name,p,bond)
path=Path(__file__).with_name('thermal-expansion-fixtures.txt');data='\n'.join(cases)+'\n'
if '--write' in __import__('sys').argv:path.write_text(data)
else:assert path.read_text()==data
print(len(cases),'independent 100-digit reference fixtures; 4 symbolic expansion/water/beam identities')
