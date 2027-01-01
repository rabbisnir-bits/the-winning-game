// The sea, sky, boat, buoys, rocks and spray of "Buoy to Buoy". Everything is made in code; nothing is downloaded.
// The rules live in route.js. This file only draws the state `s` that they produce.
const kept = {}, keep = (name, make) => kept[name] || (kept[name] = make());
const {sin, cos, sqrt, abs, min, max, PI, floor, exp, atan2, hypot, random} = Math;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const wrapA = a => atan2(sin(a), cos(a));
const LIME = 0x8FF03C;

/* ---------- noise ---------- */
const hash = (x, y, z = 0) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const fade = t => t * t * (3 - 2 * t);
function vnoise(x, y, per, seed) {            // tileable 2D value noise
  const xi = floor(x), yi = floor(y), u = fade(x - xi), v = fade(y - yi), m = a => ((a % per) + per) % per;
  const a = m(xi), b = m(xi + 1), c = m(yi), d = m(yi + 1);
  return mix(mix(hash(a, c, seed), hash(b, c, seed), u), mix(hash(a, d, seed), hash(b, d, seed), u), v);
}
const fbm2 = (u, v, per, oct, seed) => { let s = 0, a = .5, n = 0; for (let i = 0; i < oct; i++) { s += a * vnoise(u * per, v * per, per, seed + i); n += a; a *= .52; per *= 2; } return s / n; };
function noise3(x, y, z) {
  const X = floor(x), Y = floor(y), Z = floor(z), u = fade(x - X), v = fade(y - Y), w = fade(z - Z);
  const h = (i, j, k) => hash(X + i + (Z + k) * 57, Y + j, 9);
  return mix(mix(mix(h(0,0,0), h(1,0,0), u), mix(h(0,1,0), h(1,1,0), u), v), mix(mix(h(0,0,1), h(1,0,1), u), mix(h(0,1,1), h(1,1,1), u), v), w);
}
const fbm3 = (x, y, z, o) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise3(x, y, z); a *= .5; x = x * 2.03 + 7; y = y * 2.03 + 3; z = z * 2.03 + 5; } return s; };

function worley(u, v, per, seed) {            // distance to the nearest cell wall
  const x = u * per, y = v * per, X = floor(x), Y = floor(y); let a = 9, b = 9;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
    const cx = ((X + i) % per + per) % per, cy = ((Y + j) % per + per) % per;
    const d = hypot(X + i + hash(cx, cy, seed) - x, Y + j + hash(cx, cy, seed + 50) - y);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return b - a;
}

function createWorld(renderer, scene, camera, reduced) {
let envRT;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const FOGD = .0056, FOGC = new THREE.Color(.150, .174, .180);
scene.fog = new THREE.FogExp2(FOGC, FOGD);
const SUN = V3(-.62, .5, -.6).normalize(), LIME = 0x8FF03C;

/* R height, GB slope, A foam lace: drives the water, foam, sky and rocks */
const NS = 512, noiseTex = keep('noise', () => {
  const h = new Float32Array(NS * NS), d = new Uint8Array(NS * NS * 4);
  for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) h[y * NS + x] = fbm2(x / NS, y / NS, 8, 6, 3);
  for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) {
    const i = y * NS + x, g = (a, b) => h[((b + NS) % NS) * NS + (a + NS) % NS];
    const wu = x / NS + (h[i] - .5) * .09, wv = y / NS + (g(x + 90, y + 200) - .5) * .09;
    const lace = 1 - smooth(0, .34, worley(wu, wv, 14, 1)), fine = 1 - smooth(0, .4, worley(wu, wv, 41, 2));
    d[i * 4] = clamp((h[i] - .2) / .6, 0, 1) * 255;
    d[i * 4 + 1] = clamp(.5 + (g(x + 1, y) - g(x - 1, y)) * 5, 0, 1) * 255;
    d[i * 4 + 2] = clamp(.5 + (g(x, y + 1) - g(x, y - 1)) * 5, 0, 1) * 255;
    d[i * 4 + 3] = clamp(lace * .42 + fine * .24 + (g(x * 2, y * 2) - .3) * 1.05, 0, 1) * 255;
  }
  const t = new THREE.DataTexture(d, NS, NS);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t;
});

/* colour + normal + roughness maps from one per-pixel function */
function surface(n, fn, bump) {
  const c = new Uint8Array(n * n * 4), nm = new Uint8Array(n * n * 4), ro = new Uint8Array(n * n * 4), h = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, o = fn(x / n, y / n); h[i] = o[3];
    for (let k = 0; k < 3; k++) { c[i * 4 + k] = clamp(o[k], 0, 1) * 255; ro[i * 4 + k] = clamp(o[4], 0, 1) * 255; }
    c[i * 4 + 3] = ro[i * 4 + 3] = 255;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const g = (a, b) => h[((b + n) % n) * n + (a + n) % n], dx = (g(x - 1, y) - g(x + 1, y)) * bump, dy = (g(x, y - 1) - g(x, y + 1)) * bump, l = 1 / hypot(dx, dy, 1), i = (y * n + x) * 4;
    nm[i] = (dx * l * .5 + .5) * 255; nm[i + 1] = (dy * l * .5 + .5) * 255; nm[i + 2] = (l * .5 + .5) * 255; nm[i + 3] = 255;
  }
  const T = (d, srgb) => { const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return {map: T(c, true), normalMap: T(nm), roughnessMap: T(ro)};
}
const woodTex = keep('woodTex', () => surface(512, (u, v) => {
  const warp = fbm2(u, v, 4, 3, 21), ring = .5 + .5 * sin((v * 9 + warp * 3.2) * PI * 2);
  const grain = vnoise(u * 8, v * 128, 128, 5) * .5 + vnoise(u * 16, v * 256, 256, 6) * .5;
  const crack = smooth(.8, .93, vnoise(u * 5, v * 64, 320, 8)) * smooth(.45, .7, vnoise(u * 8, v * 8, 8, 12));
  const stain = fbm2(u, v, 5, 4, 33), t = ring * .3 + grain * .5 + stain * .35 - crack * .6;
  return [mix(.18, .55, t), mix(.115, .385, t), mix(.065, .245, t), grain * .5 + ring * .25 - crack * 1.4, .36 + stain * .5 - ring * .08];
}, 2.4));
const clothTex = keep('clothTex', () => surface(256, (u, v) => {
  const f = fbm2(u, v, 4, 5, 41), g = vnoise(u * 128, v * 128, 128, 43);
  return [.82 + f * .3, .82 + f * .3, .82 + f * .3, f * 5 + g * .15, .24 + f * .34];
}, 1.1));
const metalTex = keep('metalTex', () => surface(256, (u, v) => {
  const f = fbm2(u, v, 6, 5, 61), rust = smooth(.56, .7, f), s = vnoise(u * 128, v * 128, 128, 63);
  return [mix(.82, .36, rust) + s * .08, mix(.84, .2, rust) + s * .08, mix(.84, .11, rust) + s * .06, f * 1.2 + rust * .7 + s * .12, .34 + rust * .5];
}, 2));

/* ---------- waves: the same sum on the CPU and the GPU ---------- */
const WAVES = [[64, 1.42, .28], [43, .98, -.22], [28, .62, .62], [18, .37, -.55], [11.5, .22, .12], [7.4, .13, -.95], [4.7, .075, .8]]
  .map(([l, a, ang]) => { const k = 2 * PI / l; return new THREE.Vector4(sin(ang), cos(ang), k, a); });
const HZ = .86;                                // horizontal bunching: gives sharp crests
let T = 40.4;
const wd = {x: 0, y: 0, z: 0};
function disp(x, z) {
  wd.x = wd.y = wd.z = 0;
  for (const w of WAVES) { const p = w.z * (w.x * x + w.y * z) - sqrt(9.8 * w.z) * T, c = cos(p) * w.w * HZ; wd.x += w.x * c; wd.z += w.y * c; wd.y += sin(p) * w.w; }
  return wd;
}
const rest = {x: 0, z: 0};
function heightAt(x, z) {                      // also leaves the undisplaced point in `rest`
  let a = x, b = z;
  for (let i = 0; i < 4; i++) { disp(a, b); a = x - wd.x; b = z - wd.z; }
  rest.x = a; rest.z = b; return disp(a, b).y;
}

