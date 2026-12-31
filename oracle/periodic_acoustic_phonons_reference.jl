# Direct 384-bit full grid with no symmetry grouping.
using Test
setprecision(BigFloat,384)
function phonon_reference(d,n,base,kt)
 @assert d isa Int && n isa Int && 1<=d<=3 && 2<=n<=64
 base,kt=BigFloat.([base,kt])
 @assert big"1e-20"<=base<=big"1e20" && big"1e-20"<=kt<=big"1e20" && big"1e-4"<=base/kt<=100
 axis=[sin(big(pi)*j/n)^2 for j=0:n-1]
 modes=0;total=zeros(BigFloat,6);lo=BigFloat(Inf);hi=big"0"
 for k in Iterators.product(ntuple(_->0:n-1,d)...)
    all(iszero,k)&&continue
    e=2base*sqrt(sum(axis[j+1] for j in k));lo=min(lo,e);hi=max(hi,e)
    x=e/kt;p=exp(-x);den=-expm1(-x);l=-log1p(-p);occ=p/den
    total .+= [l,e*occ,e/2,-kt*l,l+x*occ,x*x*p/den^2];modes+=1
 end
 l,u,zp,ft,s,c=total
 theta=d==3 ? base*cbrt(6big(pi)^2*modes/n^d) : big"0"
 debye=big"0"
 if d==3
   X=theta/kt;zmax=min(X,big"80");N=8192;h=zmax/N
   for j in 1:N
     z=j*h;p=exp(-z);den=-expm1(-z);debye+=(j==N ? 1 : isodd(j) ? 4 : 2)*z^4*p/den^2
   end
   debye*=h/3*3modes/X^3
 end
 [modes,lo,hi,l,u,zp,ft,s,c,l-zp/kt,zp+ft,c/modes,theta,debye]
end
@testset "Independent direct phonon sums" begin
 for line in eachline(joinpath(@__DIR__,"periodic-acoustic-phonons-fixtures.txt"))
   a=parse.(Float64,split(line,','));out=phonon_reference(Int(a[1]),Int(a[2]),a[3],a[4])
   for (i,(x,y)) in enumerate(zip(out,a[5:end]))
     floor=i in (10,11) ? 1e-12 : 0.
     @test abs(Float64(x)-y)<=max(1e-10*abs(y),floor)
   end
 end
end
