# Independent 256-bit composite Simpson integration of full signed domain.
using Test
setprecision(BigFloat,256)
function continuum_reference(a,b,c,t;n=4096)
 @assert n isa Int && 512<=n<=16384 && iseven(n)
 @assert all(isfinite,[a,b,c,t]) && .001<=a<=1e6 && .001<=c<=1e6 && 1<=t<=1e4 && (b==0 || 1e-30<=abs(b)<=1e6)
 a,b,c,t=BigFloat.([a,b,c,t]);@assert 9b*b<32a*c
 L=min(sqrt(t/a),sqrt(sqrt(t/c)));A=a*L^2/t;B=b*L^3/t;C=c*L^4/t
 d=big"96"/n;s=zeros(BigFloat,6)
 for i=0:n
   y=-big"48"+i*d;u=A*y^2+B*y^3+C*y^4;w=exp(-u)*d/3*(i==0||i==n ? 1 : isodd(i) ? 4 : 2)
   s .+= w.*[1,y,y^2,u,u^2,y*u]
 end
 z,m,m2,u,u2,yu=s;m/=z;m2/=z;u/=z;u2/=z;yu/=z
 # Symmetry is exact analytically; signed direct sum can leave 256-bit residue.
 if b==0;m=0;yu=0;end
 [L,z,log(L*z),L*m,L^2*(m2-m^2),u,u2-u^2,L*(yu-m*u)/t]
end
@testset "Independent continuum fixtures" begin
 for line in eachline(joinpath(@__DIR__,"continuum-anharmonic-fixtures.txt"))
   a=parse.(Float64,split(line,','));x=continuum_reference(a[1:4]...)
   for (v,r) in zip(x,a[5:end]);@test abs(Float64(v)-r)<=1e-8*max(abs(r),1e-300);end
 end
end
