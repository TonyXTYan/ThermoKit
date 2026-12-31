# Independent exact Rational{BigInt} reference, no runtime import.
using Test
function rationalmodel(w::Vector{Int},edges::Matrix{Bool},start::Int,tickets::Vector{Int})
    n=length(w);allowed=w.>0;Q=2max(1,count(allowed)-1)
    A=[edges[i,j] ? min(big(1)//1,big(w[j])//w[i]) : big(0)//1 for i in 1:n,j in 1:n]
    D=Q*foldl(lcm,denominator.(A);init=big(1))
    D<=1_000_000 || throw(DomainError(D))
    P=A./Q
    for i in 1:n
        allowed[i] && (P[i,i]=1-sum(P[i,:]))
    end
    T=Int.(P.*D)
    distances=[i==j ? 0 : edges[i,j] ? 1 : 999 for i in 1:n,j in 1:n]
    for k in 1:n,i in 1:n,j in 1:n
        distances[i,j]=min(distances[i,j],distances[i,k]+distances[k,j])
    end
    comp=findall(<(999),distances[start,:]);k=maximum(distances[start,comp]);m=minimum(filter(>(0),vec(T[comp,:])))
    p=[i in comp ? big(w[i])//sum(w[comp]) : big(0)//1 for i in 1:n]
    a=(big(m)//D)^k
    u=[big(i==start)//1 for i in 1:n];h=[start];counts=Int.(u)
    for t in tickets
        u=vec(transpose(u)*P)
        j=findfirst(>(t),cumsum(T[last(h),:]));push!(h,j);counts[j]+=1
    end
    tv(x)=sum(abs.(x.-p))/2
    bound=k==0 ? big(0)//1 : (1-a)^(length(tickets)÷k)
    @test tv(u)<=bound
    @test all(w[i]*T[i,j]==w[j]*T[j,i] for i in 1:n,j in 1:n)
    D,T,p,k,m,h,u,[tv(u),tv(big.(counts).//length(h)),bound]
end
ints(s)=isempty(s) ? Int[] : parse.(Int,split(s,","))
nums(s)=parse.(Float64,split(s,","))
@testset "exact reversible microstate reference" begin
    for l in eachline(joinpath(@__DIR__,"reversible-microstate-fixtures.txt"))
        f=split(l,"|");w=ints(f[1]);n=length(w);e=Matrix(reshape(collect(f[2]).=='1',n,n)')
        s=parse(Int,f[3])+1;D=parse(Int,f[4])
        if D==0
            @test_throws DomainError rationalmodel(w,e,s,Int[])
            continue
        end
        d,T,p,k,m,h,u,tv=rationalmodel(w,e,s,ints(f[5]))
        @test d==D
        @test vec(T')==ints(f[6])
        @test Float64.(p)≈nums(f[7])
        @test k==parse(Int,f[8])
        @test m==parse(Int,f[9])
        @test h.-1==ints(f[10])
        @test Float64.(u)≈nums(f[11])
        @test Float64.(tv)≈nums(f[12])
    end
end
