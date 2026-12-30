# Independent high-precision certificate check, not an event scheduler.
using Test
setprecision(BigFloat,256)
vals(s)=parse.(BigFloat,split(s,','))
rows(s)=s=="-" ? Vector{BigFloat}[] : vals.(split(s,';'))
part(s)=s=="-" ? BigFloat[] : vals(s)
function totals(ps,q)
 p=zeros(BigFloat,2);e=BigFloat(0)
 for a in ps
  m=a[1];v=a[5:6];p+=m.*v;e+=m*sum(abs2,v)/2
 end
 if !isempty(q);p[1]+=q[3]*q[2];e+=q[3]*q[2]^2/2;end
 e,p
end
near(a,b)=abs(a-b)<=big"2e-12"*max(big"1",abs(b))
function normal_response(ma,mb,u,v,n)
 j=-2*sum((u-v).*n)/(1/ma+1/mb)
 u+j.*n./ma,v-j.*n./mb,j.*n
end
@testset "Molecular high-precision fixture certificates" begin
 for line in eachline(joinpath(@__DIR__,"molecular-fixtures.txt"))
  name,size,q0,p0,run,status,elapsed,ev,p1,q1,ledger=split(line,'|')
  a,b=rows(p0),rows(p1);q,z=part(q0),part(q1);e0,m0=totals(a,q);e1,m1=totals(b,z);L=vals(ledger)
  @test near(e1,e0)
  @test all(near.(m1-m0,L[7:8]))
  @test length(a)==length(b)
  @test all(a[i][[1,2,7,8]]==b[i][[1,2,7,8]] for i in eachindex(a))
  @test 0<=parse(BigFloat,elapsed)<=vals(run)[1]
  if startswith(name,"dormant-")
   @test status=="ambiguous"
   @test ev=="-"
   @test all(a[i][5:6]==b[i][5:6] for i in eachindex(a))
  end
  if name=="stored-near-graze"
   @test status=="complete"
   @test ev!="-"
   miss=a[1][4]-a[2][4];rad=a[1][2]+a[2][2]
   # The fixture decimal is a shortest round-trip Float64 encoding;
   # reconstruct the stored ordinate exactly before using the tiny chord.
   miss=BigFloat(Float64(a[1][4]))-BigFloat(Float64(a[2][4]))
   half=sqrt((rad-miss)*(rad+miss))
   @test half>0
   @test abs(parse(BigFloat,split(ev,',')[5])-(3-half)/2)<big"2e-15"
   @test abs(b[1][6]-2*half*miss)<big"2e-15"
  end
  if name=="rational-endpoint-wall"
   @test status=="complete"
   @test length(split(ev,';'))==3
   @test b[1][5]==-big"0.75"
   @test L[2]==big"5.25"
  end
  if status=="ambiguous"
   @test ev=="-"
   @test all(a[i][5:6]==b[i][5:6] for i in eachindex(a))
   @test isempty(q)||q[2]==z[2]
  end
 end
 u=BigFloat[4,1];v=BigFloat[1,1];n=BigFloat[-4,3]./5
 up,vp,j=normal_response(big"2",big"3",u,v,n)
 @test all(near.(up,BigFloat[212,341]./125))
 @test all(near.(vp,BigFloat[317,-19]./125))
 @test all(near.(j,BigFloat[-576,432]./125))
 @test near(sum((up-vp).*n),-sum((u-v).*n))
end

@testset "Exact dyadic tangent and adjacent-float signs" begin
 a=[497.00000381469727,595.999997138977];b=[500.,600.];v=BigFloat[3,4];r=BigFloat(5)*big"2"^(-20)
 D(x)=begin
  y=BigFloat.(x)-BigFloat.(b)
  r^2*sum(abs2,v)-(y[1]*v[2]-y[2]*v[1])^2
 end
 @test D(a)==0
 @test D([prevfloat(a[1]),a[2]])>0
 @test D([nextfloat(a[1]),a[2]])<0
end
