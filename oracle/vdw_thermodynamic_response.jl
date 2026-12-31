# Independent 384-bit analytic primary Hessians + Legendre Schur complement.
using Test,LinearAlgebra
function vdw_reference(t,v,n,c)
    all(x->x isa Real&&!(x isa Bool)&&isfinite(x),(t,v,n,c))&&.8<=t<=5&&.34<=v<=20&&1e-3<=n<=1e6&&.5<=c<=10||throw(ArgumentError("domain"))
    t,v,n,c=BigFloat.((t,v,n,c));z=BigFloat(8)/3;d=3v-1;s=c*log(t)+log(d/2);p=8t/d-3/v^2;pt=8/d;pv=6/v^3-24t/d^2;sv=3/d
    u=z*c*t-3/v;f=u-z*t*s;mu=f+p*v;V=n*v
    ts=t/(n*c);tv=-t*sv/(n*c);tn=t*(v*sv-s)/(n*c);mut=-z*s+v*pt
    uh=[z*ts z*tv z*tn; z*tv -pv/n-pt*tv v*pv/n-pt*tn; z*tn v*pv/n-pt*tn mut*tn-v^2*pv/n]
    fh=[-z*n*c/t -pt mut; -pt -pv/n v*pv/n; mut v*pv/n -v^2*pv/n]
    ugrad=[z*t,-p,mu];fgrad=[-z*n*s,-p,mu]
    flatten(m)=[m[i,j] for i in 1:3 for j in 1:3]
    function schur(m)
        Q=zeros(BigFloat,3,3)
        for i in 1:3,j in 1:3
            Q[i,j]=i==2&&j==2 ? -1/m[2,2] : i==2||j==2 ? -m[2,i==2 ? j : i]/m[2,2] : m[i,j]-m[i,2]*m[2,j]/m[2,2]
        end
        flatten(Q)
    end
    stable=pv<0&&-pv>big"1e-6"*(6/v^3+24t/d^2)
    uh2=stable ? schur(uh) : fill(nothing,9);fh2=stable ? schur(fh) : fill(nothing,9)
    hp=[n*(u+p*v),z*t,V,mu];gp=[n*mu,-z*n*s,V,mu]
    resp=stable ? [-t*fh2[1]/(z*n),-fh2[5]/V,fh2[2]/V,-uh2[5]/V,fh2[2]/n,fh2[5]/n] : fill(nothing,6)
    [p,pt,pv,sv,s,mu,n*u,ugrad...,flatten(uh)...,n*f,fgrad...,flatten(fh)...,hp...,uh2...,gp...,fh2...,resp...]
end
function coexistence_ref(t,l,r,p)
    t,l,r,p=BigFloat.((t,l,r,p));z=BigFloat(8)/3;gap=r-l;ds=log((3r-1)/(3l-1))
    [ds,z*t*ds,z*ds/gap]
end
if abspath(PROGRAM_FILE)==@__FILE__
setprecision(BigFloat,384) do
@testset "Independent reduced vdW primary Hessians and phase diagnostics" begin
    ns=0;nc=0
    for line in eachline(joinpath(@__DIR__,"vdw-thermodynamic-response-fixtures.txt"))
        f=split(line);a=parse.(Float64,f[2:end])
        if f[1]=="S"
            ns+=1;p=vdw_reference(a[1:4]...)
            @test length(p)==length(a)-4
            for(x,y) in zip(p,a[5:end])
                if x===nothing;continue;end
                @test abs(x-y)<=2e-7*max(abs(y),1e-80)
            end
        else
            nc+=1;p=coexistence_ref(a[1],a[5],a[6],a[7])
            for(x,y) in zip(p,a[8:10]);@test abs(x-y)<=2e-7*abs(y)+1e-12;end
        end
    end
    @test ns==240
    @test nc==66
    @test_throws ArgumentError vdw_reference(1.,1/3,1.,1.5)
end
end
end
