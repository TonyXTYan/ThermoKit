// Shared bounded exact-product expansion helpers from the reviewed 3D event kernel.
export function grow(a,b){let q=b,o=[];for(const x of a){const z=q+x,bv=z-q,y=(q-(z-bv))+(x-bv);if(y)o.push(y);q=z}if(q)o.push(q);return o}
export const sum=(a,b)=>b.reduce(grow,a);
export function prod(a,b){const p=a*b,ca=134217729*a,cb=134217729*b,ah=ca-(ca-a),bh=cb-(cb-b),al=a-ah,bl=b-bh;const e=((ah*bh-p)+ah*bl+al*bh)+al*bl;return [e,p]}
export const mul=(a,b)=>a.reduce((o,x)=>b.reduce((z,y)=>sum(z,prod(x,y)),o),[]);
export const esign=a=>Math.sign(a[a.length-1]??0);
export const val=a=>a.reduce((x,y)=>x+y,0);
export const diff=(x,y)=>sum([x],[-y]);
