import {V,mm} from './r.js';
export const X4=(r,f,u,p)=>new Float32Array([...r,0,...f,0,...u,0,...p,1]);
const GR=.478;
// a truck standing at (s,u), as in the approved stills: two road points 4.4 m apart carry it
export function still(R,s,u=-1.72,roll=0){const a=R.pos(s,u,-.031),b=R.pos(s+4.4,u,-.031);const f=V.norm(V.sub(b,a));const r=V.norm(V.cross(f,[0,0,1])),up=V.cross(r,f);return X4(r,f,up,a)}
export function wheels(R,T,spin=0,steer=0){return R.wheels.map((w,i)=>{const c=Math.cos(-spin),s=Math.sin(-spin);const rx=new Float32Array([1,0,0,0, 0,c,s,0, 0,-s,c,0, ...w,1]);if(w[1]>0&&steer){const a=Math.cos(steer),b=Math.sin(steer);const rz=new Float32Array([a,b,0,0,-b,a,0,0,0,0,1,0,...w,1]);rx[12]=rx[13]=rx[14]=0;return mm(T,mm(rz,rx))}return mm(T,rx)})}
export function chaseStill(R,s){const p=R.pos(s-12,.83,1.62),k=R.pos(s+8,.83,1.78);return{p,f:V.sub(k,p),tan:18/29}}
export function state(R,s,o={}){const T=o.T||still(R,s);const pl=R.road(s-2);const g=(R.road(s-1)[3]-R.road(s-3)[3])/2;return{cam:o.cam||chaseStill(R,s),truck:T,wheels:wheels(R,T,o.spin||0),ts:{s,u:-1.72},time:o.time||0,dt:0,shutter:0,plane:{p:R.pos(s-2,-1,-.018),n:V.norm([-g*Math.cos(pl[2]),-g*Math.sin(pl[2]),1])},off:[0,0,0],ev:.35,cut:o.cut}}
