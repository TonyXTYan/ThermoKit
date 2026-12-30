# Independent 384-bit exact-stored-input model and reference roots.
using Test
setprecision(BigFloat,384)
const RG=BigFloat(Float64(8.31446261815324))
vals(s)=parse.(Float64,split(s,','))
function state(c,q)
    L0,R0,a,b,i,j,T,AL,AR,rho,g,pL,pR,k,vm=c
    L=L0-q;R=R0+q;rt=RG*T;cl=a*i/L;cr=b*j/R
    hl=L/(1000AL);hr=R/(1000AR);pl=pL+rho*g*hl/1000;pr=pR+rho*g*hr/1000
    ol=rt*cl;orr=rt*cr;p=pl-pr;o=ol-orr;d=p-o
    [L,R,a,b,cl,cr,hl,hr,pl,pr,ol,orr,p,o,d,d*vm,k*d]
end
drive(c,q)=state(c,q)[15]
function energy(c,a,b)
    L0,R0,nl,nr,i,j,T,AL,AR,rho,g,pL,pR=c[1:13]
    l1=L0-a;l2=L0-b;r1=R0+a;r2=R0+b
    -(pL-pR)*(b-a)+rho*g/(2*10^6)*((l2*l2-l1*l1)/AL+(r2*r2-r1*r1)/AR)-RG*T*(nl*i*log(l2/l1)+nr*j*log(r2/r1))
end
function root(f,l,r)
    @test f(l)>=0 && f(r)<=0
    for _ in 1:400
        m=(l+r)/2
        if f(m)>0;l=m;else;r=m;end
    end
    (l+r)/2
end
function compare(a,b)
    @test length(a)==length(b)
    for (x,y) in zip(a,b);@test abs(Float64(x)-y)<=max(2e-12,abs(y)*3e-10);end
end
@testset "97 osmotic reference fixtures, 384 bits" begin
    lines=readlines(joinpath(@__DIR__,"osmotic-membrane-fixtures.txt"));@test length(lines)==97
    for line in lines
        f=split(line,'|');kind,name=f[1:2];c=BigFloat.(vals(f[3]));a=BigFloat.(vals(f[4]));b=vals(f[5])
        @testset "$kind $name" begin
            if kind=="S";compare(state(c,a[1]),b)
            else
                lo=max(big"0.000001",c[4]*c[6])-c[2];hi=c[1]-max(big"0.000001",c[3]*c[5])
                if kind=="E";r=root(q->drive(c,q),lo,hi);compare([r],b)
                else;q,dt=a;r=root(z->q-z+dt*c[14]*drive(c,z),lo,hi);compare([r,r-q,drive(c,r),energy(c,q,r)],b);end
            end
        end
    end
    # Exact stored full-mantissa proportion and infinitesimal free-energy reference.
    p=BigFloat.([1.0804043064920936,3.241212919476281,.006701088715932335,.020103266147797005,1.7684479591164042,1.7684479591164042,298.15,.01,.01,1000,0,101.325,101.325,.001,.01801528])
    @test p[2]==3p[1] && p[4]==3p[3]
    @test drive(p,BigFloat(0))==0
    p=BigFloat.([1,1,.01,.02,1,1,298.15,.01,.01,1000,0,101.325,101.325,.001,.01801528])
    for q in BigFloat.([1e-16,1e-20,-1e-16,-1e-20]);e=energy(p,BigFloat(0),q);@test abs(e/(-RG*p[7]*p[3]*q)-1)<big"1e-12";end
end