/* ---------- shared GLSL ---------- */
const U = {uT: {value: T}, uN: {value: noiseTex}, uW: {value: WAVES}, uSun: {value: SUN}, uFlash: {value: 0}, uFlashDir: {value: V3(0, .2, -1)}};
const SKY = /* glsl */`
uniform float uT, uFlash; uniform sampler2D uN; uniform vec3 uSun, uFlashDir;
vec3 sky(vec3 d, float bias){
  float y = max(d.y, 0.);
  vec3 col = mix(vec3(.170,.198,.205), vec3(.055,.066,.074), smoothstep(0., .5, y));
  vec2 q = d.xz / (y + .16);
  vec2 w = vec2(.004, .011) * uT;
  float a = texture2D(uN, q*.045 + w*.35, bias).r;
  float b = texture2D(uN, q*.13 + w*.8 + a*.12, bias).r;
  float c = texture2D(uN, q*.37 + w*1.5 + b*.06, bias).r;
  float billow=texture2D(uN,q*.74+w*1.8+c*.12,bias).r;
  float m = a*.47 + b*.28 + c*.17 + billow*.08;
  col*=mix(.63,1.02,smoothstep(.3,.65,b*.55+c*.45));
  float lit = texture2D(uN, q*.045 + w*.35 + uSun.xz*.022, bias).r*.58 + b*.29 + c*.13;
  float sd = max(dot(d, normalize(vec3(uSun.x, .3, uSun.z))), 0.);
  float up = smoothstep(.015, .22, y);
  col *= mix(1., mix(.33, 1.85, smoothstep(.34, .67, m)), up);
  col += up * clamp((m - lit)*2.2, -.12, .3) * vec3(.36,.35,.32);
  col += pow(sd, 6.) * smoothstep(.42,.75,m) * vec3(.30,.20,.11) * up;
  col += pow(sd, 3.) * vec3(.05,.045,.034);
  float f = max(dot(d, uFlashDir), 0.);
  col += uFlash * (pow(f, 5.)*1.3 + .12) * vec3(.72,.82,1.) * (.4 + m);
  return col;
}`;
const WAVEFN = /* glsl */`
#define NW 7
uniform vec4 uW[NW];
void waves(vec2 p, float dist, float cut, out vec3 D, out vec3 N, out float J){
  D = vec3(0.); vec3 n = vec3(0.,1.,0.); float xx=1., zz=1., xz=0.;
  for(int i=0;i<NW;i++){
    vec4 w=uW[i]; float f = 1. - smoothstep(.55, 1., dist*w.z/(cut*6.2832));
    float ph = w.z*dot(w.xy,p) - sqrt(9.8*w.z)*uT, s = sin(ph), c = cos(ph), A = w.w*f, H = A*${HZ};
    D += vec3(w.x*H*c, A*s, w.y*H*c);
    n -= vec3(w.x*w.z*A*c, H*w.z*s, w.y*w.z*A*c);
    xx -= H*w.z*w.x*w.x*s; zz -= H*w.z*w.y*w.y*s; xz -= H*w.z*w.x*w.y*s;
  }
  N = n; J = xx*zz - xz*xz;
}`;

/* ---------- sky ---------- */
const skyMat = new THREE.ShaderMaterial({uniforms: U, side: THREE.BackSide, depthWrite: false,
  vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position = p.xyww; }`,
  fragmentShader: `varying vec3 vD; ${SKY} void main(){ gl_FragColor = vec4(sky(normalize(vD), 0.),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`});
const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(5, 32, 20), skyMat);
skyMesh.frustumCulled = false; skyMesh.renderOrder = -1;
{
  const s = new THREE.Scene(); s.add(skyMesh);
  const g = new THREE.Mesh(new THREE.CircleGeometry(4.5, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(.045, .085, .085)})); g.position.y = -.6; s.add(g);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = (envRT = pm.fromScene(s, .02)).texture; pm.dispose(); scene.environmentIntensity = 1.35;
}
scene.add(skyMesh);
const sun = new THREE.DirectionalLight(0xfff0dc, 1.7);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
Object.assign(sun.shadow.camera, {left: -4.2, right: 4.2, top: 4.2, bottom: -4.2, near: 1, far: 30});
scene.add(sun, sun.target);

/* ---------- foam memory: crests, wake and surf leave foam that fades ---------- */
const FS = 512, FW = 150;
const mkRT = () => new THREE.WebGLRenderTarget(FS, FS, {type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter});
let fA = mkRT(), fB = mkRT();
const NR = 10, foamU = {uT: U.uT, uW: U.uW, uN: U.uN, prev: {value: null}, cen: {value: new THREE.Vector2()}, pcen: {value: new THREE.Vector2()}, boat: {value: new THREE.Vector4()}, spd: {value: 0}, dt: {value: 0}, rocks: {value: Array.from({length: NR}, () => new THREE.Vector4(1e6, 1e6, 1, 0))}};
const foamCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), foamScene = new THREE.Scene();
foamScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: foamU, depthTest: false, depthWrite: false,
  vertexShader: `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `varying vec2 v; uniform float uT, spd, dt; uniform sampler2D prev, uN; uniform vec2 cen, pcen; uniform vec4 boat, rocks[${NR}]; ${WAVEFN}
  void main(){
    vec2 p = cen + (v-.5)*${FW}., q = (p-pcen)/${FW}.+.5; float e = 1.2/${FS}., f = 0.;
    if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){
      f = texture2D(prev,q).r;
      float s = texture2D(prev,q+vec2(e,0.)).r+texture2D(prev,q-vec2(e,0.)).r+texture2D(prev,q+vec2(0.,e)).r+texture2D(prev,q-vec2(0.,e)).r;
      f = mix(f, s*.25, min(1., dt*2.2));
    }
    f *= exp(-dt*mix(.62,.24,smoothstep(.2,.9,f)));
    vec3 D,N; float J; waves(p, 0., 9., D, N, J);
    float n = texture2D(uN, p*.021 + uT*.004).r;
    f = max(f, smoothstep(.62,.3, J + (n-.5)*.5)*.84);
    vec2 r = p-boat.xy; float l = dot(r,boat.zw), s = dot(r,vec2(-boat.w,boat.z)), as = abs(s), k = clamp(spd/7.,0.,1.3);
    float st = smoothstep(1.05,.35,as)*smoothstep(-4.6,-3.,l)*smoothstep(-1.9,-2.7,l);
    float hb = .98*sqrt(max(0.,1.-pow(max(l,0.)/2.9,2.)));
    float bw = smoothstep(.55,.1,abs(as-hb-.3))*smoothstep(-2.4,.6,l)*smoothstep(3.3,2.3,l);
    f += dt*k*(st*7.6 + bw*6.8);
    for(int i=0;i<${NR};i++){ float d = length(p+D.xz-rocks[i].xy)-rocks[i].z; f = max(f, 1.12*smoothstep(3.8,-.2,d+(n-.5)*4.)*(.75+.25*sin(uT*1.3+rocks[i].x))); }
    gl_FragColor = vec4(min(f,1.25),0.,0.,1.);
  }`})));

