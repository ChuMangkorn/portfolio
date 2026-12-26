// WGSL. World is z-up, metres. Everything is drawn relative to the camera (floating origin).
export const COMMON=/*wgsl*/`
struct Frame{vp:mat4x4f,cur:mat4x4f,prv:mat4x4f,inv:mat4x4f,cam:vec4f,pcam:vec4f,res:vec4f,off:vec4f,truck:mat4x4f,truckI:mat4x4f,truckP:mat4x4f,wh:array<mat4x4f,4>,whP:array<mat4x4f,4>,tile:vec4f,plane:vec4f,ts:vec4f,opt:vec4f,main:vec4f,mvp:mat4x4f,poff:vec4f,lamp:array<vec4f,8>}
@group(0) @binding(0) var<uniform> F:Frame;
@group(0) @binding(1) var sL:sampler;         // linear, clamp
@group(0) @binding(2) var sR:sampler;         // trilinear, repeat, aniso
@group(0) @binding(3) var tVol:texture_3d<f32>;
@group(0) @binding(4) var tSun:texture_3d<f32>;
@group(0) @binding(5) var tTrk:texture_3d<f32>;
@group(0) @binding(6) var tGn:texture_2d<f32>;
@group(0) @binding(7) var tAx:texture_2d<f32>;
@group(0) @binding(8) var tPano:texture_2d_array<f32>;
@group(0) @binding(9) var tSky:texture_2d<f32>;
@group(0) @binding(10) var tSkyG:texture_2d<f32>;
@group(0) @binding(11) var tLR:texture_2d<f32>;
@group(0) @binding(12) var tLG:texture_2d<f32>;
@group(0) @binding(13) var tWet:texture_2d<f32>;
@group(0) @binding(14) var sW:sampler;        // linear, repeat in x only
const PI=3.14159265;const A0=-30.0;const PL=304.0;
const SAZ=vec3f(.35836795,.93358043,0.);const SUND=vec3f(.35640479,.92846613,.10452846);const SUNC=vec3f(1.,.42,.17)*.36605637;
fn sq(x:f32)->f32{return x*x;}
fn lum(c:vec3f)->f32{return dot(c,vec3f(.2126,.7152,.0722));}
fn hash(p:vec2f)->f32{var q=fract(vec3f(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
fn ign(p:vec2f)->f32{let q=p+5.588238*(F.off.w%64.);return fract(52.9829189*fract(dot(q,vec2f(.06711056,.00583715))));}
fn h3(p:vec3f)->f32{var q=fract(p*.1031);q+=dot(q,q.zyx+31.32);return fract((q.x+q.y)*q.z);}
fn vn(p:vec3f)->f32{let i=floor(p);let f=fract(p);let u=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3f(1,0,0)),u.x),mix(h3(i+vec3f(0,1,0)),h3(i+vec3f(1,1,0)),u.x),u.y),mix(mix(h3(i+vec3f(0,0,1)),h3(i+vec3f(1,0,1)),u.x),mix(h3(i+vec3f(0,1,1)),h3(i+vec3f(1,1,1)),u.x),u.y),u.z);}
fn fbm(p0:vec3f)->f32{var p=p0;var a=.5;var s=0.;for(var i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec3f(17.1,3.7,9.2);a*=.5;}return s/.97;}
// --- axes with uneven spacing, looked up in a table
fn ax(r:i32,x:f32,lo:f32,hi:f32)->f32{return textureSampleLevel(tAx,sL,vec2f((clamp((x-lo)/(hi-lo),0.,1.)*511.+.5)/512.,(f32(r)+.5)/7.),0.).x;}
fn base(u:f32)->f32{let d=max(abs(u)-4.3,0.);if(u<0.){return clamp(d-1.,0.,9.)*1.12+max(d-10.,0.)*.62;}let e=max(d-1.1,0.);return -.05*d-(min(e,40.)*.80+max(e-40.,0.)*.62);}
// --- irradiance (already divided by pi) from the baked volume: six directions, squared-cosine blend
fn volE(s:f32,u:f32,h:f32,n:vec3f)->vec3f{let c=vec3f((s-A0)/PL,(ax(0,u,-70.,42.)+.5)/20.,ax(1,h,.25,14.)+.5);let q=n*n;let d=vec3f(select(1.,0.,n.x>=0.),select(3.,2.,n.y>=0.),select(5.,4.,n.z>=0.));
 return textureSampleLevel(tVol,sW,vec3f(c.xy,(c.z+d.x*8.)/48.),0.).rgb*q.x+textureSampleLevel(tVol,sW,vec3f(c.xy,(c.z+d.y*8.)/48.),0.).rgb*q.y+textureSampleLevel(tVol,sW,vec3f(c.xy,(c.z+d.z*8.)/48.),0.).rgb*q.z;}
fn sunV(s:f32,u:f32,h:f32)->f32{return textureSampleLevel(tSun,sW,vec3f((s-A0)/PL,(ax(2,u,-70.,34.)+.5)/32.,(ax(3,h,.15,21.)+.5)/16.),0.).x;}
// --- light the truck throws, stored in the truck's own space; p,n in truck space
fn trkE(p:vec3f,n:vec3f)->vec3f{let a=max(abs(p.x)-22.,0.)+max(abs(p.y-3.)-30.,0.);if(a>8.){return vec3f(0.);}
 let c=vec3f((ax(4,p.x,-30.,30.)+.5)/24.,(ax(5,p.y,-36.,42.)+.5)/30.,ax(6,p.z,-4.,14.)+.5);let q=n*n;let d=vec3f(select(1.,0.,n.x>=0.),select(3.,2.,n.y>=0.),select(5.,4.,n.z>=0.));
 return (textureSampleLevel(tTrk,sL,vec3f(c.xy,(c.z+d.x*12.)/72.),0.).rgb*q.x+textureSampleLevel(tTrk,sL,vec3f(c.xy,(c.z+d.y*12.)/72.),0.).rgb*q.y+textureSampleLevel(tTrk,sL,vec3f(c.xy,(c.z+d.z*12.)/72.),0.).rgb*q.z)*saturate(1.-a/8.);}
// --- headlamps: two soft cones, truck space
const HK=24.;   // lamps are far stronger than dusk; light that only grazes the road still shows on its grain
fn headE(p:vec3f,n:vec3f)->vec3f{var e=0.;for(var i=0;i<2;i++){let o=vec3f(select(-.84,.84,i==0),4.0,.60);let d=p-o;let r2=dot(d,d);if(d.y<.05||r2>6400.){continue;}let l=d*inverseSqrt(r2);let c=dot(l,vec3f(0.,.99720,-.0748));let k=smoothstep(.8572,.9400,c);e+=k*(max(-dot(l,n),0.)+.10*saturate(1.+dot(l,n)*-1.))/(r2*.055+24.);}return vec3f(1.,.82,.58)*e*(70.*HK/(4.*PI*PI));}
// --- street lamps on the dark bends
const LAMPC=vec3f(1.,.61,.29)*36.;
fn lampE(P:vec3f,n:vec3f)->vec3f{var e=0.;for(var i=0;i<8;i++){let d=F.lamp[i].xyz-P;let r2=dot(d,d);if(r2>900.||F.lamp[i].w<.5){continue;}let l=d*inverseSqrt(r2);let w=1.-sq(r2/900.);e+=pow(max(l.z,0.),1.3)*max(dot(l,n),0.)/r2*w*w;}return LAMPC*e;}
// --- shadow of the box body from the low sun
fn boxSh(p:vec3f,l:vec3f,lo:vec3f,hi:vec3f)->f32{let c=(lo+hi)*.5;let e=(hi-lo)*.5;let o=p-c;let m=1./(abs(l)+1e-5)*sign(l+1e-9);let a=-m*o;let k=abs(m)*e;let t1=a-k;let t2=a+k;let tn=max(max(t1.x,t1.y),t1.z);let tf=min(min(t2.x,t2.y),t2.z);if(tf<0.){return 1.;}
 let t=clamp(max(tn,0.),0.,80.);let w=.02+t*.035;let q=abs(o+l*max((tn+tf)*.5,0.))-e;let dd=max(q.x,max(q.y,q.z));return smoothstep(-w,w,dd);}
fn lampS(P:vec3f,lp:vec3f)->vec3f{var e=0.;for(var i=0;i<8;i++){let d=F.lamp[i].xyz-P;let r2=dot(d,d);if(r2>900.||F.lamp[i].w<.5){continue;}let l=d*inverseSqrt(r2);let w=1.-sq(r2/900.);var s=1.;if(r2<260.&&abs(lp.x)<9.&&abs(lp.y)<13.){let q=normalize((F.truckI*vec4f(l,0.)).xyz);s=boxSh(lp,q,vec3f(-1.12,-3.25,.7),vec3f(1.12,1.55,3.5))*boxSh(lp,q,vec3f(-1.05,1.7,.45),vec3f(1.05,3.8,2.75));}e+=pow(max(l.z,0.),1.2)*(1.+3.4*(1.-l.z))/r2*w*w*s;}return LAMPC*e;}
fn trkSun(p:vec3f)->f32{let l=normalize((F.truckI*vec4f(SUND,0.)).xyz);return boxSh(p,l,vec3f(-1.15,-3.3,.55),vec3f(1.15,1.6,3.6))*boxSh(p,l,vec3f(-1.1,1.6,.35),vec3f(1.1,3.7,3.2));}
// --- air: thicker low down, warm toward the sun
fn haze(c:vec3f,rel:vec3f,z:f32)->vec3f{let d=length(rel);let low=exp(min(z+20.,0.)*(-1./150.));let f=1.-exp(-d*min(low,5.)/6200.);let w=pow(max(dot(rel/d,SAZ),0.),5.);return mix(c,mix(vec3f(.155,.175,.32),vec3f(1.30,.58,.30),w)*.115,f);}
fn sky(d:vec3f)->vec3f{let a=.5-atan2(d.y,d.x)/(2.*PI);let v=.5-asin(clamp(d.z,-1.,1.))/PI;let uv=vec2f(fract(a+F.tile.w),v*2048./1152.);
 let b=pow(textureSampleLevel(tSky,sW,uv,0.).rgb,vec3f(2.2));let g=textureSampleLevel(tSkyG,sW,uv,0.).x*3.2;return b*g*.100;}
fn pano(d:vec3f,rough:f32,s:f32)->vec3f{let k=(s-A0-4.)/8.;let i=floor(k);let f=k-i;let uv=vec2f(.5+atan2(d.x,d.y)/(2.*PI),.5-asin(clamp(d.z,-1.,1.))/PI);let m=clamp(log2(max(rough*rough,.0005)*81.),0.,6.);
 let a=(i32(i)+76)%38;let b=(a+1)%38;return mix(textureSampleLevel(tPano,sW,uv,a,m).rgb,textureSampleLevel(tPano,sW,uv,b,m).rgb,smoothstep(0.,1.,f));}
fn vel(w:vec4f,p:vec4f)->vec2f{return (w.xy/w.w-p.xy/p.w)*vec2f(.5,-.5);}
// --- the amber studs on the rail, as small glowing boxes: what a glossy surface shows of them. L: from the point to the stud, in a frame (across, along, up)
const STG=4.5;const STUD=vec3f(1.,.33,.02)*2.2;
fn studS(L:vec3f,N:vec3f,V:vec3f,a:f32,f0:vec3f)->vec3f{let r2=max(dot(L,L),.0016);let r=sqrt(r2);let l=L/r;let nl=dot(N,l);if(nl<=0.){return vec3f(0.);}let nv=max(dot(N,V),.02);let h=normalize(l+V);let w=saturate(a+.045/(2.*r));let A=.0081*abs(l.x)+.0024*abs(l.y)+.0024*abs(l.z);return STUD*A/(r2+.004)*nl*D(w,max(dot(N,h),0.))*V1(w,nl,nv)*schl(f0,max(dot(V,h),0.));}
struct Out{@location(0) c:vec4f,@location(1) v:vec2f}
fn clipMirror(rel:vec3f){if(F.opt.x>.5&&dot(rel+F.cam.xyz,F.plane.xyz)<F.plane.w-.45){discard;}}
fn hitTrk(p:vec3f,l:vec3f)->f32{let lo=vec3f(-1.15,-3.3,.35);let hi=vec3f(1.15,3.7,3.5);let c=(lo+hi)*.5;let e=(hi-lo)*.5;let m=1./(abs(l)+1e-5)*sign(l+1e-9);let a=-m*(p-c);let k=abs(m)*e;let t1=a-k;let t2=a+k;let tn=max(max(t1.x,t1.y),t1.z);let tf=min(min(t2.x,t2.y),t2.z);if(tf<0.){return 0.;}let w=.05+max(tn,0.)*.22;let q=abs(p-c+l*max((tn+tf)*.5,0.))-e;return 1.-smoothstep(-w,w,max(q.x,max(q.y,q.z)));}
fn done(c:vec3f,rel:vec3f,v:vec2f)->Out{var o:Out;o.c=vec4f(min(c,vec3f(200.)),select(1.,length(rel),F.opt.x>.5));o.v=v;return o;}
fn tv(k:u32)->vec3f{return F.tile.xyz*(f32(k)-1.);}
fn D(a:f32,nh:f32)->f32{let d=nh*nh*(a*a-1.)+1.;return a*a/(PI*d*d);}
fn V1(a:f32,nl:f32,nv:f32)->f32{let q=a*a;return .5/(nl*sqrt(nv*nv*(1.-q)+q)+nv*sqrt(nl*nl*(1.-q)+q)+1e-5);}
fn eBR(f0:f32,r:f32,nv:f32)->f32{let q=r*vec4f(-1.,-.0275,-.572,.022)+vec4f(1.,.0425,1.04,-.04);let a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;return saturate(f0*(-1.04*a+q.z)+1.04*a+q.w);}
fn schl(f0:vec3f,c:f32)->vec3f{return f0+(1.-f0)*pow(1.-saturate(c),5.);}
`;
export const TRUCK=COMMON+/*wgsl*/`
struct Mat{base:vec3f,rough:f32,em:vec3f,metal:f32,deep:vec3f,coat:f32,p:vec4f,q:vec4f}
@group(1) @binding(0) var<storage,read> M:array<Mat>;
struct V{@builtin(position) pos:vec4f,@location(0) rel:vec3f,@location(1) n:vec3f,@location(2) lp:vec3f,@location(3) e:vec3f,@location(4) ne:vec3f,@location(5) k:vec3f,@location(6) @interpolate(flat) m:u32,@location(7) c:vec4f,@location(8) p:vec4f,@location(9) g:vec2f}
fn une(v:u32)->vec3f{return vec3f(f32(v&511u),f32((v>>9u)&511u),f32((v>>18u)&511u))*exp2(f32(v>>27u)-24.);}
@vertex fn vs(@location(0) P:vec4f,@location(1) N:vec4f,@location(2) E:u32,@location(3) K:vec4f)->V{var o:V;let part=u32(K.z*255.+.5);var lp=P.xyz*4.2;var ln=normalize(N.xyz);var w:vec3f;var pw:vec3f;
 if(part>0u){let W=F.wh[part-1u];w=(W*vec4f(lp,1.)).xyz;pw=(F.whP[part-1u]*vec4f(lp,1.)).xyz;o.n=(W*vec4f(ln,0.)).xyz;lp=(F.truckI*vec4f(w,1.)).xyz;ln=(F.truckI*vec4f(o.n,0.)).xyz;}
 else{w=(F.truck*vec4f(lp,1.)).xyz;pw=(F.truckP*vec4f(lp,1.)).xyz;o.n=(F.truck*vec4f(ln,0.)).xyz;}
 o.rel=w-F.cam.xyz;o.pos=F.vp*vec4f(o.rel,1.);o.c=F.cur*vec4f(o.rel,1.);o.p=F.prv*vec4f(pw-F.pcam.xyz,1.);o.lp=lp;
 let s=F.ts.x+lp.y;let u=F.ts.y+lp.x;o.e=volE(s,u,max(lp.z,.25),o.n);o.ne=une(E)+lampE(w+o.n*.05,o.n)*K.x;let sv=sunV(s,u,max(lp.z,.2));
 let l=normalize((F.truckI*vec4f(SUND,0.)).xyz);let self_=boxSh(lp+ln*.06,l,vec3f(-1.10,-3.2,1.0),vec3f(1.10,1.5,3.1))*boxSh(lp+ln*.06,l,vec3f(-1.04,1.75,.8),vec3f(1.04,3.3,2.7));
 let inside=abs(lp.x)<1.02&&lp.z<1.025&&lp.y<3.35&&lp.y>-3.26;let under=select(1.,0.,inside);if(inside){o.e*=.30;o.ne=une(E)*.6;}if(abs(lp.x)<1.&&lp.z>.74&&lp.z<1.025&&lp.y<-3.08){o.e*=.4;o.ne*=.22;}
 if(abs(lp.x)<.95&&lp.y>1.8&&lp.y<3.32&&lp.z>1.02&&lp.z<2.6){let q=lp-vec3f(.15,2.95,1.55);o.ne+=vec3f(1.,.58,.28)*.17/(.18+dot(q,q));}
 else if(lp.y>3.2){o.ne+=vec3f(1.,.80,.56)*.16*saturate(ln.y*.75-ln.z*.55+.1)*exp(-max(lp.z-.3,0.)*.75);}o.k=vec3f(K.x,sv*self_*under,0.);o.m=u32(K.y*255.+.5);o.g=vec2f(K.w,P.w);return o;}
fn bx(p:vec3f,l:vec3f,lo:vec3f,hi:vec3f)->f32{let m=1./(abs(l)+1e-5)*sign(l+1e-9);let c=(lo+hi)*.5;let a=-m*(p-c);let k=abs(m)*(hi-lo)*.5;let t1=a-k;let t2=a+k;let tn=max(max(t1.x,t1.y),t1.z);let tf=min(min(t2.x,t2.y),t2.z);return select(0.,1.,tf>0.&&tn>.004&&tn<tf);}
fn selfHit(p:vec3f,n:vec3f,l:vec3f)->f32{let q=p+n*.02;return max(bx(q,l,vec3f(-1.08,-3.16,1.02),vec3f(1.08,1.5,3.62)),max(bx(q,l,vec3f(-1.0,1.72,.82),vec3f(1.0,3.3,2.7)),select(0.,1.,abs(q.x)<.95&&q.y>-3.1&&q.y<3.3&&q.z<1.01)));}
struct Sf{c:vec3f,f:f32}
// low on the truck, a level reflection meets the rail and the bushes before it meets the sky
fn verge(p:vec3f,l:vec3f)->f32{if(l.x<.02){return 1.;}let z=p.z+l.z*(4.4-F.ts.y-p.x)/l.x;return mix(.07,1.,smoothstep(.7,2.0,z));}
// chrome that looks down and ahead sees the road its own headlamps light up
fn ahead(p:vec3f,l:vec3f)->vec3f{if(l.z>-.03||l.y<.05){return vec3f(0.);}let q=p+l*(p.z/-l.z);let e=headE(q,vec3f(0.,0.,1.))*vec3f(.30,.27,.24)/HK;return e/(1.+lum(e)*1.4);}
// the row of amber bulbs under the visor, seen in the windscreen
fn visor(p:vec3f,l:vec3f)->vec3f{if(l.y<.05){return vec3f(0.);}let q=p+l*((3.70-p.y)/l.y);if(q.y<p.y){return vec3f(0.);}let x=(fract(q.x/.15+.5)-.5)*.15;let d=(x*x+sq(q.z-2.46));return vec3f(1.,.50,.13)*(exp(-d*2600.)*7.+exp(-d*160.)*.35)*smoothstep(2.3,1.3,abs(q.x));}
// a glint may flare, but keeps the colour of the sunset instead of burning out
fn sheen(c:vec3f)->vec3f{let l=lum(c);return c*select(1.,(.8+(l-.8)*.16)/max(l,.01),l>.8);}
fn warm(c:vec3f,m:f32)->vec3f{let l=lum(c);return c*(m/(m+l));}
fn shade(i:V,fr:bool)->Sf{var n=normalize(i.n);let v=-normalize(i.rel);let m=M[i.m];let kind=i32(m.p.x);if(dot(n,v)<0.&&kind!=4){n=normalize(n-1.02*dot(n,v)*v);}
 var b=m.base;var r=m.rough;var mt=m.metal;var coat=m.coat;
 if(m.q.x>0.){let c=saturate((fbm(i.lp*vec3f(1.,.45,1.6)*m.q.w)-.36)/.30);let f=saturate(saturate((m.q.x-i.lp.z)/(m.q.x-m.q.y))*(c+.18)*m.q.z);b=mix(b,vec3f(.085,.052,.034),f);r=mix(r,.82,f);mt=mix(mt,0.,f);coat*=1.-f;}
 if(m.p.w>0.){let q=i.lp*m.p.w;let e=.35;let a=vn(q);n=normalize(n+((F.truck*vec4f(vec3f(vn(q+vec3f(e,0,0))-a,vn(q+vec3f(0,e,0))-a,vn(q+vec3f(0,0,e))-a),0.)).xyz)*m.p.z);}
 let ao=i.k.x;let nv=max(dot(n,v),.001);let R=reflect(-v,n);let sun=SUNC*i.k.y;let nl=max(dot(n,SUND),0.);
 let E=i.e*ao+sun*nl+i.ne;var c=b*(1.-mt)*E*(1.-eBR(.04,r,nv)*min(m.p.y,1.));
 let so=saturate(pow(nv+ao,exp2(-16.*r-1.))-1.+ao);let h=normalize(v+SUND);let vh=max(dot(v,h),0.);let nh=max(dot(n,h),0.);
 let f0=mix(vec3f(.04)*m.p.y,b,mt);let fr1=schl(f0,nv)*mix(1.,.72,r)*step(1e-5,f0.x+mt);
 let lR=(F.truckI*vec4f(R,0.)).xyz;let lN=(F.truckI*vec4f(n,0.)).xyz;let sh_=selfHit(i.lp,lN,lR);let own=vec3f(.010,.005,.003)+i.ne*.10;let wing=select(1.,.42,abs(i.lp.x)>1.17&&i.lp.y>2.6&&i.lp.z>1.3);
 if(m.p.y+mt>0.){let a=max(r*r,.004);c+=mix(sheen(pano(R,r,F.ts.x))*verge(i.lp,lR)*wing+ahead(i.lp,lR)+vec3f(.055,.050,.055)*(1.-wing),own,sh_)*fr1*so+min(i.ne,vec3f(mix(1.2,8.,smoothstep(.1,.3,r))))*fr1*mt*mix(.20,.45,smoothstep(.1,.3,r))+warm(sun*PI*nl*D(a,nh)*V1(a,nl,nv)*schl(f0,vh),.42);}
 if(coat>0.){let fc=coat*(.04+.96*pow(1.-nv,5.));c=c*(1.-fc)+mix(pano(R,.05,F.ts.x)*verge(i.lp,lR)+ahead(i.lp,lR),own,sh_)*fc*so+sun*PI*nl*D(.006,nh)*V1(.006,nl,nv)*coat*(.04+.96*pow(1.-vh,5.));}
 var em=m.em;let refl=F.opt.x>.5;
 if(kind==1){let q=pow(nv,5.);em=mix(m.deep,m.em,q)*(.30+q*5.5)*select(1.,1.1,refl);
  if(i.lp.y<-3.25&&abs(i.lp.z-.66)<.10&&abs(i.lp.x)>.55){if(m.em.y<.2*m.em.x){em*=mix(.85,3.6,F.ts.z);}else{em=mix(em,vec3f(1.,.93,.82)*(1.2+q*11.),F.ts.w);}}}
 if(kind==2){em*=select(1.,1.3,refl);} if(kind==3){em*=select(1.,1.5,refl);}
 if(kind==5||kind==6){let p=i.g-.5;let d=length(p)*2.;let ring=exp(-sq((d-.70)*9.))*.022;let f=exp(-sq(d*3.9))+ring;let hd=kind==5;let vt=(F.truckI*vec4f(v,0.)).xyz;let beam=pow(max(vt.y,0.),6.);let core=select(f,exp(-sq(d*2.9))+.16*exp(-sq(d*1.25))+ring*2.,hd);let hi=select(4.5,mix(14.,44.,beam),hd);let lo=select(.10,mix(.22,.6,beam),hd);em=select(m.em,mix(vec3f(1.,.93,.80),vec3f(1.,.66,.34),smoothstep(.25,1.05,d)),hd)*(core*(hi-lo)+lo)*(sin(p.x*62.)*.26+.74);}
 c+=em;var s:Sf;s.c=c;s.f=0.;
 if(kind==4){let f=.04+.96*pow(1.-abs(dot(n,v)),5.);let lG=(F.truckI*vec4f(reflect(-v,n),0.)).xyz;s.c=(pano(reflect(-v,n),.015,F.ts.x)*verge(i.lp,lG)+select(vec3f(0.),visor(i.lp,lG),i.lp.y>2.9)*2.2)*f;s.f=f;}
 return s;}
@fragment fn fs(i:V,@builtin(front_facing) fr:bool)->Out{clipMirror(i.rel);let s=shade(i,fr);if(F.opt.z>3.5){let mm_=M[i.m];var c=vec3f(0.);if(F.opt.z==4.){c=vec3f(fract(f32(i.m)*.618),fract(f32(i.m)*.414),fract(f32(i.m)*.732))*.6;}if(F.opt.z==5.){c=mm_.base*i.ne;}if(F.opt.z==6.){c=mm_.base*i.e*i.k.x;}if(F.opt.z==7.){c=vec3f(i.k.y);}return done(c,i.rel,vec2f(0.));}return done(s.c,i.rel,vel(i.c,i.p));}
@fragment fn glass(i:V,@builtin(front_facing) fr:bool)->@location(0) vec4f{clipMirror(i.rel);let s=shade(i,fr);return vec4f(s.c,mix(.74,1.,s.f));}
`;
const GBUF=/*wgsl*/`
fn nmap(n:vec3f,t:vec3f,b:vec3f,m:vec3f,k:f32)->vec3f{let q=(m.xy*2.-1.)*k;let z=sqrt(max(1.-dot(m.xy*2.-1.,m.xy*2.-1.),.05));return normalize(t*q.x+b*q.y+n*z);}
`;
export const ROAD=COMMON+GBUF+/*wgsl*/`
@group(1) @binding(0) var tD:texture_2d_array<f32>;
@group(1) @binding(1) var tN:texture_2d_array<f32>;
@group(1) @binding(2) var tM:texture_2d<f32>;
struct V{@builtin(position) pos:vec4f,@location(0) rel:vec3f,@location(1) su:vec2f,@location(2) t:vec3f,@location(3) n:vec3f,@location(4) c:vec4f,@location(5) p:vec4f}
@vertex fn vs(@location(0) P:vec3f,@location(1) su:vec2f,@location(2) T:vec3f,@location(3) N:vec3f,@builtin(instance_index) k:u32)->V{var o:V;let w=P+tv(k);o.rel=w-F.cam.xyz;o.pos=F.vp*vec4f(o.rel,1.);o.su=su;o.t=T;o.n=N;o.c=F.cur*vec4f(o.rel,1.);o.p=F.prv*vec4f(w-F.pcam.xyz,1.);return o;}
fn paintM(u:f32,s:f32,w:f32)->vec4f{let a=abs(u);let y=max(smoothstep(.06-w,.06+w,a)-smoothstep(.17-w,.17+w,a),0.);let l=max(smoothstep(3.50-w,3.50+w,a)-smoothstep(3.62-w,3.62+w,a),0.);return vec4f(mix(vec3f(.72,.36,.02),vec3f(.62,.62,.60),step(1.,a)),max(y,l));}
fn mir(P:vec3f,r:vec3f,t:f32,lod:f32)->vec4f{let q=F.main.xyz;let Q=P+r*t;let Cm=q;let c=F.mvp*vec4f(Q-Cm,1.);let uv=c.xy/c.w*vec2f(.5,-.5)+.5;return textureSampleLevel(tM,sL,clamp(uv,vec2f(.002),vec2f(.998)),lod);}
@fragment fn fs(i:V)->Out{let s=i.su.x;let u=i.su.y;let T=normalize(i.t);let N=normalize(i.n);let B=cross(T,N);   // B points right (u+)
 let uv=vec2f(u,-s)/3.2;let nm=textureSample(tN,sR,uv,0).xyz;var al=textureSample(tD,sR,uv,0).rgb*vec3f(.50,.51,.56);let wt=textureSampleLevel(tWet,sW,vec2f((s-A0)/PL,(u+3.9)/7.8),0.).x;
 let fw=fwidth(u);let pt=paintM(u,s,max(fw*.6,.002));let wear=smoothstep(.36,.44,fbm((i.rel+F.cam.xyz)*vec3f(16.,16.,16.)));let pk=pt.a*mix(1.,wear,saturate(1.-fw*30.));
 var ro=mix(nm.z*.40,.118,wt);al*=mix(vec3f(1.),vec3f(.42,.42,.45),wt);al=mix(al,pt.rgb,pk);ro=mix(ro,.45,pk);
 let d=length(i.rel);let v=-i.rel/d;let rp=vec3f(u,s*.42,0.)*9.;let e=.25;let r0=vn(rp);let fade=saturate(1.-d/60.);let dr=vec2f(vn(rp+vec3f(e,0,0))-r0,(vn(rp+vec3f(0,e,0))-r0)*.42)/e*.012*9.*.10;
 let k=(1.-wt)*.75*(1.-pk);let q=(nm.xy*2.-1.)*k;var n=normalize(N+B*(q.x-dr.x*fade)+T*(q.y-dr.y*fade));
 let L=textureSampleLevel(tLR,sW,vec2f((s-A0)/PL,(u+3.95)/7.9),0.);let P=i.rel+F.cam.xyz;let lp=(F.truckI*vec4f(P,1.)).xyz;let guv=vec2f((lp.x+14.)/28.,(lp.y+24.)/46.);var gn=vec4f(0.,0.,0.,1.);
 if(all(guv>vec2f(0.))&&all(guv<vec2f(1.))){gn=textureSampleLevel(tGn,sL,guv,0.);let ed=min(min(guv.x,1.-guv.x),min(guv.y,1.-guv.y));gn=mix(vec4f(trkE(vec3f(lp.xy,.1),vec3f(0,0,1)),1.),gn,smoothstep(0.,.08,ed));}else{gn=vec4f(trkE(vec3f(lp.xy,.1),vec3f(0,0,1)),1.);}
 let sh=trkSun(lp);let hl=headE(lp,vec3f(0,0,1));let E=L.rgb*gn.a+SUNC*L.a*sh+gn.rgb+hl+lampS(P,lp)*vec3f(.88,.78,.62);var c=al*E*(1.-eBR(mix(.0278,.04,pk),ro,max(dot(v,n),.01)));
 if(lp.y>3.9&&lp.y<60.&&abs(lp.x)<14.){let vt=(F.truckI*vec4f(v,0.)).xyz;if(vt.y>.05){let nt=(F.truckI*vec4f(n,0.)).xyz;let a0=max(ro*ro,.02);var hs=vec3f(0.);for(var g=0;g<2;g++){let q=vec3f(select(-.84,.84,g==0),3.92,.60)-lp;let r2=dot(q,q);let l=q*inverseSqrt(r2);let nl=dot(nt,l);if(nl<=0.||l.y>-.02){continue;}let k=mix(.10,1.,smoothstep(.80,.95,dot(-l,vec3f(0.,.9972,-.0748))));let w=saturate(a0+.12*.5*inverseSqrt(r2));let h=normalize(l+vt);hs+=vec3f(1.,.90,.74)*k*4.2/(r2+.3)*nl*D(w,max(dot(nt,h),0.))*V1(w,nl,max(vt.z,.02))*schl(vec3f(.0278),max(dot(vt,h),0.));}c+=hs/(1.+lum(hs)*.16)*smoothstep(.05,.62,vt.y);}}
 // reflection: a few visible-normal samples of the wet surface, traced into the mirrored picture
 let a=max(ro*ro,.0025);let f0=vec3f(mix(.0278,.04,pk));let sc=vec2f(F.res.z,F.res.w);let b0=textureSampleLevel(tM,sL,i.pos.xy*sc,0.);var acc=vec3f(0.);let CN=4;let under=(1.-smoothstep(.90,1.70,abs(lp.x)))*smoothstep(-5.8,-4.2,lp.y)*(1.-smoothstep(3.5,4.5,lp.y));
 let Ve=normalize(vec3f(dot(v,B)*1.,dot(v,T),max(dot(v,n),.01)));let j=ign(i.pos.xy);let j2=ign(i.pos.xy+vec2f(47.,113.));
 let Vh=normalize(vec3f(a*Ve.x,a*Ve.y,Ve.z));let T1=select(vec3f(1,0,0),vec3f(-Vh.y,Vh.x,0.)*inverseSqrt(max(Vh.x*Vh.x+Vh.y*Vh.y,1e-9)),Vh.x*Vh.x+Vh.y*Vh.y>1e-9);let T2=cross(Vh,T1);
 for(var g=0;g<CN;g++){let x1=fract(j+f32(g)*.25);let x2=fract(j2+f32(g)*.618034);let r=sqrt(x1*.97);let ph=2.*PI*x2;let t1=r*cos(ph);let t2_=r*sin(ph);let S=.5*(1.+Vh.z);let t2=(1.-S)*sqrt(1.-t1*t1)+S*t2_;
  let Nh=t1*T1+t2*T2+sqrt(max(0.,1.-t1*t1-t2*t2))*Vh;let He=normalize(vec3f(a*Nh.x,a*Nh.y,max(0.,Nh.z)));let H=normalize(B*He.x+T*He.y+n*He.z);var R=reflect(-v,H);let up=dot(R,N);if(up<.004){continue;}
  let t0=clamp(b0.a-d,.15,900.);let cs=max(dot(R,n),.001);let G=2.*cs/(cs+sqrt(a*a+(1.-a*a)*cs*cs));
  let ru=dot(R,B);let tr=max(4.40-u,.05)/max(ru,1e-4);let zr=tr*dot(R,N);let wall=ru>.002&&tr<60.&&(zr<.20||(zr>.40&&zr<.73));let te=select(t0,tr,wall);
  let lod=clamp(log2(1.+a*22.*te/(te+d)*F.res.y*.02),0.,5.);var h=mir(P,R,te,lod);if(wall){let far=step(tr*1.8+d+1.5,h.a);h=vec4f(mix(h.rgb,vec3f(.012,.011,.008),far),h.a);}else if(abs(h.a-b0.a)>t0*.25){h=mir(P,R,clamp(h.a-d,.15,900.),lod);}
  if(under>0.){let q=(F.truckI*vec4f(R,0.)).xyz;let ty=(-1.6-lp.y)/max(q.y,1e-3);if(q.y>0.&&lp.y<-1.6&&h.a>d+ty){let uk=under*(1.-smoothstep(.80,1.20,lp.z+q.z*ty))*(1.-smoothstep(1.,1.65,abs(lp.x+q.x*ty)));h=vec4f(mix(h.rgb,min(h.rgb,vec3f(.25))*.12,uk),h.a);}}
  let hc=min(h.rgb,vec3f(14.));acc+=hc/(1.+.05*lum(hc))*schl(f0,dot(v,H))*G;}
 if(F.opt.z==1.){return done(c,i.rel,vec2f(0.));}if(F.opt.z==2.){return done(acc/f32(CN),i.rel,vec2f(0.));}if(F.opt.z==3.){return done(b0.rgb,i.rel,vec2f(0.));}
 c+=acc/f32(CN);let H=normalize(v+SUND);let nl=max(dot(n,SUND),0.);let as_=max(a,.012);c+=SUNC*PI*L.a*sh*nl*D(as_,max(dot(n,H),0.))*V1(as_,nl,max(dot(n,v),.02))*schl(f0,max(dot(v,H),0.));
 {let Vl=vec3f(dot(v,B),dot(v,T),dot(v,N));let Nl=normalize(vec3f(dot(n,B),dot(n,T),dot(n,N)));let k0=round((s-A0)/4.);let as2=max(a,.035);for(var g=-1;g<=2;g++){let ds=(k0+f32(g))*4.+A0-s;c+=studS(vec3f(4.35-u,ds,.545),Nl,Vl,as2,f0)*STG;}}
 let rl=lum(min(textureSampleLevel(tM,sL,i.pos.xy*sc,3.5).rgb,vec3f(10.)))*eBR(f0.x,ro,max(dot(v,n),.01));let share=smoothstep(.30,.70,rl/(rl+lum(al*E)*.75+1e-4))*(1.-smoothstep(22.,40.,b0.a));return done(haze(c,i.rel,P.z),i.rel,vel(i.c,i.p)*(1.-share));}
@fragment fn far_(i:V)->Out{clipMirror(i.rel);return done(vec3f(.02),i.rel,vec2f(0.));}
`;
export const GROUND=COMMON+GBUF+/*wgsl*/`
@group(1) @binding(0) var tD:texture_2d_array<f32>;
@group(1) @binding(1) var tN:texture_2d_array<f32>;
struct V{@builtin(position) pos:vec4f,@location(0) rel:vec3f,@location(1) su:vec4f,@location(2) n:vec3f,@location(3) c:vec4f,@location(4) p:vec4f}
@vertex fn vs(@location(0) P:vec3f,@location(1) su:vec4f,@location(2) N:vec3f,@builtin(instance_index) k:u32)->V{var o:V;let w=P+tv(k);o.rel=w-F.cam.xyz;o.pos=F.vp*vec4f(o.rel,1.);o.su=su;o.n=N;o.c=F.cur*vec4f(o.rel,1.);o.p=F.prv*vec4f(w-F.pcam.xyz,1.);return o;}
@fragment fn fs(i:V)->Out{clipMirror(i.rel);let k=i32(i.su.w+.5);let u=i.su.y;let sc=select(select(3.0099,4.98361,k==2),2.598291,k==1);let uv=vec2f(u,-i.su.x)/sc;let al=textureSample(tD,sR,uv,k).rgb*select(select(vec3f(.62,.55,.48),vec3f(.50,.43,.35),k==2),vec3f(.62,.52,.44),k==1);let nm=textureSample(tN,sR,uv,k).xyz;
 let al2=mix(al,vec3f(lum(al))*vec3f(1.12,.98,.80),.62);let N=normalize(i.n);let q=(nm.xy*2.-1.);let L=textureSampleLevel(tLG,sW,vec2f((i.su.x-A0)/PL,(i.su.z+.5)/128.),0.);let P=i.rel+F.cam.xyz;let lp=(F.truckI*vec4f(P,1.)).xyz;let ln=(F.truckI*vec4f(N,0.)).xyz;
 let bump=saturate(1.+dot(q,vec2f(.35,.45)));let E=L.rgb*bump+SUNC*L.a*saturate(1.+dot(q,vec2f(.3,1.2)))*trkSun(lp)+trkE(lp,ln)+headE(lp,ln)+lampE(P,N);
 return done(haze(al2*E,i.rel,P.z),i.rel,vel(i.c,i.p));}
`;
const WIND=/*wgsl*/`
// --- the same light as volE, trkE, headE and lampE, but both faces of a leaf come out of one look-up
fn volC(s:f32,u:f32,h:f32)->vec3f{return vec3f((s-A0)/PL,(ax(0,u,-70.,42.)+.5)/20.,ax(1,h,.25,14.)+.5);}
fn volD(c:vec3f,n:vec3f)->vec3f{let q=n*n;let d=vec3f(select(1.,0.,n.x>=0.),select(3.,2.,n.y>=0.),select(5.,4.,n.z>=0.));return textureSampleLevel(tVol,sW,vec3f(c.xy,(c.z+d.x*8.)/48.),0.).rgb*q.x+textureSampleLevel(tVol,sW,vec3f(c.xy,(c.z+d.y*8.)/48.),0.).rgb*q.y+textureSampleLevel(tVol,sW,vec3f(c.xy,(c.z+d.z*8.)/48.),0.).rgb*q.z;}
struct Two{a:vec3f,b:vec3f}
fn trk2(p:vec3f,n:vec3f)->Two{let a=max(abs(p.x)-22.,0.)+max(abs(p.y-3.)-30.,0.);if(a>8.){return Two(vec3f(0.),vec3f(0.));}
 let c=vec3f((ax(4,p.x,-30.,30.)+.5)/24.,(ax(5,p.y,-36.,42.)+.5)/30.,ax(6,p.z,-4.,14.)+.5);let q=n*n*saturate(1.-a/8.);let d=vec3f(select(1.,0.,n.x>=0.),select(3.,2.,n.y>=0.),select(5.,4.,n.z>=0.));let e=vec3f(1.,5.,9.)-d;
 return Two(textureSampleLevel(tTrk,sL,vec3f(c.xy,(c.z+d.x*12.)/72.),0.).rgb*q.x+textureSampleLevel(tTrk,sL,vec3f(c.xy,(c.z+d.y*12.)/72.),0.).rgb*q.y+textureSampleLevel(tTrk,sL,vec3f(c.xy,(c.z+d.z*12.)/72.),0.).rgb*q.z,
  textureSampleLevel(tTrk,sL,vec3f(c.xy,(c.z+e.x*12.)/72.),0.).rgb*q.x+textureSampleLevel(tTrk,sL,vec3f(c.xy,(c.z+e.y*12.)/72.),0.).rgb*q.y+textureSampleLevel(tTrk,sL,vec3f(c.xy,(c.z+e.z*12.)/72.),0.).rgb*q.z);}
fn head2(p:vec3f,n:vec3f)->Two{var e=vec2f(0.);if(p.y>4.&&p.y<84.){for(var i=0;i<2;i++){let o=vec3f(select(-.84,.84,i==0),4.0,.60);let d=p-o;let r2=dot(d,d);if(d.y<.05||r2>6400.){continue;}let l=d*inverseSqrt(r2);let c=dot(l,vec3f(0.,.99720,-.0748));let k=smoothstep(.8572,.9400,c)/(r2*.055+24.);let f=dot(l,n);e+=k*max(vec2f(-f,f),vec2f(0.));}}let C=vec3f(1.,.82,.58)*(70.*HK*.34/(4.*PI*PI));return Two(C*e.x,C*e.y);}
fn lamp2(P:vec3f,n:vec3f,m:vec3f)->Two{var e=vec2f(0.);for(var i=0;i<8;i++){let d=F.lamp[i].xyz-P;let r2=dot(d,d);if(r2>900.||F.lamp[i].w<.5){continue;}let l=d*inverseSqrt(r2);let w=1.-sq(r2/900.);e+=pow(max(l.z,0.),1.3)*max(vec2f(dot(l,n),dot(l,m)),vec2f(0.))/r2*w*w;}return Two(LAMPC*e.x,LAMPC*e.y);}
// --- wind. A slow gust field rolls along the road (it repeats with the tile, so the lap has no seam); trunks lean, boughs rock, leaves turn on their stems
fn gust(s:f32,u:f32,t:f32)->f32{let a=s*2.*PI/PL;let x=.5+.30*sin(a*5.+u*.05-t*.95+1.4*sin(a*2.-u*.03+t*.21))+.20*sin(a*13.-u*.11-t*1.9);return x*x*(3.-2.*x);}
fn reach(b:vec3f)->vec2f{let d=length(b-F.cam.xyz);return vec2f(clamp(d/32.,1.,2.4),clamp(d/45.,1.,1.6));}
struct Wd{lean:f32,cap:f32,bough:f32,bcap:f32,wake:f32}
fn wkind(k:f32)->Wd{if(k<1.){return Wd(.0050,.62,.052,.30,.07);}if(k<2.5){return Wd(.0046,1.7,.070,.34,.10);}if(k<3.2){return Wd(.060,.18,.085,.095,.22);}return Wd(.75,.20,.12,.04,.85);}
// r: from the root of the plant to the point, metres, world axes
fn trunk(k:Wd,H:f32,g:f32,t:f32,ph:f32)->vec3f{let a=min(H*H*k.lean,k.cap);let x=a*(.50*g+(.16+.30*g)*sin(t*1.25+ph));let y=a*.30*sin(t*.93+ph*1.7);return vec3f(.92*x-.39*y,.39*x+.92*y,-(x*x+y*y)/(2.*max(H,.3)));}
fn bough(k:Wd,r:vec3f,g:f32,t:f32,ph:f32)->vec3f{let m=min(length(r.xy)*k.bough+max(r.z,0.)*.004,k.bcap)*(.30+.95*g);let f=dot(r,vec3f(.62,.49,.83))+ph*1.9;return m*vec3f(sin(t*1.75+f),sin(t*1.45+f*1.21+1.),.85*sin(t*2.1+f*.87+2.));}
// the air the truck drags along: pushed aside at the cab, pulled after it behind the box, then it dies away
fn wake(k:Wd,lp:vec3f,H:f32,t:f32,ph:f32)->vec3f{let v=saturate(F.main.w/17.);let x=max(abs(lp.x)-1.2,0.);if(v<.02||x>9.||lp.y>8.||lp.y<-34.){return vec3f(0.);}
 let e=v*v*smoothstep(7.,2.,lp.y)*exp(-max(-3.-lp.y,0.)*.085)*exp(-x*.30)*exp(-max(H-2.2,0.)*.45);let a=e*min(H,1.6)*k.wake;let q=1.+.45*sin(t*8.3+ph*5.+H*2.);let o=smoothstep(-5.,2.5,lp.y)*1.1-.25*smoothstep(-3.,-9.,lp.y);let d=vec3f(sign(lp.x)*o*q,smoothstep(1.,-6.,lp.y)*1.15*q,0.)*a;let w=(F.truck*vec4f(d,0.)).xyz;return w-vec3f(0.,0.,dot(d,d)/(2.*max(H,.12)));}
// which part of a crossfade a leaf belongs to: 0 gone, 1 full size
fn lap2(m:u32,f:f32)->f32{return saturate(select((f-.38)/.62,f/.62,m==2u));}
fn grain(q:vec2f,lv:f32)->f32{let a=floor(lv);let f=lv-a;let c=q*exp2(-a);let h0=hash(floor(c)+vec2f(a*7.,3.));let h1=hash(floor(c*.5)+vec2f(a*7.+7.,3.));let x=mix(h0,h1,f);let m=max(min(f,1.-f),1e-3);return clamp(select(select(1.-(1.-x)*(1.-x)/(2.*m*(1.-m)),(x-.5*m)/(1.-m),x<1.-m),x*x/(2.*m*(1.-m)),x<m),.04,.96);}
fn fadeK(m:u32,f0:f32,rk:f32)->f32{let f=lap2(m,f0);let e=smoothstep(rk*.7,rk*.7+.3,f);return select(select(1.,1.-e,m==1u),e,m==2u);}
`;
export const PLANT=COMMON+WIND+/*wgsl*/`
struct I{p:vec3f,m:f32,q:vec4f,sc:vec3f,s:f32,u:f32,a:f32,b:f32,c:f32}
@group(1) @binding(0) var<storage,read> S:array<I>;
@group(1) @binding(1) var tD:texture_2d_array<f32>;
@group(1) @binding(2) var tN:texture_2d_array<f32>;
@group(1) @binding(3) var<uniform> W:vec4f;       // mesh radius, kind, alpha cut, -
@group(1) @binding(4) var<uniform> Lp:array<vec4f,32>;   // per material: front, through, darkening spread, darkening
struct V{@builtin(position) pos:vec4f,@location(0) rel:vec3f,@location(1) uv:vec2f,@location(2) @interpolate(flat) f:vec4u,@location(3) a:vec3f,@location(4) b:vec3f,@location(5) c:vec4f,@location(6) p:vec4f,@location(7) z:vec3f}
fn rot(q:vec4f,v:vec3f)->vec3f{return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
@vertex fn vs(@location(0) P:vec4f,@location(1) N:vec4f,@location(2) uv:vec2f,@location(3) K:vec4f,@location(4) vi:u32,@location(5) Q:vec4f)->V{var o:V;let id=vi&0x1ffffu;let k=(vi>>17u)&3u;let md=(vi>>19u)&3u;let fd=f32(vi>>21u)/2047.;let I=S[id];let gr=select(1.,fd*fd*(3.-2.*fd),md==3u);let sc=I.sc*gr;let r=rot(I.q,P.xyz*W.x*sc);let b=I.p+tv(k);var w=b+r;let nn=normalize(rot(I.q,normalize(N.xyz)/I.sc));
 let leaf=N.w>.5;let rock=W.y>4.5;var pw=w;var nt=nn;let card=Q.w>.002;let dr=rot(I.q,Q.xyz*W.x*sc);if(card&&(md==1u||md==2u)){w-=dr*(1.-fadeK(md,fd,Q.w));}
 let solid=!card&&(W.y<2.5||rock);if(solid&&((md==1u&&fd>=.5)||(md==2u&&fd<.5))){o.pos=vec4f(0.,0.,-1.,1.);return o;}
 if(!rock&&F.opt.x<.5){let kd=wkind(W.y);let ph=I.s*.9+I.u*2.3;let t=F.cam.w;let tp=F.pcam.w;let H=max(r.z,0.);let g=gust(I.s,I.u,t);let gp=g;let w0=w;let fast=select(1.,1.9,W.y>3.2);let rc=select(vec2f(1.),reach(b),W.y<2.5);
  w=w0+trunk(kd,H,g,t*fast,ph)*rc.x;pw=w0+trunk(kd,H,gp,tp*fast,ph)*rc.x;
  {let lp0=(F.truckI*vec4f(b,1.)).xyz;w+=bough(kd,r,g,t*fast,ph)*rc.y+wake(kd,lp0,H,t,ph);pw+=bough(kd,r,gp,tp*fast,ph)*rc.y+wake(kd,lp0+vec3f(0.,F.main.w*(t-tp),0.),H,tp,ph);
   if(card&&leaf){let near=saturate(1.35-length(w0-F.cam.xyz)/52.);let T1=normalize(cross(nn,vec3f(.31,.22,.925)));let T2=cross(nn,T1);let c1=dot(dr,T1);let c2=dot(dr,T2);let f1=4.1+2.7*Q.w;let f2=5.6+2.1*Q.w;let p1=Q.w*43.+ph;let p2=Q.w*71.;let A=vec2f(.07+.33*g,.06+.27*g)*near;let Ap=vec2f(.07+.33*gp,.06+.27*gp)*near;
    let a1=A.x*sin(t*f1+p1);let a2=A.y*sin(t*f2+p2);w+=nn*(c1*a1+c2*a2);pw+=nn*(c1*Ap.x*sin(tp*f1+p1)+c2*Ap.y*sin(tp*f2+p2));nt=normalize(nn-(T1*a1+T2*a2)*.8);}}}
 o.rel=w-F.cam.xyz;o.pos=F.vp*vec4f(o.rel,1.);o.c=F.cur*vec4f(o.rel,1.);o.p=F.prv*vec4f(pw-F.pcam.xyz,1.);o.uv=uv;o.f=vec4u(u32(K.z*255.+.5),select(0u,1u,leaf),id,select(md|(u32(fd*2047.)<<2u),0u,card||solid||md==3u));
 // where this leaf stands along the road, for the light volume
 let rb=r+nn*select(.25,.9,rock);let ds=dot(rb.xy,vec2f(I.a,I.b));let du=dot(rb.xy,vec2f(I.b,-I.a));let s=I.s+ds;let u=I.u+du;let h=max(b.z+rb.z-(b.z-I.c)-base(u),.1);
 let sv=sunV(s,u,h);let nl=dot(nt,SUND);let lp=(F.truckI*vec4f(w,1.)).xyz;let ln=(F.truckI*vec4f(nt,0.)).xyz;let ts=sv*trkSun(lp);
 let vc=volC(s,u,h);let T2=trk2(lp,ln);let H2=head2(lp,ln);let L2=lamp2(w,nt,-nt);o.a=volD(vc,nt)*K.x+SUNC*ts*max(nl,0.)+(T2.a+H2.a+L2.a)*sqrt(K.x);o.b=volD(vc,-nt)*K.y+SUNC*ts*max(-nl,0.)+(T2.b+H2.b+L2.b)*sqrt(K.y);o.z=nt;return o;}
// one leaf inside a sprig: how squarely it faces us, how much sky it catches, how deep it sits, a little of its own tone
fn sprig(i:V,m:vec3f,v:vec3f,d1:vec3f,d2:vec3f,u1:vec2f,u2:vec2f)->vec4f{let N0=normalize(i.z);let sg=select(-1.,1.,u1.x*u2.y>u2.x*u1.y);let Ta=(d1*u2.y-d2*u1.y)*sg;let Ba=(d2*u1.x-d1*u2.x)*sg;let T=Ta/max(length(Ta),1e-12);let B=Ba/max(length(Ba),1e-12);
 let q=m.xy*2.-1.;let back=dot(N0,v)>0.;let nf=select(N0,-N0,back);var n=normalize(T*q.x-B*q.y+N0*sqrt(max(1.-dot(q,q),.04)));if(back){n=-n;}let dep=select(m.z,1.-m.z,back);return vec4f(saturate(dot(n,nf)),clamp(1.+.55*(n.z-nf.z),.45,1.6),mix(.42,1.26,dep),.75+.5*dep);}
@fragment fn fs(i:V,@builtin(front_facing) fr:bool)->Out{let L=i32(i.f.x);let nm=textureSample(tN,sR,i.uv,L);let t=textureSampleBias(tD,sR,i.uv,L,-.6);let d1=dpdx(i.rel);let d2=dpdy(i.rel);let u1=dpdx(i.uv);let u2=dpdy(i.uv);let gx=u1*1024.;let gy=u2*1024.;let mip=.5*log2(max(max(dot(gx,gx),dot(gy,gy)),1.));clipMirror(i.rel);
 if(nm.a>.5&&i.f.y==1u){let ml=max(mip-.6,0.);if(t.a<grain(i.uv*1024.+f32(i.f.z%61u)*vec2f(37.,11.),ml)){discard;}}else if(t.a*(1.+max(mip-.6,0.)*.22)<.42){discard;}
 if((i.f.w&3u)!=0u){let z=hash(floor(fract(i.uv)*73.)+vec2f(f32(L)*3.,1.));let f=lap2(i.f.w&3u,f32(i.f.w>>2u)/2047.);if((z<f)==((i.f.w&3u)==1u)){discard;}}
 var al=t.rgb;let v=normalize(i.rel);let hv=hash(vec2f(f32(i.f.z),7.3));var A=i.a;var B=i.b;if(dot(i.z,v)>0.){A=i.b;B=i.a;}var c:vec3f;
 if(W.y==2.&&i.f.y==1u&&nm.a<.5){c=al*mix(.85,1.2,hv)*A*.55+vec3f(.17,.25,.045)*B*.45;}
 else if(i.f.y==1u&&nm.a>.5){let g=sprig(i,nm.xyz,v,d1,d2,u1,u2);let q=Lp[i.f.x];al*=mix(vec3f(1.),vec3f(.05,.194,.029),saturate(hv*q.z+q.w));let bam=W.y==2.;let fr1=select(q.x,.55*mix(.85,1.2,hv),bam);let th=select(al*q.y,vec3f(.17,.235,.05)*.62*g.w,bam);c=(al*fr1*mix((A+B)*.5,A,g.x)+th*mix(B,(A+B)*.5,.25*g.x))*g.y*g.z;}
 else if(i.f.y==1u||(W.y>1.5&&W.y<4.5)){let q=Lp[i.f.x];al*=mix(vec3f(1.),vec3f(.05,.194,.029),saturate(hv*q.z+q.w));c=al*(A*q.x+B*q.y);}
 else{let q=nm.xy*2.-1.;c=al*A*clamp(1.+dot(q,vec2f(.8,1.1))*nm.a,.12,2.);}
 let P=i.rel+F.cam.xyz;return done(haze(c,i.rel,P.z),i.rel,vel(i.c,i.p));}
`;
export const IMPB=/*wgsl*/`
@group(0) @binding(0) var<uniform> U:mat4x4f;
@group(0) @binding(1) var tD:texture_2d_array<f32>;
@group(0) @binding(2) var sR:sampler;
@group(0) @binding(3) var<uniform> W:vec4f;
struct V{@builtin(position) pos:vec4f,@location(0) uv:vec2f,@location(1) n:vec3f,@location(2) k:vec2f,@location(3) @interpolate(flat) f:vec2u,@location(4) pp:vec3f}
@vertex fn vs(@location(0) P:vec4f,@location(1) N:vec4f,@location(2) uv:vec2f,@location(3) K:vec4f)->V{var o:V;o.pos=U*vec4f(P.xyz,1.);o.pp=P.xyz;o.uv=uv;o.n=N.xyz;o.k=K.xy;o.f=vec2u(u32(K.z*255.+.5),select(0u,1u,N.w>.5));return o;}
struct O{@location(0) a:vec4f,@location(1) n:vec4f}
@group(0) @binding(4) var tN:texture_2d_array<f32>;
@fragment fn fs(i:V)->O{let t=textureSample(tD,sR,i.uv,i32(i.f.x));let nm=textureSample(tN,sR,i.uv,i32(i.f.x));let u1=dpdx(i.uv);let u2=dpdy(i.uv);let d1=dpdx(i.pp);let d2=dpdy(i.pp);let q0=floor(i.uv*1024.);let h=fract(sin(dot(q0,vec2f(12.9898,78.233)))*43758.5453);if(t.a<select(.35,clamp(h,.08,.92),nm.a>.5&&i.f.y==1u)){discard;}
 var o:O;var n=normalize(i.n);let vd=W.xyz;var ao=i.k.x;let back=dot(n,vd)>0.;if(back){n=-n;ao=i.k.y;}var dp=1.;
 if(nm.a>.5&&i.f.y==1u){let g=select(-1.,1.,u1.x*u2.y>u2.x*u1.y);let Ta=(d1*u2.y-d2*u1.y)*g;let Ba=(d2*u1.x-d1*u2.x)*g;let q=nm.xy*2.-1.;let N0=normalize(i.n);var m=normalize(Ta/max(length(Ta),1e-9)*q.x-Ba/max(length(Ba),1e-9)*q.y+N0*sqrt(max(1.-dot(q,q),.04)));if(back){m=-m;}n=normalize(mix(n,m,.8));dp=mix(.40,1.2,select(nm.z,1.-nm.z,back));}
 o.a=vec4f(t.rgb,1.);o.n=vec4f(n*.5+.5,ao*dp);return o;}
`;
export const IMP=COMMON+WIND+/*wgsl*/`
struct I{p:vec3f,m:f32,q:vec4f,sc:vec3f,s:f32,u:f32,a:f32,b:f32,c:f32}
@group(1) @binding(0) var<storage,read> S:array<I>;
@group(1) @binding(1) var tA:texture_2d_array<f32>;
@group(1) @binding(2) var tB:texture_2d_array<f32>;
struct IW{w:vec4f,l:vec4f,k:vec4f}
@group(1) @binding(3) var<uniform> W2:IW;      // radius, layer, centre z, kind
struct V{@builtin(position) pos:vec4f,@location(0) rel:vec3f,@location(1) k:vec2f,@location(2) @interpolate(flat) q:vec4f,@location(3) @interpolate(flat) id:u32,@location(4) e0:vec3f,@location(5) e1:vec3f,@location(6) e2:vec3f,@location(7) sn:vec4f,@location(8) c:vec4f,@location(9) p:vec4f,@location(10) @interpolate(flat) w:vec4f,@location(11) @interpolate(flat) o:vec4f,@location(12) pa:vec4f,@location(13) pb:vec4f}
fn rot(q:vec4f,v:vec3f)->vec3f{return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
fn irot(q:vec4f,v:vec3f)->vec3f{return rot(vec4f(-q.xyz,q.w),v);}
// one photograph: where the ray from the camera through this point crosses its picture plane
fn face(ca:f32,ce:f32,O:vec3f,d:vec3f)->vec2f{let A=ca/16.*2.*PI;let E=(ce*25.-40.)*PI/180.;let D=vec3f(cos(A)*cos(E),sin(A)*cos(E),-sin(E));let X=normalize(cross(D,vec3f(0,0,1)));let h=O+d*(-dot(O,D)/dot(d,D));return vec2f(dot(h,X),dot(h,cross(X,D)))/W2.w.x;}
// the far tree is a 4 x 4 cloth facing the camera, so its boughs can rock like the near ones
@vertex fn vs(@builtin(vertex_index) j:u32,@location(4) vi:u32)->V{var o:V;let id=vi&0x1ffffu;let k=(vi>>17u)&3u;let md=(vi>>19u)&3u;let fd=f32(vi>>21u)/2047.;let I=S[id];let sc=I.sc*select(1.,fd*fd*(3.-2.*fd),md==3u);let b=I.p+tv(k);let c=b+rot(I.q,vec3f(0.,0.,W2.w.z)*sc);
 let O=irot(I.q,F.cam.xyz-c)/sc;let v=normalize(O);let ld=-v;let X=normalize(cross(ld,vec3f(0,0,1)));let Y=cross(X,ld);
 let q=vec2f(f32(j%4u),f32(j/4u))*(2./3.)-1.;
 let l=(X*q.x+Y*q.y)*W2.w.x;let r=rot(I.q,(l+vec3f(0,0,W2.w.z))*sc);let w0=b+r;
 let kd=wkind(W2.w.w);let ph=I.s*.9+I.u*2.3;let t=F.cam.w;let tp=F.pcam.w;let g=gust(I.s,I.u,t);let H=max(r.z,0.);let rc=select(vec2f(1.),reach(b),W2.w.w<2.5);var w=w0+trunk(kd,H,g,t,ph)*rc.x;var pw=w;let mir=F.opt.x>.5;if(!mir){let gp=g;pw=w0+trunk(kd,H,gp,tp,ph)*rc.x+bough(kd,r,gp,tp,ph)*rc.y;w+=bough(kd,r,g,t,ph)*rc.y;}
 o.rel=w-F.cam.xyz;o.pos=F.vp*vec4f(o.rel,1.);o.c=F.cur*vec4f(o.rel,1.);o.p=F.prv*vec4f(pw-F.pcam.xyz,1.);o.k=q;o.q=I.q;o.id=id;
 // four neighbouring photographs, weighted by the true angle; most of the time one of them carries nearly all
 let az=fract(atan2(ld.y,ld.x)/(2.*PI)+1.)*16.;let el=clamp((asin(clamp(-ld.z,-1.,1.))*180./PI+40.)/25.,0.,2.9999);let ia=floor(az);let ie=floor(el);var fa=smoothstep(.25,.75,az-ia);var fe=smoothstep(.25,.75,el-ie);if(mir){fa=step(.5,fa);fe=step(.5,fe);}
 let d=l-O;let ib=(ia+1.)%16.;o.pa=vec4f(face(ia,ie,O,d),face(ib,ie,O,d));o.pb=vec4f(face(ia,ie+1.,O,d),face(ib,ie+1.,O,d));o.w=vec4f((1.-fa)*(1.-fe),fa*(1.-fe),(1.-fa)*fe,fa*fe);
 let dist=length(F.cam.xyz-c);o.o=vec4f(ia,ie,clamp(log2(W2.k.x*dist/max(W2.w.x*sc.x*F.opt.y,1.))+.15,0.,5.),select(1.,lap2(2u,fd),md==2u));
 // light is read a little outside the crown, toward the open side it faces
 let vd=(F.cam.xyz-c)/dist;let rl=r+rot(I.q,(X*q.x+Y*q.y)*W2.w.x*sc)*.45+vd*W2.w.x*sc.x*.35;let ds=dot(rl.xy,vec2f(I.a,I.b));let du=dot(rl.xy,vec2f(I.b,-I.a));let s=I.s+ds;let u=I.u+du;let h=max(b.z+rl.z-(b.z-I.c)-base(u),.1);
 let vc=volC(s,u,h);let L2=lamp2(w0,vd,vec3f(0.,0.,1.));let hl=head2((F.truckI*vec4f(w0,1.)).xyz,normalize((F.truckI*vec4f(vd,0.)).xyz));o.e0=volD(vc,vd)+L2.a*.7+hl.a*.8+hl.b*.25;o.e1=volD(vc,vec3f(0.,0.,1.))+L2.b*.8;o.e2=volD(vc,-vd);o.sn=vec4f(vd,sunV(s,u,h));return o;}
fn cuv(a:f32,e:f32,p:vec2f)->vec2f{return (vec2f(a,e)+vec2f(p.x*.5+.5,.5-p.y*.5))/vec2f(16.,4.);}
fn ina(p:vec2f)->f32{return select(0.,1.,max(abs(p.x),abs(p.y))<.985);}
@fragment fn fs(i:V)->Out{clipMirror(i.rel);let y=i32(W2.w.y);let m=i.o.z;let mb=max(m-1.,0.);let ib=(i.o.x+1.)%16.;let W=i.w*vec4f(ina(i.pa.xy),ina(i.pa.zw),ina(i.pb.xy),ina(i.pb.zw));var c4=vec4f(0.);
 let u0=cuv(i.o.x,i.o.y,i.pa.xy);let u1=cuv(ib,i.o.y,i.pa.zw);let u2=cuv(i.o.x,i.o.y+1.,i.pb.xy);let u3=cuv(ib,i.o.y+1.,i.pb.zw);
 if(W.x>.003){c4+=textureSampleLevel(tA,sL,u0,y,m)*W.x;}if(W.y>.003){c4+=textureSampleLevel(tA,sL,u1,y,m)*W.y;}if(W.z>.003){c4+=textureSampleLevel(tA,sL,u2,y,m)*W.z;}if(W.w>.003){c4+=textureSampleLevel(tA,sL,u3,y,m)*W.w;}
 let cl=log2(max(length(fwidth(i.k))*W2.k.x*.8,1e-3));if(c4.a<mix(.40,grain((i.k+1.)*W2.k.x*1.6+f32(i.id%61u)*vec2f(37.,11.),max(cl,0.)),.85)){discard;}if(i.o.w<1.){if(hash(floor((i.k+1.)*21.)+vec2f(f32(i.id%97u),3.))>=i.o.w){discard;}}
 var nm=vec4f(0.);var ws=0.;if(W.x>.06){nm+=textureSampleLevel(tB,sL,u0,y,mb)*W.x;ws+=W.x;}if(W.y>.06){nm+=textureSampleLevel(tB,sL,u1,y,mb)*W.y;ws+=W.y;}if(W.z>.06){nm+=textureSampleLevel(tB,sL,u2,y,mb)*W.z;ws+=W.z;}if(W.w>.06){nm+=textureSampleLevel(tB,sL,u3,y,mb)*W.w;ws+=W.w;}nm/=max(ws,.01);
 let n=normalize(rot(i.q,nm.xyz*2.-1.));let up=max(n.z,0.);
 let E=mix(i.e0,i.e1,up*up)*nm.a;let B=i.e2*nm.a;let nl=dot(n,SUND);let ab=c4.rgb/c4.a*mix(vec3f(1.),vec3f(.05,.194,.029),saturate(hash(vec2f(f32(i.id),7.3))*W2.l.z+W2.l.w));let c=ab*(E*W2.l.x+B*W2.l.y+SUNC*i.sn.w*(max(nl,0.)*W2.l.x+max(-nl,0.)*W2.l.y));
 return done(haze(c,i.rel,i.rel.z+F.cam.z),i.rel,vel(i.c,i.p));}
`;
export const MISC=COMMON+/*wgsl*/`
fn lampG(P:vec3f,N:vec3f,V:vec3f,a:f32,f0:vec3f)->vec3f{var c=vec3f(0.);let nv=max(dot(N,V),.02);for(var i=0;i<8;i++){let d=F.lamp[i].xyz-P;let r2=dot(d,d);if(r2>900.||F.lamp[i].w<.5){continue;}let l=d*inverseSqrt(r2);let nl=dot(N,l);if(nl<=0.){continue;}let h=normalize(l+V);let w=1.-sq(r2/900.);c+=LAMPC*PI*pow(max(l.z,0.),1.3)/r2*w*w*nl*D(a,max(dot(N,h),0.))*V1(a,nl,nv)*schl(f0,max(dot(V,h),0.));}return c;}
struct V{@builtin(position) pos:vec4f,@location(0) rel:vec3f,@location(1) n:vec3f,@location(2) su:vec4f,@location(3) c:vec4f,@location(4) p:vec4f}
@group(1) @binding(0) var tT:texture_2d<f32>;
@vertex fn vs(@location(0) P:vec3f,@location(1) N:vec3f,@location(2) su:vec4f,@builtin(instance_index) k:u32)->V{var o:V;let w=P+tv(k);o.rel=w-F.cam.xyz;o.pos=F.vp*vec4f(o.rel,1.);o.n=N;o.su=su;o.c=F.cur*vec4f(o.rel,1.);o.p=F.prv*vec4f(w-F.pcam.xyz,1.);return o;}
@fragment fn fs(i:V)->Out{let d1=dpdx(i.rel);let d2=dpdy(i.rel);let s1=dpdx(i.su.xz);let s2=dpdy(i.su.xz);clipMirror(i.rel);let v=-normalize(i.rel);var n=normalize(i.n);if(dot(n,v)<0.){n=-n;}let Tq=(d1*s2.y-d2*s1.y)*select(-1.,1.,s1.x*s2.y>s2.x*s1.y);let T0=normalize(vec3f(Tq.xy,0.)+vec3f(1e-9,0.,0.));let P=i.rel+F.cam.xyz;let s=i.su.x;let u=i.su.y;let h=max(i.su.z,.1);let k=i32(i.su.w+.01);let lp=(F.truckI*vec4f(P,1.)).xyz;let ln=(F.truckI*vec4f(n,0.)).xyz;
 let E=volE(s,u,h+.2,n)+SUNC*sunV(s,u,h)*max(dot(n,SUND),0.)*trkSun(lp)+trkE(lp,ln)+headE(lp,ln)+lampE(P,n);var c=vec3f(0.);let nv=max(dot(n,v),.001);
 if(k==0){let r=.38;let d=fbm(vec3f(s*.7,u*3.,h*4.));let b=vec3f(.55,.56,.58)*mix(.7,1.1,d);let R=reflect(-v,n);let lr=(F.truckI*vec4f(R,0.)).xyz;let ht=hitTrk(lp,lr);c=schl(b,nv)*(pano(R,.27,s)*(1.-ht)*mix(.38,1.,smoothstep(-.42,.10,R.z))+trkE(lp,lr)*2.6+headE(lp,ln)*.13*smoothstep(-.1,.75,dot(ln,normalize(vec3f(0.,.6,.6)-lp)))+lampE(P,n)*.06);c+=lampG(P,n,v,.17,b);
  {let rs=(fract((s-A0)/4.+.5)-.5)*4.;let W=normalize(vec3f(n.xy,0.)+1e-6);let T=T0;let Ux=normalize(cross(T,vec3f(0.,0.,1.)));let q=vec3f(-.055+.0*W.x,-rs,.545-h);let Nl=vec3f(dot(n,Ux),dot(n,T),n.z);let Vl=vec3f(dot(v,Ux),dot(v,T),v.z);c+=studS(q,Nl,Vl,.145,b)+STUD*b*.022*exp(-(rs*rs+sq(h-.545)*2.)*40.);}let H=normalize(v+SUND);let nl=max(dot(n,SUND),0.);c+=SUNC*PI*sunV(s,u,h)*nl*D(.145,max(dot(n,H),0.))*V1(.145,nl,nv)*b;}
 if(k==1){c=vec3f(1.,.33,.02)*2.2+vec3f(1.,.35,.02)*E;}
 if(k==4){c=vec3f(1.,.62,.27)*mix(1.2,30.,smoothstep(.2,.75,-n.z));}
 if(k==5){c=vec3f(.05,.055,.06)*E+pano(reflect(-v,n),.5,s)*.05;}
 if(k==2){c=vec3f(.70,.69,.66)*E;}
 if(k==3){let t=textureSampleLevel(tT,sL,vec2f(fract(i.su.x),i.su.y),0.).x;c=mix(vec3f(.70,.69,.66),vec3f(.02),t)*(volE(9.5,-4.4,h,n)+SUNC*sunV(9.5,-4.4,h)*max(dot(n,SUND),0.)+trkE(lp,ln)+headE(lp,ln));}
 return done(haze(c,i.rel,P.z),i.rel,vel(i.c,i.p));}
`;
export const FAR=COMMON+/*wgsl*/`
struct V{@builtin(position) pos:vec4f,@location(0) rel:vec3f,@location(1) n:vec3f,@location(2) @interpolate(flat) z:f32,@location(3) c:vec4f,@location(4) p:vec4f}
@vertex fn vs(@location(0) P:vec3f,@location(1) N:vec3f)->V{var o:V;let w=P+F.off.xyz;o.rel=w-F.cam.xyz;o.pos=F.vp*vec4f(o.rel,1.);o.n=N;o.z=0.;o.c=F.cur*vec4f(o.rel,1.);o.p=F.prv*vec4f(P+F.poff.xyz-F.pcam.xyz,1.);return o;}
@fragment fn fs(i:V)->Out{let n=normalize(i.n);let z=i.rel.z+F.cam.z-F.off.z;let E=mix(vec3f(.12,.12,.19),vec3f(.30,.31,.45),saturate(n.z*.5+.5))+vec3f(.30,.16,.10)*max(dot(n,SAZ),0.)+SUNC*max(dot(n,SUND),0.);return done(haze(vec3f(.030,.045,.032)*E,i.rel,z),i.rel,vel(i.c,i.p));}
struct S{@builtin(position) pos:vec4f,@location(0) d:vec2f}
@vertex fn sv(@builtin(vertex_index) j:u32)->S{var o:S;let q=vec2f(f32((j<<1u)&2u),f32(j&2u))*2.-1.;o.pos=vec4f(q,0.,1.);o.d=q;return o;}
@fragment fn sf(i:S)->Out{let a=F.inv*vec4f(i.d,1.,1.);let dir=normalize(a.xyz/a.w);var o:Out;let q=F.cur*vec4f(dir,0.);let p=F.prv*vec4f(dir,0.);o.c=vec4f(sky(dir),select(1.,5000.,F.opt.x>.5));o.v=vel(q,p);return o;}
struct L{@builtin(position) pos:vec4f,@location(0) q:vec2f,@location(1) c:vec3f}
@vertex fn lv(@builtin(vertex_index) j:u32,@location(0) P:vec4f,@location(1) C:vec4f)->L{var o:L;let w=P.xyz+F.off.xyz;let rel=w-F.cam.xyz;let d=length(rel);var c=F.vp*vec4f(rel,1.);let px=P.w/d*F.opt.y;let r=max(px,1.05);let q=vec2f(f32(j&1u),f32(j>>1u))*2.-1.;
 c=vec4f(c.xy+q*r*2.*vec2f(F.res.z,F.res.w)*c.w*1.6,c.zw);o.pos=c;o.q=q*1.6;let low=exp(min(P.z+20.,0.)*(-1./150.));let f=exp(-d*min(low,5.)/6200.);let tw=.86+.14*sin(F.cam.w*(2.+3.*fract(P.x*.37))+P.y);o.c=C.rgb*C.w*f*sq(px/r)*tw*1.6;return o;}
@vertex fn lt(@builtin(vertex_index) j:u32,@location(0) P:vec4f,@location(1) C:vec4f)->L{var o:L;let rel=P.xyz-F.cam.xyz;let d=length(rel);var c=F.vp*vec4f(rel,1.);let px=P.w/d*F.opt.y;let r=max(px,1.05);let q=vec2f(f32(j&1u),f32(j>>1u))*2.-1.;c=vec4f(c.xy+q*r*2.*vec2f(F.res.z,F.res.w)*c.w*1.6,c.zw);o.pos=c;o.q=q*1.6;o.c=C.rgb*C.w*sq(px/r);return o;}
@vertex fn lk(@builtin(vertex_index) j:u32,@location(0) A:vec4f,@location(1) B:vec4f)->L{var o:L;let a=F.vp*vec4f(A.xyz-F.cam.xyz,1.);let b=F.vp*vec4f(B.xyz-F.cam.xyz,1.);let pa=a.xy/a.w;let pb=b.xy/b.w;let t=normalize((pb-pa)*F.res.xy+vec2f(1e-3,0.));let n=vec2f(-t.y,t.x);let s=f32(j&1u)*2.-1.;let e=f32(j>>1u);let w=max(A.w/a.w*F.opt.y,.9);var c=mix(a,b,e);c=vec4f(c.xy+(n*s*w*1.6+t*(e*2.-1.)*w)*2.*F.res.zw*c.w,c.zw);o.pos=c;o.q=vec2f(s*1.6,0.);o.c=vec3f(1.,.52,.16)*B.w;return o;}
@group(1) @binding(0) var tVp:texture_2d<f32>;
struct K{@builtin(position) pos:vec4f,@location(0) q:vec2f,@location(1) c:vec3f,@location(2) z:f32,@location(3) @interpolate(flat) l:f32}
// sparks go on after the picture is steadied, or they would drag along the rail; they check distance themselves
@vertex fn lk2(@builtin(vertex_index) j:u32,@location(0) A:vec4f,@location(1) B:vec4f)->K{var o:K;let a=F.cur*vec4f(A.xyz-F.cam.xyz,1.);let b=F.cur*vec4f(B.xyz-F.cam.xyz,1.);let pa=a.xy/a.w;let pb=b.xy/b.w;let t=normalize((pb-pa)*F.res.xy+vec2f(1e-3,0.));let n=vec2f(-t.y,t.x);let s=f32(j&1u)*2.-1.;let e=f32(j>>1u);let w=max(A.w/a.w*F.opt.y,.55);var c=mix(a,b,e);c=vec4f(c.xy+(n*s*w*2.4+t*(e*2.-1.)*w*2.4)*2.*F.res.zw*c.w,c.zw);o.pos=c;let L=length((pb-pa)*F.res.xy)*.5/w;o.l=L;o.q=vec2f(s*2.4,mix(-2.4,L+2.4,e));o.c=vec3f(1.,.52,.16)*B.w*select(mix(1.,.12,e),1.,A.w>.02);o.z=min(a.w,b.w);return o;}
@fragment fn lf2(i:K)->@location(0) vec4f{let s=vec2f(textureDimensions(tVp));let d=textureLoad(tVp,vec2i(i.pos.xy),0).z;let y=max(max(-i.q.y,i.q.y-i.l),0.);let c=i.c*exp(-(i.q.x*i.q.x+y*y)*1.3)*saturate((d-i.z+.55)/.35);return vec4f(c,saturate(max(c.r,max(c.g,c.b))*3.));}
@fragment fn lf(i:L)->@location(0) vec4f{let a=exp(-dot(i.q,i.q)*1.6);return vec4f(i.c*a,0.);}
`;
// air: the headlamps' light on the damp air, and the water the tyres throw up. Laid over the picture before it is steadied
export const AIR=COMMON+/*wgsl*/`
@group(1) @binding(0) var tZ:texture_depth_2d;
@group(1) @binding(1) var tG:texture_2d<f32>;
struct A{@builtin(position) pos:vec4f,@location(0) d:vec2f}
@vertex fn bv(@builtin(vertex_index) j:u32)->A{let q=vec2f(f32((j<<1u)&2u),f32(j&2u))*2.-1.;return A(vec4f(q,0.,1.),q);}
fn puff(p:vec2f)->f32{return textureSampleLevel(tG,sR,p/256.,0.).x;}
@fragment fn bf(i:A)->@location(0) vec4f{let a=F.inv*vec4f(i.d,1.,1.);let rd=normalize(a.xyz/a.w);let o=(F.truckI*vec4f(F.cam.xyz,1.)).xyz;let d=normalize((F.truckI*vec4f(rd,0.)).xyz);
 // only the space in front of the truck
 let iv=1./(abs(d)+1e-6)*sign(d+1e-9);let t1=(vec3f(-7.,3.95,-.1)-o)*iv;let t2=(vec3f(9.,38.,4.)-o)*iv;let mn=min(t1,t2);let mx=max(t1,t2);let ta=max(max(mn.x,mn.y),max(mn.z,.15));let z=textureLoad(tZ,vec2i(i.pos.xy),0);let fw=dot(rd,normalize((F.inv*vec4f(0.,0.,1.,1.)).xyz));let tb=min(min(mx.x,mx.y),min(mx.z,.12/max(z,1e-6)/max(fw,.2)));if(tb<=ta){return vec4f(0.);}
 let j=ign(i.pos.xy);var s=0.;let ax_=vec3f(0.,.9972,-.0748);
 for(var g=0;g<2;g++){let L=vec3f(select(-.84,.84,g==0),3.92,.60);let tc=dot(L-o,d);let D_=max(length(o+d*tc-L),.10);let q0=atan((ta-tc)/D_);let q1=atan((tb-tc)/D_);var e=0.;
  // samples are spread by equal angles around the lamp, so the bright part near it needs only a few
  for(var k=0;k<4;k++){let t=tc+D_*tan(mix(q0,q1,(f32(k)+fract(j+f32(g)*.5))*.25));let p=o+d*t;let l=normalize(p-L);let c=dot(l,ax_);let cone=smoothstep(.950,.997,c)+.07*smoothstep(.80,.96,c);if(cone<=0.||p.z<0.){continue;}
   let w=(F.truck*vec4f(p,1.)).xyz;let n=puff(vec2f(w.x*4.1+w.z*2.7,w.y*4.1-F.cam.w*3.))*.65+puff(vec2f(w.y*1.3+w.z*1.9,w.x*1.3+F.cam.w*1.1)+91.)*.35;let mist=(exp(-max(p.z,0.)*.8)*.85+.15)*mix(.45,1.55,smoothstep(.36,.64,n));let mu=dot(l,-d);let ph=.52+.55*saturate(-mu)+.85/pow(1.36-1.2*mu,1.5)*.16;e+=cone*mist*ph*exp(-length(p-L)*.045);}
  s+=e*.25*(q1-q0)/D_;}
 let c=vec3f(1.,.83,.57)*s*.19;return vec4f(c/(1.+lum(c)*.9),0.);}
struct S{@builtin(position) pos:vec4f,@location(0) q:vec2f,@location(1) @interpolate(flat) c:vec4f,@location(2) @interpolate(flat) k:vec4f,@location(3) z:f32}
fn h2(a:f32,b:f32)->f32{return hash(vec2f(a*1.37+3.1,b*2.11+7.7));}
// each drop lives by the clock alone: born where the tyre leaves the road, left behind by the truck, thrown up and out, slowed by the air
@vertex fn sv(@builtin(vertex_index) j:u32,@builtin(instance_index) i:u32)->S{var o:S;let fi=f32(i);let drop=i%4u!=0u;let v=F.main.w;let amt=smoothstep(4.5,16.,v);let life=select(mix(.34,.78,h2(fi,1.)),mix(.13,.36,h2(fi,1.)),drop);let ph=F.cam.w/life+h2(fi,2.);let cy=floor(ph)%977.;let a=fract(ph);let age=a*life;let r1=h2(fi,cy);let r2=h2(fi+.5,cy+3.);let r3=h2(fi+9.,cy+1.);let r4=h2(fi+4.,cy+7.);
 let rear=r3<.70;let w=select(select(2u,3u,(i/4u)%2u==0u),select(0u,1u,(i/4u)%2u==0u),r3<.70);let wh=(F.truckI*vec4f(F.wh[w][3].xyz,1.)).xyz;let side=sign(wh.x);let back_=wh.y<0.;
 let dr=(1.-exp(-3.2*age))/3.2;let back=v*age-v*mix(.22,.50,r1)*dr;let up=select(mix(.10,1.0,r2*r2),mix(.5,3.5,r2*r2),drop)*v/16.;
 // behind the back wheels the flap keeps the first half metre clean
 var p=vec3f(wh.x+(r4-.5)*.30+side*mix(-.30,1.25,r1)*dr,wh.y-select(.16,.86,back_)-back,.03+up*dr-select(.2,4.9,drop)*age*age);p.x+=F.opt.w*sq(p.y-wh.y)*.5;p.z=max(p.z,.015);
 let c=(F.truck*vec4f(p,1.)).xyz;let rel=c-F.cam.xyz;let ds=length(rel);let vd=rel/ds;var X=normalize(cross(vd,vec3f(0.,0.,1.)));var Y=cross(X,vd);let q=vec2f(f32(j&1u),f32(j>>1u))*2.-1.;var sx=.10+.62*pow(a,.8);var sy=sx*mix(.42,.62,r4);var thin=1.;
 if(drop){let vel=(F.truck*vec4f(side*mix(-.3,1.25,r1),-v*.62,up-9.8*age,0.)).xyz;let g=vel-vd*dot(vel,vd);let gl=max(length(g),1e-3);Y=g/gl;X=cross(Y,vd);sx=mix(.0018,.0040,r4*r4);sy=.007+gl*.0040;let px=sx/ds*F.opt.y;let m=max(px,.62);thin=px/m;sx*=m/px;}
 let W=c+X*q.x*sx+Y*q.y*sy;o.pos=F.cur*vec4f(W-F.cam.xyz,1.);o.z=o.pos.w;o.q=q;let s=F.ts.x+p.y;let u=F.ts.y+p.x;let tv_=normalize((F.truckI*vec4f(-vd,0.)).xyz);
 // water takes the light of the truck, but scatters it nearly white; only close to the tail lamps it stays red
 var T=trkE(p,vec3f(0.,0.,1.))*1.0+trkE(p,tv_)*.5+trkE(p,vec3f(0.,1.,0.))*1.1;T=mix(T,vec3f(lum(T))*vec3f(.90,.97,1.06),.80);let tl=vec3f(1.,.17,.09)*(.020+.11*F.ts.z)*exp(-sq((p.y+3.7)*.9))*exp(-sq(abs(p.x)-.9)*3.);
 let E=volE(s,u,max(p.z,.3),vec3f(0.,0.,1.))*.62+T+lampE(c,vec3f(0.,0.,1.))*.5+tl;
 let al=amt*select(.15*smoothstep(0.,.14,a)*pow(1.-a,1.3),.62*smoothstep(0.,.12,a)*(1.-a*a)*thin,drop)*saturate((ds-1.3)/2.2);o.c=vec4f(E*select(1.05,mix(1.0,2.2,r4*r4*r4),drop)+vec3f(.003),al);o.k=vec4f(select(0.,1.,drop),r1*200.,r2*6.28,a);if(al<.002){o.pos=vec4f(0.,0.,-1.,1.);}return o;}
@fragment fn sf(i:S)->@location(0) vec4f{let z=.12/max(textureLoad(tZ,vec2i(i.pos.xy),0),1e-6);var a=i.c.a;let r=length(i.q);if(i.k.x>.5){a*=(1.-i.q.x*i.q.x)*(1.-i.q.y*i.q.y)*saturate((z-i.z)/.12);}
 else{let cs=cos(i.k.z);let sn=sin(i.k.z);let u=vec2f(i.q.x*cs-i.q.y*sn,i.q.x*sn+i.q.y*cs);let n=puff(u*4.+vec2f(i.k.y,i.k.w*6.))*.5+puff(u*11.+vec2f(i.k.y*1.7,-i.k.w*13.))*.5;a*=smoothstep(1.,.10,r+(.5-n)*3.4)*smoothstep(1.,.75,r)*saturate((z-i.z)/.35);}
 if(a<.002){discard;}return vec4f(i.c.rgb*a,a);}
`;
export const CULL=/*wgsl*/`
struct I{p:vec3f,m:f32,q:vec4f,sc:vec3f,s:f32,u:f32,a:f32,b:f32,c:f32}
struct M{r:f32,cz:f32,b0:u32,cap:u32,d:vec4f}
struct U{pl:array<vec4f,6>,cam:vec4f,T:vec4f,o:vec4u}
@group(0) @binding(0) var<storage,read> S:array<I>;
@group(0) @binding(1) var<storage,read> Me:array<M>;
@group(0) @binding(2) var<uniform> C:U;
@group(0) @binding(3) var<storage,read_write> A:array<atomic<u32>>;
@group(0) @binding(4) var<storage,read_write> O:array<u32>;
@group(0) @binding(5) var<storage,read> Vs:array<u32>;   // per plant and road tile: the 32 stretches of road it can be seen from
fn h1(n:u32)->f32{var x=n*747796405u+2891336453u;x=((x>>((x>>28u)+4u))^x)*277803737u;return f32((x>>22u)^x)/4294967295.;}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g:vec3u){let n=C.o.x;if(g.x>=n){return;}let k=g.y;let kr=i32(k)+8-i32(C.o.w);if(kr>=0&&kr<3&&((Vs[g.x*3u+u32(kr)]>>C.o.z)&1u)==0u){return;}let i=S[g.x];let mi=u32(i.m);let m=Me[mi];let sc=max(i.sc.x,i.sc.z);
 let c=i.p+C.T.xyz*(f32(k)-1.)+vec3f(0.,0.,m.cz*sc)-C.cam.xyz;let r=m.r*sc*1.05;for(var j=0;j<5;j++){if(dot(C.pl[j].xyz,c)+C.pl[j].w<-r){return;}}
 let d=length(c)*(.88+.24*h1(g.x))*C.cam.w;let q=vec4f(m.d)*C.T.w;let far=q.w+r;if(d>far){return;}var l=0u;if(d>q.x){l=1u;}if(d>q.y){l=2u;}if(d>q.z){l=3u;}let top=select(3u,2u,m.d.z>1e6);
 if(C.o.y>0u){put(mi,min(l+C.o.y,top),g.x,k,0u,0.,m);return;}
 // at the far end a plant grows out of the ground instead of appearing
 let gf=(far-d)/(far*.22);if(gf<1.){put(mi,min(l,top),g.x,k,3u,gf,m);return;}
 if(l<top){let t=q[l];let f=(d-t*.72)/(t*.28);if(f>0.){put(mi,l,g.x,k,1u,min(f,1.),m);put(mi,l+1u,g.x,k,2u,min(f,1.),m);return;}}put(mi,min(l,top),g.x,k,0u,0.,m);}
fn put(mi:u32,l:u32,id:u32,k:u32,md:u32,f:f32,m:M){let at=atomicAdd(&A[(mi*4u+l)*5u+1u],1u);if(at<m.cap){O[m.b0+l*m.cap+at]=id|(k<<17u)|(md<<19u)|(u32(saturate(f)*2047.)<<21u);}}
`;

