"""Independent exact-stored 100-digit normal encounter and split reference."""
import pathlib,random,sys,math
import mpmath as mp
import sympy as sp
mp.mp.dps=100
ROOT=pathlib.Path(__file__).resolve().parent
def thermal(a):
    m,M,v,q,side,kT,alpha,u,w=map(mp.mpf,a)
    rel=v-q;mu=m*M/(m+M)
    r=side*mp.sqrt(-2*kT*mp.log(w)/mu) if u<alpha else -rel
    com=(m*v+M*q)/(m+M)
    nv=com+M*r/(m+M);nq=com-m*r/(m+M)
    J=m*(nv-v);Q=mu*(r*r-rel*rel)/2
    return nv,nq,r,mu,J,-J,Q
def encounter_cases():
    rng=random.Random(103);out=[]
    for i in range(180):
        m,M=10**rng.uniform(-1,1),10**rng.uniform(-1,1);q=rng.uniform(-1,1)
        side=(-1)**i;v=q-side*rng.uniform(.2,3);T=10**rng.uniform(-2,1)
        alpha=0 if i%3==0 else 1 if i%3==1 else .5
        out.append([m,M,v,q,side,T,alpha,rng.random(),rng.uniform(.01,.99)])
    return out
def kick(a):
    v,m,z=map(mp.mpf,a);nv=v*mp.exp(-z);return nv,m*(nv-v),m*(v*v-nv*nv)/2
def kick_cases():
    rng=random.Random(10301);return [[(-1)**i*10**rng.uniform(-90,3),10**rng.uniform(-4,4),10**rng.uniform(-5,1)] for i in range(120)]
def split(a):
    dt,drag,panels,side,p0,v0,q0,w0,m,M,r=map(mp.mpf,a)
    p,v,q,w=p0,v0,q0,w0;events=0;loss=mp.mpf(0);imp=mp.mpf(0)
    def do_kick(w,z):
        nonlocal loss,imp
        nw=w*mp.exp(-z);imp+=M*(nw-w);loss+=M*(w*w-nw*nw)/2
        return nw
    h=dt/panels
    for _ in range(int(panels)):
        w=do_kick(w,drag*h/2)
        gap=side*(p-q)-r;approach=-side*(v-w)
        t=gap/approach if approach>0 else mp.inf
        if 0<=t<=h:
            p+=v*t;q+=w*t;rel=v-w
            v-=2*M*rel/(m+M);w+=2*m*rel/(m+M)
            p+=v*(h-t);q+=w*(h-t);events+=1
        else:p+=v*h;q+=w*h
        w=do_kick(w,drag*h/2)
        assert 1<p<19 and 4<q<16 # no external walls/stops in fixture
    return p,v,q,w,loss,imp,events
def split_cases():
    rng=random.Random(10303);out=[]
    for i in range(80):
        side=(-1)**i;dt=rng.uniform(.5,1.5);q=10;w=rng.uniform(-.3,.3)
        p=q+side*rng.uniform(.6,1.8);v=w-side*rng.uniform(.8,2.5)
        out.append([dt,rng.uniform(.1,1),2**rng.randint(2,5),side,p,v,q,w,rng.uniform(.5,2),rng.uniform(1,3),.25])
    return out
def generate(cases,ref):
    return '\n'.join(' '.join(format(float(v),'.17g') for v in (*a,*ref(a))) for a in cases)+'\n'
def symbolic():
    m,M,v,q,r,f=sp.symbols('m M v q r f',positive=True)
    com=(m*v+M*q)/(m+M);nv=com+M*r/(m+M);nq=com-m*r/(m+M);mu=m*M/(m+M)
    assert sp.simplify(nv-nq-r)==0
    assert sp.simplify(m*(nv-v)+M*(nq-q))==0
    assert sp.simplify((m*(nv**2-v**2)+M*(nq**2-q**2))/2-mu*(r**2-(v-q)**2)/2)==0
    assert sp.simplify(M*(v*f)**2/2+M*v*v*(1-f*f)/2-M*v*v/2)==0
    assert sp.simplify(M*(v*f-v)-M*v*(f-1))==0
if __name__=='__main__':
    for name,cases,ref in [('encounters',encounter_cases(),thermal),('kicks',kick_cases(),kick),('splits',split_cases(),split)]:
        p=ROOT/('molecular-partition-thermal-drag-'+name+'.txt');data=generate(cases,ref)
        if '--check' in sys.argv:assert p.read_text()==data
        else:p.write_text(data)
        print(name,len(cases))
    symbolic();print('5 SymPy identities')