/* ---------- ocean ---------- */
const lights = [0, 1, 2].map(() => ({p: V3(0, -99, 0), c: new THREE.Color(0, 0, 0)}));
const seaU = {...U, thrust: foamU.spd, foam: {value: null}, cen: foamU.cen, uInv: {value: new THREE.Matrix4()}, uLP: {value: lights.map(l => l.p)}, uLC: {value: lights.map(l => l.c)}, uO: {value: new THREE.Vector3()}, uPx: {value: 1}};
const sea = (() => {
  const R = 270, S = 170, a = [], idx = [];
  for (let i = 0; i <= R; i++) { const r = .8 * (Math.pow(1.0295, i) - .55); for (let j = 0; j <= S; j++) { const t = (j / S - .5) * 2.75; a.push(sin(t) * r, 0, -cos(t) * r); } }
  for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const p = i * (S + 1) + j, q = p + S + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({uniforms: seaU, side: THREE.DoubleSide,
    vertexShader: `uniform float thrust; uniform mat4 uInv; uniform vec3 uO; uniform float uT; varying vec2 vP; varying vec3 vW; ${WAVEFN}
    void main(){ float c=cos(uO.z), s=sin(uO.z); vec2 q=position.xz; vec2 p=vec2(c*q.x+s*q.y,-s*q.x+c*q.y)+uO.xy;
      vec3 D,N; float J; waves(p,length(p-cameraPosition.xz),17.,D,N,J); vP=p; vW=vec3(p.x,0.,p.y)+D;
      // The displaced water climbs the transom, then falls away behind the motor.
      vec3 local=(uInv*vec4(vW,1.)).xyz;
      float stern=length(vec2(local.x*1.35,local.z-2.66));
      vW.y+=smoothstep(2.1,.45,stern)*clamp(.135+.12*smoothstep(0.,7.,thrust)+.046*sin(11.*uT+local.x*7.)-local.y,-.25,.95);
      gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: `varying vec2 vP; varying vec3 vW; uniform float thrust; uniform sampler2D foam; uniform vec2 cen; uniform mat4 uInv; uniform vec3 uLP[3], uLC[3]; ${SKY} ${WAVEFN}
    float hbeam(float z){ float t=(2.5-z)/5.2; return t<0.||t>1.?0.: .95*(t<.45? mix(.8,1.,sin(t/.45*1.5708)) : pow(max(cos((t-.45)/.55*1.5708),0.),.75)); }
    void main(){
      vec3 bl=(uInv*vec4(vW,1.)).xyz;
      float hw=hbeam(bl.z+.12)-.035;
      if(abs(bl.x)<hw && bl.y<1.1){ // no sea inside the hull, only below its planks
        float t=(2.5-bl.z)/5.2, a=asin(pow(abs(bl.x)/hw,1.515)), kl=-.44+.62*pow(max(0.,(t-.7)/.3),2.4), sh=.47+.46*pow(abs(t-.28)/.72,2.1);
        if(bl.y>mix(kl,sh,pow(max(1.-cos(a),0.),.92))-.02) discard; }
      vec3 V=cameraPosition-vW; float dist=length(V); V/=dist;
      vec3 D,N; float J; waves(vP,dist,46.,D,N,J);
      // foam
      vec2 fu=(vP-cen)/${FW}.+.5; float edge=smoothstep(.5,.42,max(abs(fu.x-.5),abs(fu.y-.5)));
      float fm=texture2D(foam,fu).r*edge;
      float nz=texture2D(uN,vP*.021+uT*.004).r;
      float inst=smoothstep(.62,.3,J+(nz-.5)*.5)*.84; fm=mix(max(inst,fm*edge),fm,edge*.8);
      vec2 wd=vec2(.03,.1)*uT;
      vec2 flow=vP+wd*.48+texture2D(uN,vP*.045-wd*.13).gb*.55;
      vec4 l1=texture2D(uN,flow*.115), l2=texture2D(uN,flow*.31+.3), l3=texture2D(uN,flow*.92+wd);
      float lace=l1.a*.45+l2.a*.36+l3.a*.19;
      float streak=texture2D(uN,vec2(vP.x*.19+nz*.12,vP.y*.017)).a*.6+l2.a*.4;
      fm+=smoothstep(.52,.8,streak)*.13*smoothstep(.25,.7,nz);
      // The motor churns a narrowing central plume between two shearing bow waves.
      float speed=smoothstep(0.,6.,thrust), ax=abs(bl.x), churn=(l1.r-.5)*.84+(l2.a-.5)*.58;
      float wash=smoothstep(2.37,2.8,bl.z)*smoothstep(10.,4.,bl.z)*smoothstep(1.28,.04,ax-.24*(bl.z-3.)+churn);
      float run=clamp(bl.z+1.9,0.,7.);
      float shoulder=smoothstep(-2.5,-.45,bl.z)*smoothstep(7.,1.,bl.z)*smoothstep(.35+run*.24,0.,abs(ax-.69-.29*run+churn));
      float rim=smoothstep(.48,.01,abs(ax-hw-.06)+churn*.33)*smoothstep(-2.3,-.9,bl.z)*smoothstep(3.,2.38,bl.z);
      fm=max(fm,(wash*1.4+shoulder*1.12)*speed+rim*(.4+.6*speed));
      fm=max(fm,smoothstep(.78,.32,J+(nz-.54)*.48+churn*.22)*.89);
      for(int j=1;j<3;j++){
        float radius=length(vW.xz-uLP[j].xz);
        fm+=smoothstep(1.1,.08,abs(radius-1.25)+churn*.6)*.92*step(.001,uLC[j].g);
      }
      fm*=.89+.27*l3.r; float th=1.-fm*.98, cover=smoothstep(th*.86,th*.86+.3,lace)*smoothstep(.02,.16,fm);
      cover=max(cover, smoothstep(.95,1.25,fm)*.8);
      // ripples
      vec2 r=(texture2D(uN,vP*.052+wd*.07).gb-.5)*1.1+(texture2D(uN,vP*.17+wd*.2).gb-.5)*.95+(texture2D(uN,vP.yx*.47-wd*.3).gb-.5)*.62+(texture2D(uN,vP*1.35+wd*.9).gb-.5)*.36*smoothstep(40.,8.,dist);
      float e=.35; vec2 fg=vec2(texture2D(foam,fu+vec2(e/${FW}.,0.)).r-texture2D(foam,fu-vec2(e/${FW}.,0.)).r, texture2D(foam,fu+vec2(0.,e/${FW}.)).r-texture2D(foam,fu-vec2(0.,e/${FW}.)).r)*edge;
      vec3 n=normalize(normalize(N)-vec3(r.x,0.,r.y)*mix(1.,.55,cover)-vec3(fg.x,0.,fg.y)*.42);
      if(dot(n,V)<.02) n=normalize(n+V*(.04-dot(n,V)));
      float nv=max(dot(n,V),0.), F=.02+.98*pow(1.-nv,5.); F*=mix(1.,.62,smoothstep(20.,260.,dist));
      vec3 R=reflect(-V,n); R.y=abs(R.y)*.96+.03; R=normalize(R);
      vec3 refl=sky(R,2.)*.95;
      // body colour, light glowing through thin crests
      float crest=smoothstep(-.6,2.7,vW.y), back=pow(max(dot(-V,normalize(vec3(uSun.x,.12,uSun.z))),0.),2.);
      float face=clamp(1.-normalize(N).y,0.,.5)*2.;
      vec3 body=mix(vec3(.013,.034,.039),vec3(.032,.075,.076),crest)+vec3(.026,.088,.078)*crest*(.28+.95*back)*(.3+face*1.6);
      body+=vec3(.045,.095,.09)*smoothstep(.12,.9,fm)*(1.-cover)*.8;
      vec3 col=mix(body*(1.+uFlash*1.6),refl,F);
      vec3 H=normalize(V+uSun); col+=pow(max(dot(n,H),0.),140.)*1.1*vec3(1.,.93,.82);
      for(int i=0;i<3;i++){ vec3 L=uLP[i]-vW; float d2=dot(L,L); L/=sqrt(d2); vec3 h=normalize(L+V);
        col+=uLC[i]*(pow(max(dot(n,h),0.),55.)*2.6/(1.+d2*.065)+max(dot(n,L),0.)*(.03+cover*.1)/(1.+d2*.05))*(i==0?smoothstep(.6,-2.4,bl.z):1.); }
      float dif=.5+.5*max(dot(n,uSun),0.)+n.y*.12;
      vec3 fc=vec3(.48,.54,.55)*dif*(.38+.95*lace)*(1.+uFlash*1.2);
      for(int i=0;i<3;i++){ vec3 L=uLP[i]-vW; fc+=uLC[i]*.09/(1.+dot(L,L)*.06)*(i==0?smoothstep(.6,-2.4,bl.z):1.); }
      col=mix(col,fc,cover*.94);
      // dark contact under the hull
      col*=1.-.36*exp(-3.2*max(0.,length(vec2(bl.x/1.15,bl.z/2.95))-.82)*2.)*step(-3.,bl.y);
      // Wind breaks the low haze into streaks across the troughs.
      float mist=smoothstep(7.,54.,dist)*smoothstep(2.9,-1.4,vW.y)*smoothstep(.17,.78,nz+.18*l1.r);
      col=mix(col,vec3(.26,.30,.32),mist*.19);
      vec3 vd=-V; vd.y=max(vd.y,0.)+.012;
      float fog=1.-exp(-pow(dist*${FOGD},2.)); col=mix(col,sky(normalize(vd),3.)*.97,fog);
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; scene.add(o); return o;
})();

/* ---------- modelling helpers ---------- */
const tint = (g, r, gg = r, b = r) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = r; c[i * 3 + 1] = gg; c[i * 3 + 2] = b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
const norm = g => { g = g.index ? g.toNonIndexed() : g; if (!g.attributes.color) tint(g, 1); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); for (const k in g.attributes) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g; };
const join = (list, mat) => { const m = new THREE.Mesh(mergeGeometries(list.map(norm)), mat); m.castShadow = m.receiveShadow = true; return m; };
function plank(w, h, l, x, y, z, o = {}) {      // long axis z unless turned; grain runs along it
  const g = new THREE.BoxGeometry(w, h, l, 1, 1, 6), p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal, s = random() * 9;
  for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i); u.setXY(i, Z * .55 + s, (abs(n.getX(i)) > .5 ? Y : X) * .9 + s); }
  if (o.rx) g.rotateX(o.rx); if (o.ry) g.rotateY(o.ry); if (o.rz) g.rotateZ(o.rz);
  g.translate(x, y, z); const t = (o.t || 1) * (.86 + random() * .28); return tint(g, t, t, t);
}
function rod(a, b, r, r2 = r, seg = 10) {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r2, r, d.length(), seg, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.clone().normalize())); return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}
const tube = (pts, r, n = 24, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), n, r, 7, closed);
/* surface nets: turns a distance function into a smooth mesh, for cloth and castings */
function sculpt(f, lo, hi, s, color) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / s) + 1), [a, b, c] = n, F = new Float32Array(a * b * c), id = (i, j, k) => i + a * (j + b * k);
  for (let k = 0; k < c; k++) for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) F[id(i, j, k)] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const cell = new Int32Array(a * b * c).fill(-1), P = [], N = [], C = [], uv = [], I = [];
  for (let k = 0; k < c - 1; k++) for (let j = 0; j < b - 1; j++) for (let i = 0; i < a - 1; i++) {
    let x = 0, y = 0, z = 0, m = 0;
    const E = (i0, j0, k0, i1, j1, k1) => { const p = F[id(i + i0, j + j0, k + k0)], q = F[id(i + i1, j + j1, k + k1)]; if ((p < 0) !== (q < 0)) { const t = p / (p - q); x += mix(i0, i1, t); y += mix(j0, j1, t); z += mix(k0, k1, t); m++; } };
    for (const u of [0, 1]) for (const v of [0, 1]) { E(0, u, v, 1, u, v); E(u, 0, v, u, 1, v); E(u, v, 0, u, v, 1); }
    if (!m) continue;
    x = lo[0] + (i + x / m) * s; y = lo[1] + (j + y / m) * s; z = lo[2] + (k + z / m) * s;
    cell[id(i, j, k)] = P.length / 3; P.push(x, y, z); const e = s * .6;
    let nx = f(x + e, y, z) - f(x - e, y, z), ny = f(x, y + e, z) - f(x, y - e, z), nz = f(x, y, z + e) - f(x, y, z - e), l = hypot(nx, ny, nz) || 1;
    N.push(nx / l, ny / l, nz / l); uv.push((x + z) * 1.6, y * 1.6); C.push(...color(x, y, z));
  }
  const quad = (p, q, r, t, flip) => { if (min(p, q, r, t) < 0) return; flip ? I.push(p, r, q, p, t, r) : I.push(p, q, r, p, r, t); };
  for (let k = 1; k < c - 1; k++) for (let j = 1; j < b - 1; j++) for (let i = 1; i < a - 1; i++) {
    const o = F[id(i, j, k)] < 0;
    if (o !== F[id(i + 1, j, k)] < 0) quad(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)], !o);
    if (o !== F[id(i, j + 1, k)] < 0) quad(cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)], !o);
    if (o !== F[id(i, j, k + 1)] < 0) quad(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)], !o);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
