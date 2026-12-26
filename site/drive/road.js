// the centre line: a point every metre, smoothed, repeated for ever by one fixed step
const A0=-30,PL=304;
export function roadOf(path,TV){
 const P=[];for(let i=0;i<path.length;i+=5)P.push([path[i],path[i+1],path[i+2],path[i+3],path[i+4]]);
 const cr=(a,b,c,d,t)=>.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
 const road=s=>{let k=Math.floor((s-A0)/PL);const q=s-k*PL;const f=q-P[0][0];let i=Math.max(1,Math.min(P.length-3,Math.floor(f)));const t=f-i;const r=j=>cr(P[i-1][j],P[i][j],P[i+1][j],P[i+2][j],t);return[r(1)+k*TV[0],r(2)+k*TV[1],r(3),r(4)+k*TV[2]]};
 const pos=(s,u,dz=0)=>{const[x,y,h,z]=road(s);return[x+Math.sin(h)*u,y-Math.cos(h)*u,z+dz]};
 return{road,pos}}