export const MIP=/*wgsl*/`
@group(0) @binding(0) var t:texture_2d<f32>;@group(0) @binding(1) var s:sampler;@group(0) @binding(2) var t2:texture_2d<f32>;
struct V{@builtin(position) p:vec4f,@location(0) uv:vec2f}
@vertex fn vs(@builtin(vertex_index) j:u32)->V{let q=vec2f(f32((j<<1u)&2u),f32(j&2u));return V(vec4f(q*vec2f(2.,-2.)+vec2f(-1.,1.),0.,1.),q);}
@fragment fn fs(i:V)->@location(0) vec4f{return textureSample(t,s,i.uv);}
@fragment fn mg(i:V)->@location(0) vec4f{return vec4f(textureSample(t,s,i.uv).rgb,textureSample(t2,s,i.uv).r);}
`;
const FS=/*wgsl*/`
struct V{@builtin(position) p:vec4f,@location(0) uv:vec2f}
@vertex fn vs(@builtin(vertex_index) j:u32)->V{let q=vec2f(f32((j<<1u)&2u),f32(j&2u));return V(vec4f(q*vec2f(2.,-2.)+vec2f(-1.,1.),0.,1.),q);}
struct P{r:vec4f,o:vec4f,j:vec4f,k:vec4f}      // render size, output size, jitter px + reset + frame, shutter + ev + time
@group(0) @binding(0) var<uniform> U:P;@group(0) @binding(1) var sL:sampler;
fn lum(c:vec3f)->f32{return dot(c,vec3f(.2126,.7152,.0722));}
`;
export const TAA=FS+/*wgsl*/`
@group(0) @binding(2) var tC:texture_2d<f32>;@group(0) @binding(3) var tV:texture_2d<f32>;@group(0) @binding(4) var tZ:texture_depth_2d;@group(0) @binding(5) var tH:texture_2d<f32>;
fn yc(c:vec3f)->vec3f{return vec3f(dot(c,vec3f(.25,.5,.25)),dot(c,vec3f(.5,0.,-.5)),dot(c,vec3f(-.25,.5,-.25)));}
fn cy(c:vec3f)->vec3f{return vec3f(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);}
fn tm(c:vec3f)->vec3f{return c/(1.+.10*lum(c));}fn itm(c:vec3f)->vec3f{return c/max(1.-.10*lum(c),.002);}
fn hist(uv:vec2f)->vec4f{let sz=U.o.xy;let p=uv*sz;let c=floor(p-.5)+.5;let f=p-c;let w0=f*(-.5+f*(1.-.5*f));let w1=1.+f*f*(-2.5+1.5*f);let w2=f*(.5+f*(2.-1.5*f));let w3=f*f*(-.5+.5*f);let w12=w1+w2;let t0=(c-1.)/sz;let t3=(c+2.)/sz;let t12=(c+w2/w12)/sz;
 var r=textureSampleLevel(tH,sL,vec2f(t12.x,t0.y),0.)*w12.x*w0.y+textureSampleLevel(tH,sL,vec2f(t0.x,t12.y),0.)*w0.x*w12.y+textureSampleLevel(tH,sL,vec2f(t12.x,t12.y),0.)*w12.x*w12.y+textureSampleLevel(tH,sL,vec2f(t3.x,t12.y),0.)*w3.x*w12.y+textureSampleLevel(tH,sL,vec2f(t12.x,t3.y),0.)*w12.x*w3.y;
 return max(r/(w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y),vec4f(0.));}
@fragment fn fs(i:V)->@location(0) vec4f{let p=i.uv*U.r.xy;let ip=vec2i(floor(p));let mx=vec2i(U.r.xy)-1;var s=vec3f(0.);var w=0.;var m1=vec3f(0.);var m2=vec3f(0.);var lo=vec3f(1e9);var hi=vec3f(-1e9);var bz=-1.;var bp=ip;var best=0.;
 for(var y=-1;y<=1;y++){for(var x=-1;x<=1;x++){let q=clamp(ip+vec2i(x,y),vec2i(0),mx);let c=yc(tm(textureLoad(tC,q,0).rgb));let d=vec2f(q)+.5-U.j.xy-p;let k=exp(-2.4*dot(d,d));s+=c*k;w+=k;best=max(best,k);m1+=c;m2+=c*c;lo=min(lo,c);hi=max(hi,c);let z=textureLoad(tZ,q,0);if(z>bz){bz=z;bp=q;}}}
 let cur=s/w;let v=textureLoad(tV,bp,0).xy;let huv=i.uv-v;if(U.j.z>.5||any(huv<vec2f(0.))||any(huv>vec2f(1.))){return vec4f(itm(cy(cur)),1.);}
 let mu=m1/9.;let sg=sqrt(max(m2/9.-mu*mu,vec3f(0.)));let sp=length(v*U.o.xy);let g=mix(1.6,1.05,saturate(sp/6.));let a=max(min(mu-g*sg,hi),lo);let b=min(max(mu+g*sg,lo),hi);
 let H=hist(huv);var h=yc(tm(H.rgb));let ce=(a+b)*.5;let ex=(b-a)*.5+1e-4;let r=(h-ce)/ex;let mm=max(abs(r.x),max(abs(r.y),abs(r.z)));if(mm>1.){h=ce+(h-ce)/mm;}
 let al=clamp(.085*best+.02+.05*saturate(mm-1.)*best,.02,.25);return vec4f(itm(cy(mix(h,cur,al))),1.);}
`;
export const VEL=FS+/*wgsl*/`
@group(0) @binding(2) var tV:texture_2d<f32>;@group(0) @binding(3) var tZ:texture_depth_2d;@group(0) @binding(4) var tT:texture_2d<f32>;
override TS:f32=20.;const MX=44.;
// half the smear, in output pixels, and the distance
@fragment fn pack(i:V)->@location(0) vec4f{let p=vec2i(i.p.xy);var v=textureLoad(tV,p,0).xy*U.k.x*U.o.xy*.5;let l=length(v);v*=min(1.,MX/max(l,1e-4));return vec4f(v,.12/max(textureLoad(tZ,p,0),1e-6),1.);}
@fragment fn tile(i:V)->@location(0) vec4f{let b=vec2i(i.p.xy)*i32(TS);let mx=vec2i(textureDimensions(tT))-1;var m=vec2f(0.);var l=0.;for(var y=0;y<i32(TS);y+=2){for(var x=0;x<i32(TS);x+=2){let v=textureLoad(tT,min(b+vec2i(x,y),mx),0).xy;let q=dot(v,v);if(q>l){l=q;m=v;}}}return vec4f(m,0.,1.);}
@fragment fn near(i:V)->@location(0) vec4f{let p=vec2i(i.p.xy);let mx=vec2i(textureDimensions(tT))-1;var m=vec2f(0.);var l=-1.;for(var y=-1;y<=1;y++){for(var x=-1;x<=1;x++){let v=textureLoad(tT,clamp(p+vec2i(x,y),vec2i(0),mx),0).xy;let q=dot(v,v);if(q>l){l=q;m=v;}}}return vec4f(m,0.,1.);}
`;
export const BLUR=FS+/*wgsl*/`
@group(0) @binding(2) var tC:texture_2d<f32>;@group(0) @binding(3) var tP:texture_2d<f32>;@group(0) @binding(4) var tN:texture_2d<f32>;
fn sz(a:f32,b:f32)->f32{return clamp(1.-(a-b)/(.03*min(a,b)+.05),0.,1.);}
fn cone(d:f32,v:f32)->f32{return clamp(1.-d/max(v,.01),0.,1.);}fn cyl(d:f32,v:f32)->f32{return 1.-smoothstep(.95*v,1.05*v+.01,d);}
@fragment fn fs(i:V)->@location(0) vec4f{let c0=textureSampleLevel(tC,sL,i.uv,0.).rgb;let e=1./U.o.xy;let q=i.p.xy+5.588238*(U.j.w%64.);let j=fract(52.9829189*fract(dot(q,vec2f(.06711056,.00583715))));let j2=fract(j*7.31+.37);
 let ts=vec2f(textureDimensions(tN));let vn=textureLoad(tN,clamp(vec2i(i.uv*ts+(vec2f(j,j2)-.5)*.7),vec2i(0),vec2i(ts)-1),0).xy;let ln=length(vn);if(ln<.6){return vec4f(c0,0.);}
 let mx=vec2i(U.r.xy)-1;let P0=textureLoad(tP,clamp(vec2i(i.uv*U.r.xy),vec2i(0),mx),0);let lc=length(P0.xy);let n=i32(clamp(ln*.32,4.,10.));var w=1.4/max(lc,1.);w=min(w,1.);let w0=w;var s=c0*w;
 for(var k=0;k<n;k++){let t=(f32(k)+.5+(j-.5)*.8)/f32(n)*2.-1.;let dir=select(vn,P0.xy,(k&1)==1&&lc>.6);let uv=i.uv+dir*t*e;if(any(uv<vec2f(0.))||any(uv>vec2f(1.))){continue;}let P=textureLoad(tP,clamp(vec2i(uv*U.r.xy),vec2i(0),mx),0);let lp=length(P.xy);let d=abs(t)*length(dir);
  let a=sz(P.z,P0.z)*cone(d,lp)+sz(P0.z,P.z)*cone(d,lc)+cyl(d,lp)*cyl(d,lc)*2.;s+=textureSampleLevel(tC,sL,uv,0.).rgb*a/f32(n)*1.6;w+=a/f32(n)*1.6;}
 return vec4f(s/w,saturate((1.-w0/w)*1.3));}
`;
export const BLOOM=FS+/*wgsl*/`
@group(0) @binding(2) var tC:texture_2d<f32>;
override SX:f32=0.;override SY:f32=0.;override SG:f32=2.;
@fragment fn first(i:V)->@location(0) vec4f{let e=1./U.o.xy;var s=vec3f(0.);for(var y=0;y<2;y++){for(var x=0;x<2;x++){s+=min(textureSampleLevel(tC,sL,i.uv+(vec2f(f32(x),f32(y))-.5)*e,0.).rgb*U.k.y,vec3f(9.));}}return vec4f(s*.25,1.);}
@fragment fn down(i:V)->@location(0) vec4f{let e=1./vec2f(textureDimensions(tC));var s=vec3f(0.);for(var y=0;y<2;y++){for(var x=0;x<2;x++){s+=textureSampleLevel(tC,sL,i.uv+(vec2f(f32(x),f32(y))-.5)*e*1.6,0.).rgb;}}return vec4f(s*.25,1.);}
@fragment fn gs(i:V)->@location(0) vec4f{let e=vec2f(SX,SY)/vec2f(textureDimensions(tC));var s=vec3f(0.);var w=0.;let R=i32(ceil(SG*2.6));for(var k=-R;k<=R;k++){let g=exp(-f32(k*k)/(2.*SG*SG));s+=textureSampleLevel(tC,sL,i.uv+e*f32(k),0.).rgb*g;w+=g;}return vec4f(s/w,1.);}
`;
export const SUM=FS+/*wgsl*/`
@group(0) @binding(3) var b1:texture_2d<f32>;@group(0) @binding(4) var b2:texture_2d<f32>;@group(0) @binding(5) var b3:texture_2d<f32>;@group(0) @binding(6) var b4:texture_2d<f32>;
fn bic(t:texture_2d<f32>,uv:vec2f)->vec3f{let s=vec2f(textureDimensions(t));let p=uv*s-.5;let i=floor(p);let f=p-i;let w0=(1.-f)*(1.-f)*(1.-f)/6.;let w1=(4.-6.*f*f+3.*f*f*f)/6.;let w3=f*f*f/6.;let w2=1.-w0-w1-w3;let g0=w0+w1;let g1=w2+w3;let h0=(i-.5+w1/g0)/s;let h1=(i+1.5+w3/g1)/s;
 return (textureSampleLevel(t,sL,vec2f(h0.x,h0.y),0.).rgb*g0.x+textureSampleLevel(t,sL,vec2f(h1.x,h0.y),0.).rgb*g1.x)*g0.y+(textureSampleLevel(t,sL,vec2f(h0.x,h1.y),0.).rgb*g0.x+textureSampleLevel(t,sL,vec2f(h1.x,h1.y),0.).rgb*g1.x)*g1.y;}
@fragment fn fs(i:V)->@location(0) vec4f{return vec4f(textureSampleLevel(b1,sL,i.uv,0.).rgb*.28+bic(b2,i.uv)*.20+bic(b3,i.uv)*.12+bic(b4,i.uv)*.06,1.);}
`;
export const FINAL=FS+/*wgsl*/`
@group(0) @binding(2) var tC:texture_2d<f32>;@group(0) @binding(3) var b0:texture_2d<f32>;@group(0) @binding(4) var b1:texture_2d<f32>;@group(0) @binding(5) var tG:texture_2d<f32>;@group(0) @binding(6) var tH:texture_2d<f32>;
@fragment fn fs(i:V)->@location(0) vec4f{let c4=textureSampleLevel(tC,sL,i.uv,0.);var cb=c4.rgb;var sharp=textureSampleLevel(tH,sL,i.uv,0.).rgb;
 // give back a little bite after the steadying, never past what the neighbours show, so no halos
 {let e=1./U.o.xy;let n1=textureSampleLevel(tH,sL,i.uv+vec2f(e.x,0.),0.).rgb;let n2=textureSampleLevel(tH,sL,i.uv-vec2f(e.x,0.),0.).rgb;let n3=textureSampleLevel(tH,sL,i.uv+vec2f(0.,e.y),0.).rgb;let n4=textureSampleLevel(tH,sL,i.uv-vec2f(0.,e.y),0.).rgb;let lo=min(sharp,min(min(n1,n2),min(n3,n4)));let hi=max(sharp,max(max(n1,n2),max(n3,n4)));sharp=clamp(sharp+(sharp-(n1+n2+n3+n4)*.25)*.75,lo,hi);}
 if(c4.a>.04){let o=.8/U.r.xy;let q=(textureSampleLevel(tC,sL,i.uv+o,0.).rgb+textureSampleLevel(tC,sL,i.uv-o,0.).rgb+textureSampleLevel(tC,sL,i.uv+vec2f(o.x,-o.y),0.).rgb+textureSampleLevel(tC,sL,i.uv+vec2f(-o.x,o.y),0.).rgb)*.25;cb=mix(cb,mix(cb,q,.7),c4.a);}cb=mix(sharp,cb,smoothstep(.015,.12,c4.a));
 var x=cb*U.k.y;let b=textureSampleLevel(b0,sL,i.uv,0.).rgb*.34+textureSampleLevel(b1,sL,i.uv,0.).rgb;x=x*.85+b*.1875;
 let q=i.uv*2.-1.;let r=length(q);x*=1.-.20*pow(clamp(r-.35,0.,1.),1.6);x=vec3f(dot(x,vec3f(.86,.10,.04)),dot(x,vec3f(.05,.89,.06)),dot(x,vec3f(.03,.10,.87)))*.80;x=clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),vec3f(0.),vec3f(1.));
 let l=lum(x);x=clamp(l+(x-l)*1.16,vec3f(0.),vec3f(1.));x=select(1.055*pow(x,vec3f(1./2.4))-.055,12.92*x,x<=vec3f(.0031308));x+=pow(clamp(1.-l*3.,0.,1.),1.5)*vec3f(.016,.021,.040);
 let sc=max(U.o.y/1080.,.6);let gp=vec2i(i.p.xy/sc)+vec2i(fract(U.j.w*vec2f(.754877,.569840))*256.);let n=(textureLoad(tG,gp&vec2i(255),0).x-.5)*8.;x+=n*.006*(1.-.6*l);return vec4f(x*U.k.w,1.);}
`;
