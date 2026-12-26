// Paper lanterns that carry writing, drawn live. Every line of writing sits on its own fold of paper; a fold can shut, open and swing.
// The page lays the text out (so it can be read aloud, selected and typed), this draws the paper, the light, the water and the dragon.

import { dragonParts } from "./head.js";

const MOST = 260; // folds in one lantern
const SHUT = 3.3; // px a shut fold is high
const SEG = 112, STEPS = 9;

const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit: (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k],
};

const NOISE = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;

// px on the page -> screen, with a little perspective: nothing moves at the front of the paper, where the words are.
const VIEW = `uniform vec2 page;uniform float scroll,eyeY,mirror,mirrorY;
vec4 place(vec3 p,float front){float k=(front-p.z)/2600.;vec2 q=vec2(mix(p.x,page.x*.5,k*.6),mix(p.y,eyeY,k));if(mirror>0.)q.y=mirrorY+(mirrorY-q.y)*mirror;return vec4(q.x/page.x*2.-1.,1.-(q.y-scroll)/page.y*2.,-p.z/4000.,1);}`;

const PAPER_V = `layout(location=0)in vec2 g;layout(location=1)in vec4 c0;layout(location=2)in vec4 c1;layout(location=3)in vec4 x0;layout(location=4)in vec4 x1;layout(location=5)in vec4 y0;layout(location=6)in vec4 y1;layout(location=7)in vec4 f;
uniform float R,front;${VIEW}
out vec3 N,P;out vec2 uv;out vec4 fold;out float T,lamp;
void main(){float t=g.x,a=g.y;vec3 X=normalize(mix(x0.xyz,x1.xyz,t)),Y=normalize(mix(y0.xyz,y1.xyz,t)),Z=cross(X,Y);vec3 c=mix(c0.xyz,c1.xyz,t);float D=length(c1.xyz-c0.xyz);
 float d=f.z,s=sin(3.14159*t);float rad=R*mix(c0.w,c1.w,t)-d*s;vec3 out_=X*cos(a)+Z*sin(a);P=c+out_*rad;
 float dr=-d*3.14159*cos(3.14159*t)+R*(c1.w-c0.w);N=normalize(out_*max(D,.5)-Y*dr);
 uv=vec2(.5+.5*cos(a)*rad/R,mix(f.x,f.y,t));if(sin(a)<-.05)uv.x=-1.;fold=vec4(D,f.w,d,a);T=t;lamp=mix(x0.w,x1.w,t);gl_Position=place(P,front);}`;
const PAPER_F = `in vec3 N,P;in vec2 uv;in vec4 fold;in float T,lamp;uniform sampler2D ink;uniform vec3 tint;uniform float power,time,R,seed,ghost;out vec4 o;${NOISE}
void main(){vec3 n=normalize(N);if(n.z<0.)n=-n;float view=max(n.z,0.);float D=fold.x,L=fold.y,shut=1.-smoothstep(.12,.62,D/max(L,1.));
 // light that comes through: strongest where the paper faces the lamp, weaker deep in a crease and round the edge
 float crease=sin(3.14159*T);float through=mix(1.,.30+.70*pow(1.-crease,1.6),shut*.92);float limb=.10+.90*pow(view,1.35);
 vec2 q=vec2(fold.w*R*.011+seed,(uv.y*9.+P.y*.0)*1.);float fibre=fbm(vec2(q.x*7.,q.y*34.))*.5+fbm(vec2(q.x*31.+3.,q.y*21.))*.5;float cloud=fbm(vec2(q.x*1.7+9.,q.y*3.1));
 float paper=.90+.13*fibre+.12*(cloud-.5);
 float rib=min(T,1.-T)*D;float line=exp(-rib*rib/1.5)*.40+exp(-rib*rib/22.)*.08;
 vec3 lightc=tint*power*lamp*through*limb*paper*(1.-line);
 lightc*=pow(tint,vec3(4.*(1.-limb)+1.5*shut));       // the longer the way through the paper, the deeper its colour
 vec4 w=uv.x<0.?vec4(0):texture(ink,uv,-.8);vec3 pig=w.a>0.?w.rgb/max(w.a,.001):vec3(0);lightc*=mix(vec3(1),pig*pig*.9+.006,pow(w.a,.62));
 vec3 room=vec3(.010,.020,.022)*(.4+.6*max(dot(n,normalize(vec3(-.5,-.6,.6))),0.));
 o=vec4((lightc+room)*ghost,1.-.92*w.a);}`; // alpha: how much of the glow in the air lies over it, so that ink stays black

