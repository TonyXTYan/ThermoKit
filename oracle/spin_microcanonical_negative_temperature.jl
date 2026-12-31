# Independent BigInt and 1024-bit BigFloat bounded spin reference.
using Test
function countrow(n)
    n isa Integer && !(n isa Bool) && 1<=n<=120 || throw(ArgumentError("count"))
    n=Int(n);[binomial(big(n),k) for k=0:n]
end
function diffs(a,k)
    n=length(a)-1
    [k<n ? log(BigFloat(a[k+2])/a[k+1]) : nothing,k>0 ? log(BigFloat(a[k+1])/a[k]) : nothing,0<k<n ? log(BigFloat(a[k+2])/a[k])/2 : nothing]
end
function shell_reference(n,k)
    a=countrow(n);k isa Integer && !(k isa Bool) && 0<=k<=n || throw(ArgumentError("excitations"));k=Int(k)
    v=cumsum(a);t=big(2)^Int(n)
    [a[k+1],v[k+1],t,t-v[k+1]], [log(BigFloat(a[k+1])),log(BigFloat(v[k+1])),log(BigFloat(t)/v[k+1]),diffs(a,k)...,diffs(v,k)...]
end
function exchange_reference(n,m,k)
    all(x->x isa Integer && !(x isa Bool) && 1<=x<=119,(n,m))&&n+m<=120 || throw(ArgumentError("count"))
    k isa Integer&&!(k isa Bool)&&0<=k<=n+m||throw(ArgumentError("excitations"));n=Int(n);m=Int(m);k=Int(k)
    a=countrow(n);b=countrow(m);lo=max(0,k-m);hi=min(n,k);w=[a[j+1]*b[k-j+1] for j=lo:hi];den=binomial(big(n+m),k);modes=[j for (j,v) in zip(lo:hi,w) if v==maximum(w)]
    mean=sum((j*v)//den for (j,v) in zip(lo:hi,w));var=sum(v//den*(j-mean)^2 for (j,v) in zip(lo:hi,w))
    f=[i<length(w) ? log(BigFloat(w[i+1])/w[i]) : nothing for i=eachindex(w)]
    b=[i>1 ? log(BigFloat(w[i-1])/w[i]) : nothing for i=eachindex(w)]
    den,lo,hi,mean,var,modes,w,f,b
end
function canonical_reference(n,b)
    countrow(n);b isa Real&&!(b isa Bool)&&isfinite(b)&&-100<=b<=100&&(b==0||abs(b)>=1e-100)||throw(ArgumentError("beta"))
    z=BigFloat(b);p=1/(1+exp(z));q=1/(1+exp(-z));u=n*(p-big".5");v=n*p*q;L=n*log(2cosh(z/2));r=n*log(cosh(z/2));tail=n*log1p(exp(-abs(z)));s=-n*(p*log(p)+q*log(q));d=n*log(big"2")-s;c=z*z*v
    [p,q,log(p),log(q),n*p,n*q,u,v,L,r,tail,s,d,c,z==0 ? nothing : -L/z]
end
function cmp(x,y)
    isnan(y) ? x===nothing : x!==nothing&&abs(x-y)<=2e-10*max(abs(y),1e-250)
end
if abspath(PROGRAM_FILE)==@__FILE__
setprecision(BigFloat,1024) do
@testset "Independent exact spin state and 1024-bit signed canonical references" begin
    c=[0,0,0]
    for line in eachline(joinpath(@__DIR__,"spin-microcanonical-negative-temperature-fixtures.txt"))
        a=split(line);k=a[1]
        if k=="M"
            c[1]+=1;n,j=parse.(Int,a[2:3]);x,y=shell_reference(n,j);@test x==parse.(BigInt,a[4:7]);for (v,t) in zip(y,parse.(Float64,a[8:end]));@test cmp(v,t);end
        elseif k=="E"
            c[2]+=1;n,m,j=parse.(Int,a[2:4]);den,l,r,mean,var,modes,w,f,b=exchange_reference(n,m,j)
            @test den==parse(BigInt,a[5]);@test l==parse(Int,a[6]);@test r==parse(Int,a[7]);@test cmp(mean,parse(Float64,a[8]));@test cmp(var,parse(Float64,a[9]));@test modes==parse.(Int,split(a[10],','));@test w==parse.(BigInt,split(a[11],','));
            for (x,y) in zip(f,parse.(Float64,split(a[12],',')));@test cmp(x,y);end
            for (x,y) in zip(b,parse.(Float64,split(a[13],',')));@test cmp(x,y);end
        else
            c[3]+=1;x=canonical_reference(parse(Int,a[2]),parse(Float64,a[3]));for(v,t) in zip(x,parse.(Float64,a[4:end]));@test cmp(v,t);end
        end
    end
    @test c==[280,120,240]
    @test_throws ArgumentError shell_reference(121,0)
end
end
end
