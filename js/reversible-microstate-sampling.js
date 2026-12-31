// Bounded dimensionless finite lazy Metropolis construction. No RNG invention.
import {microstateAccessibility,microstateWalk} from './microstates-paramagnet.js';
const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
const dense=(a,n)=>Array.isArray(a)&&a.length===n&&Array.from({length:n},(_,i)=>Object.hasOwn(a,i)).every(Boolean);
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const sum=a=>a.reduce((a,b)=>a+b,0);
function gcd(a,b){while(b){const r=a%b;a=b;b=r}return a}
function depths(transitions,start){const d=transitions.map(()=>-1),queue=[start];d[start]=0;for(let k=0;k<queue.length;k++){const i=queue[k];for(let j=0;j<d.length;j++)if(transitions[i][j]>0&&d[j]<0){d[j]=d[i]+1;queue.push(j)}}return d}
export function reversibleMicrostateKernel({weights,edges,start=0}={}){
 const n=weights?.length;
 check(int(n,1,16)&&dense(weights,n)&&weights.every(w=>int(w,0,1e6))&&int(start,0,n-1)&&weights[start]>0&&dense(edges,n)&&edges.every(row=>dense(row,n)&&row.every(e=>typeof e==='boolean')),'Invalid bounded target graph');
 const allowed=weights.map(w=>w>0),active=allowed.filter(Boolean).length;
 check(edges.every((row,i)=>row.every((e,j)=>e===edges[j][i]&&(!e||(i!==j&&allowed[i]&&allowed[j])))),'Edges must be undirected, loop-free and within allowed support');
 // Choose uniformly among all other allowed states with probability 1/2;
 // reject absent edges and use min(1,w_j/w_i) on present edges.
 const proposalDenominator=2*Math.max(1,active-1),maxL=Math.floor(1e6/proposalDenominator);let L=1;
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(edges[i][j]){
  const hi=Math.max(weights[i],weights[j]),lo=Math.min(weights[i],weights[j]),d=hi/gcd(hi,lo);
  L=(L/gcd(L,d))*d;check(L<=maxL,'Exact common ticket denominator exceeds 1000000');
 }
 const denominator=proposalDenominator*L,transitions=weights.map((wi,i)=>weights.map((wj,j)=>{
  if(!edges[i][j])return 0;
  if(wj>=wi)return L;
  const g=gcd(wi,wj);return (L/(wi/g))*(wj/g);
 }));
 for(let i=0;i<n;i++)if(allowed[i])transitions[i][i]=denominator-sum(transitions[i]);
 // Synthetic dimensionless energy reference, not physical energy or exact
 // transcendental reconstruction of Gibbs from integer weights.
 const graph={energy:weights.map(w=>w===0?0:-Math.log(w)),allowed,transitions,denominator,start,kT:1,stationaryWeights:weights.slice()};
 const accessibility=microstateAccessibility(graph);
 const component=accessibility.reachable,conditionalWeights=weights.map((w,i)=>component.includes(i)?w:0);
 const conditionalCertificate=accessibility.irreducible?accessibility.certificate:microstateAccessibility({...graph,stationaryWeights:conditionalWeights}).certificate;
 check(accessibility.certificate.stationary&&accessibility.certificate.detailedBalance&&conditionalCertificate.stationary&&conditionalCertificate.detailedBalance&&accessibility.componentClosed&&accessibility.period===1,'Internal exact detailed balance certificate failed');
 const distance=depths(transitions,start),blockLength=Math.max(...distance),minTicket=Math.min(...component.flatMap(i=>transitions[i].filter(t=>t>0)));
 // All component states have a path to start of length <= blockLength;
 // self-loops pad to exactly blockLength, each edge >= minTicket/D.
 const logMinorization=blockLength===0?0:blockLength*Math.log(minTicket/denominator);
 return {graph,accessibility,conditionalCertificate,conditionalWeights,conditionalProbability:conditionalCertificate.probability,component,proposalDenominator,acceptanceDenominator:L,
  minorization:{hub:start,distances:distance,blockLength,minTicket,denominator,logMinorization,minorization:Math.exp(logMinorization)}};
}
export function reversibleMicrostateWalk(config,tickets=[]){
 const k=reversibleMicrostateKernel(config);check(dense(tickets,tickets?.length)&&int(tickets.length,0,4096),'Invalid supplied integer tickets');
 const walk=microstateWalk(k.graph,{steps:tickets.length,tickets}),p=k.conditionalProbability,m=k.minorization;
 const blocks=m.blockLength===0?0:Math.floor(tickets.length/m.blockLength),logTvBound=m.blockLength===0?-Infinity:blocks*Math.log1p(-m.minorization);
 const tv=v=>.5*sum(v.map((x,i)=>Math.abs(x-p[i])));
 return {...k,walk,steps:tickets.length,completedBlocks:blocks,logTotalVariationBound:logTvBound,totalVariationBound:Math.exp(logTvBound),
  rawDistributionTotalVariation:tv(walk.distribution),rawHistogramTotalVariation:tv(walk.histogram)};
}
