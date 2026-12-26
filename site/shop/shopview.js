// The shop, alive behind the order page. A path tracer rendered the room once, as depth layers lit by one group of lamps at a time.
// This adds the lamps up, moves the layers with the visitor's eye, and draws the rain and the steam. The table exists once for
// every number of bowls, so an order can arrive on it. If anything here fails, the page keeps its still pictures.

const LAMPS = ["steady", "neon", "flash"];
const BACK = ["back5", "back4", "back3", "back2"];
const REACH = [0.075, 0.032]; // how far the eye may move, in metres
const FADE_S = 0.42;
const BOWLS = { s0: [], s1: [2], s2: [2, 0], s3: [2, 0, 3], s4: [2, 0, 3, 1], s5: [2, 0, 3, 1, 4], e1: [2], e2: [2, 0] };
const BOWL_AT = [
  [-0.015, 3.895],
  [-0.215, 3.885],
  [-0.105, 4.095],
  [-0.325, 4.07],
  [-0.375, 4.275],
];
const CART_STEAM = [
  { at: [1.52, 0.05, 0.95], size: [0.34, 1.0], seed: 4.1, dens: 0.8 },
  { at: [1.11, 0.04, 0.95], size: [0.34, 1.05], seed: 8.7, dens: 0.75 },
];

const sub = (a, b) => a.map((x, i) => x - b[i]);
const add = (a, b) => a.map((x, i) => x + b[i]);
const mul = (a, k) => a.map((x) => x * k);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => mul(a, 1 / Math.hypot(...a));
function basis(eye, target) {
  const forward = unit(sub(target, eye));
  const right = unit(cross(forward, [0, 0, 1]));
  return { forward, right, up: cross(right, forward) };
}

const SCREEN = `out vec2 s;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);s=p*2.-1.;gl_Position=vec4(s,0,1);}`;

