# Independent Rational{BigInt} transition reference and 768-bit logarithms.
include(joinpath(@__DIR__,"reversible_microstate_sampling.jl"))
setprecision(BigFloat,768)
bigints(s)=parse.(BigInt,split(s,','))
function klrel(p,q)
 p==q && return big"0"
 sum((BigFloat(a)*log(BigFloat(a)/BigFloat(b)) for (a,b) in zip(p,q) if a!=0);init=big"0")
end
function relstate(p,target)
 den=foldl(lcm,denominator.(p);init=big(1));num=BigInt.(p.*den)
 sh=-sum((BigFloat(x)*log(BigFloat(x)) for x in p if x!=0);init=big"0")
 den,num,[klrel(p,target),sh,BigFloat(sum(abs.(p.-target))/2)]
end
function refrelax(w,e,start,initial,steps)
 steps<=128 || throw(DomainError(steps))
 D,T,target,_,_,_,_,_=rationalmodel(w,e,start,Int[])
 sum(initial)>0 && all(initial[i]==0||target[i]>0 for i in eachindex(initial)) || throw(DomainError(initial))
 P=big.(T).//D;p=big.(initial).//sum(initial);states=[relstate(p,target)];history=[]
 for _ in 1:steps
    jd=states[end][1]*D*D;jd<=big(2)^120 || throw(DomainError(jd))
    q=vec(transpose(p)*P);next=relstate(q,target);next[1]<=big(2)^100||throw(DomainError(next[1]))
    n=length(w);F=[p[i]*P[i,j] for i in 1:n,j in 1:n];R=[q[j]*P[j,i] for i in 1:n,j in 1:n]
    @test sum(F)==sum(R)==1
    prod=klrel(F,R);pr=states[end]
    @test abs(prod-(pr[3][1]-next[3][1]))<big"1e-200"
    push!(history,(jd,[prod,pr[3][1]-next[3][1],next[3][2]-pr[3][2]]))
    push!(states,next);p=q
 end
 D,T,states,history
end
@testset "Exact ensembles and high precision path entropy" begin
 for l in eachline(joinpath(@__DIR__,"reversible-relaxation-entropy-fixtures.txt"))
    x=split(l,'|');w=ints(x[1]);n=length(w);e=Matrix(reshape(collect(x[2]).=='1',n,n)');s=parse(Int,x[3])+1;init=ints(x[4]);steps=parse(Int,x[5]);D=parse(BigInt,x[6])
    if D==0
      @test_throws DomainError refrelax(w,e,s,init,steps)
      continue
    end
    d,T,states,hist=refrelax(w,e,s,init,steps);@test d==D;@test vec(T')==ints(x[7])
    for (actual,row) in zip(states,split(x[8],';'))
      den,num,vals=split(row,':');@test actual[1]==parse(BigInt,den);@test actual[2]==bigints(num)
      for (a,b) in zip(actual[3],nums(vals));@test abs(Float64(a)-b)<=1e-10*abs(b);end
    end
    for (actual,row) in zip(hist,isempty(x[9]) ? String[] : split(x[9],';'))
      den,vals=split(row,':');@test actual[1]==parse(BigInt,den)
      for (j,(a,b)) in enumerate(zip(actual[2],nums(vals)));@test abs(Float64(a)-b)<=max(1e-10*abs(b),j==3 ? 1e-140 : 0.);end
    end
 end
end
