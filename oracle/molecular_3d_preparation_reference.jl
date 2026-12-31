# Independent exact stored-coordinate packing and 384-bit Maxwell reference.
using Test
setprecision(BigFloat,384)
parsevec(s)=isempty(s) ? Float64[] : parse.(Float64,split(s,','))
function block(seed::UInt32)
 u=zeros(Float64,4)
 for i in 1:4
  seed=xor(seed,seed<<13);seed=xor(seed,seed>>17);seed=xor(seed,seed<<5);u[i]=(Float64(seed)+.5)/2.0^32
 end
 u,seed
end
struct Candidate
 id::Int;m::Float64;r::Float64;kt::Float64;side::Int;lo::Vector{Float64};hi::Vector{Float64}
end
function clear(x,a,y,b,margin)
 sum((Rational{BigInt}(u)-Rational{BigInt}(v))^2 for (u,v) in zip(x,y))>(Rational{BigInt}(a)+Rational{BigInt}(b)+Rational{BigInt}(margin))^2
end
function reference(box,groups,seed,attempts,mode,com)
 margin=512eps(Float64)*maximum(box);ps=Candidate[];vol=zeros(3)
 for g in groups
  n,m,r,kt,_,side=g;n=Int(n);side=Int(side);n==0&&continue
  lo=[mode==1&&side==1 ? box[1]*.5 : 0.,0.,0.];hi=[mode==1&&side==-1 ? box[1]*.5 : box[1],box[2],box[3]]
  width=hi-lo;any(d->d<=2(r+margin),width)&&return nothing
  vol[side+2]+=n*4pi/3*r^3;vol[side+2]>prod(width)*(1+512eps(Float64))&&return nothing
  for _ in 1:n;push!(ps,Candidate(length(ps)+1,m,r,kt,side,lo,hi));end
 end
 x=[zeros(3) for _ in ps];placed=Int[];tries=0
 for i in sortperm(ps,by=p->(-p.r,p.id))
  p=ps[i];found=false
  for _ in 1:attempts
   u,seed=block(seed);tries+=1;low=p.lo .+ p.r .+ margin;high=p.hi .- p.r .- margin;x[i]=low .+ (high-low).*u[1:3]
   if all(j->p.side!=ps[j].side||clear(x[i],p.r,x[j],ps[j].r,margin),placed);push!(placed,i);found=true;break;end
  end
  !found&&return nothing
 end
 v=Vector{BigFloat}[]
 for p in ps
  u,seed=block(seed);u=BigFloat.(u);sigma=sqrt(BigFloat(p.kt)/BigFloat(p.m));a=sigma*sqrt(-2log(u[1]));b=sigma*sqrt(-2log(u[3]))
  push!(v,[a*cos(2big(pi)*u[2]),a*sin(2big(pi)*u[2]),b*cos(2big(pi)*u[4])])
 end
 mass=sum((BigFloat(p.m) for p in ps);init=BigFloat(0))
 center()=mass==0 ? zeros(BigFloat,3) : [sum(BigFloat(p.m)*v[i][k] for (i,p) in enumerate(ps))/mass for k in 1:3]
 energy()=sum((BigFloat(p.m)*sum(w*w for w in v[i])/2 for (i,p) in enumerate(ps));init=BigFloat(0))
 before=center();e0=energy();removed=com ? before : zeros(BigFloat,3)
 if com;for i in eachindex(v);v[i]-=removed;end;end
 after=center();e1=energy();drift=mass*sum(removed.^2)/2
 seed,tries,tries+length(ps),reduce(vcat,x;init=Float64[]),reduce(vcat,v;init=BigFloat[]),[before...,after...,e0,e1,drift]
end
@testset "3D seeded preparation" begin
 for row in eachline(joinpath(@__DIR__,"molecular-3d-preparation-fixtures.txt"))
  bs,cs,gs,out,X,V,Z=split(row,'|';keepempty=true);box=parsevec(bs);seed,attempts,mode,com=parse.(Int,split(cs,','));groups=parsevec.(split(gs,';'))
  a=reference(box,groups,UInt32(seed),attempts,mode,com==1)
  if out=="R";@test a===nothing;continue;end
  @test a!==nothing;next,tries,blocks=parse.(Int,split(out,','));@test a[1]==next;@test a[2]==tries;@test a[3]==blocks;@test a[4]==parsevec(X)
  scale=max(1e-8,maximum(sqrt(g[4]/g[2]) for g in groups))
  for (x,y) in zip(a[5],parsevec(V));@test abs(Float64(x)-y)<=2e-12*scale;end
  for (i,(x,y)) in enumerate(zip(a[6],parsevec(Z)));@test abs(Float64(x)-y)<=2e-12*max(i<=6 ? scale : abs(y),1e-8);end
 end
end