const cap = (x, y, z, a, b, r1, r2) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1); return hypot(px - bx * t, py - by * t, pz - bz * t) - mix(r1, r2, t); };
const ell = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2]; return (hypot(a, b, d) - 1) * min(...r); };
const rbox = (x, y, z, c, h, r) => { const a = abs(x - c[0]) - h[0] + r, b = abs(y - c[1]) - h[1] + r, d = abs(z - c[2]) - h[2] + r; return hypot(max(a, 0), max(b, 0), max(d, 0)) + min(max(a, b, d), 0) - r; };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };

/* ---------- materials ---------- */
const std = o => new THREE.MeshStandardMaterial({vertexColors: true, ...o});
const WOOD = std({...woodTex, normalScale: new THREE.Vector2(.9, .9), side: THREE.DoubleSide, roughness: .95});
const CLOTH = new THREE.MeshPhysicalMaterial({vertexColors: true, ...clothTex, normalScale: new THREE.Vector2(.72, .72), roughness: .86, clearcoat: .32, clearcoatRoughness: .5});
const METAL = std({...metalTex, metalness: .35, roughness: 1});
const PAINT = new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: .38, metalness: .1, clearcoat: .6, clearcoatRoughness: .25});
const ROPE = std({roughness: .95, map: clothTex.map, normalMap: clothTex.normalMap});
const glowTex = (() => { const n = 128, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = hypot(x - 63.5, y - 63.5) / 64, v = max(0, exp(-r * r * 14) * .55 + exp(-r * 4.6) * .5 - .012) * smooth(1, .7, r), i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = min(1, v) * 255; } const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
const glow = (c, s, o) => { const p = new THREE.Sprite(new THREE.SpriteMaterial({map: glowTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: o, fog: false})); p.scale.setScalar(s); return p; };

/* ---------- boat (bow points to -z) ---------- */
const hb = t => .95 * (t < .45 ? mix(.8, 1, sin(t / .45 * PI / 2)) : Math.pow(max(cos((t - .45) / .55 * PI / 2), 0), .75));
const sheer = t => .47 + .46 * Math.pow(abs(t - .28) / .72, 2.1), keel = t => -.44 + .62 * Math.pow(max(0, (t - .7) / .3), 2.4);
function hull(t, v, off) {
  const a = v * PI / 2, b = hb(t), k = keel(t), x = b * Math.pow(sin(a), .66) + off * sin(a) * min(1, b * 6), y = mix(k, sheer(t), Math.pow(1 - cos(a), .92)) - off * cos(a);
  return [x, y, 2.5 - t * 5.2 - .3 * v * smooth(.72, 1, t) + .1 * v * (1 - smooth(0, .12, t))];
}
const boat = new THREE.Group(), motor = new THREE.Group(); scene.add(boat); boat.rotation.order = 'YXZ';
{
  const wood = [], NP = 8, NT = 44;
  for (const side of [-1, 1]) for (let i = 0; i < NP; i++) {
    const v0 = i / NP, v1 = min(1, (i + 1.16) / NP), P = [], uv = [], C = [], I = [], sh = .72 + random() * .4, su = random() * 7, sv = random();
    for (let j = 0; j <= NT; j++) {
      const t = Math.pow(j / NT, .86), wet = 1;
      const pts = [hull(t, v0, .036), hull(t, (v0 + v1) / 2, .024), hull(t, v1, .012), hull(t, v0, .036), hull(t, v0, .008), hull(t, v0, .008), hull(t, (v0 + v1) / 2, -.002), hull(t, v1, -.012)];
      pts.forEach((p, k) => { P.push(p[0] * side, p[1], p[2]); uv.push(t * 2.7 + su, sv + [0, .07, .14, 0, .03, 0, .07, .14][k]); const d = k > 4 ? .8 : 1, dk = sh * d * wet * (k === 3 || k === 4 ? .35 : k === 0 || k === 5 ? .8 : 1); C.push(dk, dk * .98, dk * .95); });
      if (j < NT) for (const k of [0, 1, 3, 5, 6]) { const a = j * 8 + k, b = a + 8; side > 0 ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); wood.push(g);
  }
  const dark = (g, c = .5) => tint(g, c, c * .97, c * .93);
  for (const s of [-1, 1]) {                    // gunwales, inwales, ribs
    const g = [], h = []; for (let j = 0; j <= 26; j++) { const p = hull(j / 26, 1, .02), q = hull(j / 26, .93, -.05); g.push(V3(p[0] * s, p[1] + .012, p[2])); h.push(V3(q[0] * s, q[1], q[2])); }
    wood.push(dark(tube(g, .042, 60), 1.05), dark(tube(h, .022, 50), .7));
    for (let r = 0; r < 13; r++) { const t = .06 + r * .068, q = []; for (let j = 0; j <= 9; j++) { const p = hull(t, .06 + j / 9 * .92, -.03); q.push(V3(p[0] * s, p[1], p[2])); } wood.push(dark(tube(q, .021, 16), .52)); }
  }
  { // transom
    const s = new THREE.Shape(), q = []; for (let j = 0; j <= 16; j++) q.push(hull(0, j / 16, .01));
    s.moveTo(0, q[0][1]); q.forEach(p => s.lineTo(p[0], p[1])); s.lineTo(.28, q[16][1] + .02); s.lineTo(.24, q[16][1] - .07); s.lineTo(-.24, q[16][1] - .07); s.lineTo(-.28, q[16][1] + .02); q.reverse().forEach(p => s.lineTo(-p[0], p[1]));
    const g = new THREE.ExtrudeGeometry(s, {depth: .055, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 1}); g.rotateX(-.09); g.translate(0, .02, 2.5);
    const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * .6, u.getY(i) * .8); wood.push(dark(g, .8));
  }
  const kp = []; for (let j = 0; j <= 20; j++) { const p = hull(j / 20, 0, 0); kp.push(V3(0, p[1] - .02, p[2])); }
  for (let j = 1; j <= 6; j++) { const p = hull(1, j / 6, 0); kp.push(V3(0, p[1] + (j === 6 ? .1 : 0), p[2] - .015)); }
  wood.push(dark(tube(kp, .044, 70), .55));
  for (let i = -3; i <= 3; i++) wood.push(plank(.155, .025, 3.7 - abs(i) * .28, i * .165, -.2 + abs(i) * .012, .55 + abs(i) * .02, {t: .62}));
  for (const [z, y, w] of [[1.62, .19, .3], [.35, .22, .25], [-.85, .27, .23]]) { const t = (2.5 - z) / 5.2, L = hb(t) * 1.86; wood.push(plank(w * .49, .036, L, 0, y, 0, {ry: PI / 2}).translate(0, 0, z - w * .25), plank(w * .49, .036, L, 0, y, 0, {ry: PI / 2}).translate(0, 0, z + w * .26)); for (const s of [-1, 1]) wood.push(plank(.04, .3, .05, s * (L / 2 - .12), y - .14, z, {t: .6, rz: s * .35})); }
  { // breasthook at the bow
    const s = new THREE.Shape(); s.moveTo(0, .1); s.lineTo(.34, -.44); s.quadraticCurveTo(0, -.24, -.34, -.44); const g = new THREE.ExtrudeGeometry(s, {depth: .04, bevelEnabled: false}); g.rotateX(-PI / 2 + .09); g.translate(0, .85, -2.78); wood.push(dark(g, .95)); }
  for (const [x, r] of [[.52, .03], [.67, -.02]]) { // oars
    const a = V3(x, .33, 1.0), b = V3(x - .1 + r, .37, -1.35); wood.push(tint(rod(a, b, .021, .024), .95), plank(.13, .016, .58, x - .115 + r, .378, -1.58, {t: 1.05, ry: .045})); }
  // Contact occlusion from the pilot, seats and both inwales.
  const timbers=join(wood, WOOD), wc=timbers.geometry.attributes.color, wp=timbers.geometry.attributes.position;
  for(let i=0;i<wp.count;i++){
    const x=wp.getX(i),y=wp.getY(i),z=wp.getZ(i);
    const shade=1-.67*exp(-x*x*7-(z-1.5)**2*4)*smooth(.48,.19,y)
      -.22*smooth(.26,-.18,y)*(.5+.5*cos((z-.36)*5.1));
    wc.setXYZ(i,wc.getX(i)*shade,wc.getY(i)*shade,wc.getZ(i)*shade);
  }
  boat.add(timbers);

  const met = [], M = (g, c, e = c, f = c) => met.push(tint(g, c, e, f));
  for (const s of [-1, 1]) for (const z of [.0, -1.15]) { const t = (2.5 - z) / 5.2, x = s * (hb(t) + .02), y = sheer(t); M(new THREE.TorusGeometry(.045, .01, 6, 14, PI * 1.5).rotateY(PI / 2).rotateX(PI * .75).translate(x, y + .1, z), .5); M(rod(V3(x, y, z), V3(x, y + .06, z), .012), .5); }
  // bucket
  M(new THREE.CylinderGeometry(.15, .115, .23, 22, 1, true).translate(.2, -.06, -.3), .62, .66, .68); M(new THREE.CylinderGeometry(.118, .118, .01, 22).translate(.2, -.16, -.3), .3); M(new THREE.TorusGeometry(.15, .009, 6, 26).rotateX(PI / 2).translate(.2, .055, -.3), .7);
  M(tube([V3(.05, .05, -.3), V3(.1, -.01, -.44), V3(.2, -.02, -.47), V3(.31, -.01, -.43), V3(.35, .05, -.3)], .005, 16), .5);
  // lantern
  const lz = -2.62, ly = 1.0; M(rod(V3(0, .82, lz), V3(0, ly + .23, lz), .02, .016), .42); M(new THREE.CylinderGeometry(.075, .085, .05, 16).translate(0, ly + .25, lz), .4); M(new THREE.CylinderGeometry(.018, .085, .07, 16).translate(0, ly + .485, lz), .4); M(new THREE.CylinderGeometry(.09, .09, .012, 16).translate(0, ly + .445, lz), .45);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .78; M(rod(V3(cos(a) * .072, ly + .27, lz + sin(a) * .072), V3(cos(a) * .072, ly + .445, lz + sin(a) * .072), .006), .4); } M(new THREE.TorusGeometry(.05, .006, 6, 16).translate(0, ly + .55, lz), .5);
  const mm = join(met, METAL); mm.material.side = THREE.DoubleSide; boat.add(mm);
  const flame = new THREE.Mesh(new THREE.CylinderGeometry(.052, .058, .165, 14), new THREE.MeshBasicMaterial({color: new THREE.Color(5, 2.7, .9), fog: false})); flame.position.set(0, ly + .357, lz); boat.add(flame);
  boat.lamp = new THREE.PointLight(0xffa648, 5, 9, 1.7); boat.lamp.position.set(0, ly + .42, lz + .16); boat.glow = glow(0xffa64a, 1.5, .5); boat.glow.position.copy(flame.position); boat.add(boat.lamp, boat.glow);

  // rope coil, painter and net
  const rp = [], coil = []; for (let i = 0; i < 150; i++) { const a = i * .33, r = .13 + (i % 38) / 38 * .11 + sin(i * 1.7) * .006; coil.push(V3(cos(a) * r - .2, -.15 + i / 150 * .1 + sin(i * 2.3) * .006, sin(a) * r - 1.45)); } rp.push(tint(tube(coil, .0135, 420), .56, .47, .33));
  rp.push(tint(tube([V3(-.02, .8, -2.5), V3(.03, .5, -2.3), V3(-.06, .12, -2.0), V3(-.14, -.05, -1.7), V3(-.1, -.06, -1.55)], .0135, 40), .56, .47, .33));
  for (let k = 0; k < 9; k++) { const q = [], w = []; for (let i = 0; i <= 14; i++) { const u = i / 14 - .5, v = k / 8 - .5, hh = (a, b) => -.17 + .17 * exp(-(a * a + b * b) * 7) * (.6 + noise3(a * 7 + 4, b * 7, 2) * .9); q.push(V3(-.36 + u * .72 + sin(k * 3 + i) * .012, hh(u, v), -.32 + v * .6)); w.push(V3(-.36 + v * .72, hh(v, u), -.32 + u * .6 + cos(k * 2 + i) * .012)); } rp.push(tint(tube(q, .0055, 28), .2, .33, .3), tint(tube(w, .0055, 28), .2, .33, .3)); }
  const rm = join(rp, ROPE); boat.add(rm);

  // fisherman, sculpted
  const fold = (x, y, z) => (noise3(x * 7 + y * 4, y * 10, z * 7) - .5) * .058 + sin(y * 38 + x * 16 + noise3(x * 5, y * 5, z * 5) * 9) * .008;
  const Y = [.60, .37, .05];
  const coat = (x, y, z) => {
    let d = cap(x * .86, y, z, [0, .4, 1.52], [0, .82, 1.44], .175, .155); d = smin(d, cap(x, y, z, [-.17, .9, 1.44], [.17, .9, 1.44], .088, .088), .13);
    { const sk = clamp((.62 - y) / .4, 0, 1), an = atan2(x, z - 1.47), rr = .185 + sk * .13 + sin(an * 9 + y * 5) * .016 * sk; d = smin(d, max(hypot(x, (z - 1.47) * .95) - rr, y - .62, .215 - y), .05); }
    let a = min(cap(x, y, z, [.22, .89, 1.44], [.37, .63, 1.4], .084, .072), cap(x, y, z, [.37, .63, 1.4], [.235, .47, 1.12], .073, .058)); d = smin(d, a, .06);
    a = min(cap(x, y, z, [-.22, .89, 1.45], [-.4, .64, 1.6], .084, .072), cap(x, y, z, [-.4, .64, 1.6], [-.23, .6, 1.93], .073, .058)); d = smin(d, a, .06);
    d = smin(d, min(cap(x, y, z, [.12, .33, 1.4], [.18, .36, .95], .115, .09), cap(x, y, z, [-.12, .33, 1.4], [-.18, .36, .95], .115, .09)), .07);
    d = smin(d, min(cap(x, y, z, [.18, .36, .95], [.18, -.02, .88], .088, .074), cap(x, y, z, [-.18, .36, .95], [-.18, -.02, .88], .088, .074)), .05);
    let h = ell(x, y, z, [0, 1.165, 1.4], [.133, .165, .152]); h = smin(h, ell(x, y, z, [0, 1.17, 1.33], [.125, .14, .15]), .05); h = smin(h, cap(x, y, z, [0, .92, 1.46], [0, 1.1, 1.45], .175, .115), .06);
    d = smin(d, h, .06); d = max(d, -ell(x, y, z, [0, 1.14, 1.23], [.095, .12, .1]));
    return d + fold(x, y, z) * mix(.93, .48, smooth(.95, 1.1, y)) + .009*exp(-((y-.98)**2)*95)*sin(75*y+19*x+7*z);
  };
  const cg = sculpt(coat, [-.55, -.14, .74], [.52, 1.4, 2.05], .020, (x, y, z) => { const g = (.6 + noise3(x * 4, y * 4, z * 4) * .55) * (y > .97 && y < 1.0 ? .5 : 1) * (y < .245 ? .55 : 1), seam = abs(x) < .009 ? .57 : 1, k = g * seam * mix(.7, 1, smooth(-.1, .5, y)); return [Y[0] * k, Y[1] * k, Y[2] * k]; });
  const vest = (x, y, z) => { let d = cap(x * .8, y, z, [0, .56, 1.49], [0, .84, 1.445], .192, .182); d = max(d, y - .93, .53 - y); d = max(d, .078 - hypot(x - .3 * Math.sign(x), y - .86)); return d - .012 + .011 * smooth(.35, 0, abs(((y - .53) / .13) % 1 - .5)) * -1 + fold(x, y, z) * .35; };
  const vg = sculpt(vest, [-.36, .46, 1.18], [.36, 1.0, 1.76], .02, (x, y) => y > .725 && y < .775 ? [.8, .82, .8] : abs(((y - .53) / .13) % 1 - .5) > .46 ? [.25, .02, .015] : [.56, .045, .026]);
  const hand = [[.225, .45, 1.09], [-.215, .6, 1.97]].map(c => { const f = (x, y, z) => smin(ell(x, y, z, c, [.052, .045, .064]), ell(x, y, z, [c[0] + .035 * Math.sign(c[0]) * -1, c[1] + .015, c[2] - .02], [.02, .02, .045]), .03); return sculpt(f, c.map(v => v - .1), c.map(v => v + .1), .013, () => [.05, .055, .06]); });
  const boots = [-.18, .18].map(s => sculpt((x, y, z) => smin(cap(x, y, z, [s, .05, .88], [s, -.1, .87], .09, .08), cap(x, y, z, [s, -.12, .86], [s, -.135, .7], .066, .06), .06), [s - .13, -.23, .6], [s + .13, .18, 1.0], .022, () => [.05, .055, .05]));
  boat.skiffPilot = join([cg, vg, ...hand, ...boots], CLOTH);
  const pos=boat.skiffPilot.geometry.attributes.position;
  const weight=new Float32Array(pos.count);
  for(let i=0;i<pos.count;i++) weight[i]=smooth(.57,1.38,pos.getY(i));
  boat.skiffPilot.geometry.setAttribute('leanWeight',new THREE.BufferAttribute(weight,1));
  boat.lean={value:new THREE.Vector2()};
  CLOTH.onBeforeCompile=shader=>{
    shader.uniforms.lean=boat.lean;
    shader.vertexShader='attribute float leanWeight; uniform vec2 lean;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xz+=leanWeight*lean;');
  };
  boat.add(boat.skiffPilot);

  // outboard
  const cowl = (x, y, z) => { const top = rbox(x * (1 + (y - .7) * .25), y - (z * .08), z, [0, .74, .22], [.155, .17, .235], .085); const lip = rbox(x, y, z, [0, .585, .22], [.168, .018, .245], .015), vent = rbox(x, y, z, [0, .83, .47], [.09, .035, .05], .01); return max(min(top, lip), -vent); };
  const cw = sculpt(cowl, [-.22, .5, -.08], [.22, .99, .54], .016, (x, y) => y < .61 ? [.07, .075, .08] : y > .68 && y < .706 ? [.62, .64, .63] : [.1, .135, .155]);
  const leg = sculpt((x, y, z) => smin(rbox(x, y, z, [0, .2, .25], [.055, .4, .1], .045), smin(rbox(x, y, z, [0, -.38, .25], [.1, .012, .19], .01), cap(x, y, z, [0, -.5, .14], [0, -.5, .4], .05, .04), .05), .05), [-.14, -.6, .02], [.14, .62, .5], .022, () => [.085, .1, .11]);
  const extra = [tint(rod(V3(0, .6, 0), V3(-.17, .6, -.66), .017, .02), .06), tint(rod(V3(-.14, .6, -.56), V3(-.185, .6, -.76), .026, .026), .035), tint(new THREE.BoxGeometry(.2, .24, .06).translate(0, .42, .0), .14), tint(new THREE.BoxGeometry(.13, .1, .16).translate(0, .5, .1), .1)];
  motor.add(join([cw, leg, ...extra], PAINT)); motor.position.set(0, .02, 2.63); boat.add(motor);
}

