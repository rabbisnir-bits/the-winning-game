// Eyes on the road: a country road at sunrise. Everything is made in code from the shared kit.
function roadWorld(renderer, scene, camera, kid, reduced) {
const {THREE, mergeVertices, keep, V3, clamp, mix, smooth, hash, vnoise, fbm2, noise3, fbm3, noiseTexture, surface, tint, join, plank, rod, tube, sculpt, cap, ell, rbox, smin, std, glow, haze, leafCard, leafMaterial} = KIT;
const {sin, cos, abs, min, max, PI, floor, exp, hypot, random, sqrt, atan} = Math;
const UNIT = kid ? 9 : 14, WIDE = 10.4, SUN = V3(-.165, .17, -.97).normalize(), LENGTH = ROAD_LEN * UNIT;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
scene.fog = haze(SUN, .0030, [.36, .36, .42], [.90, .44, .19]);
const NT = keep('noise', () => noiseTexture(8));
let seed = 11; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* the line of the road */
const cx = s => 15 * sin(s / 105) + 4.5 * sin(s / 46 + 1) - 3.8, cy = s => 2.3 * sin(s / 74) + .9 * sin(s / 31 + 2) - .8;
const slope = s => (cx(s + 1) - cx(s - 1)) / 2, grade = s => (cy(s + 1) - cy(s - 1)) / 2;
const at = (s, lat, out = V3(0, 0, 0)) => { const a = slope(s), l = sqrt(1 + a * a); return out.set(cx(s) + lat / l, cy(s) - lat * lat * .0016, -s + lat * a / l); };
const ground = (x, s) => { const q = x - cx(s), d = abs(q), e = cy(s);
  return e - .16 - smooth(5.1, 7.2, d) * .22 * (1 - smooth(8, 13, d)) + smooth(7.5, 26, d) * (fbm3(x * .045 + 3, 1, s * .045, 3) - .3) * (q < 0 ? 7 : 4.6) + smooth(26, 130, d) * (fbm3(x * .012 + 9, 4, s * .012, 4) * 46 - 8 + (q < 0 ? 7 : -4)) + (d > 7 ? (noise3(x * .5, 2, s * .5) - .5) * .25 : 0); };

/* sky */
const U = {uN: {value: NT}, uT: {value: 0}};
const SKYF = `uniform sampler2D uN; uniform float uT; const vec3 S=vec3(${SUN.toArray().map(n => n.toFixed(4))});
vec3 sky(vec3 d){ float y=max(d.y,0.), sd=max(dot(d,S),0.), hz=max(dot(normalize(vec3(d.x,.001,d.z)),normalize(vec3(S.x,0.,S.z))),0.);
  vec3 c=mix(vec3(.36,.37,.47),vec3(.05,.15,.38),smoothstep(0.,.62,pow(y,.72)));
  c=mix(c,vec3(1.1,.50,.19),pow(hz,2.4)*exp(-y*4.4)*.95);
  vec2 q=d.xz/(y+.22); float a=texture2D(uN,q*vec2(.10,.19)+uT*.0012).r, b=texture2D(uN,q*vec2(.31,.52)+a*.14+uT*.002).r, m=a*.66+b*.34;
  float cl=smoothstep(.50,.78,m)*smoothstep(.02,.2,y), rim=smoothstep(.50,.60,m)*(1.-smoothstep(.62,.80,m));
  vec3 cc=mix(vec3(.40,.36,.43),vec3(1.5,.86,.50),pow(hz,1.6)*.85); cc=mix(cc,cc*.62,smoothstep(.62,.86,m)); c=mix(c,cc,cl*.78); c+=rim*pow(sd,5.)*vec3(.9,.5,.22)*smoothstep(.02,.15,y);
  c+=pow(sd,12.)*vec3(.36,.17,.05)+pow(sd,90.)*vec3(1.3,.85,.45)+smoothstep(.99975,.9999,sd)*vec3(26.,19.,11.)+pow(sd,900.)*vec3(1.6,1.,.5);
  return c; }`;
const skyM = new THREE.Mesh(new THREE.SphereGeometry(5, 40, 24), new THREE.ShaderMaterial({uniforms: U, side: THREE.BackSide, depthWrite: false,
  vertexShader: 'varying vec3 v; void main(){ v=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }',
  fragmentShader: `varying vec3 v; ${SKYF} void main(){ gl_FragColor=vec4(sky(normalize(v)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`}));
skyM.frustumCulled = false; skyM.renderOrder = -3;
let env; { const s = new THREE.Scene(); s.add(skyM); const f = new THREE.Mesh(new THREE.CircleGeometry(4.6, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(.10, .105, .07)})); f.position.y = -.5; s.add(f); const p = new THREE.PMREMGenerator(renderer); env = p.fromScene(s, .015); p.dispose(); scene.environment = env.texture; scene.environmentIntensity = 1.0; }
scene.add(skyM);
const sun = new THREE.DirectionalLight(new THREE.Color(1, .70, .42), 5.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = .05; sun.shadow.radius = 3;
Object.assign(sun.shadow.camera, {left: -34, right: 34, top: 22, bottom: -22, near: 1, far: 190}); scene.add(sun, sun.target);

/* far ridges, in layers of haze */
const ridges = new THREE.Group(); scene.add(ridges);
[[620, 62, .0], [980, 130, 3.1], [1500, 250, 7.7]].forEach(([dist, hgt, o], k) => {
  const P = [], H = [], I = [], n = 220; for (let i = 0; i <= n; i++) { const a = (i / n - .5) * 3.3, q = Math.pow(fbm3(a * 5 + o, o, 0, 6), 1.25) * 1.7 * hgt * (1 - .45 * exp(-Math.pow((a + .3) * 3, 2))); for (const t of [0, 1]) { P.push(sin(a) * dist, t ? q : -60, -cos(a) * dist); H.push(t ? q / hgt : -.2); } if (i < n) { const b = i * 2; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('h', new THREE.Float32BufferAttribute(H, 1)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms: {...U, k: {value: k}},
    vertexShader: 'attribute float h; varying float vh; varying vec3 v; void main(){ vh=h; v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying float vh; varying vec3 v; uniform float k; ${SKYF} void main(){ vec3 d=normalize(vec3(v.x,10.,v.z)); vec3 hz=sky(d); float n=texture2D(uN,vec2(atan(v.x,-v.z)*2.5,vh*.35)).r;
      vec3 c=mix(vec3(.115,.145,.19),vec3(.15,.19,.27),k*.5)*(.75+n*.5); float f=mix(.34,.74,k*.5)+(1.-smoothstep(-.1,.55,vh))*.5; gl_FragColor=vec4(mix(c,hz,min(f,1.)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`})); m.frustumCulled = false; m.renderOrder = -2 + (2 - k) * .1; ridges.add(m);
});

/* land */
const withNoise = (mat, pars, color, extra = '') => { mat.customProgramCacheKey = () => pars + color.length + extra.length; mat.onBeforeCompile = s => { s.uniforms.uN = U.uN;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 rd; varying vec2 vR; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=rd; vW=(modelMatrix*vec4(position,1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vR; varying vec3 vW; uniform sampler2D uN; float rgh=1.; ${pars}`).replace('#include <color_fragment>', `#include <color_fragment>\n${color}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rgh;').replace('#include <normal_fragment_maps>', extra); }; return mat; };
const strip = (lats, s0, s1, ds, f) => { const P = [], D = [], I = [], w = lats.length; let r = 0; for (let s = s0; s <= s1; s += typeof ds === 'number' ? ds : ds(s), r++) lats.forEach((l, i) => { f(s, l, P); D.push(l, s); if (r && i) { const k = r * w + i; I.push(k - w - 1, k - w, k - 1, k - 1, k - w, k); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('rd', new THREE.Float32BufferAttribute(D, 2)); g.setIndex(I); g.computeVertexNormals(); return g; };
const lats = []; for (const q of [-1, 1]) for (const l of [5, 5.6, 6.3, 7.2, 8.2, 9.6, 11.5, 14, 17, 21, 26, 32, 40, 50, 64, 82, 105, 135, 175, 230, 300, 400]) lats.push(q * l); lats.push(0); lats.sort((a, b) => a - b);
const land = new THREE.Mesh(strip(lats, -60, LENGTH + 620, s => s < LENGTH + 60 ? 3.2 : 9, (s, l, P) => { const x = cx(s) + l; P.push(x, ground(x, s), -s); }), withNoise(new THREE.MeshStandardMaterial({roughness: 1}), '', `
  vec4 A=texture2D(uN,vW.xz*.021), B=texture2D(uN,vW.xz*.13), C=texture2D(uN,vW.xz*.71); float ad=abs(vR.x)+(B.r-.5)*1.5;
  vec3 gr=mix(vec3(.060,.082,.018),vec3(.185,.165,.055),smoothstep(.30,.72,A.r*.55+B.r*.45)); gr*=.62+C.r*.8;
  vec3 dirt=mix(vec3(.13,.095,.065),vec3(.27,.215,.155),C.a*.6+B.r*.5);
  float g=smoothstep(6.1,7.5,ad); diffuseColor.rgb=mix(dirt,gr,g); diffuseColor.rgb=mix(diffuseColor.rgb,dirt*.8,smoothstep(.66,.76,A.r+B.r*.12)*.5);`,
  `{ vec2 b=(texture2D(uN,vW.xz*.13).gb-.5)*.9+(texture2D(uN,vW.xz*.71).gb-.5)*1.1; normal=normalize(normal-(viewMatrix*vec4(b.x,0.,b.y,0.)).xyz); }`));
land.receiveShadow = true; scene.add(land);
const road = new THREE.Mesh(strip([-5.35, -5.15, -4, -2.5, -1, 0, 1, 2.5, 4, 5.15, 5.35], -60, LENGTH + 620, 2.5, (s, l, P) => { const p = at(s, l); P.push(p.x, p.y + (abs(l) > 5.2 ? -.1 : .02), p.z); }), withNoise(new THREE.MeshStandardMaterial({}), 'float worn;', `
  vec2 m=vR; vec4 A=texture2D(uN,m*.031), B=texture2D(uN,m*vec2(.19,.11)), C=texture2D(uN,m*.83), E=texture2D(uN,m*2.9);
  float lane=abs(abs(m.x)-2.45), tyre=smoothstep(.55,.1,abs(lane-.78)), grit=E.r*.55+C.r*.45;
  vec3 tar=mix(vec3(.040,.042,.046),vec3(.105,.102,.098),grit*.75+A.r*.35); tar*=1.-tyre*.16;
  float crack=smoothstep(.80,.90,texture2D(uN,m*vec2(.10,.062)+A.r*.05).a)*smoothstep(.42,.62,A.r); tar*=1.-crack*.3;
  float patchy=step(.5,texture2D(uN,vec2(.37,floor(m.y/23.)*.137)).r)*step(abs(m.x-1.9),1.5)*step(abs(mod(m.y,23.)-8.),3.6); tar=mix(tar,tar*.58,patchy*.8);
  worn=smoothstep(.30,.56,C.r*.5+E.r*.5+.06);
  float dash=step(abs(m.x),.075)*smoothstep(0.,.1,mod(m.y,9.))*smoothstep(4.1,4.,mod(m.y,9.)), side=smoothstep(.075,.055,abs(abs(m.x)-4.62));
  tar=mix(tar,vec3(.60,.57,.50),max(dash,side)*worn*.92);
  float dust=smoothstep(4.1,5.3,abs(m.x)+(B.r-.5)*1.3); tar=mix(tar,vec3(.24,.19,.14),dust*.75);
  float damp=smoothstep(.50,.70,A.r*.6+B.r*.4)*(1.-dust); rgh=mix(.80+grit*.12,.45,damp*.8); tar*=1.-damp*.35; diffuseColor.rgb=tar;`,
  `{ vec2 b=(texture2D(uN,vR*2.9).gb-.5)*.34+(texture2D(uN,vR*.83).gb-.5)*.24; b*=smoothstep(.2,.7,rgh); normal=normalize(normal-(viewMatrix*vec4(b.x,0.,-b.y,0.)).xyz); }`));
road.receiveShadow = true; scene.add(road);

/* trees, bushes, grass */
function treeGeo(n, kind) {
  const P = [], N = [], UV = [], C = [], I = [], card = (c, a, b, w, h, nn, sh) => { const k = P.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(c[0] + a[0] * u * w + b[0] * v * h, c[1] + a[1] * u * w + b[1] * v * h, c[2] + a[2] * u * w + b[2] * v * h); N.push(...nn); UV.push((u + 1) / 2, (v + 1) / 2); C.push(...sh); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const nrm = v => { const l = hypot(...v) || 1; return v.map(t => t / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  if (kind === 'pine') { const H = 9 + R() * 4; for (let y = .14; y < .99; y += .034) { const r = Math.pow(1 - y, .82) * 2.5 + .18, m = max(4, floor(4 + r * 2.6)); for (let j = 0; j < m; j++) { const a = R() * 7, out = [cos(a), -.34 - R() * .2, sin(a)], sd = nrm([-sin(a), (R() - .5) * .5, cos(a)]), b = nrm(out), q = .55 + R() * .4, s = .55 + y * .5 + R() * .22; card([cos(a) * r * .5, y * H - r * .12, sin(a) * r * .5], sd, [-b[0], -b[1], -b[2]], r * .44 + .25, r * .62 * q + .2, nrm([cos(a), .55, sin(a)]), [.10 * s, .165 * s, .075 * s]); } } n.h = H; }
  else { const bush = kind === 'bush', H = bush ? .9 : 4.6 + R() * 1.6, rx = bush ? 1.1 : 2.3 + R() * .8, ry = bush ? .85 : 2.5 + R(), blobs = Array.from({length: bush ? 3 : 7}, () => [(R() - .5) * rx * 1.1, (R() - .5) * ry * 1.1, (R() - .5) * rx * 1.1, .55 + R() * .3]);
    const warm = R(); for (let j = 0; j < (bush ? 34 : 125); j++) { const b = blobs[j % blobs.length], a = R() * 7, e = Math.acos(R() * 1.75 - .75), d = [cos(a) * sin(e), cos(e), sin(a) * sin(e)], r = b[3] * (bush ? .8 : 1.55) * (.7 + R() * .4), c = [b[0] + d[0] * r, H + b[1] + d[1] * r, b[2] + d[2] * r], t = nrm([R() - .5, R() - .5, R() - .5]), v = nrm(cr(d, t)), w = cr(v, d), s = (.55 + R() * .5) * (.62 + .5 * smooth(-1.6, 1.8, (c[1] - H) / ry * 1.5)), sz = bush ? .42 : .74 + R() * .3;
      card(c, v, nrm([w[0] + d[0] * .4, w[1] + d[1] * .4, w[2] + d[2] * .4]), sz, sz, nrm([d[0] + b[0] * .25, d[1] + .35, d[2] + b[2] * .25]), [mix(.14, .30, warm) * s, mix(.19, .20, warm) * s, .05 * s]); } n.h = H; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
const bark = new THREE.MeshStandardMaterial({color: new THREE.Color(.085, .06, .045), roughness: .95}), LEAF = {pine: leafMaterial(leafCard(3, 'pine'), SUN, .8), oak: leafMaterial(leafCard(5, 'leaf'), SUN, 1.25), bush: leafMaterial(leafCard(5, 'leaf'), SUN, 1.25)};
LEAF.pine.alphaTest = .22;
const kinds = ['oak', 'pine', 'oak', 'bush', 'pine', 'oak'].map(k => { const n = {}, g = treeGeo(n, k); let t = null; if (k !== 'bush') { const H = k === 'pine' ? n.h * .96 : n.h + .8, L = [new THREE.CylinderGeometry(.04, k === 'pine' ? .17 : .24, H, 9, 4).translate(0, H / 2 - .2, 0)]; if (k === 'oak') for (let i = 0; i < 5; i++) { const a = i * 1.3 + R(); L.push(rod(V3(0, n.h * .5 + i * .18, 0), V3(cos(a) * 1.3, n.h * .5 + 1.5 + i * .2, sin(a) * 1.3), .085, .025, 6)); } const p = L[0].attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + sin(p.getY(i) * .9) * .09); L[0].computeVertexNormals(); t = join(L, bark).geometry; } return {k, g, t}; });
const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), UP = V3(0, 1, 0), spots = [];
for (let s = -30; s < LENGTH + 260; s += 2.1) for (const q of [-1, 1]) { const dense = fbm2(s / 900 + .13, q * .2 + .5, 9, 3, 4); if (R() < (q < 0 ? .52 : .34) * smooth(.32, .62, dense) + .05) { const d = 8.6 + Math.pow(R(), 1.7) * 48; if (q < 0 || abs(s - LENGTH - 46) > 17) spots.push([s, q * d, floor(R() * 6)]); } }
const SEG = 70, groups = new Map(); for (const p of spots) { const k = p[2] + ':' + floor(p[0] / SEG); groups.has(k) ? groups.get(k).push(p) : groups.set(k, [p]); }
for (const [k, list] of groups) { const K = kinds[+k.split(':')[0]], lv = new THREE.InstancedMesh(K.g, LEAF[K.k], list.length), tr = K.t && new THREE.InstancedMesh(K.t, bark, list.length);
  list.forEach(([s, l], i) => { const x = cx(s) + l, z = (K.k === 'bush' ? .7 : .8) + R() * .65; M4.compose(V3(x, ground(x, s) - .1, -s), Q4.setFromAxisAngle(UP, R() * 7), V3(z, z * (.9 + R() * .25), z)); lv.setMatrixAt(i, M4); tr?.setMatrixAt(i, M4); });
  for (const m of [lv, tr]) if (m) { m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); } }
{ const g = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), h = g.clone().rotateY(PI / 2), one = []; for (const t of [g, h]) { const n = t.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); const c = []; for (let i = 0; i < 4; i++) { const y = t.attributes.position.getY(i); c.push(mix(.5, 1, y), mix(.5, 1, y), mix(.45, 1, y)); } t.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); one.push(t); }
  const gg = join(one, bark).geometry, gm = leafMaterial(leafCard(8, 'grass'), SUN, .42), C = new THREE.Color(); gm.alphaTest = .3;
  for (let a = -30; a < LENGTH + 90; a += 45) { const n = 620, m = new THREE.InstancedMesh(gg, gm, n); for (let i = 0; i < n; i++) { const s = a + R() * 45, l = (R() < .5 ? -1 : 1) * (6.3 + Math.pow(R(), 1.8) * 15), x = cx(s) + l, z = .35 + R() * .5, t = fbm2(x / 90 + .5, s / 90, 7, 2, 3); M4.compose(V3(x, ground(x, s) - .05, -s), Q4.setFromAxisAngle(UP, R() * 7), V3(z * 1.25, z * (.6 + R() * .8), z * 1.25)); m.setMatrixAt(i, M4); C.setRGB(mix(.10, .30, t) * (.8 + R() * .4), mix(.13, .24, t) * (.8 + R() * .4), .05); m.setColorAt(i, C); } m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); } }

/* roadside: split-rail fence and marker posts */
const woodT = keep('railwood', () => surface(256, (u, v) => { const g = vnoise(u * 6, v * 96, 96, 5) * .6 + vnoise(u * 12, v * 192, 192, 6) * .4, st = fbm2(u, v, 5, 4, 33), t = g * .6 + st * .5; return [mix(.17, .50, t), mix(.14, .44, t), mix(.115, .37, t), g, .7 + st * .2]; }, 2.2)), RAIL = std({...woodT});
{ const fence = (s0, s1, l) => { const L = []; let prev = null; for (let s = s0; s < s1; s += 2.7) { const x = cx(s) + l, y = ground(x, s), lean = (R() - .5) * .06; L.push(plank(.13, 1.3, .12, x, y + .5, -s, {rz: lean, t: .8})); const now = [V3(x + .07, y + .42, -s), V3(x + .07, y + .82, -s), V3(x + .07, y + 1.1, -s)]; if (prev) now.forEach((p, i) => { if (R() < .93) { const a = prev[i].clone(), b = p.clone(); a.y += (R() - .5) * .07; b.y += (R() - .5) * .07; const d = b.clone().sub(a), g = plank(.05, .11, d.length() + .25, 0, 0, 0, {t: .9}); g.lookAt(d.normalize()); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); L.push(g); } }); prev = now; } scene.add(join(L, RAIL)); };
  fence(6, LENGTH * .36, 7.9); fence(LENGTH * .3, LENGTH * .66, -7.9); fence(LENGTH * .62, LENGTH + 8, 7.9);
  const W = [], D = []; for (let s = 4; s < LENGTH + 120; s += 26) for (const q of [-1, 1]) { const x = cx(s) + q * 5.95, y = ground(x, s); W.push(tint(new THREE.CylinderGeometry(.05, .055, .95, 10).translate(x, y + .45, -s), .62, .60, .56)); D.push(tint(new THREE.CylinderGeometry(.053, .053, .13, 10).translate(x, y + .74, -s), .035), tint(new THREE.BoxGeometry(.05, .09, .012).translate(x, y + .74, -s + .055), .9, .3, .1)); } scene.add(join([...W, ...D], std({roughness: .5}))); }

/* fallen rocks */
const STONE = withNoise(new THREE.MeshStandardMaterial({vertexColors: true}), 'vec3 w3; vec4 tri(float k){ return texture2D(uN,vW.zy*k)*w3.x+texture2D(uN,vW.xz*k)*w3.y+texture2D(uN,vW.xy*k)*w3.z; }', `
  w3=pow(abs(normalize(cross(dFdx(vW),dFdy(vW)))),vec3(4.)); w3/=w3.x+w3.y+w3.z; vec4 A=tri(.35), B=tri(1.3), C=tri(3.7); float g=A.r*.4+B.r*.35+C.r*.25;
  vec3 c=mix(vec3(.10,.085,.07),vec3(.40,.345,.285),smoothstep(.25,.75,g)); c*=mix(.6,1.,smoothstep(.2,.6,B.a)); c=mix(c,vec3(.16,.17,.06),smoothstep(.55,.72,A.r)*.5); diffuseColor.rgb*=c; rgh=.86;`,
  `{ vec2 b=(tri(1.3).gb-.5)*1.3+(tri(3.7).gb-.5)*1.1; vec3 t=normalize(cross(normal,vec3(.3,.9,.2))); normal=normalize(normal-t*b.x-cross(normal,t)*b.y); }`);
const stones = keep('stones', () => Array.from({length: 5}, (_, n) => { let g = new THREE.IcosahedronGeometry(1, 14); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, o = n * 9.1 + 2, C = [], cuts = Array.from({length: 11}, (_, i) => { const a = hash(n, i) * 7, y = hash(n, i + 40) * 1.7 - .7, r = sqrt(max(0, 1 - y * y * .8)); return [V3(cos(a) * r, y, sin(a) * r).normalize(), .62 + hash(n, i + 90) * .24]; }), v = V3(0, 0, 0);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); let r = .92; for (const [d, h] of cuts) { const c = v.dot(d); if (c > .01) r = smin(r, h / c, .06); } const f = fbm3(v.x * 2.4 + o, v.y * 2.4, v.z * 2.4, 4); r *= .9 + f * .24; p.setXYZ(i, v.x * r * 1.12, v.y * r * .86, v.z * r); const a = clamp(.45 + v.y * .35 + f * .55, .3, 1.1); C.push(a, a, a); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('rd', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2)); g.computeVertexNormals(); return g; }));
let boulders = [];

/* who is travelling */
const PAINT = new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: .34, clearcoat: 1, clearcoatRoughness: .07, envMapIntensity: 1.25}), GLASS = new THREE.MeshPhysicalMaterial({color: 0x0b1013, roughness: .06, metalness: .2, clearcoat: 1, envMapIntensity: 1.5}), RUBBER = std({roughness: .82}), CHROME = std({roughness: .2, metalness: .9}), SOFT = std({...keep('cloth3', () => surface(128, (u, v) => { const f = fbm2(u, v, 4, 4, 41); return [.8 + f * .3, .8 + f * .3, .8 + f * .3, f * 3, .75]; }, 1)), normalScale: new THREE.Vector2(.5, .5)});
const rider = new THREE.Group(), body = new THREE.Group(), wheels = []; rider.add(body); scene.add(rider); let legs = null, tail;
const wheel = (x, z, r, w, spokes) => { const g = new THREE.Group(), t = [tint(new THREE.TorusGeometry(r - w * .5, w * .5, 12, 40).rotateY(PI / 2).scale(spokes ? 1 : 1.25, 1, 1), .03)]; if (spokes) { const c = [tint(new THREE.TorusGeometry(r - w, .012, 6, 40).rotateY(PI / 2), .6), tint(new THREE.CylinderGeometry(.022, .022, .09, 10).rotateZ(PI / 2), .5)]; for (let i = 0; i < 20; i++) { const a = i / 20 * PI * 2; c.push(tint(rod(V3((i % 2 - .5) * .05, 0, 0), V3(0, cos(a) * (r - w), sin(a) * (r - w)), .0022, .0022, 4), .6)); } g.add(join(c, CHROME)); } else { t.push(tint(new THREE.CylinderGeometry(r * .69, r * .69, w * .7, 24).rotateZ(PI / 2), .04)); const c = [], q = Math.sign(x); for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; c.push(tint(rod(V3(q * w * .4, 0, 0), V3(q * w * .44, cos(a) * r * .66, sin(a) * r * .66), .026, .034, 6), .62)); } c.push(tint(new THREE.TorusGeometry(r * .67, .018, 8, 32).rotateY(PI / 2).translate(q * w * .44, 0, 0), .66), tint(new THREE.SphereGeometry(.045, 10, 8).translate(q * w * .45, 0, 0), .7)); g.add(join(c, CHROME)); } g.add(join(t, RUBBER)); g.position.set(x, r, z); g.r = r; body.add(g); wheels.push(g); return g; };
if (!kid) {
  const lo = [.79, 1.25], hi = [.60, .73], cab = (x, y, z) => { const t = clamp((y - .9) / .55, -.3, 1.2), hx = mix(.79, .61, t), hz = mix(1.28, .80, t), c = mix(.50, .62, t); return rbox(x * .79 / hx, y, (z - c) * 1.28 / hz, [0, 1.06, 0], [.79, .42, 1.28], .17) * .8; };
  const low = (x, y, z) => { const e = z / 2, k = 1 + .11 * e * e * e * e; return rbox(x * k, y + .085 * smooth(-.5, -2, z) + .03 * smooth(1.4, 2.1, z), z, [0, .60, 0], [.875, .32, 2.0], .2) * .92; };
  const shell = (x, y, z) => { let d = smin(low(x, y, z), cab(x, y, z), .1); for (const a of [-1.27, 1.27]) { d = smin(d, max(hypot(y - .34, z - a) - .445, abs(x) - .90, .3 - y), .05); d = max(d, -max(hypot(y - .33, z - a) - .375, .56 - abs(x))); } const t = clamp((y - .9) / .55, 0, 1), xn = abs(x) / mix(.79, .61, t), zn = (z - mix(.5, .62, t)) / mix(1.28, .8, t); const w = max(y - 1.34, .985 - y, min((xn - .84) * .6, max(abs(zn) - .80, .045 - abs(zn - .1)) * .9)); return max(d, -w); };
  const red = (x, y, z) => y < .40 || (y > .45 && y < .53 && abs(z) > 1.9) ? [.035, .036, .04] : [.50, .022, .016];
  const S = .026; body.add(join([keep('carshell', () => sculpt(shell, [-.97, .2, -2.08], [.97, 1.56, 2.08], S, red)).clone()], PAINT));
  body.add(new THREE.Mesh(keep('carglass', () => sculpt((x, y, z) => max(cab(x, y, z) + .024, y - 1.37, .94 - y), [-.84, .9, -.95], [.84, 1.42, 1.9], .034, () => [1, 1, 1])), GLASS));
  const blk = [], chr = [], sof = [], lamp = new THREE.MeshBasicMaterial({color: new THREE.Color(1.5, .035, .02)});
  for (const q of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12).scale(.10, .115, .05), lamp); l.position.set(q * .66, .735, 1.955); body.add(l); chr.push(tint(new THREE.TorusGeometry(.108, .014, 8, 26).scale(.93, 1.07, 1).translate(q * .66, .735, 1.965), .75)); blk.push(tint(new THREE.SphereGeometry(.1, 14, 10).scale(1.0, .75, .6).translate(q * .97, .99, -.42), .4, .02, .015)); blk.push(tint(rod(V3(q * .8, .93, -.42), V3(q * .95, .97, -.42), .02), .05)); }
  blk.push(tint(new THREE.BoxGeometry(.5, .115, .015).translate(0, .485, 2.005), .78, .76, .68)); blk.push(tint(tube([V3(-.52, .9, 1.93), V3(-.56, .66, 2.005), V3(-.5, .585, 2.01), V3(.5, .585, 2.01), V3(.56, .66, 2.005), V3(.52, .9, 1.93)], .006, 50), .05, .004, .003)); chr.push(tint(rod(V3(-.13, .655, 2.02), V3(.13, .655, 2.02), .013), .8)); blk.push(tint(rod(V3(-.5, .965, 1.83), V3(-.02, 1.06, 1.80), .008), .03));
  chr.push(tint(new THREE.CylinderGeometry(.032, .032, .16, 14, 1, true).rotateX(PI / 2).translate(-.48, .29, 2.0), .6));
  // roof rack: a case, a blanket and a strap. Somebody is going somewhere.
  for (const q of [-1, 1]) chr.push(tint(rod(V3(q * .5, 1.55, .05), V3(q * .5, 1.55, 1.2), .016), .7)); for (const z of [.15, .6, 1.08]) { chr.push(tint(rod(V3(-.55, 1.55, z), V3(.55, 1.55, z), .014), .7)); for (const q of [-1, 1]) chr.push(tint(rod(V3(q * .5, 1.43, z), V3(q * .5, 1.55, z), .012), .6)); }
  sof.push(sculpt((x, y, z) => rbox(x, y, z, [-.12, 1.68, .55], [.36, .115, .30], .045) + .005 * smooth(.02, 0, abs(y - 1.69)), [-.56, 1.53, .18], [.3, 1.83, .92], .022, (x, y, z) => abs(x + .32) < .025 || abs(x - .08) < .025 ? [.07, .035, .018] : [.28, .13, .055])); sof.push(sculpt((x, y, z) => max(hypot(y - 1.655, x - .39) - .1, abs(z - .56) - .42) + .006 * sin(Math.atan2(y - 1.655, x - .39) * 3 + hypot(y - 1.655, x - .39) * 90), [.26, 1.53, .08], [.52, 1.79, 1.04], .02, (x, y, z) => abs(z - .56) % .2 < .05 ? [.45, .40, .28] : [.05, .13, .17]));
  body.add(join(blk, PAINT), join(chr, CHROME), join(sof, SOFT)); for (const z of [-1.27, 1.27]) for (const q of [-1, 1]) wheel(q * .76, z, .335, .2);
  tail = [-1, 1].map(q => { const g = glow(0xff3a20, .9, .5); g.position.set(q * .66, .735, 2.02); body.add(g); return g; });
} else {
  const fr = [], F = (a, b, r) => fr.push(tint(rod(V3(...a), V3(...b), r), .17, .07, .48)), ch = []; F([0, .30, .06], [0, .80, .20], .019); F([0, .30, .06], [0, .68, -.36], .022); F([0, .74, .18], [0, .78, -.34], .019); for (const q of [-1, 1]) { F([q * .055, .33, .52], [q * .03, .30, .06], .011); F([q * .055, .33, .52], [q * .02, .76, .19], .01); F([q * .05, .33, -.54], [q * .035, .66, -.40], .013); } F([0, .64, -.39], [0, .86, -.33], .02);
  ch.push(tint(rod(V3(0, .84, -.33), V3(0, .95, -.34), .014), .6), tint(tube([V3(-.30, .98, -.26), V3(-.2, .97, -.38), V3(0, .95, -.38), V3(.2, .97, -.38), V3(.30, .98, -.26)], .011, 24), .6), tint(new THREE.TorusGeometry(.085, .01, 8, 28).rotateY(PI / 2).translate(.05, .30, .06), .5)); const gr = [-1, 1].map(q => tint(rod(V3(q * .31, .982, -.245), V3(q * .25, .976, -.33), .018), .05)); gr.push(tint(new THREE.SphereGeometry(1, 16, 10).scale(.085, .035, .14).translate(0, .84, .22), .05));
  body.add(join(fr, PAINT), join(ch, CHROME), join(gr, RUBBER)); wheel(0, .52, .33, .045, 1); wheel(0, -.54, .33, .045, 1);
  const fold = (x, y, z) => (noise3(x * 11, y * 13, z * 11) - .5) * .022, coat = (x, y, z) => { let d = cap(x * .8, y, z, [0, .93, .19], [0, 1.26, -.02], .118, .125); d = smin(d, cap(x, y, z, [-.11, 1.29, -.05], [.11, 1.29, -.05], .065, .065), .08); for (const q of [-1, 1]) d = smin(d, min(cap(x, y, z, [q * .15, 1.27, -.06], [q * .29, 1.10, -.16], .06, .047), cap(x, y, z, [q * .29, 1.10, -.16], [q * .285, 1.0, -.29], .046, .036)), .04); return d + fold(x, y, z); };
  const P = [sculpt(coat, [-.4, .76, -.38], [.4, 1.42, .36], .017, (x, y, z) => y > 1.05 && y < 1.085 && abs(x) < .2 ? [.75, .76, .72] : [.62, .135, .035])];
  P.push(sculpt((x, y, z) => smin(ell(x, y, z, [0, 1.475, -.12], [.085, .11, .1]), cap(x, y, z, [0, 1.33, -.06], [0, 1.42, -.1], .05, .05), .03), [-.13, 1.28, -.26], [.13, 1.62, .04], .016, (x, y, z) => z > -.14 && y > 1.40 ? [.07, .04, .022] : [.46, .28, .19]));
  const pack = sculpt((x, y, z) => { const c = cos(.55), s = sin(.55), Y = (y - 1.13) * c + (z - .20) * s, Z = -(y - 1.13) * s + (z - .20) * c; return smin(rbox(x, Y, Z, [0, 0, .02], [.145, .19, .075], .06), rbox(x, Y, Z, [0, -.06, .1], [.1, .085, .035], .03), .03) + fold(x, y, z) * .5; }, [-.2, .84, -.02], [.2, 1.42, .46], .018, (x, y, z) => [.025, .14, .19]); P.push(pack);
  for (const q of [-1, 1]) P.push(tint(new THREE.SphereGeometry(.036, 10, 8).scale(1, .9, 1.3).translate(q * .285, .99, -.29), .46, .28, .19));
  body.add(join(P, SOFT)); const hel = [sculpt((x, y, z) => { let d = max(ell(x, y, z, [0, 1.515, -.115], [.115, .105, .145]), 1.485 - y - (z + .115) * .18); return d; }, [-.15, 1.42, -.3], [.15, 1.66, .07], .0125, () => [.72, .46, .03])]; body.add(join(hel, PAINT));
  const limb = (r1, r2, L, c) => { const m = join([tint(new THREE.CapsuleGeometry(1, 1, 6, 12).scale(1, 1, 1), ...c)], SOFT), g = tint(new THREE.CylinderGeometry(r1, r2, L, 14).translate(0, L / 2, 0), ...c); m.geometry = join([g, tint(new THREE.SphereGeometry(r1, 12, 8).translate(0, L, 0), ...c), tint(new THREE.SphereGeometry(r2, 12, 8), ...c)], SOFT).geometry; body.add(m); return m; };
  legs = [-1, 1].map(q => ({q, a: limb(.056, .074, .40, [.045, .06, .11]), b: limb(.04, .054, .40, [.045, .06, .11]), f: (() => { const m = join([sculpt((x, y, z) => smin(rbox(x, y, z, [0, .035, -.04], [.04, .035, .11], .03), cap(x, y, z, [0, .05, .03], [0, .1, .03], .038, .036), .03), [-.07, -.03, -.19], [.07, .17, .1], .014, (x, y) => y < .012 ? [.7, .7, .68] : [.5, .06, .04])], SOFT); body.add(m); return m; })(), crank: (() => { const m = join([tint(rod(V3(q * .07, 0, 0), V3(q * .08, -.15, 0), .01), .5), tint(new THREE.BoxGeometry(.09, .018, .07).translate(q * .12, -.155, 0), .06)], CHROME); m.position.set(0, .30, .06); body.add(m); return m; })()}));
  const tl = new THREE.Mesh(new THREE.SphereGeometry(.022, 10, 8), new THREE.MeshBasicMaterial({color: new THREE.Color(4, .2, .1)})); tl.position.set(0, .68, .30); body.add(tl); const g = glow(0xff3a20, .5, .5); g.position.set(0, .68, .33); body.add(g); tail = [g];
}
const headlight = new THREE.SpotLight(0xffe2b0, kid ? 30 : 90, 42, .5, .8, 1.6); headlight.position.set(0, .8, kid ? -.6 : -2); headlight.target.position.set(0, -.3, -16); body.add(headlight, headlight.target);

/* where you are looking */
const ringTex = keep('gaze', () => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.translate(128, 128); x.shadowColor = '#fff'; x.shadowBlur = 16; x.strokeStyle = '#fff'; x.lineWidth = 12; x.beginPath(); x.arc(0, 0, 92, 0, 7); x.stroke(); x.lineWidth = 5; for (let i = 0; i < 4; i++) { x.rotate(PI / 2); x.beginPath(); x.moveTo(0, 64); x.lineTo(0, 78); x.stroke(); } x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 15, 0, 7); x.fill(); return new THREE.CanvasTexture(c); });
const gazeM = new THREE.MeshBasicMaterial({map: ringTex, color: new THREE.Color(2.6, 1.55, .5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -4}), gaze = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), gazeM); gaze.renderOrder = 3; scene.add(gaze);
const dots = Array.from({length: 9}, () => { const m = new THREE.Mesh(new THREE.CircleGeometry(.09, 12).rotateX(-PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(1.9, 1.3, .6), transparent: true, opacity: .6, depthWrite: false, fog: false})); m.renderOrder = 3; scene.add(m); return m; });

/* the end of the road: a house with its lights on */
{ const s = LENGTH + (kid ? 40 : 50), x = cx(s) + 11.2, y = ground(x, s) - .1, H = new THREE.Group(), wall = [], roof = [], tr = [], W = 7, D = 6, h = 3; const plaster = (g, k = 1) => tint(g, .60 * k, .52 * k, .41 * k); wall.push(plaster(new THREE.BoxGeometry(W, h + .6, D).translate(0, h / 2, 0))); const sh = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, 2.3)]); wall.push(plaster(new THREE.ExtrudeGeometry(sh, {depth: W, bevelEnabled: false}).rotateY(PI / 2).translate(-W / 2, h + .29, 0)));
  const L = hypot(D / 2 + .5, 2.3 * (D / 2 + .5) / (D / 2)), an = atan(2.3 / (D / 2)); for (const q of [-1, 1]) for (let r = 0; r < 11; r++) for (let i = 0; i < 19; i++) { const t = (r + .5) / 11, k = .7 + R() * .5, g = new THREE.BoxGeometry(.43, .05, L / 11 + .07); g.rotateX(q * an + q * .05); g.translate(-W / 2 - .18 + i * .41 + (r % 2) * .1, h + .36 + 2.3 - t * L * sin(an), q * t * L * cos(an)); roof.push(tint(g, .24 * k, .095 * k, .06 * k)); }
  wall.push(tint(new THREE.BoxGeometry(.8, 2.2, .8).translate(1.9, h + 2.2, .7), .28, .15, .11)); const lit = new THREE.MeshBasicMaterial({color: new THREE.Color(3.6, 2.0, .75), fog: false}); const win = (px, py, pz, w, hh, side) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), lit); m.position.set(px, py, pz); if (side) m.rotation.y = -PI / 2; H.add(m); const e = .04; for (const k of [-.5, 0, .5]) { const v = new THREE.BoxGeometry(side ? .07 : .07, hh + .1, side ? .07 : .07).translate(px + (side ? -e : k * w), py, pz + (side ? k * w : e)), u = new THREE.BoxGeometry(side ? .07 : w + .1, .07, side ? w + .1 : .07).translate(px + (side ? -e : 0), py + k * hh, pz + (side ? 0 : e)); tr.push(tint(v, .55, .5, .42), tint(u, .55, .5, .42)); } const gl = glow(0xffb050, 3.2, .35); gl.position.set(px + (side ? -.5 : 0), py, pz + (side ? 0 : .5)); H.add(gl); };
  for (const px of [-2.2, 2.2]) win(px, 1.6, D / 2 + .012, 1.05, 1.15, 0); for (const pz of [-1.5, 1.5]) win(-W / 2 - .012, 1.6, pz, 1.0, 1.15, 1); tr.push(tint(new THREE.BoxGeometry(1.05, 2.15, .08).translate(0, 1.05, D / 2 + .02), .06, .13, .14)); H.add(join(wall, std({roughness: .92, map: SOFT.map})), join(roof, std({roughness: .85})), join(tr, std({roughness: .7}))); H.position.set(x, y, -s); H.rotation.y = .22; scene.add(H); const pl = new THREE.PointLight(0xffa850, 60, 22, 1.7); pl.position.set(x - 5.5, y + 2, -s + 4); scene.add(pl); }

/* dust */
const PN = 160, pp = new Float32Array(PN * 3), pd = new Float32Array(PN * 2), pv = Array.from({length: PN}, () => ({x: 0, y: 0, z: 0, l: 9, m: 1, s: 1})); let pi = 0; const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('d', new THREE.BufferAttribute(pd, 2)); const px = {value: 1};
const dust = new THREE.Points(pg, new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {px, uN: U.uN}, vertexShader: 'attribute vec2 d; uniform float px; varying float a; varying vec2 o; void main(){ a=d.y; o=position.xz*.1; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=a>0.?min(300.,d.x*px/max(.5,-p.z)):0.; }', fragmentShader: `uniform sampler2D uN; varying float a; varying vec2 o; void main(){ vec2 q=gl_PointCoord-.5; float r=length(q), n=texture2D(uN,gl_PointCoord*.16+o).r; gl_FragColor=vec4(vec3(.46,.34,.23),a*smoothstep(.5,.05,r+(.5-n)*.35));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`})); dust.frustumCulled = false; dust.renderOrder = 4; scene.add(dust);
const puff = (p, vx, vy, vz, s, m) => { const i = pi++ % PN; pp.set([p.x, p.y, p.z], i * 3); Object.assign(pv[i], {x: vx, y: vy, z: vz, l: 0, m, s}); };

/* ---------- drawing ---------- */
const A = V3(0, 0, 0), B = V3(0, 0, 0), C = V3(0, 0, 0), cam = {x: 0, h: 0, k: 0}; let seen = null, shake = 0, roll = 0, spin = 0, clock = 0, coast = 0, last = 0, jolt = 0, ringA = 1, tall = true;
function lay(s) { seen = s; coast = 0; last = 0; cam.x = 0; for (const b of boulders) scene.remove(b.m);
  boulders = s.rocks.map((r, i) => { const m = new THREE.Group(), g = new THREE.Mesh(stones[i % 5], STONE), z = (kid ? .58 : .8) + hash(i, 3) * .22; g.scale.setScalar(z); g.rotation.set(0, hash(i, 7) * 7, 0); g.castShadow = g.receiveShadow = true; m.add(g); for (let j = 0; j < 7; j++) { const c = new THREE.Mesh(stones[j % 5], STONE), a = hash(i, j + 20) * 7, d = z * (1.0 + hash(i, j + 60) * 1.1), k = .05 + hash(i, j + 9) * .12; c.position.set(cos(a) * d, k * .5, sin(a) * d); c.scale.setScalar(k); c.castShadow = true; m.add(c); } at(r.y * UNIT, (r.x - .5) * WIDE, m.position); g.position.y = z * .48; scene.add(m); return {r, m, g, z, v: null}; }); }
const limbTo = (m, a, b) => { m.position.copy(a); m.quaternion.setFromUnitVectors(UP, C.copy(b).sub(a).normalize()); };
return {
  size(w, h, ratio) { tall = w / h < .8; camera.aspect = w / h; camera.fov = tall ? 58 : 44; camera.near = .2; camera.far = 3000; camera.updateProjectionMatrix(); px.value = h * ratio / (2 * Math.tan(camera.fov * PI / 360)); },
  bump(r) { jolt = 1; shake = reduced ? .1 : .55; const b = boulders.find(b => b.r === r); if (!b) return; b.v = V3((r.side || 1) * (3.2 + random()), 2.6, -5 - random() * 3); for (let i = 0; i < 16; i++) puff(b.m.position.clone().add(V3((random() - .5), .3 + random() * .5, .6)), (random() - .5) * 4, 1 + random() * 2, -5 - random() * 5, .3 + random() * .45, .6 + random() * .8); },
  // the two screen edges of the gaze line, so a finger can be turned into a place on the road
  across(s) { const d = s.dist * UNIT + 1.45 * UNIT, a = at(d, (.14 - .5) * WIDE, A).project(camera).x, b = at(d, (.86 - .5) * WIDE, B).project(camera).x; return [(a + 1) / 2, (b + 1) / 2]; },
  draw(s, dt) {
    if (s !== seen) lay(s); clock += dt; U.uT.value = clock;
    if (s.done) { const v = max(0, (coast < 20 ? s.pace * UNIT : 0) * (1 - coast / 15)); coast = min(13, coast + dt * max(.5, v)); }
    const d = s.dist * UNIT + coast, go = d - last; last = d; const lat = (s.car - .5) * WIDE, aim = (s.look - .5) * WIDE, turn = clamp((aim - lat) * .11, -.34, .34) * (s.done ? exp(-coast) : 1);
    at(d, lat, rider.position); const yaw = -atan(slope(d)) - turn * (kid ? .5 : .42); rider.rotation.set(0, yaw, 0); jolt *= exp(-dt * 5);
    roll += ((kid ? -turn * 1.1 : turn * .22) - roll) * min(1, dt * 7); body.rotation.set(atan(grade(d)) + jolt * .09 * sin(clock * 38) + (kid ? 0 : .004 * sin(clock * 9)), 0, roll); body.position.y = jolt * .1 * abs(sin(clock * 24)) + (kid ? 0 : .006 * sin(clock * 23) * min(1, go * 9)) + .02;
    for (const w of wheels) w.rotation.x -= go / w.r; if (kid) wheels[1].rotation.y = 0;
    if (legs) { spin += go * .62; for (const l of legs) { const a = spin + (l.q > 0 ? PI : 0), ped = V3(l.q * .12, .30 - cos(a) * .155, .06 + sin(a) * .155); l.crank.rotation.x = a; const hip = V3(l.q * .085, .90, .19), ank = ped.clone().add(V3(0, .09, .035)), D = ank.clone().sub(hip), len = min(D.length(), .795), c = (len / 2), hgt = sqrt(max(0, .16 - c * c)), mid = hip.clone().addScaledVector(D.normalize(), c), fw = V3(0, D.z, -D.y).normalize(); if (fw.z > 0) fw.negate(); const knee = mid.addScaledVector(fw, hgt); knee.x += l.q * .03; limbTo(l.a, hip, knee); limbTo(l.b, knee, ank); l.f.position.copy(ped).add(V3(0, .01, 0)); l.f.rotation.x = .15 + .22 * sin(a); } }
    const k = s.done ? 1.6 : 1; for (const g of tail) g.material.opacity = (.42 + .05 * sin(clock * 30) + (s.done ? .45 : jolt * .4)) * .9 * min(1.2, k);
    for (const b of boulders) { b.m.visible = b.r.y * UNIT > d - 24 && b.r.y * UNIT < d + 320; if (b.v) { b.v.y -= 9.8 * dt; b.m.position.addScaledVector(b.v, dt); b.g.rotation.x += b.v.z * dt * .9; b.g.rotation.z -= b.v.x * dt * .9; const s2 = -b.m.position.z, fl = (abs(b.m.position.x - cx(s2)) < 5.2 ? cy(s2) : ground(b.m.position.x, s2)); if (b.m.position.y < fl) { b.m.position.y = fl; b.v.y = abs(b.v.y) * .3; b.v.x *= .8; b.v.z *= .8; if (b.v.length() < .4) b.v = null; } } }
    // gaze
    ringA += ((s.done ? 0 : 1) - ringA) * min(1, dt * 5); const gs = d + 1.45 * UNIT; at(gs, aim, gaze.position); gaze.position.y += .05; gaze.scale.set(1, 1, 1.5).multiplyScalar((kid ? 1.5 : 2.3) * (1 + .05 * sin(clock * 4.5))); gaze.rotation.y = -atan(slope(gs)); gazeM.opacity = ringA;
    dots.forEach((m, i) => { const t = (i + 1.2) / 11, q = d + (kid ? 1 : 2.4) + t * (1.45 * UNIT - (kid ? 2 : 4.6)); at(q, mix(lat, aim, t * t * (3 - 2 * t)), m.position); m.position.y += .045; m.material.opacity = ringA * .5 * (.5 + t * .5); m.scale.setScalar(kid ? .65 : 1); });
    // dust
    if (dt && !s.done && abs(lat) > 3.1 && random() < dt * 40) puff(at(d - (kid ? .5 : 1.9), lat + Math.sign(lat) * .7), 0, .5 + random() * .5, 1, .4 + random() * .5, .6 + random() * .6);
    for (let i = 0; i < PN; i++) { const p = pv[i]; if (p.l >= p.m) { pd[i * 2 + 1] = 0; continue; } p.l += dt; const u = p.l / p.m; pp[i * 3] += p.x * dt; pp[i * 3 + 1] += p.y * dt; pp[i * 3 + 2] += p.z * dt; p.y -= dt * 1.2; p.x *= exp(-dt * 2); p.z *= exp(-dt * 2); pd[i * 2] = p.s * (1 + u * 2.2); pd[i * 2 + 1] = smooth(0, .12, u) * (1 - u) * .26; } pg.attributes.position.needsUpdate = pg.attributes.d.needsUpdate = true;
    // camera: close behind, a little above, leaning into the bend
    const back = (kid ? 4.9 : 8.4) * (tall ? 1 : .86), up = (kid ? 2.35 : 3.75) * (tall ? 1 : .78); cam.x += (lat * .74 - cam.x) * min(1, dt ? dt * 4 : 1); shake *= exp(-dt * 4.5); const q = d - back; at(q, cam.x, camera.position); camera.position.y = max(mix(cy(q), cy(d), .5) + up, cy(q) + 1.4) + (random() - .5) * shake * .3; camera.position.x += (random() - .5) * shake * .3;
    at(d + (kid ? 9 : 15), cam.x * .62 + aim * .12, A); A.y += tall ? (kid ? .55 : .5) : (kid ? .25 : .1); camera.up.set(roll * (kid ? -.10 : .12), 1, 0).normalize(); camera.lookAt(A); camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    ridges.position.set(camera.position.x, cy(d) - 8, camera.position.z); at(d + 17, 0, B); const g = 1.1; B.x = Math.round(B.x / g) * g; B.z = Math.round(B.z / g) * g; sun.target.position.copy(B); sun.position.copy(B).addScaledVector(SUN, 90);
    renderer.render(scene, camera);
  },
  dispose() { scene.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material) { for (const v of Object.values(o.material)) v?.isTexture && v.dispose(); o.material.dispose(); } if (o.isLight) o.dispose?.(); }); NT.dispose(); env.dispose(); }
};
}
