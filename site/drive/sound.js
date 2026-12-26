// The sound of the truck. The engine is a real six-cylinder diesel lorry (public-domain recording, freesound.org 167428), cut into steady loops at several engine speeds and played along with the revs; the air brake and the reversing beeper are real too. Road, wind and rail are shaped noise
const clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,SR=24000;
let sd=77;const rn=()=>(sd=(sd*16807)%2147483647)/2147483647;
function noise(sec,brown){const L=Math.round(SR*2*sec),b=[];for(let c=0;c<2;c++){const o=new Float32Array(L);b.push(o);let l=0;for(let i=0;i<L;i++){const w=rn()*2-1;l=brown?(l+.02*w)/1.02:w;o[i]=brown?l*3.2:w*.5}const f=Math.round(SR*2*.08);for(let i=0;i<f;i++){const t=i/f;o[i]=o[i]*Math.sqrt(t)+o[L-f+i]*Math.sqrt(1-t)}}return b}
// eight bits a sample on a curve that is fine where the ear is
const open8=(d,[o,n])=>{const f=new Float32Array(n);for(let i=0;i<n;i++){const y=d[o+i]/127.5-1;f[i]=Math.sign(y)*(Math.pow(256,Math.abs(y))-1)/255}return f};
let W=null;export const prepare=(d,parts)=>{if(W)return;W={wh:noise(3.1),br:noise(4.3,1),L:{}};for(const k in parts)W.L[k]=[open8(d,parts[k]),parts[k][2],parts[k][3]]};
// engine speeds each loop was recorded at decide who plays: neighbours fade into each other, pulling on one side, rolling off the throttle on the other
const PULL=['idle','pull10','pull13','pull16'],ROLL=['idle','coast10','coast15'];
const share=(ks,rpm)=>{const w={};let i=0;while(i<ks.length-2&&rpm>W.L[ks[i+1]][1])i++;const a=W.L[ks[i]][1],b=W.L[ks[i+1]][1],t=clamp((rpm-a)/(b-a),0,1);w[ks[i]]=Math.cos(t*Math.PI/2);w[ks[i+1]]=Math.sin(t*Math.PI/2);return w};
export function make(given){let c=null,N=null,on=false,rpm=690,gear=1,load=.2,stood=0,braked=0;
 const pour=(a,sr)=>{const b=c.createBuffer(a.length,a[0].length,sr);a.forEach((x,i)=>b.copyToChannel(x,i));return b};
 const open=()=>c??=given||new(window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
 const build=()=>{open();const g=(v,to)=>{const n=c.createGain();n.gain.value=v;n.connect(to);return n},f=(t,hz,q,to)=>{const n=c.createBiquadFilter();n.type=t;n.frequency.value=hz;n.Q.value=q;n.connect(to);return n},t0=c.currentTime+.03,loop=(b,to,end)=>{const s=c.createBufferSource();s.buffer=b;s.loop=true;if(end)s.loopEnd=end;s.connect(to);s.start(t0);return s};
  const lim=c.createDynamicsCompressor();lim.threshold.value=-10;lim.ratio.value=8;lim.attack.value=.002;const hp=f('highpass',38,.7,c.destination);lim.connect(hp);const out=g(0,lim),pan=c.createStereoPanner?c.createStereoPanner():g(1,out);pan.connect(out);const body=g(.9,pan),far=f('lowpass',9000,.3,body),warm=f('peaking',150,.8,far);warm.gain.value=2.5;
  const E={};for(const k in W.L){if(!W.L[k][1])continue;const a=g(0,warm);E[k]={a,s:loop(pour([W.L[k][0]],SR),a)}}
  const wh=pour(W.wh,SR*2),br=pour(W.br,SR*2);const hiss=g(0,out),hb=f('bandpass',2600,.45,hiss),hs=g(0,out),hh=f('highpass',5200,.5,hs),road=g(0,out),rb=f('lowpass',420,.5,road),wind=g(0,out),wb=f('bandpass',300,.6,wind),rail=g(0,pan),r1=f('bandpass',1900,7,rail),r2=f('bandpass',3150,9,rail),wn=loop(wh,hb,3.02);wn.connect(hh);wn.connect(r1);wn.connect(r2);const bn=loop(br,rb,4.22);bn.connect(wb);
  const air=g(1,pan),horn=g(.1,f('lowpass',5200,.4,pan));N={horn,beep:pour([W.L.beep[0]],SR),bp:null,out,pan,body,far,E,hiss,hb,hs,road,rb,wind,wb,rail,air,B:['brake1','brake2'].map(k=>pour([W.L[k][0]],SR))}};
 const to=(p,v,t=.06)=>p.setTargetAtTime(v,c.currentTime,t),puff=(i,v,rate=1)=>{const s=c.createBufferSource(),a=c.createGain();s.buffer=N.B[i];s.playbackRate.value=rate;a.gain.value=v;s.connect(a);a.connect(N.air);s.start()};
 return{open(){try{open();c.suspend().catch(()=>{})}catch(e){}},get on(){return on},async set(x){on=x;if(x){if(!N)build();if(!given&&c.state!=='running')await c.resume().catch(()=>{});to(N.out.gain,.33,.35)}else if(N){to(N.out.gain,0,.09)}},hide(h){if(N&&on)h?c.suspend():c.resume()},
  // once per picture. Gear, revs and the open clutch come from the truck itself, so the ear hears exactly the change the eye sees
  tick(st,dt){if(!N||!on)return;const S=st.S,v=Math.abs(S.vx);gear=S.gear;rpm=S.rpm;const pull=S.cut>.13||S.brk>.3?0:S.gear<0?.66:clamp(.12+.22*Math.min(1,S.thr/.15)+.6*S.thr,0,1);load+=(pull-load)*(1-Math.exp(-dt*(pull>load?6:14)));const w=clamp(v/16.5,0,1.7);
   const F=st.cam.f,l=Math.hypot(F[0],F[1])||1,T=st.truck,d=[T[12]+T[4]*2.6-st.cam.p[0],T[13]+T[5]*2.6-st.cam.p[1],T[14]+1-st.cam.p[2]],r=Math.hypot(...d),side=(d[0]*F[1]-d[1]*F[0])/l/r,near=1/(1+Math.max(0,r-4)*.085);
   const br_=Math.sin(S.t*.83)*.5+Math.sin(S.t*1.71+1.3)*.3+Math.sin(S.t*3.9+.4)*.2,rp=rpm*(1+.007*br_);const A=share(PULL,rp),B=share(ROLL,rp),ld=clamp(load+.10*Math.sin(S.t*.47+2)+.06*br_,0,1),la=Math.sin(ld*Math.PI/2),lb=Math.cos(ld*Math.PI/2);for(const k in N.E){const q=Math.hypot((A[k]||0)*la,(B[k]||0)*lb);to(N.E[k].s.playbackRate,rp/W.L[k][1],.03);to(N.E[k].a.gain,q*.20/W.L[k][2]*(.80+1.45*ld+.45*clamp((rpm-700)/900,0,1)),.05)}
   to(N.far.frequency,mix(3800,11000,clamp(near*.8+load*.25,0,1)));to(N.body.gain,near*1.25);if(N.pan.pan)to(N.pan.pan,clamp(side*.75,-.8,.8));
   // the brakes let their air go when she comes to rest, and once more before she pulls off
   if(S.brk>.4&&v>=.35)braked=1;if(v<.35){stood+=dt;if(braked&&stood>.12){puff(0,.55*near+.12);braked=0}}else{if(stood>.8&&v>.5)puff(1,.35*near+.08,1.1);if(v>.5)stood=0;if(braked&&S.brk<.15&&v>3){puff(1,.20*near+.04,1.25);braked=0}}
   // the beeper sits on the tail and starts on the beat each time the lever goes into reverse
   if(S.rev>.5!==!!N.bp){if(N.bp){N.bp.stop();N.bp=null}else{N.bp=c.createBufferSource();N.bp.buffer=N.beep;N.bp.loop=true;N.bp.connect(N.horn);N.bp.start()}}if(N.bp){const e=Math.hypot(T[12]-T[4]*3.6-st.cam.p[0],T[13]-T[5]*3.6-st.cam.p[1],T[14]+.6-st.cam.p[2]);to(N.horn.gain,.30/(1+Math.max(0,e-4)*.085))}
   to(N.hiss.gain,.24*w**1.4);to(N.hb.frequency,1500+1300*w,.2);to(N.hs.gain,.10*w**1.9*(1+.35*Math.sin(S.t*2.3)*Math.sin(S.t*.71)));to(N.road.gain,.24*w);to(N.rb.frequency,240+260*w,.2);to(N.wind.gain,.12*w*w);to(N.wb.frequency,240+190*w+60*Math.sin(S.t*.6),.3);to(N.rail.gain,clamp(S.hit*1.4,0,1)*1.1*Math.min(1,v/6),.025)},
  // for checking without ears: what is playing now
  look(){return N&&{state:c.state,gear,rpm:Math.round(rpm),load:+load.toFixed(2),out:+N.out.gain.value.toFixed(2)}},get ctx(){return c},get nodes(){return N}}}