/* ---------- buoys ---------- */
function makeBuoy() {
  const g = new THREE.Group(), L = [], pt = (g, k = 1) => L.push(tint(g, .16 * k, .36 * k, .09 * k)), gr = (g, c = .2) => L.push(tint(g, c, c, c));
  pt(new THREE.CylinderGeometry(1.05, 1.2, .55, 36).translate(0, .1, 0)); pt(new THREE.CylinderGeometry(.8, 1.05, .16, 36).translate(0, .45, 0), 1.1); gr(new THREE.CylinderGeometry(1.2, .7, .8, 36).translate(0, -.55, 0), .16);
  gr(new THREE.TorusGeometry(1.19, .1, 10, 44).rotateX(PI / 2).translate(0, .12, 0), .07);
  for (let i = 0; i < 4; i++) {
    const a = i * PI / 2 + PI / 4, b = a + PI / 2, q = (t, an) => V3(cos(an) * mix(.78, .3, t), .5 + t * 2.1, sin(an) * mix(.78, .3, t));
    pt(rod(q(0, a), q(1, a), .045, .04)); for (let k = 0; k < 3; k++) { pt(rod(q(k / 3, a), q((k + 1) / 3, b), .018), .8); pt(rod(q((k + 1) / 3, a), q((k + 1) / 3, b), .022), .9); }
    gr(new THREE.TorusGeometry(.09, .022, 8, 16).translate(cos(a) * .92, .6, sin(a) * .92), .3);
  }
  pt(new THREE.CylinderGeometry(.42, .42, .05, 24).translate(0, 2.62, 0)); gr(new THREE.CylinderGeometry(.17, .2, .14, 18).translate(0, 2.71, 0), .1); gr(new THREE.CylinderGeometry(.05, .2, .1, 18).translate(0, 3.17, 0), .1);
  gr(new THREE.CylinderGeometry(.07, .17, .26, 18, 1, true).translate(0, 1.55, 0), .42);
  for (let i = 0; i < 6; i++) { const a = i * PI / 3; gr(rod(V3(cos(a) * .19, 2.76, sin(a) * .19), V3(cos(a) * .19, 3.14, sin(a) * .19), .009, .009, 5), .12); }
  const m = join(L, METAL); m.castShadow = m.receiveShadow = false; g.add(m);
  const lm = new THREE.MeshBasicMaterial({fog: false}); g.lamp = new THREE.Mesh(new THREE.SphereGeometry(.19, 18, 12).scale(1, 1.25, 1).translate(0, 2.95, 0), lm);
  g.light = new THREE.PointLight(LIME, 0, 16, 1.5); g.light.position.set(0, 2.35, 0);
  g.core=glow(0xbeff70,1.55,1); g.core.position.y=2.95; g.add(g.core);
  g.halo = glow(LIME, 5, .6); g.halo.position.y = 2.95; g.halo2 = glow(LIME, 15, .16); g.halo2.position.y = 2.95;
  g.add(g.lamp, g.light, g.halo, g.halo2); scene.add(g); g.power = 0; return g;
}
const LIMEC = new THREE.Color(LIME);

