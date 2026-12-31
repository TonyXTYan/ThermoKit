using Test
@testset "independent high precision wall scattering" begin
 setprecision(512) do
  for line in eachline(joinpath(@__DIR__,"molecular-thermal-wall-fixtures.txt"))
   f=parse.(Float64,split(line));a=BigFloat.(f);m,kt=a[1:2];w=Int(a[3]);alpha=a[4];v=a[5:7];u=a[8:11];k=div(w,2)+1;side=iseven(w) ? 1 : -1;t=filter(i->i!=k,1:3)
   diffuse=u[1]<alpha;out=copy(v)
   if diffuse
    sigma=sqrt(kt/m);out[k]=side*sigma*sqrt(-2log(u[2]));rad=sigma*sqrt(-2log(u[3]))
    if isinteger(4u[4])
      c,s=[(1,0),(0,1),(-1,0),(0,-1)][Int(4u[4])+1]
    else
      phi=2big(pi)*u[4];c,s=cos(phi),sin(phi)
    end
    out[t[1]]=rad*c;out[t[2]]=rad*s
   else;out[k]=-out[k];end
   @test Int(diffuse)==Int(f[12])
   for (x,y) in zip(out,f[13:15]);@test y==0 ? x==0 : abs(x-y)<=2e-13*abs(y);end
   stored=BigFloat.(Float64.(out));heat=m*sum(stored.*stored-v.*v)/2;momentum=m.*(stored.-v)
   for (x,y) in zip([heat,momentum...,side*momentum[k]],f[16:20]);@test abs(x-y)<=2e-13*max(1,abs(y));end
  end
 end
end