const CAP_V = `layout(location=0)in vec3 g;uniform vec3 c,X,Y;uniform float r0,r1,hh,front;${VIEW}out vec3 N,P;void main(){vec3 Z=cross(X,Y);vec3 u=X*cos(g.x)+Z*sin(g.x);float r=mix(r0,r1,g.z);P=c+u*r+Y*g.y*hh;N=g.z>.5?u:vec3(0,sign(g.y),0);gl_Position=place(P,front);}`;
const CAP_F = `in vec3 N,P;uniform vec3 glow;uniform float ghost;out vec4 o;void main(){vec3 n=normalize(N);float edge=pow(1.-abs(n.z),2.5);float s=pow(max(dot(n,normalize(vec3(-.55,-.35,.75))),0.),42.);float s2=pow(max(dot(n,normalize(vec3(.72,.1,.68))),0.),90.);o=vec4((vec3(.0035,.0036,.004)+glow*edge*.10+vec3(.10,.15,.16)*s+vec3(.05,.07,.07)*s2)*ghost,1);}`;

const FACET_V = `layout(location=0)in vec3 g;layout(location=1)in vec3 n;layout(location=2)in vec3 c;layout(location=3)in vec3 e;uniform float front;${VIEW}out vec3 N,C,E,P;void main(){N=n;C=c;E=e;P=g;gl_Position=place(g,front);}`;
const FACET_F = `in vec3 N,C,E,P;uniform vec3 glow;out vec4 o;${NOISE}void main(){float v=abs(normalize(N).z);float rib=min(E.x,min(E.y,E.z));float line=exp(-rib*rib/1.6)*.62+exp(-rib*rib/18.)*.14;float fibre=.86+.24*fbm(P.xy*.11);o=vec4(glow*C*C*(.34+.66*pow(v,.7))*fibre*(1.-line),1);}`;
const SCREEN = `out vec2 s;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);s=p*2.-1.;gl_Position=vec4(s,0,1);}`;
// The wall takes the light of the lanterns; below lies black water.
const ROOM = `in vec2 s;uniform vec2 page;uniform float scroll,time,water;uniform vec4 box[2];uniform vec3 lum[2];uniform vec3 wind;out vec4 o;${NOISE}
float sd(vec2 p,vec4 b){vec2 d=abs(p-b.xy)-b.zw;return length(max(d,0.))+min(max(d.x,d.y),0.);}
void main(){vec2 p=vec2((s.x*.5+.5)*page.x,(.5-s.y*.5)*page.y+scroll);float plaster=fbm(p*.012)*.6+fbm(p*.055+4.)*.4;float scratch=fbm(vec2(p.x*.004,p.y*.09));
 vec3 c=vec3(0);for(int i=0;i<2;i++){float d=max(sd(p,box[i]),0.);c+=lum[i]*(.020*exp(-d/46.)+.0125*exp(-d/170.)+.0048*exp(-d/560.));}
 vec3 wall=mix(vec3(.20,.42,.44),vec3(.30,.52,.50),plaster)*(.62+.62*plaster)*(.86+.28*scratch);c=c*wall+vec3(.0016,.0042,.0046)*(.6+.8*plaster);
 float below=p.y-water;if(below>0.)c=vec3(.0010,.0022,.0026);c*=1.-.5*smoothstep(-26.,0.,below)*(1.-step(0.,below));o=vec4(c,1);}`;