/* ---------- rocks ---------- */
const ROCK = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: .8, vertexColors: true});
ROCK.onBeforeCompile = s => {
  s.uniforms.uN = U.uN; s.uniforms.uT = U.uT;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW, vRN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRW=(modelMatrix*vec4(position,1.)).xyz; vRN=normalize(mat3(modelMatrix)*normal);');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRW, vRN; uniform sampler2D uN; float wetR;
    vec4 tri(float k){ vec3 w=pow(abs(vRN),vec3(5.)); w/=w.x+w.y+w.z; return texture2D(uN,vRW.zy*k)*w.x+texture2D(uN,vRW.xz*k)*w.y+texture2D(uN,vRW.xy*k)*w.z; }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
    vec4 A=tri(.09), B=tri(.31), C=tri(1.05); float g=A.r*.5+B.r*.32+C.r*.18;
    float strata=texture2D(uN,vec2(vRW.x*.01+vRW.z*.008, vRW.y*.16+A.r*.06)).r;
    wetR=1.-smoothstep(.8,3.8,vRW.y+(A.r-.5)*2.4);
    vec3 rc=mix(vec3(.022,.024,.026),vec3(.155,.148,.138),smoothstep(.25,.78,g*.6+strata*.4)); rc*=mix(.55,1.,smoothstep(.18,.55,B.a*.5+C.r*.5));
    rc=mix(rc,vec3(.05,.058,.03),smoothstep(.5,.75,B.r)*smoothstep(.2,1.2,vRW.y)*smoothstep(4.2,1.6,vRW.y)*.6);
    rc=mix(rc,vec3(.4,.41,.39),smoothstep(.66,.8,B.r*.5+C.a*.5)*smoothstep(.55,.9,vRN.y)*smoothstep(4.,7.,vRW.y)*.5);
    diffuseColor.rgb*=rc*mix(1.,.48,wetR)*mix(.29,1.,smoothstep(.21,.42,strata*.58+A.r*.42));`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.82,.22,wetR*.9);')
    .replace('#include <normal_fragment_maps>', `vec2 bp=(A.gb-.5)*1.5+(B.gb-.5)*1.5+(C.gb-.5)*.95; vec3 tw=normalize(cross(vRN,vec3(.31,.2,.93))), bw=cross(vRN,tw);
    normal=normalize(normal-(viewMatrix*vec4(tw*bp.x+bw*bp.y,0.)).xyz*1.1);`);
};
const rockGeo = keep('rocks', () => Array.from({length: 6}, (_, n) => {
  let g = new THREE.IcosahedronGeometry(1, 22); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4);
  const p = g.attributes.position, o = n * 13.7 + 3, C = [], tall = [1.14, .85, 1.67, .78, 1.22, 1.55][n], lean = (hash(n, 4) - .5) * .5, ln2 = (hash(n, 5) - .5) * .5;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const big = fbm3(x * 1.1 + o, y * 1.0 + o, z * 1.1, 3), rid = 1 - abs(2 * fbm3(x * 2.3 + o, y * 1.1 - o, z * 2.3 + 5, 4) - .95) * 1.6, fine = fbm3(x * 6 + o, y * 5, z * 6, 3);
    let r = .62 + big * .72 + (rid - .4) * .24 + (fine - .45) * .15;
    const col = Math.pow(max(0, y), 1.4); let Y = y * tall * (.75 + big * .8 + (rid - .5) * .35 * max(0, y));
    const shelf = exp(-((y-.14)**2)*38);
    r *= 1 - col * (.15 + n*.025) + shelf*(fine-.28)*.29;
    Y *= 1 - smooth(.55,.97,y)*(.09+.16*(n%3)) + x*.23 + (fine-.5)*.25; Y = mix(Y, (floor(Y * 5) + smooth(.25, .8, (Y * 5) % 1 + (Y < 0 ? 1 : 0))) / 5, .45);
    p.setXYZ(i, x * r + Y * lean * .5, Y, z * r + Y * ln2 * .5); const ao = clamp(.35 + rid * .5 + fine * .5, .3, 1.15); C.push(ao, ao, ao);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
  const e = []; let cx = 0, cz = 0, k = 0; for (let i = 0; i < p.count; i++) if (abs(p.getY(i)) < .2) { cx += p.getX(i); cz += p.getZ(i); k++; }
  cx /= k; cz /= k; g.translate(-cx, 0, -cz); for (let i = 0; i < p.count; i++) if (abs(p.getY(i)) < .22) e.push(hypot(p.getX(i), p.getZ(i))); e.sort((a, b) => a - b); g.rad = e[floor(e.length * .82)]; return g;
}));
/* ---------- spray ---------- */
const PN = 1500, pp = new Float32Array(PN * 3), pd = new Float32Array(PN * 4), vel = new Float32Array(PN * 3), life = new Float32Array(PN), span = new Float32Array(PN).fill(1), siz = new Float32Array(PN), born = new Float32Array(PN), kind = new Uint8Array(PN); let pi = 0;
const sprayTex = (() => {                      // left: mist puff, right: broken droplets
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  for (let i = 0; i < 90; i++) { const a = random() * 7, r = Math.pow(random(), .7) * 78, s = 9 + random() * 28, X = 128 + cos(a) * r, Y = 128 + sin(a) * r, g = x.createRadialGradient(X, Y, 0, X, Y, s); g.addColorStop(0, 'rgba(255,255,255,.075)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(X - s, Y - s, s * 2, s * 2); }
  for (let i = 0; i < 260; i++) { const a = random() * 7, r = Math.pow(random(), .8) * 116, s = .5 + Math.pow(random(), 4) * 4; x.fillStyle = `rgba(255,255,255,${.3 + random() * .6})`; x.beginPath(); x.ellipse(384 + cos(a) * r, 128 + sin(a) * r, s, s * (1 + random()), a, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); return t;
})();
const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pGeo.setAttribute('d', new THREE.BufferAttribute(pd, 4));
const pMat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {t: {value: sprayTex}, px: seaU.uPx, uFlash: U.uFlash},
  vertexShader: `attribute vec4 d; uniform float px; varying vec4 vd; varying float vz; void main(){ vd=d; vec4 p=modelViewMatrix*vec4(position,1.); vz=-p.z; gl_Position=projectionMatrix*p; gl_PointSize=d.y>0.? clamp(d.x*px/max(.3,-p.z),1.,420.) : 0.; }`,
  fragmentShader: `uniform sampler2D t; uniform float uFlash; varying vec4 vd; varying float vz; void main(){ vec2 q=gl_PointCoord-.5; float c=cos(vd.z),s=sin(vd.z); q=clamp(vec2(c*q.x-s*q.y,s*q.x+c*q.y),-.49,.49)+.5; float a=texture2D(t,vec2((q.x+vd.w)*.5,q.y)).a*vd.y*smoothstep(.8,3.,vz); if(a<.004) discard;
    gl_FragColor=vec4(vec3(.40,.445,.455)*(1.+uFlash),a*exp(-pow(vz*${FOGD},2.)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`});
const spray = new THREE.Points(pGeo, pMat); spray.frustumCulled = false; spray.renderOrder = 5; scene.add(spray);
function puff(x, y, z, vx, vy, vz, s, l, k) { const i = pi++ % PN; pp.set([x, y, z], i * 3); vel.set([vx, vy, vz], i * 3); life[i] = 0; born[i] = y; span[i] = l; siz[i] = s; kind[i] = k; pd[i * 4 + 2] = random() * 6.28; pd[i * 4 + 3] = k; }
function stepSpray(dt) {
  for (let i = 0; i < PN; i++) {
    if (life[i] >= span[i]) { pd[i * 4 + 1] = 0; continue; }
    life[i] += dt; const u = life[i] / span[i], k = i * 3, drag = exp(-dt * (kind[i] ? .5 : 1.9));
    vel[k] = vel[k] * drag + dt * 1.2; vel[k + 1] = vel[k + 1] * drag - dt * (kind[i] ? 9 : 2.6); vel[k + 2] = vel[k + 2] * drag + dt * 5;
    pp[k] += vel[k] * dt; pp[k + 1] += vel[k + 1] * dt; pp[k + 2] += vel[k + 2] * dt;
    pd[i * 4] = siz[i] * (1 + u * (kind[i] ? 1.3 : 2.1)); pd[i * 4 + 1] = smooth(0, .09, u) * Math.pow(max(0,1-u), 1.17) * (kind[i] ? .92 : .54 * smooth(-.25, .55, pp[k + 1] - born[i]));
  }
  pGeo.attributes.position.needsUpdate = pGeo.attributes.d.needsUpdate = true;
}

/* ---------- rain ---------- */
{
  const n = 2400, a = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const p = [random(), random(), random()]; a.set(p, i * 6); a.set(p, i * 6 + 3); e[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
  const m = new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {uT: U.uT},
    vertexShader: `attribute float e; uniform float uT; varying float a; void main(){ vec3 B=vec3(34.,20.,34.), v=vec3(4.4,-19.,6.5); vec3 p=position*B+v*uT*(.85+.3*fract(position.x*91.)); p=mod(p-cameraPosition+B*.5,B)-B*.5; float d=length(p); p+=cameraPosition-v*e*.019; a=(1.-e*.8)*smoothstep(1.5,5.,d)*smoothstep(17.,8.,d); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying float a; void main(){ gl_FragColor=vec4(.72,.8,.83,a*.3); }`});
  const r = new THREE.LineSegments(g, m); r.frustumCulled = false; r.renderOrder = 6; scene.add(r);
}

/* ---------- drawing one moment of the crossing ---------- */
const buoys = Array.from({length: 6}, makeBuoy);
const B = {x: 0, z: 0, y: 0, vy: 0, h: 0, turn: 0, p: 0, r: 0, vp: 0, vr: 0, v: 0, pen: 0};
let seen = null, rocks = [], near = [], mode = '', overT = 0, camA = 0, camY = 4, shake = 0, flash = 0, flashSeq = 0, nextFlash = 7, onThunder = null;
function chart(s) {                            // lay out a new crossing
  seen = s; mode = ''; for (const r of rocks) scene.remove(r.m);
  rocks = s.course.map(r => { const g = rockGeo[r.kind], k = r.r / g.rad, m = new THREE.Mesh(g, ROCK); m.position.set(r.x, -.13 * k, r.z); m.scale.setScalar(k); m.rotation.y = r.turn; scene.add(m); return {...r, m, w: random() * 3}; });
  camA = s.h; camY = 4; B.y = heightAt(s.x, s.z); B.vy = B.p = B.r = B.vp = B.vr = 0;
  foamU.cen.value.set(1e6, 1e6);
}
function crash(r) {
  overT = 0; shake = reduced ? .15 : 1; const a = atan2(B.x - r.x, B.z - r.z);
  for (let i = 0; i < 110; i++) { const s = 2 + random() * 6, b = a + (random() - .5) * 2.4; puff(B.x - sin(a) * 1.4, B.y + .4, B.z - cos(a) * 1.4, sin(b) * s, 3 + random() * 7, cos(b) * s, i % 3 ? .5 + random() * .9 : .9 + random(), .8 + random() * .9, i % 3 ? 1 : 0); }
  B.vr += (random() < .5 ? -1 : 1) * 2.2; B.vp += 1.5;
}
function move(s, dt) {
  T += dt; U.uT.value = T; overT += dt;
  if (s !== seen) chart(s);
  B.x = s.x; B.z = s.z; B.h = s.h; B.turn = s.turn; B.v = s.speed;
  boat.lean.value.set(B.turn*.125-B.r*.12,-.056-.04*sin(T*1.83)-clamp(B.vp*.1,-.06,.09));
  if (s.mode !== mode) { mode = s.mode; if (mode === 'crash') crash(s.rock); }
  const alive = mode !== 'crash', fx = sin(B.h), fz = -cos(B.h);
  near = rocks.filter(r => { const d = hypot(r.x - B.x, r.z - B.z); r.m.visible = d < 330; return d < 90; });
  // ride the waves
  const hs = (l, s) => heightAt(B.x + fx * l - fz * s, B.z + fz * l + fx * s), hF = hs(2.1, 0), hA = hs(-2.1, 0), hL = hs(0, -.85), hR = hs(0, .85), hC = hs(0, 0);
  const rx = rest.x, rz = rest.z, sink = alive ? 0 : min(.32, overT * .12), H = (hF + hA + hL + hR + hC) / 5 + .018 - sink;
  B.vy += ((H - B.y) * 34 - B.vy * 7.5) * dt + (0); B.y += B.vy * dt; if (B.y < H - .3) { B.y = H - .3; B.vy = max(B.vy, 0); }
  const tp = atan2(hF - hA, 4.2) + clamp(B.v * .006, 0, .09), tr = atan2(hR - hL, 1.7) * .75 - B.turn * .2 + (alive ? 0 : .16);
  if(!dt && !B.v){ B.p=tp; B.r=tr; B.y=H; }
  B.vp += ((tp - B.p) * 42 - B.vp * 7) * dt; B.p += B.vp * dt; B.vr += ((tr - B.r) * 38 - B.vr * 6) * dt; B.r += B.vr * dt;
  if (alive) { // keep the gunwales above water at both ends
    const lift = max(hs(-2.7, 0) + .22 - (B.y - sin(B.p) * 2.6 + .5), hs(2.6, 0) + .1 - (B.y + sin(B.p) * 2.6 + .8), 0); B.y += lift; if (lift) B.vy = max(B.vy, 0);
  }
  // Limit the propeller leaving the swell without driving the bow underwater.
  if(alive) B.y-=min(.12,max(0,B.y-hA-.14-sin(B.p)*2.45))*min(1,dt*22);
  boat.position.set(B.x, B.y, B.z); boat.rotation.set(B.p, -B.h, B.r); motor.rotation.y = -B.turn * .42; boat.updateMatrixWorld(true);
  // spray off the bow
  const bow = B.y + sin(B.p) * 2.3, pen = hF - bow, hitv = dt ? (pen - B.pen) / dt : 0; B.pen = pen; const sp = max(0, B.v) / 9;
  const n = alive ? (floor(dt * 98 * sp + random())) + (hitv > .9 && pen > -.25 ? floor(min(16, hitv * 4.6 * sp * dt * 60)) : 0) : 0, hd = clamp(hitv * .5, 0, 2.2);
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const l = 2.35 - random() * 1.5, o = .22 + (2.35 - l) * .5, k = random() < .69 ? 1 : 0, out = 2.05 + random() * 3.1 + hd;
    puff(B.x + fx * l - fz * s * o, bow + pen * .5 + .05, B.z + fz * l + fx * s * o, fx * B.v * .55 - fz * s * out, .75 + random() * 2.15 + hd * .95, fz * B.v * .55 + fx * s * out, k ? .28 + random() * .7 : .52 + random() * .96, .5 + random() * .65, k);
  }
  // A low fan of aerated prop wash follows the angled outboard.
  if(alive) for(let i=0,n=floor(dt*123*sp+random());i<n;i++){
    const side=random()-.5, aft=2.96+random()*.24, jet=side*3+B.turn;
    puff(B.x-fx*aft-fz*side*.64, B.y-sin(B.p)*aft+.21, B.z-fz*aft+fx*side*.64,
      -fx*1.5-fz*jet,.68+random()*1.45,-fz*1.5+fx*jet,.58+random()*.62,.32+random()*.29,random()<.52?1:0);
  }
  // wind tearing at crests near the boat
  if (random() < dt * 30) { const a = B.h + (random() - .5) * 2.2, q = 9 + random() * 36, X = B.x + sin(a) * q, Z = B.z - cos(a) * q, h = heightAt(X, Z); if (h > 1.35) for (let i = 0; i < 4; i++) puff(X + random() * 2, h + .1, Z + random(), 1 + random(), .8 + random(), 3 + random() * 3, 1.1 + random() * 1.3, .7 + random() * .6, i === 3 ? 1 : 0); }
  // surf on rocks
  for (const r of near) { r.w -= dt; const q = hypot(r.x - B.x, r.z - B.z); if (r.w < 0 && q < 75) { r.w = 1.2 + random() * 2.6; const h = heightAt(r.x, r.z - r.r); if (h > .1) for (let i = 0; i < 16; i++) { const a = random() * PI - PI, X = r.x + cos(a) * r.r, Z = r.z + sin(a) * r.r; puff(X, h * .7, Z, cos(a) * 1.4, 2.5 + random() * (3 + h * 1.6), sin(a) * 1.4 - 1, i % 3 ? 1 + random() * 1.5 : .8 + random(), .9 + random() * .7, i % 3 ? 0 : 1); } } }
  stepSpray(dt);
  // buoys: only the last one passed and the next few are drawn
  const k = min(1, dt * 3); let li = 1;
  for (const g of buoys) g.visible = false;
  for (let i = max(0, s.index - 1); i < min(s.buoys.length, s.index + 4); i++) {
    const at = s.buoys[i], g = buoys[i % buoys.length], c = at.seen || (at.seen = {x: at.x, z: at.z, turn: at.turn});
    for (const l of [1.9, 0, -1.9]) { // the hull shoulders a buoy aside
      const ox = c.x - B.x - fx * l, oz = c.z - B.z - fz * l, d = hypot(ox, oz), side = ox * -fz + oz * fx < 0 ? -1 : 1;
      if (d < 2.5) { const q = min(2.5 - d, dt * 9); c.x += -fz * side * q; c.z += fx * side * q; }
    }
    const h = heightAt(c.x, c.z), ex = heightAt(c.x + 1.3, c.z) - heightAt(c.x - 1.3, c.z), ez = heightAt(c.x, c.z + 1.3) - heightAt(c.x, c.z - 1.3); g.visible = true;
    if (g.of !== at) { g.of = at; g.power = i === s.index ? .94 : .19; }
    g.position.set(c.x, h - .21, c.z); g.rotation.set(-ez * .29 + sin(T * 1.1 + c.turn) * .07, c.turn, ex * .29 + cos(T * .9 + c.turn) * .07);
    const tgt = i === s.index ? .88 + .12 * sin(T * 4) : i < s.index ? .06 : .3; g.power += (tgt - g.power) * k; const P = g.power, dc = hypot(c.x - B.x, c.z - B.z), far = exp(-Math.pow(dc * FOGD * .72, 2));
    g.lamp.material.color.copy(LIMEC).multiplyScalar(.2 + P * 5 * far); g.lamp.material.color.r += P * 1.1; g.lamp.material.color.b += P * .7; g.light.intensity = P * 12; g.core.material.opacity = P*far; g.halo.material.opacity = P * .96 * far; g.halo2.material.opacity = P * .28 * far; g.halo.scale.setScalar(4 + dc * .035);
    if (i <= s.index && li < 3) { lights[li].p.set(c.x, h + 2.9, c.z); lights[li].c.copy(LIMEC).multiplyScalar(P * .94); li++; }
  }
  for (; li < 3; li++) lights[li].c.setRGB(0, 0, 0);
  const fl = 1 + .09 * sin(T * 17) * sin(T * 7.3); boat.lamp.intensity = 3.4 * fl; boat.glow.material.opacity = .5 * fl; boat.glow.getWorldPosition(lights[0].p); lights[0].c.setRGB(.85 * fl, .43 * fl, .13 * fl);
  // lightning
  nextFlash -= dt; if (nextFlash < 0) { nextFlash = 9 + random() * 13; flashSeq = 1; const a = camA + (random() - .5) * 1.6; U.uFlashDir.value.set(sin(a), .22, -cos(a)).normalize(); onThunder?.(.5 + random() * 1.8); }
  flashSeq = max(0, flashSeq - dt * 1.5); flash = flashSeq > 0 ? Math.pow(flashSeq, 2.2) * (reduced ? .25 : 1) : 0; U.uFlash.value = flash; sun.intensity = 1.7 + flash * 1.6; scene.environmentIntensity = 1.35 + flash * 1.1; scene.fog.color.copy(FOGC).multiplyScalar(1 + flash * .5);
  // foam memory
  const tx = FW / FS; foamU.pcen.value.copy(foamU.cen.value); foamU.cen.value.set(Math.round((B.x + fx * 38) / tx) * tx, Math.round((B.z + fz * 38) / tx) * tx); foamU.boat.value.set(rx, rz, fx, fz); foamU.spd.value = max(0, B.v); foamU.dt.value = dt; foamU.prev.value = fA.texture;
  const nr = near.map(r => [hypot(r.x - B.x, r.z - B.z), r]).sort((a, b) => a[0] - b[0]); for (let i = 0; i < NR; i++) { const r = nr[i] && nr[i][1]; r ? foamU.rocks.value[i].set(r.x, r.z, r.r, 0) : foamU.rocks.value[i].set(1e6, 1e6, 1, 0); }
  renderer.setRenderTarget(fB); renderer.render(foamScene, foamCam); renderer.setRenderTarget(null); [fA, fB] = [fB, fA]; seaU.foam.value = fA.texture;
  // camera
  camA += wrapA(B.h - camA) * min(1, dt * 1.9); shake *= exp(-dt * 3.2);
  const tall = camera.aspect < .8, back = tall ? 8.45 : 8.9, up = tall ? 4.05 : 3.44, cx = B.x - sin(camA) * back, cz = B.z + cos(camA) * back, base = max(B.y * .72 + up, heightAt(cx, cz) + 1.7); if(!dt && !B.v) camY=base; camY += (base - camY) * min(1, dt * 4.8); camY=min(camY,B.y+up+.78);
  camera.position.set(cx + (random() - .5) * shake * .5, camY + (random() - .5) * shake * .4 + sin(T * .9) * .06, cz + (random() - .5) * shake * .5);
  const la = tall ? 8.5 : 6.5;
  const frameLimit=atan2(camY-B.y+sin(B.p)*2.8,back-2.92)-camera.fov*PI/180*.422;
  const pitch=max(frameLimit, atan2(camY-B.y*.9-.08,back+la)); camera.up.set(sin(B.r * -.16 + sin(T * .5) * .012) * cos(camA), 1, 0).normalize(); camera.lookAt(B.x + sin(camA) * la, camY-Math.tan(pitch)*(back+la), B.z - cos(camA) * la); camera.updateMatrixWorld();
  sun.target.position.copy(boat.position); sun.position.copy(boat.position).addScaledVector(SUN, 14);
  seaU.uInv.value.copy(boat.matrixWorld).invert(); seaU.uO.value.set(cx - sin(camA) * 7, cz + cos(camA) * 7, -camA);
}
const pv = V3(0, 0, 0);
return {
  set onThunder(f) { onThunder = f; },
  size(w, h, ratio) {
    camera.aspect = w / h; camera.fov = clamp(mix(66, 54, (camera.aspect - .5) / 1.1), 52, 66); camera.updateProjectionMatrix();
    seaU.uPx.value = h * ratio / (2 * Math.tan(camera.fov * PI / 360));
  },
  draw(s, dt) {
    const n = dt > .034 ? 2 : 1; for (let i = 0; i < n; i++) move(s, dt / n);
    renderer.render(scene, camera);
    const c = s.buoys[min(s.index, s.buoys.length - 1)]; pv.set(c.x, 2, c.z).applyMatrix4(camera.matrixWorldInverse); const ahead = pv.z < 0; pv.applyMatrix4(camera.projectionMatrix);
    const target = ahead && abs(pv.x) < 1 ? pv.x * .5 + .5 : wrapA(atan2(c.x - B.x, -(c.z - B.z)) - camA) > 0 ? 1 : 0;
    return {boat: .5, target};
  },
  dispose() {
    const drop = m => { for (const v of Object.values(m)) v?.isTexture && v.dispose(); m.dispose(); };
    for (const top of [scene, foamScene]) top.traverse(o => { o.geometry?.dispose(); if (o.material) drop(o.material); if (o.isLight) o.dispose?.(); });
    noiseTex.dispose(); envRT.dispose(); fA.dispose(); fB.dispose();
  }
};
}