const EYE = `uniform vec3 E0,R0,U0,F0,E,R,U,F;uniform vec2 tan0,tan1,shift;uniform float time,oy;
vec3 ray(vec2 s){return normalize(F+R*(s.x*tan1.x+shift.x)+U*(s.y*tan1.y+shift.y));}
vec3 toOld(vec3 p){vec3 d=p-E0;float z=dot(d,F0);return vec3(dot(d,R0)/z/tan0.x*.5+.5,.5-(dot(d,U0)/z-oy)/tan0.y*.5,z);}
vec2 toScreen(vec3 p){vec3 d=p-E;float z=dot(d,F);return (vec2(dot(d,R),dot(d,U))/z-shift)/tan1;}
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;

// One layer. For every pixel of the screen, walk the new eye's ray through the layer's depth until it meets the picture.
const LAYER = `in vec2 s;uniform highp sampler2DArray T;uniform sampler2D Z;uniform float lamp[${LAMPS.length}];uniform vec2 zr;uniform bool solid,road;uniform float fade;uniform vec4 rc;out vec4 o;
vec2 cr(vec2 u){return (u-rc.xy)/rc.zw;}
void main(){vec3 d=ray(s);float k=dot(d,F0);
 vec2 n0=cr(toOld(E+d*((zr.x-dot(E-E0,F0))/k)).xy),n1=cr(toOld(E+d*((zr.y-dot(E-E0,F0))/k)).xy);
 bvec4 rim=bvec4(rc.x<.002,rc.y<.002,rc.x+rc.z>.998,rc.y+rc.w>.998);
 if(!rim.x&&max(n0.x,n1.x)<0.||!rim.y&&max(n0.y,n1.y)<0.||!rim.z&&min(n0.x,n1.x)>1.||!rim.w&&min(n0.y,n1.y)>1.)discard;
 // march in inverse depth, then close in on the hit
 float a=1./zr.x,b=1./zr.y;vec3 q=vec3(0);float t0=0.,hit=-1.;const int N=34;bool inside=false;
 for(int i=0;i<=N;i++){float iz=mix(a,b,float(i)/float(N));float t=(1./iz-dot(E-E0,F0))/k;q=toOld(E+d*t);float g=texture(Z,cr(q.xy)).x-1./q.z;
  if(g<0.)inside=false;else if(solid||!inside){inside=true;hit=t;if(i>0){float lo=t0,hi=t;for(int j=0;j<6;j++){float m=.5*(lo+hi);vec3 r=toOld(E+d*m);if(texture(Z,cr(r.xy)).x-1./r.z>=0.)hi=m;else lo=m;}hit=hi;}
   if(solid||texture(Z,cr(toOld(E+d*hit).xy)).y>.03)break;hit=-1.;}t0=t;}
 if(hit<0.){if(!solid)discard;hit=t0;}vec3 P=E+d*hit;q=toOld(P);vec2 uv=q.xy;
 // rings on the wet road: the reflections move, the stone does not
 if(road&&(P.z<-.245||abs(P.z+.12)<.012)&&P.y<-.04){vec2 g=vec2(0);for(int l=0;l<3;l++){float sc=l==0?5.:l==1?7.5:11.;vec2 c=P.xy*sc+float(l)*7.3,i=floor(c);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 n=i+vec2(x,y);float r=h1(n+float(l)*3.7);float ph=fract(r+time*(.9+.5*h1(n+9.)));vec2 e=c-n-vec2(h1(n+1.3),h1(n+4.1))*.8;float D=length(e),w=D-ph*.95;g+=e/max(D,.02)*sin(w*26.)*exp(-w*w*90.)*(1.-ph)*step(.35,r);}}
  g*=2.6*smoothstep(.20,.60,abs(P.y+1.985));uv+=g*vec2(.0035,.0075)*clamp(9./q.z,.4,1.6)+vec2(0,.0012*sin(P.x*9.+time*2.1)*sin(P.y*13.-time*1.7));}
 uv=cr(uv);if(rim.x)uv.x=max(uv.x,.001);if(rim.y)uv.y=max(uv.y,.001);if(rim.z)uv.x=min(uv.x,.999);if(rim.w)uv.y=min(uv.y,.999); // past the picture's own edge its last row is held
 float al=texture(Z,uv).y;if(any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1))))al=0.;vec3 c=vec3(0);
 for(int i=0;i<${LAMPS.length};i++)if(lamp[i]>0.)c+=pow(texture(T,vec3(uv,float(i))).rgb,vec3(3.2))*lamp[i];
 o=vec4(c,al)*fade;}`;

// Rain between the layers: needles in real space, coloured by the lamps they fall past.
const RAIN_V = `uniform float first,far,near,hair,gain;uniform vec3 tint[3];float hu(uint n){n=(n<<13U)^n;n=n*(n*n*15731U+789221U)+1376312589U;return float(n&0x7fffffffU)/2147483647.;}out float a;out float x;out vec3 col;
void main(){int id=gl_InstanceID,k=gl_VertexID;uint i=(uint(id)+uint(first))*4U;float r1=hu(i),r2=hu(i+1U),r3=hu(i+2U),r4=hu(i+3U);vec3 p=vec3(mix(-6.5,6.5,r1),mix(far,near,r2),0.);float v=7.4+1.8*r4;float z=5.2-mod(r3*7.+time*v,5.5);float len=.17+.20*r4;
 vec3 A=vec3(p.xy+vec2(.05,0)*z,z),B=A+vec3(.008,0,len);float za=dot(A-E,F);vec2 sa=toScreen(A),sb=toScreen(B);vec2 asp=vec2(tan1.x/tan1.y,1.);vec2 dir=normalize((sb-sa)*asp+1e-6),nr=vec2(-dir.y,dir.x)/asp;float w=max(.0009/za/tan1.y,hair);
 vec2 q=mix(sa,sb,float(k>>1))+nr*w*(float(k&1)*2.-1.);x=float(k&1)*2.-1.;a=gain*max(.45,min(1.,.0009/za/tan1.y/w))*(.35+.65*r4*r4)*smoothstep(-.35,.1,z);
 vec3 dn=p-vec3(-.3,-4.,0);col=tint[0]*exp(-dot(dn.xy,dn.xy)*.10)*(z<3.2?1.:.35)+tint[1]*exp(-pow(p.y+1.2,2.)*.8)+tint[2]*(.4+.6*smoothstep(2.,5.,z));gl_Position=za<.2?vec4(2):vec4(q,0,1);}`;
const RAIN_F = `in float a,x;in vec3 col;out vec4 o;void main(){o=vec4(col*a*(1.-x*x),0);}`;

// Steam: a soft sheet that faces the eye, rising and curling, lit by whatever is on.
const STEAM_V = `uniform vec3 at;uniform vec2 size;out vec2 q;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);q=vec2(c.x*2.-1.,c.y);gl_Position=vec4(toScreen(at+R*q.x*size.x+vec3(0,0,1)*c.y*size.y),0,1);}`;
const STEAM_F = `in vec2 q;uniform vec3 lit;uniform float seed,dens;out vec4 o;void main(){float y=q.y;vec2 p=vec2(q.x,y*2.2);float bend=(fbm(vec2(y*1.7-time*.22,seed))-.5)*1.5*y;float x=(q.x-bend)/(.30+.62*y);vec2 w=vec2(fbm(p*1.6+vec2(seed,-time*.36)),fbm(p*1.6+vec2(seed+5.,-time*.31)));float n=fbm(vec2(x*1.5+w.x*1.9,y*2.6-time*.52+w.y*1.6)+seed);float f=smoothstep(.40,.74,n)*smoothstep(1.,.15,abs(x))*smoothstep(0.,.07,y)*pow(1.-y,1.35)*dens;o=vec4(lit*f,f*.55);}`;

// Glow, then film.
const DOWN = `in vec2 s;uniform sampler2D A;uniform vec2 px;uniform float first;out vec4 o;void main(){vec2 u=s*.5+.5;vec3 c=vec3(0);for(int y=0;y<2;y++)for(int x=0;x<2;x++)c+=texture(A,u+(vec2(x,y)*2.-1.)*px).rgb;c*=.25;if(first>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.7,3.,l);c*=min(1.,5./max(l,.001));}o=vec4(c,1);}`;
const UP = `in vec2 s;uniform sampler2D A;uniform vec2 px;uniform float k;out vec4 o;void main(){vec2 u=s*.5+.5;vec3 c=texture(A,u).rgb*4.;for(int i=0;i<4;i++){vec2 d=vec2(i<2?1:-1,i%2==0?1:-1);c+=texture(A,u+d*px).rgb*2.;c+=texture(A,u+vec2(i==0?1:i==1?-1:0,i==2?1:i==3?-1:0)*px*1.4).rgb;}o=vec4(c/16.*k,1);}`;
const FILM = `in vec2 s;uniform sampler2D A,B;uniform float time,expo;out vec4 o;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 agx(vec3 v){const mat3 I=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);v=I*v;v=clamp((log2(max(v,1e-10))+12.47393)/16.5,0.,1.);vec3 x=v*v,y=x*x;v=15.5*y*x-40.14*y*v+31.96*y-6.868*x*v+.4298*x+.1191*v-.00232;float l=dot(v,vec3(.2126,.7152,.0722));v=l+1.32*(pow(max(v,0.),vec3(1.22))*1.06-l);const mat3 O=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return clamp(O*v,0.,1.);}
void main(){vec2 u=s*.5+.5;vec3 c=texture(A,u).rgb+texture(B,u).rgb;c*=expo*(1.-.165*dot(s*vec2(1,.8),s*vec2(1,.8)));c=agx(c);c+=(h(gl_FragCoord.xy+fract(time)*91.7)-.5)*.022;o=vec4(c,1);}`;

// How much of the room a window shows, in tangents: never past the picture's own edge, and on narrow screens far enough to the
// right for the fifth bowl. The still pictures were taken with the widest view, so the page can lay them exactly underneath.
export const WIDEST = { tan: [0.655, 0.44], shift: [0, -0.06] };
export function framing(w, h) {
  const [mostX, mostY] = WIDEST.tan;
  const wide = w / h;
  const y = Math.min(0.385 + 0.05 * Math.min(1, Math.max(0, 1.4 - wide)), mostX / wide);
  const x = y * wide;
  return { tan: [x, y], shift: [Math.min(mostX - x, Math.max(0, 0.5 - x)), WIDEST.shift[1] - (mostY - y)] };
}

export async function openShopView(canvas, folder, { first = "s0" } = {}) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = matchMedia("(pointer: coarse)").matches;
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("no WebGL 2");
  if (!gl.getExtension("EXT_color_buffer_float")) throw new Error("no float pictures to draw into");
  const scene = await (await fetch(folder + "scene.json")).json();

  function program(vertex, fragment) {
    const made = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, "#version 300 es\nprecision highp float;precision highp int;" + source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(made, shader);
    }
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made));
    const at = {};
    for (let i = 0; i < gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(made, i);
      at[name.replace("[0]", "")] = gl.getUniformLocation(made, name);
    }
    return { made, at };
  }
  const programs = {
    layer: program(SCREEN, EYE + LAYER),
    rain: program(EYE + RAIN_V, RAIN_F),
    steam: program(EYE + STEAM_V, EYE + STEAM_F),
    down: program(SCREEN, DOWN),
    up: program(SCREEN, UP),
    film: program(SCREEN, FILM),
  };

  // ---- pictures
  const settle = (kind) => {
    for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(kind, side, gl.LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(kind, side, gl.CLAMP_TO_EDGE);
  };
  let patience = 60_000; // for the first pictures. After that a file that never answers must not keep a bowl waiting for long
  const image = async (name) => {
    const answer = await fetch(folder + name + ".webp", { signal: AbortSignal.timeout(patience) });
    if (!answer.ok) throw new Error(name + " " + answer.status);
    return createImageBitmap(await answer.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  };

  // Depth comes as 12 bits in two colours, how much the layer covers in the third.
  function readDepth(bitmap, { near, far, rect: [, , w, h] }) {
    const paper = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true });
    paper.drawImage(bitmap, 0, 0);
    bitmap.close();
    const bytes = paper.getImageData(0, 0, w, h).data;
    const halves = new Uint16Array(w * h * 2);
    const one = new Float32Array(1);
    const bits = new Uint32Array(one.buffer);
    const half = (value) => {
      one[0] = value;
      const e = ((bits[0] >> 23) & 255) - 112;
      return e <= 0 ? 0 : (e << 10) | ((bits[0] >> 13) & 1023);
    };
    const depths = Uint16Array.from({ length: 4096 }, (_, q) => (q ? half(1 / far + ((q - 1) / 4094) * (1 / near - 1 / far)) : 0));
    const covers = Uint16Array.from({ length: 256 }, (_, q) => half(q / 255));
    for (let i = 0; i < w * h; i++) {
      halves[i * 2] = depths[bytes[i * 4] * 16 + (bytes[i * 4 + 1] >> 4)];
      halves[i * 2 + 1] = covers[bytes[i * 4 + 2]];
    }
    return halves;
  }

  async function loadLayer(name) {
    const info = scene.layers[name];
    const [depth, ...lamps] = await Promise.all([image(name + "-depth"), ...LAMPS.map((lamp) => image(`${name}-${lamp}`))]);
    return { ...info, halves: readDepth(depth, info), lamps };
  }

  // Returns the layer and the steps that carry it to the graphics chip, one picture at a time: all at once would drop frames.
  function upload(layer) {
    const [, , w, h] = layer.rect;
    const colour = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, colour);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGB8, w, h, LAMPS.length);
    settle(gl.TEXTURE_2D_ARRAY);
    const depth = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, depth);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG16F, w, h);
    settle(gl.TEXTURE_2D);
    const steps = layer.lamps.map((bitmap, i) => () => {
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, colour);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RGB, gl.UNSIGNED_BYTE, bitmap);
    });
    steps.push(() => {
      gl.bindTexture(gl.TEXTURE_2D, depth);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RG, gl.HALF_FLOAT, layer.halves);
    });
    return { layer: { ...layer, colour, depth }, steps };
  }
  function uploadNow(layer) {
    const { layer: ready, steps } = upload(layer);
    steps.forEach((step) => step());
    return ready;
  }
  const drop = (layers) => layers?.forEach((layer) => (gl.deleteTexture(layer.colour), gl.deleteTexture(layer.depth)));

  // ---- the table: what is on it now, and what is arriving
  const waiting = new Map(); // state -> its two layers, read but not yet on the graphics chip
  const fetchTable = (state) => {
    if (!waiting.has(state)) {
      const both = Promise.all([loadLayer(state + "-1"), loadLayer(state + "-0")]);
      both.catch(() => waiting.delete(state));
      waiting.set(state, both);
    }
    return waiting.get(state);
  };
  let onTable = { state: first };
  let arriving = null;
  let wanted = first;
  let busy = false;
  let dead = false;
  let end;
  const stopped = new Promise((done) => (end = done));
  const stop = () => {
    dead = true;
    end();
  };
  let failures = 0;

  let carrying = []; // the steps left before the next table can appear
  async function bring() {
    if (carrying.length) return carrying.shift()();
    if (busy || arriving || wanted === onTable.state) return;
    busy = true;
    const state = wanted;
    try {
      const both = (await fetchTable(state)).map(upload);
      failures = 0;
      carrying = both.flatMap(({ steps }) => steps);
      carrying.push(() => (arriving = { state, layers: both.map(({ layer }) => layer), since: clock }));
    } catch {
      if (++failures > 1) stop(); // a table that shows the wrong number of bowls is worse than a still picture
    } finally {
      busy = false;
    }
  }

  const [back, table] = await Promise.all([Promise.all(BACK.map(loadLayer)), fetchTable(first)]);
  patience = 12_000;
  const room = Object.fromEntries(BACK.map((name, i) => [name, uploadNow(back[i])]));
  onTable.layers = table.map(uploadNow);

  // ---- the eye
  const home = scene.camera;
  const homeBasis = basis(home, scene.target);
  const tan0 = [scene.sensor / 2 / scene.lens, (scene.sensor / 2 / scene.lens) * (scene.height / scene.width)];
  let wantX = 0,
    wantY = 0,
    eyeX = 0,
    eyeY = 0;
  const lean = (event) => {
    wantX = (event.clientX / innerWidth) * 2 - 1;
    wantY = (event.clientY / innerHeight) * 2 - 1;
  };
  addEventListener("pointermove", lean, { passive: true });

  // ---- drawing
  let width = 0,
    height = 0,
    sheet,
    glow = [];
  let budget = touch ? 1.3e6 : 3.2e6;
  function target(w, h) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R11F_G11F_B10F, w, h);
    settle(gl.TEXTURE_2D);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, frame, w, h };
  }
  function resize() {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return false;
    const dots = Math.min(devicePixelRatio || 1, 2);
    const scale = dots * Math.min(1, Math.sqrt(budget / (clientWidth * clientHeight * dots * dots)));
    const w = Math.round(clientWidth * scale);
    const h = Math.round(clientHeight * scale);
    if (w === width && h === height) return true;
    canvas.width = width = w;
    canvas.height = height = h;
    for (const old of [sheet, ...glow]) if (old) (gl.deleteTexture(old.texture), gl.deleteFramebuffer(old.frame));
    sheet = target(w, h);
    glow = [];
    for (let i = 1; i <= 6; i++) glow.push(target(Math.max(2, w >> i), Math.max(2, h >> i)));
    return true;
  }

  const empty = gl.createVertexArray();
  const noise = (t) => {
    const i = Math.floor(t);
    const at = (n) => (Math.sin(n * 127.1) * 43758.5453) % 1;
    return at(i) + (at(i + 1) - at(i)) * (t - i);
  };
  let clock = 0,
    flashAt = -9,
    nextFlash = calm ? Infinity : 9;
  let onThunder = () => {};

  function draw(dt) {
    if (!resize()) return;
    if (clock > nextFlash) {
      flashAt = clock;
      nextFlash = clock + 18 + 22 * Math.random();
      onThunder();
    }
    const since = clock - flashAt;
    const flash =
      since < 3
        ? (Math.exp(-since * 9) + 0.8 * Math.exp(-(((since - 0.19) * 17) ** 2)) + 0.35 * Math.exp(-(((since - 0.42) * 9) ** 2))) * 1.3
        : 0;
    const neon = calm ? 1 : 0.95 + 0.05 * Math.sin(clock * 2.1) + 0.02 * noise(clock * 17);
    const power = { steady: 1, neon, flash: flash < 0.004 ? 0 : flash };

    const sway = calm ? 0 : 1;
    const clamp = (x) => Math.max(-1, Math.min(1, x));
    const ease = 1 - Math.exp(-dt * 3.2);
    eyeX += (clamp(wantX * 0.9 + sway * 0.3 * Math.sin(clock * 0.31)) * (calm ? 0 : 1) - eyeX) * ease;
    eyeY += (clamp(wantY * 0.8 + sway * 0.22 * Math.sin(clock * 0.23)) * (calm ? 0 : 1) - eyeY) * ease;
    const eye = add(add(home, mul(homeBasis.right, eyeX * REACH[0])), mul(homeBasis.up, -eyeY * REACH[1]));
    const now = basis(eye, add(home, mul(homeBasis.forward, 3.1)));
    const view = framing(width, height);

    const use = ({ made, at }) => {
      gl.useProgram(made);
      gl.uniform3fv(at.E0, home);
      gl.uniform3fv(at.R0, homeBasis.right);
      gl.uniform3fv(at.U0, homeBasis.up);
      gl.uniform3fv(at.F0, homeBasis.forward);
      gl.uniform3fv(at.E, eye);
      gl.uniform3fv(at.R, now.right);
      gl.uniform3fv(at.U, now.up);
      gl.uniform3fv(at.F, now.forward);
      gl.uniform2fv(at.tan0, tan0);
      gl.uniform2fv(at.tan1, view.tan);
      gl.uniform2fv(at.shift, view.shift);
      gl.uniform1f(at.time, calm ? 4 : clock);
      gl.uniform1f(at.oy, scene.oy);
      return at;
    };
    const over = () => gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const layer = (it, name, fade = 1) => {
      const at = use(programs.layer);
      over();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, it.colour);
      gl.uniform1i(at.T, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, it.depth);
      gl.uniform1i(at.Z, 1);
      const [x, y, w, h] = it.rect;
      gl.uniform4f(at.rc, x / scene.width, y / scene.height, w / scene.width, h / scene.height);
      gl.uniform2f(at.zr, it.near * 0.97, it.far * 1.03);
      gl.uniform1i(at.solid, /back[345]/.test(name) ? 1 : 0);
      gl.uniform1i(at.road, name === "back4" && !calm ? 1 : 0);
      gl.uniform1f(at.fade, fade);
      gl.uniform1fv(
        at.lamp,
        LAMPS.map((lamp) => power[lamp] * it.peak[lamp]),
      );
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const rain = (drops, firstDrop, far, near, gain) => {
      if (calm) return;
      const at = use(programs.rain);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniform1f(at.first, firstDrop);
      gl.uniform1f(at.far, far);
      gl.uniform1f(at.near, near);
      gl.uniform1f(at.hair, 1.35 / height);
      gl.uniform1f(at.gain, gain);
      const f = power.flash;
      gl.uniform3fv(at.tint, [0.42 * neon, 0.22 * neon, 0.18 * neon, 0.55, 0.62, 0.62, 0.4 + f * 2, 0.44 + f * 2.3, 0.52 + f * 3]);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, drops);
    };
    const f = power.flash;
    const lit = (n, a, b, w) => [
      0.24 * n * neon + 0.16 * a + 0.2 * b + 0.8 * w + 0.008 + f * 0.3,
      0.034 * n * neon + 0.19 * a + 0.24 * b + 0.46 * w + 0.009 + f * 0.36,
      0.018 * n * neon + 0.175 * a + 0.22 * b + 0.2 * w + 0.012 + f * 0.5,
    ];
    const steam = ({ at: place, size, seed, dens }, light) => {
      const at = use(programs.steam);
      over();
      gl.uniform3fv(at.at, place);
      gl.uniform2fv(at.size, size);
      gl.uniform1f(at.seed, seed);
      gl.uniform1f(at.dens, dens);
      gl.uniform3fv(at.lit, light);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    gl.bindVertexArray(empty);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sheet.frame);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0.004, 0.005, 0.01, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    layer(room.back5, "back5");
    rain(2600, 0, -9.6, -6.6, 0.42);
    layer(room.back4, "back4");
    rain(2200, 9000, -4.1, -1.5, 0.46);
    rain(110, 20000, -1.47, -1.43, 0.5);
    layer(room.back3, "back3");
    layer(room.back2, "back2");
    for (const plume of CART_STEAM) steam(plume, lit(0.35, 1, 0.3, 1));

    const share = arriving ? Math.min(1, (clock - arriving.since) / (calm ? 0.01 : FADE_S)) : 0;
    const fade = share * share * (3 - 2 * share);
    onTable.layers.forEach((it) => layer(it, onTable.state));
    if (arriving) arriving.layers.forEach((it) => layer(it, arriving.state, fade));
    const here = new Set(BOWLS[onTable.state]);
    const coming = new Set(BOWLS[(arriving ?? onTable).state]);
    BOWL_AT.forEach(([x, y], i) => {
      const dens = (here.has(i) ? 1 - fade : 0) + (coming.has(i) ? (arriving ? fade : 1) : 0);
      if (dens > 0.01) steam({ at: [x, y, 0.8], size: [0.16, 0.4], seed: 1.3 + i * 2.9, dens: dens * 0.6 }, lit(0.7, 0.5, 1, 0));
    });
    if (arriving && share === 1) {
      drop(onTable.layers);
      onTable = { state: arriving.state, layers: arriving.layers };
      arriving = null;
    }
    bring();

    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(programs.down.made);
    let source = sheet;
    glow.forEach((it, i) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, it.frame);
      gl.viewport(0, 0, it.w, it.h);
      gl.bindTexture(gl.TEXTURE_2D, source.texture);
      gl.uniform2f(programs.down.at.px, 0.5 / it.w, 0.5 / it.h);
      gl.uniform1f(programs.down.at.first, i ? 0 : 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      source = it;
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(programs.up.made);
    gl.uniform1f(programs.up.at.k, 0.62);
    for (let i = glow.length - 1; i > 0; i--) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, glow[i - 1].frame);
      gl.viewport(0, 0, glow[i - 1].w, glow[i - 1].h);
      gl.bindTexture(gl.TEXTURE_2D, glow[i].texture);
      gl.uniform2f(programs.up.at.px, 1 / glow[i].w, 1 / glow[i].h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.useProgram(programs.film.made);
    gl.bindTexture(gl.TEXTURE_2D, sheet.texture);
    gl.uniform1i(programs.film.at.A, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, glow[0].texture);
    gl.uniform1i(programs.film.at.B, 1);
    gl.uniform1f(programs.film.at.time, calm ? 0 : clock);
    gl.uniform1f(programs.film.at.expo, scene.exposure);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // A machine that cannot keep up gets a slightly smaller picture, not a slower one.
  const took = [];
  let trial = null,
    sharpIsFine = false;
  function pace(ms) {
    took.push(ms);
    if (took.length < 90) return;
    const usual = took.sort((a, b) => a - b)[45];
    took.length = 0;
    if (trial && usual > trial.usual * 0.9) [budget, sharpIsFine] = [trial.budget, true]; // smaller did not help: the screen is just slow
    trial = null;
    if (usual > 22 && !sharpIsFine && budget > 6e5) {
      trial = { usual, budget };
      budget *= 0.7;
    }
  }

  let before = 0;
  function loop(now) {
    if (dead) return;
    const ms = before ? now - before : 16;
    before = now;
    clock += Math.min(100, ms) / 1000;
    draw(Math.min(0.1, ms / 1000));
    if (clock > 2 && ms < 400) pace(ms);
    requestAnimationFrame(loop);
  }
  canvas.addEventListener("webglcontextlost", stop, { once: true });
  draw(0.016);
  requestAnimationFrame(loop);

  return {
    stopped, // the graphics chip took the picture away, or a table did not load: go back to the stills
    show(state) {
      wanted = state;
      fetchTable(state).catch(() => {});
    },
    prepare: (states) => states.reduce((queue, state) => queue.then(() => fetchTable(state)).catch(() => {}), Promise.resolve()),
    set thunder(heard) {
      onThunder = heard;
    },
    get now() {
      return { state: onTable.state, arriving: arriving?.state ?? null, width, height, budget };
    },
  };
}