// What stands over the water, seen in it: drawn upside down into its own picture, then laid here broken by small waves.
const WATER = `in vec2 s;uniform sampler2D A;uniform vec2 page;uniform float scroll,time,water;uniform vec3 drop;out vec4 o;${NOISE}
void main(){vec2 p=vec2((s.x*.5+.5)*page.x,(.5-s.y*.5)*page.y+scroll);float b=p.y-water;if(b<0.)discard;float far=1.+b*.018;
 vec2 w=vec2(fbm(vec2(p.x*.0042+time*.10,b*.21/far-time*.34)),fbm(vec2(p.x*.0075-time*.08,b*.42/far+time*.27)))-.47;float rd=length(vec2(p.x-drop.x,(b-drop.y)*3.2)),wv=sin(rd*.11-drop.z*7.)*exp(-drop.z*1.1)*exp(-abs(rd-drop.z*64.)*.02);
 vec2 u=vec2(p.x+(w.x*15.+wv*9.)*(.5+b*.012),p.y+(w.y*20.+wv*12.));vec3 c=vec3(0);float sum=0.;for(int i=-5;i<=5;i++){float k=float(i),g=exp(-k*k*.07);vec2 q=vec2((u.x+w.x*k*2.2)/page.x,1.-(u.y+k*(3.+b*.055)-scroll)/page.y);c+=min(texture(A,q).rgb,vec3(3.2))*g;sum+=g;}c/=sum;c*=.55+.75*smoothstep(-.16,.20,w.y+w.x*.4);
 float fres=.30*exp(-b/190.)+.03;o=vec4(c*fres*vec3(.80,1.,1.)+vec3(.0008,.0020,.0024)+vec3(.0040,.0105,.0110)*exp(-b/70.)*(.6+w.y)+vec3(.02,.05,.05)*pow(max(w.y+w.x,0.),3.),1);}`;
const DUST_V = `uniform vec2 page;uniform float scroll,time,dots;uniform vec4 box[2];uniform vec3 lum[2];out vec3 c;float h(float n){return fract(sin(n*91.7)*4375.5);}
void main(){float i=float(gl_VertexID);vec2 p=vec2(h(i),fract(h(i+7.3)-time*(.004+.008*h(i+2.))))*page;p.x+=sin(time*.21+i)*22.;c=vec3(0);for(int k=0;k<2;k++){vec2 d=max(abs(p+vec2(0,scroll)-box[k].xy)-box[k].zw,0.);c+=lum[k]*exp(-length(d)/120.)*.22;}c*=.35+.65*h(i+5.);gl_PointSize=(1.+2.6*h(i+3.))*dots;gl_Position=vec4(p.x/page.x*2.-1.,1.-p.y/page.y*2.,0,1);}`;
const DUST_F = `in vec3 c;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float a=max(1.-dot(q,q),0.);o=vec4(c*a*a,0);}`;
const CORD_V = `layout(location=0)in vec2 g;uniform vec3 a,b;uniform float front,wide;${VIEW}void main(){vec3 p=mix(a,b,g.y);p.x+=(g.x-.5)*wide;gl_Position=place(p,front);}`;
const CORD_F = `uniform vec3 glow;out vec4 o;void main(){o=vec4(glow,1);}`;
const DOWN = `in vec2 s;uniform sampler2D A;uniform vec2 px;uniform float first;out vec4 o;void main(){vec2 u=s*.5+.5;vec3 c=vec3(0);for(int y=0;y<2;y++)for(int x=0;x<2;x++)c+=texture(A,u+(vec2(x,y)*2.-1.)*px).rgb;c*=.25;if(first>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.25,1.4,l);}o=vec4(c,1);}`;
const UP = `in vec2 s;uniform sampler2D A;uniform vec2 px;out vec4 o;void main(){vec2 u=s*.5+.5;vec3 c=texture(A,u).rgb*4.;for(int i=0;i<4;i++){vec2 d=vec2(i<2?1:-1,i%2==0?1:-1);c+=texture(A,u+d*px).rgb*2.;c+=texture(A,u+vec2(i==0?1:i==1?-1:0,i==2?1:i==3?-1:0)*px*1.4).rgb;}o=vec4(c/16.*.72,1);}`;
const FILM = `in vec2 s;uniform sampler2D A,B;uniform float time,bloom;out vec4 o;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 agx(vec3 v){const mat3 I=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);v=I*v;v=clamp((log2(max(v,1e-10))+12.47393)/16.5,0.,1.);vec3 x=v*v,y=x*x;v=15.5*y*x-40.14*y*v+31.96*y-6.868*x*v+.4298*x+.1191*v-.00232;float l=dot(v,vec3(.2126,.7152,.0722));v=l+1.35*(pow(max(v,0.),vec3(1.25))*1.08-l);const mat3 O=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return clamp(O*v,0.,1.);}
void main(){vec2 u=s*.5+.5;vec4 a=texture(A,u);vec3 c=a.rgb+texture(B,u).rgb*bloom*a.a;c*=1.-.10*dot(s,s);c=agx(c);c+=(h(gl_FragCoord.xy+fract(time)*91.7)-.5)*.020;o=vec4(c,1);}`;

