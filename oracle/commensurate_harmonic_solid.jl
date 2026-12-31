using Test
setprecision(BigFloat,1536)
# Independently multiply polynomials, not in-place coin-change.
function counts(w,q)
 p=zeros(BigInt,q+1);p[1]=1
 for v in w
  a=zeros(BigInt,q+1)
  for j in 0:q,k in 0:(q-j)÷v
   a[j+k*v+1]+=p[j+1]
  end
  p=a
 end
 p
end
@testset "Finite harmonic shells and canonical" begin
 for line in eachline(joinpath(@__DIR__,"commensurate-harmonic-fixtures.txt"))
  f=split(line,'|');w=parse.(Int,split(f[2],','));q=parse(Int,f[3]);all=counts(w,q)
  if f[1]=="S"
   splitindex=parse(Int,f[4]);n=parse(BigInt,f[5]);@test all[end]==n
   marginals=[parse.(BigInt,split(x,',')) for x in split(f[6],';')]
   for i in eachindex(w)
    other=counts(w[setdiff(eachindex(w),[i])],q)
    @test [other[q-w[i]*k+1] for k in 0:q÷w[i]]==marginals[i]
    @test sum(marginals[i])==n
   end
   a=counts(w[1:splitindex],q);b=counts(w[splitindex+1:end],q)
   p=[a[e+1]*b[q-e+1] for e in 0:q]
   @test p==parse.(BigInt,split(f[7],','));@test sum(p)==n
   @test sum(w[i]*sum((k-1)*v for (k,v) in enumerate(marginals[i])) for i in eachindex(w))==q*n
  else
   t=BigFloat(parse(Float64,f[4]));e=parse.(Float64,split(f[5],','))
   z=exp.(-w./t);occ=z./(1 .-z);l=-sum(log1p.(-z));u=sum(w.*occ);cv=sum((w./t).^2 .*z./(1 .-z).^2);s=l+u/t
   p=sum(BigFloat(all[i+1])*exp(-i/t-l) for i in 0:q);tail=1-p;upper=min(big"1",sum(exp(-v*(q÷(length(w)*v)+1)/t) for v in w))
   zp=BigFloat(sum(w))/2
   actual=[l,u,cv,s,p,tail,upper,l-zp/t,zp-t*l]
   for (x,y) in zip(actual,e)
    @test abs(Float64(x)-y)<=max(1e-300,abs(y))*1e-12
   end
   @test tail<=upper+big"1e-400"
  end
 end
end
