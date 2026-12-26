// The truck. Lives in road space (s along, u to the right), solved 240 times a second.
import {V,mm} from './r.js';import {X4} from './pose.js';
const M=5200,IZ=15500,LF=2.38,LR=2.05,Lb=LF+LR,CGY=.10,G=9.81,DT=1/240,A0=-30,PL=304;
const BACK=6,GEAR=[4.0,7.0,10.6,14.8,20,31];   // metres a second at 1640 revs
const clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t;
// critically damped follow: no overshoot, no jerk
const damp=(o,k,to,w,dt)=>{const e=Math.exp(-w*dt),d=o[k]-to,v=o[k+'v']||0,t=(v+w*d)*dt;o[k+'v']=(v-w*t)*e;o[k]=to+(d+t)*e};
// what a visitor who touches nothing is told, in order: the truck against the sunset, the dragon on its side, the face with its lamps in the damp air, and back behind it to drive.
// The two pictures worth looking at are held for about two and a half seconds, still drifting a little, because a camera that stops dead looks broken. Tied to the road, so the face always meets the open valley.
// metres driven since it left its place, then: metres ahead of the truck, across the road, height, how much it looks at the truck, where on the truck, how wide. An empty stop is the place behind the truck
const WS=208;
const WALK=[[0],[4],[50,-8.6,2.85,1.35,1,-.1,1.92,.66],[96,-1.9,3.68,1.25,1,-.42,1.62,1.06],[136,1.1,3.68,1.25,1,.45,1.62,1.07],[176,7.0,2.80,1.25,1,.7,1.79,.73],[214,11.4,1.50,1.46,1,.33,1.83,.54],[246,12.0,1.25,1.50,1,.28,1.84,.53],[288,7.6,2.75,1.40,1,.6,1.79,.71],[326,1.4,3.68,1.50,1,.4,1.64,1.06],[362,-4.4,3.45,1.55,1,-.3,1.76,.94],[396,-9.6,2.60,1.60,.75,.0,1.90,.66],[432]];
const WALKP=[[0],[4],[52,-10.6,2.75,1.35,1,-.7,2.0,.41],[98,-2.0,3.70,1.3,1,-.35,2.0,.74],[138,.6,3.70,1.3,1,-.05,2.0,.75],[180,8.4,3.25,1.25,1,.7,1.82,.48],[216,12.2,1.60,1.50,1,.2,1.94,.36],[248,12.6,1.35,1.55,1,.2,1.95,.36],[292,8.6,3.20,1.4,1,.7,1.82,.47],[330,1.4,3.70,1.45,1,.2,1.98,.72],[366,-5.0,3.55,1.55,1,-.4,2.0,.60],[398,-10.6,2.85,1.6,.75,-.4,2.0,.41],[432]];
// a curve through all the stops that never overshoots one (Fritsch-Carlson)
const glide=(W,T,home,c)=>{let i=0;while(i<W.length-2&&T>=W[i+1][0])i++;const v=k=>W[k].length>1?W[k][c]:home,sl=k=>(v(k+1)-v(k))/(W[k+1][0]-W[k][0]);const m=k=>{if(k<=0||k>=W.length-1)return 0;const a=sl(k-1),b=sl(k);return a*b<=0?0:3*(W[k+1][0]-W[k-1][0])/((2*W[k+1][0]-W[k][0]-W[k-1][0])/a+(W[k+1][0]+W[k][0]-2*W[k-1][0])/b)};const h=W[i+1][0]-W[i][0],t=clamp((T-W[i][0])/h,0,1),t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*v(i)+(t3-2*t2+t)*h*m(i)+(3*t2-2*t3)*v(i+1)+(t3-t2)*h*m(i+1)};
export function make(R,opt={}){
 const curv=s=>(R.road(s+.75)[2]-R.road(s-.75)[2])/1.5,grade=s=>(R.road(s+.75)[3]-R.road(s-.75)[3])/1.5;
 // the road is not a table: a crown, long undulation and fine texture
 const bump=(s,u)=>{const a=s*Math.PI*2/PL;return .0045*Math.sin(a*61+u*1.7)+.0035*Math.sin(a*97-u*2.3+1.3)+.0020*Math.sin(a*211+u*4.1)+(Math.abs(u)>3.85?Math.min(.05,(Math.abs(u)-3.85)*.10)*(.6+.4*Math.sin(a*331)):0)};
 const ground=(s,u)=>-.018*Math.abs(u)+bump(s,u)*(opt.flat?0:1);
 const S={s:opt.s??-6,u:-1.72,psi:0,vx:opt.v??16.5,vy:0,r:0,st:0,lap:0,spin:0,z:0,zv:0,ph:0,phv:0,th:0,thv:0,ax:0,ay:0,hit:0,auto:1,t:0,brk:0,rev:0,hold:0,con:null,gear:1,rpm:655,cut:0,bite:1,down:0,thr:.2};{let g=1;while(g<6&&S.vx>GEAR[g-1]*.88)g++;S.gear=g;S.rpm=Math.max(655,S.vx/GEAR[g-1]*1640)}
 const inp={l:0,r:0,up:0,dn:0,ax:null,idle:99};let user=0;
 const KF=125e3,KR=175e3,TW=.86,IX=6200,IY=17500,HC=1.02;
 // corners: rear-left, front-left, rear-right, front-right (same order as the wheel empties)
 const CO=R.wheels.map(w=>({x:w[0],y:w[1],k:w[1]>0?KF:KR}));CO.forEach(c=>{c.c=2*.34*Math.sqrt(c.k*M/4);c.g=0});
 const sag=c=>M*G/4/c.k;
 function step(){const dt=DT;S.t+=dt;inp.idle+=dt;
  const k=curv(S.s),kA=curv(S.s+.5+S.vx*.20),gr=grade(S.s);const steerIn=inp.ax!=null?inp.ax:(inp.r-inp.l),touched=Math.abs(steerIn)>.06;if(touched)inp.idle=0;
  // only steering takes the wheel; speeding up or braking leaves the truck to follow the road by itself.
  // let go of the steering and it first straightens along the road, then drifts back to its lane
  user=clamp(user+(touched?dt*9:inp.idle>.5?-dt*1.5:0),0,1);S.auto=1-user;
  const v=Math.max(S.vx,.1),yawMax=Math.min(.50,(3.7*Lb)/(v*v)+.012);
  const dir=clamp(S.vx/.8,-1,1),e=S.u+1.72,beta=k*(LR-M*LF*v*v/(Lb*3.3e5)),want=clamp(Lb*kA+.0008*v*v*kA+clamp(e*.115,-.30,.30)*Math.min(1,10/v)-(S.psi+beta*(S.vx>2?1:0))*.85*dir-(S.r-S.vx*k)*.10*Math.max(dir,0),-.5,.5);
  const mine=-steerIn*yawMax+(Lb+.0008*v*v)*k-(touched?.25:.8)*clamp(S.psi+beta*(S.vx>2?1:0),-.3,.3)*dir;const tgt=mix(want,mine,user),rate=mix(.9,2.3,clamp(1-v/28,0,1));S.st+=clamp((tgt-S.st)*9*dt,-rate*dt,rate*dt);
  const cruise=opt.cruise||16.5;
  // six gears, shifted early like a loaded lorry. While the clutch is open the engine does not push: she leans on her nose for a moment, then takes the load again. Braking leaves the gear in and lets the revs fall; the right gear is found when the foot goes back down. Going back has a gear of its own (-1), and nobody pulls forward out of it before she stands
  {const a=Math.abs(S.vx),hold=S.brk>.4||inp.dn;S.cut=Math.max(0,S.cut-dt);if(inp.dn&&(S.hold>.3||S.vx<-.12)){if(S.gear>0){S.gear=-1;S.cut=.42;S.down=0}}else if(S.gear<0){if(S.vx>-.06){S.gear=1;S.cut=.6;S.down=0}}else if(!hold&&S.cut<=0){if(a>GEAR[S.gear-1]*.96&&S.gear<6&&S.thr>.05){S.gear++;S.cut=.46;S.down=0}else if(S.gear>1&&a<GEAR[S.gear-2]*(S.thr>.05?.86:.93)){let g=1;while(g<6&&a>GEAR[g-1]*.95)g++;S.gear=g;S.cut=.30;S.down=1}}
   const open=S.cut>0,want=Math.max(S.gear<0?(inp.dn&&!open?980:655):S.thr>.3&&a<3&&!open&&!hold?960:655,a/(S.gear<0?BACK:GEAR[S.gear-1])*1640);S.rpm+=(want-S.rpm)*(1-Math.exp(-dt*(open?5:hold?7:9)));const go=S.cut>.13?0:1;S.bite+=(go-S.bite)*(1-Math.exp(-dt*(go?9:22)))}
  let thr=clamp((cruise-S.vx)*.55+.18,0,1),brk=clamp((S.vx-cruise-3)*.12,0,.5);if(inp.up&&!inp.dn){thr=1;brk=0}else thr=Math.min(thr,.8);
  // nobody takes a loaded truck through a wet bend flat out: ease off before the tyres would let go
  let kM=0;for(let d=0;d<=36;d+=6)kM=Math.max(kM,Math.abs(curv(S.s+d))/(1+d*.012));const vM=Math.sqrt(4.7/Math.max(kM,.0068));if(S.vx>vM-1.2&&!inp.dn){thr*=clamp((vM-S.vx)/1.2,0,1);if(S.vx>vM)brk=Math.max(brk,clamp((S.vx-vM)*.35,0,.8))}if(inp.dn){thr=0;brk=1}const still=S.gear===1&&S.cut>.13&&Math.abs(S.vx)<.6,stop=S.gear<0&&!inp.dn;if(stop||still)thr=0;S.thr=thr;
  const F0=Math.min(20e3,235e3/Math.max(Math.abs(S.vx),4))*S.bite;let Fx=F0*thr-2.6*S.vx*Math.abs(S.vx)-750*Math.sign(S.vx)*Math.min(1,Math.abs(S.vx))-M*G*gr*.6;
  if(brk){if(S.vx>.25)Fx-=brk*M*6.2;else if(inp.dn){S.hold+=dt;if(S.hold<.45){S.vx*=1-8*dt;Fx=0}else Fx-=S.vx>-4.5?M*1.5*S.bite:0}}else S.hold=0;if(stop)Fx=M*(inp.up?3.6:3);else if(still){S.vx*=1-8*dt;Fx=0}S.brk+=((brk>.12&&S.vx>-.2||stop||still?1:0)-S.brk)*Math.min(1,dt*16);S.rev+=((S.gear<0?1:0)-S.rev)*Math.min(1,dt*12);
  // tyres: grip rises with slip, then lets go smoothly on the wet road
  const fz=M*G,Ff=fz*LR/Lb,Fr=fz*LF/Lb,mu=.78,sv=Math.max(Math.abs(S.vx),2.5);const af=Math.atan2(S.vy+LF*S.r,sv)-S.st*Math.sign(S.vx||1),ar=Math.atan2(S.vy-LR*S.r,sv);
  const fy=(a,N,C)=>-mu*N*Math.tanh(C*a/(mu*N));const Yf=fy(af,Ff,2.6e5),Yr=fy(ar,Fr,3.3e5);
  const ax=(Fx-Yf*Math.sin(S.st))/M+S.vy*S.r*.2,ay=(Yf*Math.cos(S.st)+Yr)/M;S.vx+=ax*dt;S.vy+=(ay-S.vx*S.r)*dt;S.r+=(LF*Yf*Math.cos(S.st)-LR*Yr)/IZ*dt;
  const low=clamp(1-Math.abs(S.vx)/4,0,1);if(low>0){const rk=S.vx*Math.tan(S.st)/Lb;S.r=mix(S.r,rk,low*.2);S.vy=mix(S.vy,rk*LR,low*.2)}
  const cs=Math.cos(S.psi),sn=Math.sin(S.psi),vt=S.vx*cs-S.vy*sn,vn=S.vx*sn+S.vy*cs,ds=vt/(1+k*S.u);S.s+=ds*dt;S.u-=vn*dt;S.psi+=(S.r-k*ds)*dt;
  // rail on the right, bank on the left: the body's own corners touch, slide and lose a little speed
  S.hit*=1-4*dt;for(const y of[-3.3,3.9])for(const x of[-1.15,1.15]){const uc=S.u+x*cs-y*sn;const R_=4.35,L_=-4.75;let pen=uc>R_?uc-R_:uc<L_?uc-L_:0;if(pen){S.u-=pen*.35;const out=-vn*Math.sign(pen);if(out>0){const j=out*(1.15);S.vy+=j*Math.sign(pen)*cs*.55;S.r+=j*Math.sign(pen)*Math.sign(y)*.085;S.vx*=1-Math.min(.12,.012*out);S.hit=Math.max(S.hit,Math.min(1,out*.5))}if(pen>0&&Math.abs(S.vx)>3)S.con={y:y*.98,p:Math.min(1,.35+Math.max(0,out)*.8)*Math.min(1,Math.abs(S.vx)/9)};S.vx*=1-.22*dt;if(Math.abs(S.psi)<.2)S.psi*=1-2.2*dt}}
  if(Math.abs(S.psi)>1.25){S.psi=clamp(S.psi,-1.25,1.25);S.r*=.9}
  S.ax=mix(S.ax,ax,dt*14);S.ay=mix(S.ay,ay,dt*14);S.spin+=S.vx*dt/.478;
  // body on four springs; the wheels stay with the road
  let Fz=0,Mx=0,My=0;for(const c of CO){const cy=c.y,uu=S.u+c.x*cs-cy*sn,ss=S.s+(cy*cs+c.x*sn);const g=ground(ss,uu);const gv=(g-c.g)/dt;c.g=g;const zb=S.z+c.y*S.th-c.x*S.ph,vb=S.zv+c.y*S.thv-c.x*S.phv;const f=c.k*(g-zb)+c.c*(clamp(gv,-1.2,1.2)-vb);Fz+=f;My+=f*c.y;Mx-=f*c.x}
  const lean=1.55;Mx+=M*S.ay*HC*lean;My+=M*ax*HC*.75;S.zv+=Fz/M*dt;S.phv+=Mx/IX*dt;S.thv+=My/IY*dt;S.z+=S.zv*dt;S.ph+=S.phv*dt;S.th+=S.thv*dt}
 for(const c of CO){c.g=ground(S.s+c.y,S.u+c.x)}S.z=ground(S.s,S.u);
 const wrap=()=>{let d=null;if(S.s>=A0+PL){S.s-=PL;S.lap++;d=V.mul(R.TV,-1)}else if(S.s<A0){S.s+=PL;S.lap--;d=[...R.TV]}return d};
 // sparks from the steel rail: born at the touching corner, thrown back and up, dead in half a second
 const SP=[];let hot=0,due=0,sd=7;const rn=()=>(sd=(sd*16807)%2147483647)/2147483647;
 const sparks=(dt,shift)=>{if(shift)for(const q of SP){q.x=V.add(q.x,shift)}hot+=((S.con?S.con.p:0)-hot)*Math.min(1,dt*18);if(S.con){due+=dt*520*S.con.p;const flat=Math.abs(S.psi)<.16,h=R.road(S.s)[2],f=[Math.cos(h),Math.sin(h),.045],l=[-Math.sin(h),Math.cos(h),0];while(due>=1&&SP.length<220){due--;const y=flat?-3.3+rn()*rn()*rn()*7.2:S.con.y,s=S.s+y*Math.cos(S.psi),c=R.pos(s,Math.min(4.33,S.u+1.15*Math.cos(S.psi)-y*Math.sin(S.psi)+.03+.10*rn()),.50+.20*rn());const a=S.vx*(.10+rn()*.70),b=.5+rn()*3.6;SP.push({x:V.add(c,V.mul(f,-rn()*S.vx*dt)),v:[f[0]*a+l[0]*b,f[1]*a+l[1]*b,.6+rn()*3.4],t:0,T:.16+rn()*.40,e:70+rn()*130})}S.con=null}else due=0;
  for(let i=SP.length-1;i>=0;i--){const q=SP[i];q.t+=dt;if(q.t>q.T){SP.splice(i,1);continue}q.v[2]-=9.8*dt;q.x=V.add(q.x,V.mul(q.v,dt))}const hh=R.road(S.s)[2],vt=[Math.cos(hh)*S.vx,Math.sin(hh)*S.vx,0];const side=y=>Math.min(4.33,S.u+1.15*Math.cos(S.psi)-y*Math.sin(S.psi)+.07),core=hot>.03?[{a:R.pos(S.s-3.25*Math.cos(S.psi),side(-3.25),.62),w:.045,e:22*hot},{a:R.pos(S.s-2.6*Math.cos(S.psi),side(-2.6),.64),w:.04,e:40*hot*rn()}].map(o=>({...o,b:V.add(o.a,[0,0,.02])})):[];return core.concat(SP.map(q=>{const k=1-q.t/q.T;return{a:q.x,b:V.add(q.x,V.mul(V.sub(q.v,vt),-.034)),w:.0028,e:q.e*k*k}}))};
 const C={on:0,m:0,s0:0,t:0,b:1,q:9,last:1e9,off:opt.nowalk?1:0};if(opt.walk!=null){C.on=1;C.m=opt.walk;C.s0=S.s-opt.walk}const K={u:.83,uv:0,d:12,dv:0,y:0,yv:0,f:0,fv:0,h:1.62,hv:0};let acc=0,old=null;
 const snap=()=>({s:S.s,u:S.u,psi:S.psi,st:S.st,spin:S.spin,z:S.z,ph:S.ph,th:S.th,g:CO.map(c=>c.g)});old=snap();
 const ip=(a,b,t)=>{const o={};for(const q in b)o[q]=q==='g'?b.g.map((x,i)=>mix(a.g[i],x,t)):mix(a[q],b[q],t);return o};
 function pose(p){const[,,h]=R.road(p.s),g=grade(p.s),yaw=h+p.psi,c=R.pos(p.s,p.u,0),cy=Math.cos(yaw),sy=Math.sin(yaw);const gs=g*Math.cos(p.psi);
  // three axes from yaw, slope and the two body angles
  const up0=V.norm([-g*Math.cos(h),-g*Math.sin(h),1]);let f=V.norm([cy,sy,gs+p.th]);let r=V.norm(V.cross(f,[0,0,1]));let u=V.cross(r,f);const a=p.ph,ca=Math.cos(a),sa=Math.sin(a);const r2=V.add(V.mul(r,ca),V.mul(u,-sa)),u2=V.add(V.mul(u,ca),V.mul(r,sa));const T=X4(r2,f,u2,[c[0],c[1],c[2]+p.z+.001]);
  const ff=V.norm([cy,sy,gs]),fr=V.norm(V.cross(ff,up0)),fu=V.cross(fr,ff);const W=R.wheels.map((w,i)=>{const uu=p.u+w[0]*Math.cos(p.psi)-w[1]*Math.sin(p.psi),ss=p.s+(w[1]*Math.cos(p.psi)+w[0]*Math.sin(p.psi));const q=R.pos(ss,uu,0),j=i^2,wj=R.wheels[j];const tilt=(p.g[i]-p.g[j])/(w[0]-wj[0]);const rr=V.norm(V.add(fr,V.mul(fu,tilt))),uu2=V.cross(rr,ff);const st=w[1]>0?p.st:0,c1=Math.cos(st),s1=Math.sin(st);const rs=V.add(V.mul(rr,c1),V.mul(ff,s1)),fs=V.add(V.mul(ff,c1),V.mul(rr,-s1));const cs=Math.cos(-p.spin),sn=Math.sin(-p.spin);const f3=V.add(V.mul(fs,cs),V.mul(uu2,sn)),u3=V.add(V.mul(uu2,cs),V.mul(fs,-sn));const cen=V.add([q[0],q[1],q[2]+p.g[i]],V.mul(uu2,.4775));return X4(rs,f3,u3,cen)});return{T,W}}
 function update(dt,asp,calm){dt=Math.min(dt,.1);acc+=dt;let shift=null;while(acc>=DT){old=snap();step();acc-=DT;const d=wrap();if(d){shift=d;const k=S.s-old.s;old.s+=Math.round(k/PL)*PL}}
  const p=ip(old,snap(),acc/DT),q=pose(p);
  // camera: rides the road behind the truck, looks into the bend. A tall narrow window keeps closer to the truck, or it slips out in the bends
  const por=clamp((1.25-asp)/.7,0,1),du=mix(2.55,1.05,por),k=curv(p.s+10),sp=clamp(S.vx/28,0,1);if(!K.on){K.on=1;K.u=clamp(p.u+du,-1.6,2.75);K.d=mix(12,14.5,por)+(sp-.6)*1.2;K.h=1.62+.25*por;K.f=sp}damp(K,'u',clamp(p.u+du,-1.6,2.75),2.6,dt);damp(K,'d',mix(12,14.5,por)+clamp(S.ax,-3,3)*.32+(sp-.6)*1.2,2.4,dt);damp(K,'y',clamp(p.psi,-.6,.6)*.35,3,dt);damp(K,'f',sp,1.6,dt);damp(K,'h',1.62+.25*por+Math.max(0,-S.vx)*.05,2,dt);
  const n=calm?0:1,t=S.t,shake=n*(.006+.012*K.f)+S.hit*.05*n;const sh=[Math.sin(t*9.1)*.5+Math.sin(t*17.3+1)*.3,Math.sin(t*11.7+2)*.5+Math.sin(t*23.1)*.25];
  const cp=R.pos(p.s-K.d,K.u+sh[0]*shake,K.h+sh[1]*shake+.02*Math.sin(t*2.3)*n),tg=R.pos(p.s+8-5.5*por,mix(K.u,p.u,.30*por)-Math.sin(K.y)*8,1.78+.12*por);const tan=Math.min(Math.max(18/29,.352*asp),.70*asp)*(1+.10*(K.f-.59));let cam={p:cp,f:V.sub(tg,cp),tan};
  // nobody steering: the camera walks round the truck. A touch on the controls and it swings back behind it
  const busy=inp.ax!=null||inp.l||inp.r||inp.up||inp.dn,far=p.s+PL*S.lap;C.q=busy?0:C.q+dt;if(!calm&&!C.off){const W=por>.5?WALKP:WALK;if(C.on&&C.W&&C.W!==W)C.on=0;C.W=W;const ok=!busy&&S.vx>7&&Math.abs(p.u+1.72)<1.6;
   if(!C.on&&ok&&C.q>1.5&&C.last<WS&&p.s>=WS&&p.s<WS+12){C.on=1;C.s0=far;C.t=0}C.last=p.s;
   if(C.on){if(!ok||C.t>0)C.t+=dt;else C.m=far-C.s0;const z=clamp(C.t/1.5,0,1),b=C.b=1-z*z*z*(z*(6*z-15)+10);if(C.m>=W[W.length-1][0]||z>=1)C.on=0;else{const home=[0,-K.d,K.u,K.h,0,.2,1.85,tan],q=[0,1,2,3,4,5,6,7].map(c=>c?mix(home[c],glide(W,C.m,home[c],c),b):0);
    if(b<1&&glide(W,C.m,home[1],1)>-4)q[2]=Math.min(3.72,q[2]+9*b*(1-b));q[4]=glide(W,C.m,0,4)*(1-(1-b)**3);const cs_=p.s+q[1],c2=R.pos(cs_,q[2]+sh[0]*shake*.6,q[3]+sh[1]*shake*.6),a=V.norm(V.sub(R.pos(cs_+K.d+8-5.5*por,mix(q[2],p.u,.30*por*(1-q[4]))-Math.sin(K.y)*8*(1-q[4]),1.78+.12*por),c2)),e=V.norm(V.sub(R.pos(p.s+q[5],p.u+.2,q[6]),c2));
    const ya=Math.atan2(a[1],a[0]);let dy=Math.atan2(e[1],e[0])-ya;while(dy<-Math.PI/2)dy+=2*Math.PI;while(dy>1.5*Math.PI)dy-=2*Math.PI;const y=ya+dy*q[4],pt=mix(Math.asin(a[2]),Math.asin(e[2]),q[4]);cam={p:c2,f:[Math.cos(y)*Math.cos(pt),Math.sin(y)*Math.cos(pt),Math.sin(pt)],tan:q[7]*(por>.5?1:mix(1,Math.max(1,asp/1.78),b))*(1+(por>.5?.5:1.6)*b*(1-b))}}}}
  const w2=p.s-2,g=grade(w2),h=R.road(w2)[2];return{shift,brake:S.brk,rev:S.rev,sparks:calm?null:sparks(dt,shift),cam,truck:q.T,wheels:q.W,ts:{s:p.s,u:p.u},plane:{p:R.pos(w2,-1,-.018),n:V.norm([-g*Math.cos(h),-g*Math.sin(h),1])},bend:curv(p.s-3),off:V.mul(R.TV,p.s/PL),time:S.t,dt,S,p}}
 return{S,C,inp,update,step,CO,pose,ground,K,curv,warp(s,v){S.s=s;S.u=-1.72;S.psi=0;S.vy=0;S.r=0;if(v!=null)S.vx=v;old=snap()}}}