export function openLanterns(canvas) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("no WebGL 2");
  if (!gl.getExtension("EXT_color_buffer_float")) throw new Error("no float pictures");
  const program = (vertex, fragment) => {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, "#version 300 es\nprecision highp float;precision highp int;\n" + source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + source.slice(0, 80));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const at = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); at[name.replace("[0]", "")] = gl.getUniformLocation(p, name); }
    return { p, at };
  };
  const P = { paper: program(PAPER_V, PAPER_F), cap: program(CAP_V, CAP_F), facet: program(FACET_V, FACET_F), room: program(SCREEN, ROOM), water: program(SCREEN, WATER), dust: program(DUST_V, DUST_F), cord: program(CORD_V, CORD_F), down: program(SCREEN, DOWN), up: program(SCREEN, UP), film: program(SCREEN, FILM) };

  const buffer = (data, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); return b; };
  // one fold: a strip of paper round the lantern
  const grid = [], tris = [];
  for (let k = 0; k <= STEPS; k++) for (let a = 0; a <= SEG; a++) grid.push(k / STEPS, (a / SEG) * Math.PI * 2);
  for (let k = 0; k < STEPS; k++) for (let a = 0; a < SEG; a++) { const i = k * (SEG + 1) + a; tris.push(i, i + SEG + 1, i + 1, i + 1, i + SEG + 1, i + SEG + 2); }
  const instances = new Float32Array(MOST * 28);
  const paper = gl.createVertexArray();
  gl.bindVertexArray(paper);
  buffer(new Float32Array(grid)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const instanceBuffer = buffer(instances, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 7; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, 112, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
  const index = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(tris), gl.STATIC_DRAW);
  // a lacquer ring: outside, top and bottom
  const ring = [], quad = (a, b, y0, i0, y1, i1) => ring.push(a, y0, i0, a, y1, i1, b, y0, i0, b, y0, i0, a, y1, i1, b, y1, i1);
  for (let a = 0; a < SEG; a++) { const u = (a / SEG) * Math.PI * 2, v = ((a + 1) / SEG) * Math.PI * 2; quad(u, v, -0.5, 1, 0.5, 1); quad(u, v, -0.5, 0, -0.5, 0.49); quad(u, v, 0.5, 0, 0.5, 0.49); quad(u, v, -0.5, 0, 0.5, 0); }
  const cap = gl.createVertexArray(); gl.bindVertexArray(cap); buffer(new Float32Array(ring)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  const cord = gl.createVertexArray(); gl.bindVertexArray(cord); buffer(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const facets = gl.createVertexArray(); gl.bindVertexArray(facets); const facetBuffer = buffer(9000 * 48, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 48, i * 12); }
  const partsOf = dragonParts();
  const empty = gl.createVertexArray();

  const lanterns = [];
  // ---- one lantern
  function add({ tint, power = 1, seed = 0 }) {
    const it = { tint, power, seed, x: 0, top: 0, R: 100, folds: [], swing: 0, swingV: 0, twist: 0, bright: 1, brightWant: 1, pic: null, vis: 0, flight: null, drop: 0, dropV: 0, height: 0, cord: 1 };
    it.texture = gl.createTexture();
    // folds: [{ key, full, open, v0, v1 }] in order; a fold that was there before keeps its shape and moves on from it
    it.lay = (folds, picture) => {
      const before = new Map(it.folds.map((f) => [f.key, f]));
      const total = folds.reduce((sum, f) => sum + f.full, 0);
      let v = 0;
      it.folds = folds.slice(0, MOST).map((f, i) => { const old = before.get(f.key); const v0 = v / total; v += f.full; return { ...f, v0, v1: v / total, h: old ? old.h : it.folds.length ? 0.4 : SHUT * 0.5, s: old ? old.s : 0, wait: 0, i }; });
      // a line that is gone keeps its paper, blank, until that has folded away
      const stays = new Set(folds.map((f) => f.key));
      let after = -1;
      for (const f of before.values()) {
        const at = it.folds.findIndex((g) => g.key === f.key);
        if (stays.has(f.key)) { after = at; continue; }
        if (f.h < 1 || it.folds.length >= MOST) continue;
        it.folds.splice(++after, 0, { ...f, going: true, open: false, v0: 0.001, v1: 0.001, wait: 0 });
      }
      gl.bindTexture(gl.TEXTURE_2D, it.texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      for (const e of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, e, gl.CLAMP_TO_EDGE);
    };
    it.wave = (from = 0, each = 0.018) => it.folds.forEach((f) => (f.wait = Math.abs(f.i - from) * each));
    it.fly = (path) => (it.flight = { path, t: 0 });
    lanterns.push(it);
    return it;
  }

  const shape = (y, total, R) => { const k = Math.min(1, Math.min(y, total - y) / (R * 0.24)); return 0.79 + 0.21 * Math.sqrt(1 - (1 - k) ** 2); }; // round shoulders
  function live(it, dt, t) {
    const still = calm.matches;
    if (it.folds.some((f) => f.going && f.h < 1)) it.folds = it.folds.filter((f) => !f.going || f.h >= 1);
    let y = 0, was = it.height;
    for (const f of it.folds) {
      const want = f.going ? 0 : f.open ? f.full : Math.min(f.full, SHUT);
      if ((f.wait -= dt) > 0 && !still) { y += f.h; continue; }
      if (still) f.h = want;
      else {
        const n = Math.max(1, Math.ceil(dt / 0.006)), d = dt / n;
        for (let i = 0; i < n; i++) { f.s += ((want - f.h) * 150 - f.s * 17) * d; f.h += f.s * d; }
        if (f.h < 0.3) { f.h = 0.3; f.s *= -0.2; }
      }
      y += f.h;
    }
    it.height = y;
    it.swingV += (-it.swing * 5.2 - it.swingV * 0.9 + (still ? 0 : (y - was) * 0.0016 * Math.sin(t * 3 + it.seed) + 0.018 * Math.sin(t * 0.7 + it.seed * 2.1))) * dt;
    it.swing += it.swingV * dt;
    if (it.lift) { it.liftV += (-it.lift * 26 - it.liftV * 7.4) * dt; it.lift += it.liftV * dt; if (still || (Math.abs(it.lift) < 0.05 && Math.abs(it.liftV) < 0.5)) it.lift = it.liftV = 0; }
    it.cord = it.flight || it.held ? Math.max(0, it.cord - dt * 2.2) : 1; // let go, it runs up out of sight
    it.bright += (it.brightWant - it.bright) * (1 - Math.exp(-dt * 5));
  }

  const lampAt = (s) => 0.46 + 0.62 * Math.exp(-(((s - 0.55) * 2.1) ** 2)); // brightest a little under the middle
  // The rings between the folds: where each stands and which way it looks.
  function rings(it, t) {
    const n = it.folds.length, out = [], z = it.scale ?? 1;
    if (!n) return out;
    const total = it.height || 1;
    let y = 0;
    for (let i = 0; i <= n; i++) {
      const s = y / total, a = it.swing * (0.35 + 0.65 * s);
      const up = [Math.sin(a), Math.cos(a), 0], side = [Math.cos(a), -Math.sin(a), 0];
      out.push({ c: [it.x + Math.sin(it.swing) * (y + 60) * z, it.top + (it.lift || 0) + y * z, 0], X: side, Y: up, r: shape(y, total, it.R) * z, lamp: lampAt(s) });
      if (i < n) y += it.folds[i].h;
    }
    if (it.flight) flight(it, out, total, t);
    return out;
  }

  // The dragon: the shut lantern lets go of its nail and pulls out into a long body that follows its head along a path.
  const BODY = 92;
  function flight(it, out, total, t) {
    const { path } = it.flight, T = it.flight.t, long = it.R * 6.6;
    const swing = Math.min(1, T / 1.0), ease = swing * swing * (3 - 2 * swing);
    const rings = [], loose = Math.min(1, T / 0.8), turn = loose * loose * (3 - 2 * loose);
    it.flight.turn = turn;
    let fold = 0, above = 0;
    for (let i = 0; i <= BODY; i++) {
      const s = 1 - i / BODY; // the lower end becomes the head
      const at = (u) => path(T - 0.35, u * long * (0.12 + 0.88 * Math.min(1, T / 1.7)));
      const p = at(s), q = at(s + 0.008), dir = V.unit(V.sub(p, q)), k = Math.max(0, Math.min(1, ease * 1.7 - s * 0.7));
      const a = out[0], b = out.at(-1), y = 1 - s, c = V.mix(a.c, b.c, y), r0 = shape(y * total, total, it.R);
      const side = V.unit(V.cross([0, 0, 1], dir)), neck = Math.exp(-(((s - 0.035) / 0.04) ** 2)), tail = Math.max(0, (s - 0.42) / 0.58);
      const thick = 0.315 - 0.035 * neck + 0.012 * Math.sin(s * 34 - T * 7) - 0.265 * tail ** 1.25;
      while (fold < it.folds.length - 1 && above + it.folds[fold].h < y * total) above += it.folds[fold++].h;
      const f = it.folds[fold], v = f.v0 + (f.v1 - f.v0) * Math.max(0, Math.min(1, (y * total - above) / f.h));
      rings.push({ v: v + (y * 0.999 - v) * turn, slack: f.full / f.h + (1.22 - f.full / f.h) * turn, c: V.mix(c, p, k), Y: V.unit(V.mix(a.Y, dir, k)), X: V.unit(V.mix(a.X, V.mul(side, -1), k)), r: r0 + (thick - r0) * k, lamp: V.mix([lampAt(y), 0, 0], [0.92 + 0.22 * Math.sin(s * 11 - T * 7), 0, 0], turn)[0] });
    }
    it.flight.head = rings.at(-1).c;
    it.flight.grown = Math.max(0, Math.min(1, (T - 0.55) / 0.9));
    out.length = 0;
    out.push(...rings);
  }

  // ---- drawing
  const target = (w, h, samples) => {
    const frame = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    const it = { frame, w, h };
    if (samples) {
      const c = gl.createRenderbuffer(), d = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
      gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      it.free = () => (gl.deleteRenderbuffer(c), gl.deleteRenderbuffer(d), gl.deleteFramebuffer(frame));
    } else {
      it.texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, it.texture); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
      for (const e of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, e, gl.LINEAR);
      for (const e of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, e, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, it.texture, 0);
      it.free = () => (gl.deleteTexture(it.texture), gl.deleteFramebuffer(frame));
    }
    return it;
  };
  let W = 0, H = 0, sheet, flat, below, belowFlat, glow = [], budget = matchMedia("(pointer: coarse)").matches ? 1.8e6 : 3.6e6;
  function resize() {
    const w0 = canvas.clientWidth, h0 = canvas.clientHeight, dots = Math.min(devicePixelRatio || 1, 2.5), k = dots * Math.min(1, Math.sqrt(budget / (w0 * h0 * dots * dots)));
    const w = Math.round(w0 * k), h = Math.round(h0 * k);
    if (!w || !h) return false;
    if (w === W && h === H) return true;
    canvas.width = W = w; canvas.height = H = h;
    [sheet, flat, below, belowFlat, ...glow].forEach((it) => it?.free());
    sheet = target(w, h, 4); flat = target(w, h); below = target(w >> 1, h >> 1, 4); belowFlat = target(w >> 1, h >> 1);
    glow = []; for (let i = 1; i <= 7; i++) glow.push(target(Math.max(2, w >> i), Math.max(2, h >> i)));
    return true;
  }

  const scene = { scroll: 0, water: 1e6, drop: [0, 0, 99] };
  let clock = 0;
  function use({ p, at }, mirror = 0) {
    gl.useProgram(p);
    gl.uniform2f(at.page, canvas.clientWidth, canvas.clientHeight); gl.uniform1f(at.scroll, scene.scroll); gl.uniform1f(at.time, calm.matches ? 3 : clock); gl.uniform1f(at.water, scene.water);
    gl.uniform1f(at.eyeY, scene.scroll + canvas.clientHeight * 0.46); gl.uniform1f(at.mirror, mirror); gl.uniform1f(at.mirrorY, scene.water); gl.uniform3fv(at.drop, scene.drop);
    return at;
  }
  const glowOf = (it) => V.mul(it.tint, it.power * it.bright);
  function drawLantern(it, R, mirror) {
    if (R.length < 2) return;
    const n = R.length - 1;
    for (let i = 0; i < n; i++) {
      const a = R[i], b = R[i + 1], D = Math.hypot(...V.sub(b.c, a.c)) / (it.scale ?? 1);
      const f = it.flight ? { full: Math.max(D * (a.slack + b.slack) * 0.5, 6 * it.flight.turn), v0: a.v, v1: b.v } : it.folds[i];
      const deep = Math.min(Math.sqrt(Math.max(f.full * f.full - D * D, 0)) * 0.42, it.flight ? 15 + (it.R * a.r * 0.22 - 15) * it.flight.turn : 15) * Math.min(1, it.R / 150) + 0.045 * Math.min(f.full, 30);
      
      instances.set([...a.c, a.r, ...b.c, b.r, ...a.X, a.lamp, ...b.X, b.lamp, ...a.Y, 0, ...b.Y, 0, f.v0, f.v1, deep, f.full], i * 28);
    }
    const front = it.flight ? it.R * (1 - it.flight.turn) : it.R;
    let at = use(P.paper, mirror);
    gl.uniform1f(at.R, it.R); gl.uniform1f(at.front, front); gl.uniform3fv(at.tint, it.tint); gl.uniform1f(at.power, it.power * 0.35 * it.bright * (1 + 0.45 * (it.flight?.grown ?? 0))); gl.uniform1f(at.seed, it.seed); gl.uniform1f(at.ghost, 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, it.texture); gl.uniform1i(at.ink, 0);
    gl.bindVertexArray(paper); gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, instances, 0, n * 28);
    gl.drawElementsInstanced(gl.TRIANGLES, tris.length, gl.UNSIGNED_SHORT, 0, n);
    at = use(P.cap, mirror); gl.bindVertexArray(cap); gl.uniform1f(at.ghost, 1); gl.uniform1f(at.front, front); gl.uniform3fv(at.glow, glowOf(it));
    if (it.flight?.grown > 0.02) { const { buffer: b, count } = partsOf(R, it.R, it.flight.t, it.flight.grown); const f = use(P.facet, mirror); gl.uniform1f(f.front, front); gl.uniform3fv(f.glow, V.mul(glowOf(it), 0.36)); gl.bindVertexArray(facets); gl.bindBuffer(gl.ARRAY_BUFFER, facetBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, b, 0, count * 12); gl.drawArrays(gl.TRIANGLES, 0, count); }
    else for (const [r, way] of [[R[0], -1], [R[n], 1]]) { const h = it.flight ? 15 - 8 * it.flight.turn : 15; gl.uniform3fv(at.c, V.add(r.c, V.mul(r.Y, way * h * 0.36))); gl.uniform3fv(at.X, r.X); gl.uniform3fv(at.Y, r.Y); gl.uniform1f(at.r0, it.R * r.r * 0.6); gl.uniform1f(at.r1, it.R * r.r * 1.012); gl.uniform1f(at.hh, h); gl.drawArrays(gl.TRIANGLES, 0, ring.length / 3); }
    if (it.cord > 0.01) { at = use(P.cord, mirror); gl.bindVertexArray(cord); gl.uniform1f(at.front, it.R); gl.uniform1f(at.wide, 1.6); gl.uniform3fv(at.a, [it.x, it.top + (it.lift || 0) - 2400, 0]); gl.uniform3fv(at.b, [R[0].c[0], R[0].c[1] - 8 - (1 - it.cord) * 1400, 0]); gl.uniform3fv(at.glow, [0.012, 0.016, 0.016]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  }
  function draw(dt) {
    if (!resize()) return;
    for (const it of lanterns) { live(it, dt, clock); if (it.flight) it.flight.t += dt; }
    scene.drop[2] += dt;
    const head = lanterns.find((it) => it.flight?.grown > 0.5)?.flight.head;
    if (head && head[1] > scene.water - 70 && scene.drop[2] > 0.9) scene.drop = [head[0], 26, 0]; // its breath on the water
    const all = lanterns.map((it) => [it, rings(it, clock)]);
    const boxes = [], lums = [];
    for (const [it, R] of all.slice(0, 2)) { if (R.length) { const a = R[0].c, b = R.at(-1).c, m = V.mul(V.add(a, b), 0.5); boxes.push(m[0], m[1], it.R * 0.96 * (it.scale ?? 1) * (1 - (it.flight?.turn ?? 0)) + (Math.abs(b[0] - a[0]) / 2) * (it.flight?.turn ?? 0), Math.abs(b[1] - a[1]) / 2); } else boxes.push(0, -9999, 1, 1); lums.push(...glowOf(it)); }
    while (boxes.length < 8) { boxes.push(0, -9999, 1, 1); lums.push(0, 0, 0); }
    const wet = scene.water < scene.scroll + canvas.clientHeight;
    const scenePass = (frame, w, h, mirror) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      if (!mirror) { const at = use(P.room); gl.uniform4fv(at.box, boxes); gl.uniform3fv(at.lum, lums); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); if (wet) { const w_ = use(P.water); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, belowFlat.texture); gl.uniform1i(w_.A, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); } }
      gl.enable(gl.DEPTH_TEST); for (const [it, R] of all) drawLantern(it, R, mirror); gl.disable(gl.DEPTH_TEST);
      if (!mirror) { const at = use(P.dust); gl.uniform4fv(at.box, boxes); gl.uniform3fv(at.lum, lums); gl.uniform1f(at.dots, W / canvas.clientWidth); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(empty); gl.drawArrays(gl.POINTS, 0, 130); gl.disable(gl.BLEND); }
    };
    const settle = (from, to) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.frame); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.frame); gl.blitFramebuffer(0, 0, from.w, from.h, 0, 0, to.w, to.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); };
    if (wet) { scenePass(below.frame, below.w, below.h, 0.42); settle(below, belowFlat); }
    scenePass(sheet.frame, W, H, 0); settle(sheet, flat);
    gl.bindVertexArray(empty); gl.activeTexture(gl.TEXTURE0); gl.useProgram(P.down.p); let from = flat;
    glow.forEach((it, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, it.frame); gl.viewport(0, 0, it.w, it.h); gl.bindTexture(gl.TEXTURE_2D, from.texture); gl.uniform2f(P.down.at.px, 0.5 / it.w, 0.5 / it.h); gl.uniform1f(P.down.at.first, i ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); from = it; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(P.up.p);
    for (let i = glow.length - 1; i > 0; i--) { const to = glow[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame); gl.viewport(0, 0, to.w, to.h); gl.bindTexture(gl.TEXTURE_2D, glow[i].texture); gl.uniform2f(P.up.at.px, 1 / glow[i].w, 1 / glow[i].h); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); const at = use(P.film); gl.uniform1f(at.bloom, 0.12);
    gl.bindTexture(gl.TEXTURE_2D, flat.texture); gl.uniform1i(at.A, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, glow[0].texture); gl.uniform1i(at.B, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0);
  }

  let before = 0, dead = false, onFrame = () => {};
  const took = [];
  function loop(now) {
    if (dead) return;
    const ms = before ? now - before : 16;
    before = now;
    const dt = Math.min(ms, 50) / 1000;
    clock += dt;
    onFrame(dt, clock);
    draw(dt);
    if (ms < 300) took.push(ms);
    if (took.length === 90) { const usual = took.sort((a, b) => a - b)[45]; took.length = 0; if (usual > 22 && budget > 7e5) budget *= 0.75; }
    requestAnimationFrame(loop);
  }
  const lost = new Promise((done) => canvas.addEventListener("webglcontextlost", () => ((dead = true), done()), { once: true }));
  return { add, scene, lost, start: () => requestAnimationFrame(loop), step: (dt) => { clock += dt; onFrame(dt, clock); draw(dt); }, set onFrame(f) { onFrame = f; }, SHUT, get size() { return [W, H]; } };
}
