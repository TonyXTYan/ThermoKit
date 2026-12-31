using Test
@testset "independent ranked finite support" begin
 setprecision(1400) do
  for line in eachline(joinpath(@__DIR__,"synthetic-token-fixtures.txt"))
   a=parse.(Float64,split(line));n,k,c=Int(a[1]),Int(a[3]),Int(a[5])
   t=BigFloat(a[2]);p=BigFloat(a[4]);logits=BigFloat.(a[6:5+n]);ids=Int.(a[6+n:5+n+c]).+1
   ranked=sortperm(1:n,by=i->(-logits[i],i));w=exp.((logits[ranked].-maximum(logits))./t);z=sum(w[1:k])
   selected=if p==1
    k
   elseif all(logits[ranked[i]]==logits[ranked[1]] for i in 1:k)
    findfirst(i->Rational{BigInt}(a[4])*k<=i,1:k)
   else
    findfirst(i->sum(w[1:i])>=p*z,1:k)
   end
   @test ranked[1:selected]==ids
   kept=sum(w[1:selected]);om=sum(w[selected+1:end]);q=w[1:selected]./kept
   h=-sum(q.*log.(q));lr=-log1p(om/kept);le=om==0 ? NaN : log(om/kept)+lr;lk=lr==0 ? NaN : log(-lr)
   ref=a[6+n+c:end]
   for (v,r) in zip([h,lr,le,lk],ref[1:4])
    @test isnan(r) ? isnan(v) : abs(v-r)<=3e-13*max(1,abs(r))
   end
   for(v,r) in zip(q,ref[5:end])
    @test abs(v-r)<=3e-13
   end
  end
 end
end
