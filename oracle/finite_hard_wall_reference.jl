# Independent integer Cartesian tuples and 384-bit finite/Jacobi Gaussian reference.
using Test
setprecision(BigFloat,384)
function spectrum(w,c,spin,width)
    counts=Dict{Int,Int}();bins=Dict{Int,Int}()
    for mode in Iterators.product([1:m for m in c]...)
        e=sum(w[i]*mode[i]^2 for i in eachindex(w));counts[e]=get(counts,e,0)+spin
    end
    for (e,v) in counts
        b=e÷width*width;bins[b]=get(bins,b,0)+v
    end
    outside=Int[]
    for mode in Iterators.product([1:m+1 for m in c]...)
        any(mode[i]>c[i] for i in eachindex(w))&&push!(outside,sum(w[i]*mode[i]^2 for i in eachindex(w)))
    end
    first=minimum(outside);complete=sum(v for (e,v) in counts if e<first;init=0)
    [sum(w),first,first-1,sum(values(counts)),complete,length(counts),[v for (e,n) in sort(collect(counts)) for v in (e,n)]...,length(bins),[v for (b,n) in sort(collect(bins)) for v in (b,n)]...]
end
function tail(a,m)
    if a>=BigFloat(".001")
        last=BigFloat(1);s=last;k=1
        while last>BigFloat("1e-110")
            last=exp(-a*((m+1+k)^2-(m+1)^2));s+=last;k+=1
            @assert k<100000
        end
        return exp(-a*((m+1)^2-1))*s
    end
    # Jacobi transformation is independent of the geometric comparator.
    s=BigFloat(0);k=1
    while true
        t=exp(-BigFloat(pi)^2*k*k/a);s+=t
        t<BigFloat("1e-110")&&break;k+=1
    end
    full=(sqrt(BigFloat(pi)/a)*(1+2s)-1)/2
    exp(a)*(full-sum(exp(-a*n*n) for n in 1:m))
end
function partition(w,c,spin,tau)
    T=BigFloat(tau);ls=BigFloat[];means=BigFloat[];vars=BigFloat[];low=BigFloat[];high=BigFloat[];actual=BigFloat[]
    for (k,m) in zip(w,c)
        a=k/T;q=[k*(n*n-1) for n in 1:m];weights=exp.(-BigFloat.(q)./T)
        l=log1p(sum(weights[2:end];init=BigFloat(0)));Z=exp(l);u=sum(q.*weights)/Z;v=sum(weights.*(q.-u).^2)/Z
        tl=exp(-a*((m+1)^2-1));th=tl/(-expm1(-a*(2m+3)));tr=tail(a,m)
        @test tl<=tr*(1+BigFloat("1e-100"))
        @test tr<=th*(1+BigFloat("1e-100"))
        push!(ls,l);push!(means,u);push!(vars,v);push!(low,tl/Z);push!(high,th/Z);push!(actual,tr/Z)
    end
    ratio(v)=log(expm1(sum(log1p.(v))))
    lo=ratio(low);hi=ratio(high);act=ratio(actual);spatial=sum(ls);shift=log(BigFloat(spin))+spatial;u=sum(means);v=sum(vars);cv=v/T^2
    il=[sqrt(BigFloat(pi)*T/k)/2 for k in w];cont=log(BigFloat(spin))+sum(log.(il));lower=all(>(1),il) ? log(BigFloat(spin))+sum(log.(il.-1)) : BigFloat(-Inf)
    [spatial,shift,shift-sum(w)/T,lo,hi,act,shift+log1p(exp(lo)),shift+log1p(exp(hi)),-log1p(exp(-lo)),-log1p(exp(-hi)),u,log(u),v,log(v),cv,log(cv),cont,lower]
end
@testset "Independent finite hard-wall spectrum and Gaussian bounds" begin
    for line in eachline(joinpath(@__DIR__,"finite-hard-wall-fixtures.txt"))
        tag,ins,outs=split(line,'|');x=parse.(Float64,split(ins,','));y=parse.(Float64,split(outs,','));d=Int(x[1]);spin=Int(x[2]);w=Int.(x[4:3+d]);c=Int.(x[4+d:end])
        v=tag=="S" ? spectrum(w,c,spin,Int(x[3])) : partition(w,c,spin,x[3])
        @test length(v)==length(y)
        for (a,b) in zip(v,y)
            @test isapprox(Float64(a),b;rtol=1e-10,atol=2nextfloat(0.0))
        end
    end
end
