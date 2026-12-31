# Independent 256-bit 32-point Gauss–Legendre direct quadrature.
# Nodes Newton-solved from Legendre recurrence, not production constants.
using Test
setprecision(BigFloat,256)
function legendre(n,x)
    p0=BigFloat(1);p1=x
    for k in 2:n
        p0,p1=p1,((2k-1)*x*p1-(k-1)*p0)/k
    end
    p1,n*(x*p1-p0)/(x*x-1)
end
function gauss(n)
    x=BigFloat[];w=BigFloat[]
    for i in 1:n÷2
        z=cos(BigFloat(pi)*(i-BigFloat(".25"))/(n+BigFloat(".5")))
        for j in 1:25
            p,dp=legendre(n,z);dz=p/dp;z-=dz
            abs(dz)<BigFloat("1e-70")&&break
        end
        _,dp=legendre(n,z);weight=2/((1-z*z)*dp*dp)
        append!(x,[-z,z]);append!(w,[weight,weight])
    end
    x,w
end
const NODES,WEIGHTS=gauss(32)
function occ(stat,y)
    if stat=="bose"
        p=1/expm1(y);return [p,p*(1+p),-log(-expm1(-y))+y*p]
    elseif stat=="fermi"
        t=exp(-abs(y));p=y>=0 ? t/(1+t) : 1/(1+t)
        return [p,t/(1+t)^2,log1p(t)+abs(y)*t/(1+t)]
    end
    p=exp(-y);[p,p,(1+y)*p]
end
function direct(stat,d,eta;lower=BigFloat(0),upper=nothing)
    s=BigFloat(d)/2;g=d==1 ? sqrt(BigFloat(pi)) : d==2 ? BigFloat(1) : sqrt(BigFloat(pi))/2
    if stat=="boltzmann"&&lower==0&&upper===nothing
        z=exp(eta);return [z,z,z,(s+1-eta)*z]
    end
    top=sqrt(upper===nothing ? max(BigFloat(100),eta+100) : upper)
    low=sqrt(lower);breaks=BigFloat[low,top]
    if lower==0 && stat=="bose" && eta > -1
        u=sqrt(-eta)
        while u<1
            push!(breaks,u);u*=BigFloat("1.5")
        end
        push!(breaks,BigFloat(1))
    end
    for i in 1:ceil(Int,top/BigFloat(".75"))
        u=BigFloat(".75")*i
        low<u<top&&push!(breaks,u)
    end
    if stat=="fermi"&&eta>0
        for dx in [-12,-6,-3,0,3,6,12]
            v=eta+dx
            v>0&&low<sqrt(v)<top&&push!(breaks,sqrt(v))
        end
    end
    sort!(unique!(breaks));v=zeros(BigFloat,4)
    for i in 1:length(breaks)-1
        a,b=breaks[i],breaks[i+1];h=(b-a)/2;m=(a+b)/2
        for (node,weight) in zip(NODES,WEIGHTS)
            t=m+h*node;x=t*t;p,r,e=occ(stat,x-eta);f=2*weight*h*t^(d-1)/g
            v[1]+=f*p;v[2]+=f*p*x/s;v[3]+=f*r;v[4]+=f*e
        end
    end
    v
end
@testset "Independent massive continuum direct quadrature" begin
    for line in eachline(joinpath(@__DIR__,"massive-continuum-fixtures.txt"))
        tag,stat,d,ins,outs=split(line,'|');d=parse(Int,d);x=parse.(Float64,split(ins,','));y=parse.(Float64,split(outs,','))
        if tag=="G"
            a=direct(stat,d,BigFloat(x[1]));got=[a[1],a[2],BigFloat(d)/2*a[2],a[4],a[3]]
        elseif tag=="R"
            a=direct(stat,d,BigFloat(y[1]));got=[a[1]];y=[x[1]]
        else
            e=BigFloat(x[1]);X=max(BigFloat(64),e+64);got=direct(stat,d,e;lower=X,upper=X+120)
        end
        @test length(got)==length(y)
        for(a,b)in zip(got,y)
            @test isapprox(Float64(a),b;rtol=1e-10,atol=1e-95)
        end
    end
end
