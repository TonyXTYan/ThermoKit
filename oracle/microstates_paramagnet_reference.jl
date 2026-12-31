# Independent exact integer/rational graph and arbitrary precision spin model.
using Test
function microstate_reference(rows,allowed,start,den,tickets,weights)
    n=length(allowed)
    @assert 1<=n<=64 && 1<=start<=n && allowed[start] && 1<=den<=10^6
    @assert size(rows)==(n,n) && length(weights)==n
    @assert all(x->0<=x<=den,rows)
    @assert all(i->sum(rows[i,:])==(allowed[i] ? den : 0),1:n)
    @assert all(i->all(j->rows[i,j]==0 || (allowed[i] && allowed[j]),1:n),1:n)
    @assert all(t->0<=t<den,tickets) && length(tickets)<=4096
    @assert all(i->0<=weights[i]<=10^6 && (allowed[i]||weights[i]==0),1:n)
    @assert sum(weights)>0
    r=Bool[i==j || rows[i,j]>0 for i=1:n,j=1:n]
    for k=1:n,i=1:n,j=1:n
        r[i,j]|=r[i,k]&&r[k,j]
    end
    reach=findall(r[start,:]);comp=[i for i in reach if r[i,start]]
    # Independent gcd of return lengths (2*n^2 sufficient for this small
    # fixture range; not a claimed universal period certifier here).
    period=-1
    if reach==comp
        v=Bool[i==start for i=1:n];period=0
        for k=1:2*n^2
            v=Bool[any(i->v[i]&&rows[i,j]>0,1:n) for j=1:n]
            if v[start];period=gcd(period,k);end
        end
    end
    f=[BigInt(weights[i])*rows[i,j] for i=1:n,j=1:n]
    residual=vec(sum(f,dims=1))-[BigInt(w)*den for w in weights]
    currents=f-transpose(f)
    prob=[BigInt(i==start)//BigInt(1) for i=1:n];states=[start]
    for ticket in tickets
        prob=[sum(prob[i]*(BigInt(rows[i,j])//BigInt(den)) for i=1:n) for j=1:n]
        expanded=[j for j=1:n for _ in 1:rows[states[end],j]]
        push!(states,expanded[ticket+1])
    end
    return reach,comp,period,residual,currents,states,prob
end
function paramagnet_reference(field,old,moment,kt,rate,time,n,m)
    @assert all(isfinite,(field,old,moment,kt,rate,time,m)) && 1<=n<=1024 && moment>0 && kt>0 && rate>=0 && time>=0 && -1<=m<=1
    f,o,u,T,g,t,M=BigFloat.((field,old,moment,kt,rate,time,m))
    x=u*f/T; a=-expm1(-g*t);p=1/(1+exp(-2*x))
    target=tanh(x);delta=a*(target-M)
    w=-u*(f-o)*M*n;q=-u*f*delta*n
    return (M+delta,delta,a*p,a/(1+exp(2*x)),w,q,w+q)
end
ivec(s)=isempty(s) ? Int[] : parse.(Int,split(s,','))
fvec(s)=parse.(Float64,split(s,','))
function checkfixtures()
    setprecision(BigFloat,512) do
        @testset "independent graph and spin fixtures" begin
            for line in eachline(joinpath(@__DIR__,"microstates-paramagnet-fixtures.txt"))
                p=split(line,'|')
                if p[1]=="G"
                    n=parse(Int,p[2]);rows=permutedims(reshape(ivec(p[6]),n,n))
                    a,b,c,d,e,h,prob=microstate_reference(rows,Bool.(ivec(p[3])),parse(Int,p[5])+1,parse(Int,p[4]),ivec(p[13]),ivec(p[7]))
                    @test a==ivec(p[8]).+1;@test b==ivec(p[9]).+1;@test c==parse(Int,p[10]);@test d==ivec(p[11]);@test vec(permutedims(e))==ivec(p[12]);@test h==ivec(p[14]).+1
                    for (x,y) in zip(prob,fvec(p[15]));@test Float64(x)==y;end
                else
                    v=parse.(Float64,p[2:end]);r=paramagnet_reference(v[1:6]...,Int(v[7]),v[8])
                    for (x,y) in zip(r,v[9:end]);@test isapprox(Float64(x),y;rtol=1e-14,atol=1e-323);end
                end
            end
            @test Float64(paramagnet_reference(1.01e-100,1.01e-100,1e-30,1e-30,1e-95,1.,1024,0.)[6])==-1.04e-322
            @test Float64(BigFloat(1/3)*3-1)==-2.0^-54
        end
    end
end
checkfixtures()
