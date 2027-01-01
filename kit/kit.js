// Shared tools for the realistic 3D games: noise, surfaces made in code, and modelling helpers.
// Built once into kit.js with three.js, so each game file stays small. Use as window.KIT.
const kept = {}, keep = (name, make) => kept[name] || (kept[name] = make());
const {sin, cos, sqrt, abs, min, max, PI, floor, exp, atan2, hypot, random} = Math;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const wrapA = a => atan2(sin(a), cos(a));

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
const noiseTexture = aniso => {
const NS = 512; return keep('noise', () => {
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
  t.generateMipmaps = true; t.anisotropy = min(8, aniso); t.needsUpdate = true; return t;
});
};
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
  const Q = 4; for (let k = 0; k < c; k += Q) for (let j = 0; j < b; j += Q) for (let i = 0; i < a; i += Q) {
    const m = f(lo[0] + (i + 1.5) * s, lo[1] + (j + 1.5) * s, lo[2] + (k + 1.5) * s), far = abs(m) > s * 6.5; // well away from the surface: one sample will do
    for (let z = k; z < min(k + Q, c); z++) for (let y = j; y < min(j + Q, b); y++) for (let x = i; x < min(i + Q, a); x++) F[id(x, y, z)] = far ? m : f(lo[0] + x * s, lo[1] + y * s, lo[2] + z * s);
  }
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
const std = o => new THREE.MeshStandardMaterial({vertexColors: true, ...o});
const glowTex = (() => { const n = 128, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = hypot(x - 63.5, y - 63.5) / 64, v = max(0, exp(-r * r * 14) * .55 + exp(-r * 4.6) * .5 - .012) * smooth(1, .7, r), i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = min(1, v) * 255; } const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
const glow = (c, s, o) => { const p = new THREE.Sprite(new THREE.SpriteMaterial({map: glowTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: o, fog: false})); p.scale.setScalar(s); return p; };
/* ---------- haze and light shared by every outdoor scene ---------- */
// Distance fog that glows toward the sun. Call before any material is compiled.
function haze(sunDir, density, far, glowC) {
  const v = a => `vec3(${a.map(n => n.toFixed(4)).join(',')})`;
  THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogV;\n#endif';
  THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogV = mvPosition.xyz;\n#endif';
  THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor; varying vec3 vFogV; uniform float fogDensity;\n#endif';
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
    { float fd = length(vFogV), fs = max(dot(vFogV/fd, (viewMatrix*vec4(${v(sunDir.toArray())},0.)).xyz), 0.);
      float fa = 1. - exp(-pow(fd*fogDensity, 1.5));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, ${v(glowC)}, pow(fs, 7.)*.75 + pow(fs, 2.)*.2), fa); }
  #endif`;
  return new THREE.FogExp2(new THREE.Color(...far), density);
}
// A card of leaves: many small leaves on twigs, with its own alpha.
function leafCard(seed, kind) {
  return keep('leaf' + kind + seed, () => {
    const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); let s = seed * 997 + 13; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const leaf = (X, Y, a, l, w, L) => { x.save(); x.translate(X, Y); x.rotate(a); x.fillStyle = `rgb(${L * 1.0 | 0},${L * 1.0 | 0},${L * 1.0 | 0})`; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(w, -l * .5, 0, -l); x.quadraticCurveTo(-w, -l * .5, 0, 0); x.fill(); x.restore(); };
    if (kind === 'grass') for (let i = 0; i < 120; i++) { const X = n * (.06 + R() * .88), h = n * (.35 + R() * .6) * (1 - abs(X / n - .5) * .9), b = (R() - .5) * 70, w = 1.6 + R() * 3, L = 120 + R() * 135; x.fillStyle = `rgb(${L | 0},${L | 0},${L | 0})`; x.beginPath(); x.moveTo(X - w, n); x.quadraticCurveTo(X, n - h * .6, X + b, n - h); x.quadraticCurveTo(X + w, n - h * .5, X + w, n); x.fill(); }
    else if (kind === 'pine') for (let k = 0; k < 9; k++) { const Y = n * (.14 + k * .095), side = k % 2 ? 1 : -1, len = n * .47 * (1 - abs(k - 3.5) * .09); for (const q of [side, -side]) for (let t = 0; t < 1; t += .028) { const X = n / 2 + q * t * len, y = Y + t * t * 26; for (const d of [-1, 1]) leaf(X, y, d * (1.1 + R() * .7) + (q > 0 ? 1.1 : -1.1), 13 + R() * 12, 3.4, 105 + R() * 150); } }
    else for (let i = 0; i < 560; i++) { const a = R() * 7, r = Math.pow(R(), .62) * n * .41; leaf(n / 2 + cos(a) * r, n / 2 + sin(a) * r, R() * 7, 13 + R() * 15, 5 + R() * 5, 95 + R() * 160); }
    const d = x.getImageData(0, 0, n, n), p = d.data; for (let i = 0; i < p.length; i += 4) if (!p[i + 3]) p[i] = p[i + 1] = p[i + 2] = 150; x.putImageData(d, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  });
}
// Leaves let low sun through them, so they glow when it is behind.
function leafMaterial(map, sunDir, amount = 1) {
  const m = new THREE.MeshStandardMaterial({map, vertexColors: true, alphaTest: .42, side: THREE.DoubleSide, roughness: .78});
  m.customProgramCacheKey = () => 'leaf' + amount + sunDir.x;
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
    .replace('#include <opaque_fragment>', `{ vec3 sd = (viewMatrix*vec4(${sunDir.toArray().map(n => n.toFixed(4)).join(',')},0.)).xyz; float bt = pow(max(dot(-normalize(vViewPosition), sd), 0.), 3.); outgoingLight += diffuseColor.rgb*vec3(1.,.66,.3)*bt*${(2.2 * amount).toFixed(2)}; }\n#include <opaque_fragment>`); };
  return m;
}

/* ---------- outdoors: sky, far ridges, trees and grass, tuned by each game ---------- */
function seeded(n) { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
// o: sun (direction), zen, hor, warm (sky colours), lit, dim (cloud colours), fog (density), far, near (fog colours), sunColor, sunI, env, ridges, earth
function outdoors(renderer, scene, o) {
  const S = o.sun, v = a => `vec3(${a.map(n => (+n).toFixed(4)).join(',')})`, U = {uN: {value: keep('noise', () => noiseTexture(8))}, uT: {value: 0}};
  scene.fog = haze(S, o.fog, o.far, o.near);
  const SKYF = `uniform sampler2D uN; uniform float uT; const vec3 S=${v(S.toArray())};
  vec3 sky(vec3 d){ float y=max(d.y,0.), sd=max(dot(d,S),0.), hz=max(dot(normalize(vec3(d.x,.001,d.z)),normalize(vec3(S.x,0.,S.z))),0.);
    vec3 c=mix(${v(o.hor)},${v(o.zen)},smoothstep(0.,.62,pow(y,.72))); c=mix(c,${v(o.warm)},pow(hz,2.4)*exp(-y*4.4)*.95);
    vec2 q=d.xz/(y+.22); float a=texture2D(uN,q*vec2(.10,.19)+uT*.0012).r, b=texture2D(uN,q*vec2(.31,.52)+a*.14+uT*.002).r, m=a*.66+b*.34;
    float cl=smoothstep(.50,.78,m)*smoothstep(.02,.2,y), rim=smoothstep(.50,.60,m)*(1.-smoothstep(.62,.80,m));
    vec3 cc=mix(${v(o.dim)},${v(o.lit)},pow(hz,1.6)*.85); cc=mix(cc,cc*.62,smoothstep(.62,.86,m)); c=mix(c,cc,cl*.8); c+=rim*pow(sd,5.)*${v(o.lit)}*.55*smoothstep(.02,.15,y);
    c+=pow(sd,12.)*${v(o.warm)}*.32+smoothstep(.99975,.9999,sd)*${v(o.warm)}*${(o.disc ?? 22).toFixed(1)}+pow(sd,900.)*${v(o.warm)}*1.5; return c; }`;
  const out = `#include <tonemapping_fragment>
    #include <colorspace_fragment>`;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(5, 40, 24), new THREE.ShaderMaterial({uniforms: U, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 v; void main(){ v=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }', fragmentShader: `varying vec3 v; ${SKYF} void main(){ gl_FragColor=vec4(sky(normalize(v)),1.);
    ${out}
  }`})); dome.frustumCulled = false; dome.renderOrder = -3;
  const s = new THREE.Scene(); s.add(dome); const f = new THREE.Mesh(new THREE.CircleGeometry(4.6, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(...(o.earth || [.1, .1, .07]))})); f.position.y = -.5; s.add(f); const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(s, .015); pm.dispose(); scene.environment = env.texture; scene.environmentIntensity = o.env ?? 1; scene.add(dome);
  const sun = new THREE.DirectionalLight(new THREE.Color(...o.sunColor), o.sunI); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = .05; sun.shadow.radius = 3; const b = o.box || [30, 22]; Object.assign(sun.shadow.camera, {left: -b[0], right: b[0], top: b[1], bottom: -b[1], near: 1, far: 190}); scene.add(sun, sun.target);
  const ridges = new THREE.Group(); scene.add(ridges);
  (o.ridges || [[620, 62, 0], [980, 130, 3.1], [1500, 250, 7.7]]).forEach(([dist, hgt, q0], k) => {
    const P = [], H = [], I = [], n = 220; for (let i = 0; i <= n; i++) { const a = (i / n - .5) * 3.3, q = Math.pow(fbm3(a * 5 + q0, q0, 0, 6), 1.25) * 1.7 * hgt; for (const t of [0, 1]) { P.push(sin(a) * dist, t ? q : -60, -cos(a) * dist); H.push(t ? q / hgt : -.2); } if (i < n) { const b = i * 2; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('h', new THREE.Float32BufferAttribute(H, 1)); g.setIndex(I);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms: {...U, k: {value: k}}, vertexShader: 'attribute float h; varying float vh; varying vec3 v; void main(){ vh=h; v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying float vh; varying vec3 v; uniform float k; ${SKYF} void main(){ vec3 hz=sky(normalize(vec3(v.x,10.,v.z))); float n=texture2D(uN,vec2(atan(v.x,-v.z)*2.5,vh*.35)).r; vec3 c=mix(${v(o.hill || [.115, .145, .19])},${v(o.zen)},k*.3)*(.75+n*.5); float f=mix(.40,.78,k*.5)+(1.-smoothstep(-.1,.55,vh))*.5; gl_FragColor=vec4(mix(c,hz,min(f,1.)),1.);
      ${out}
    }`})); m.frustumCulled = false; m.renderOrder = -2 + (2 - k) * .1; ridges.add(m);
  });
  return {U, sun, ridges, env, follow(p, eye) { ridges.position.set(eye.x, p.y - 8, eye.z); sun.target.position.set(Math.round(p.x), p.y, Math.round(p.z)); sun.position.copy(sun.target.position).addScaledVector(S, 90); }};
}
// Standard material with noise-driven colour, roughness and bumps. The code reads vW (world place) and vR (own coordinates).
function painted(U, key, o) { const m = new THREE.MeshStandardMaterial(o.mat || {}); m.customProgramCacheKey = () => 'painted' + key; m.onBeforeCompile = s => { s.uniforms.uN = U.uN;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 rd; varying vec2 vR; varying vec3 vW;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvR=rd; vec4 wp=vec4(position,1.);\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;\n#endif\nvW=(modelMatrix*wp).xyz;`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vR; varying vec3 vW; uniform sampler2D uN; float rgh=1.; ${o.pars || ''}`).replace('#include <color_fragment>', `#include <color_fragment>\n${o.color}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rgh;').replace('#include <normal_fragment_maps>', o.bump || ''); }; return m; }
const withRd = g => { if (!g.attributes.rd) g.setAttribute('rd', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; };
// a flat sheet of ground. f(x, z) gives the height
function sheet(xs, zs, f) { const P = [], D = [], I = [], w = xs.length; zs.forEach((z, r) => xs.forEach((x, i) => { P.push(x, f ? f(x, z) : 0, z); D.push(x, z); if (r && i) { const k = r * w + i; I.push(k - w - 1, k - 1, k - w, k - w, k - 1, k); } })); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('rd', new THREE.Float32BufferAttribute(D, 2)); g.setIndex(I); g.computeVertexNormals(); return g; }
function treeGeo(n, kind, R) {
  const P = [], N = [], UV = [], C = [], I = [], card = (c, a, b, w, h, nn, sh) => { const k = P.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(c[0] + a[0] * u * w + b[0] * v * h, c[1] + a[1] * u * w + b[1] * v * h, c[2] + a[2] * u * w + b[2] * v * h); N.push(...nn); UV.push((u + 1) / 2, (v + 1) / 2); C.push(...sh); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const nrm = v => { const l = hypot(...v) || 1; return v.map(t => t / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  if (kind === 'pine') { const H = 9 + R() * 4; for (let y = .14; y < .99; y += .034) { const r = Math.pow(1 - y, .82) * 2.5 + .18, m = max(4, floor(4 + r * 2.6)); for (let j = 0; j < m; j++) { const a = R() * 7, out = [cos(a), -.34 - R() * .2, sin(a)], sd = nrm([-sin(a), (R() - .5) * .5, cos(a)]), b = nrm(out), q = .55 + R() * .4, s = .55 + y * .5 + R() * .22; card([cos(a) * r * .5, y * H - r * .12, sin(a) * r * .5], sd, [-b[0], -b[1], -b[2]], r * .44 + .25, r * .62 * q + .2, nrm([cos(a), .55, sin(a)]), [.10 * s, .165 * s, .075 * s]); } } n.h = H; }
  else { const bush = kind === 'bush', H = bush ? .9 : 4.6 + R() * 1.6, rx = bush ? 1.1 : 2.3 + R() * .8, ry = bush ? .85 : 2.5 + R(), blobs = Array.from({length: bush ? 3 : 7}, () => [(R() - .5) * rx * 1.1, (R() - .5) * ry * 1.1, (R() - .5) * rx * 1.1, .55 + R() * .3]);
    const warm = R(); for (let j = 0; j < (bush ? 34 : 125); j++) { const b = blobs[j % blobs.length], a = R() * 7, e = Math.acos(R() * 1.75 - .75), d = [cos(a) * sin(e), cos(e), sin(a) * sin(e)], r = b[3] * (bush ? .8 : 1.55) * (.7 + R() * .4), c = [b[0] + d[0] * r, H + b[1] + d[1] * r, b[2] + d[2] * r], t = nrm([R() - .5, R() - .5, R() - .5]), v = nrm(cr(d, t)), w = cr(v, d), s = (.55 + R() * .5) * (.62 + .5 * smooth(-1.6, 1.8, (c[1] - H) / ry * 1.5)), sz = bush ? .42 : .74 + R() * .3;
      card(c, v, nrm([w[0] + d[0] * .4, w[1] + d[1] * .4, w[2] + d[2] * .4]), sz, sz, nrm([d[0] + b[0] * .25, d[1] + .35, d[2] + b[2] * .25]), [mix(.14, .30, warm) * s, mix(.19, .20, warm) * s, .05 * s]); } n.h = H; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}

// spots: [x, y, z, kind number]. Returns the meshes, in clumps so that unseen ones are skipped.
function plant(scene, spots, sun, o = {}) {
  const R = seeded(o.seed || 77), bark = new THREE.MeshStandardMaterial({color: new THREE.Color(.085, .06, .045), roughness: .95}), glowy = o.glow ?? 1, LEAF = {pine: leafMaterial(leafCard(3, 'pine'), sun, .8 * glowy), oak: leafMaterial(leafCard(5, 'leaf'), sun, 1.25 * glowy), bush: leafMaterial(leafCard(5, 'leaf'), sun, 1.2 * glowy)}; LEAF.pine.alphaTest = .22; if (o.tint) for (const m of Object.values(LEAF)) m.color.setRGB(...o.tint);
  const kinds = (o.kinds || ['oak', 'pine', 'oak', 'bush', 'pine', 'oak']).map(k => { const n = {}, g = treeGeo(n, k, R); let t = null; if (k !== 'bush') { const H = k === 'pine' ? n.h * .96 : n.h + .8, L = [new THREE.CylinderGeometry(.04, k === 'pine' ? .17 : .24, H, 9, 4).translate(0, H / 2 - .2, 0)]; if (k === 'oak') for (let i = 0; i < 5; i++) { const a = i * 1.3 + R(); L.push(rod(V3(0, n.h * .5 + i * .18, 0), V3(cos(a) * 1.3, n.h * .5 + 1.5 + i * .2, sin(a) * 1.3), .085, .025, 6)); } t = join(L, bark).geometry; } return {k, g, t}; });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = V3(0, 1, 0), groups = new Map(), all = []; for (const p of spots) { const k = p[3] % kinds.length + ':' + floor(p[2] / (o.clump || 60)); groups.has(k) ? groups.get(k).push(p) : groups.set(k, [p]); }
  for (const [k, list] of groups) { const K = kinds[+k.split(':')[0]], lv = new THREE.InstancedMesh(K.g, LEAF[K.k], list.length), tr = K.t && new THREE.InstancedMesh(K.t, bark, list.length); list.forEach(([x, y, z, , sc = 1], i) => { const s = ((K.k === 'bush' ? .7 : .8) + R() * .6) * sc; M.compose(V3(x, y - .1, z), Q.setFromAxisAngle(UP, R() * 7), V3(s, s * (.9 + R() * .25), s)); lv.setMatrixAt(i, M); tr?.setMatrixAt(i, M); }); for (const m of [lv, tr]) if (m) { m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); all.push(m); } }
  return all;
}
// n tufts of grass in one mesh. place(R) returns [x, y, z, height, [r, g, b]]
function grass(scene, n, sun, place, o = {}) {
  const R = seeded(o.seed || 9), g = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), one = [g, g.clone().rotateY(PI / 2)].map(t => { const q = t.attributes.normal, c = []; for (let i = 0; i < 4; i++) { q.setXYZ(i, 0, 1, 0); const y = t.attributes.position.getY(i), k = mix(.5, 1, y); c.push(k, k, k * .95); } t.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return t; }), m = new THREE.InstancedMesh(join(one, null).geometry, keep('grassmat' + sun.x, () => { const q = leafMaterial(leafCard(8, 'grass'), sun, .42); q.alphaTest = .3; return q; }), n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = V3(0, 1, 0), C = new THREE.Color();
  for (let i = 0; i < n; i++) { const [x, y, z, h, c] = place(R); M.compose(V3(x, y - .03, z), Q.setFromAxisAngle(UP, R() * 7), V3(h * 1.5, h * (.7 + R() * .6), h * 1.5)); m.setMatrixAt(i, M); m.setColorAt(i, C.setRGB(...c)); } m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); return m;
}
const cloth = () => keep('softcloth', () => { const f0 = surface(128, (u, v) => { const f = fbm2(u, v, 4, 4, 41); return [.8 + f * .3, .8 + f * .3, .8 + f * .3, f * 3, .75]; }, 1); return std({...f0, normalScale: new THREE.Vector2(.5, .5)}); });

/* ---------- a person, seen from behind, facing -z ---------- */
function person(kid, o = {}) {
  const SOFT = cloth(), root = new THREE.Group(), hips = new THREE.Group(), chest = new THREE.Group(), head = new THREE.Group(); root.add(hips); hips.position.y = .90; hips.add(chest); chest.add(head); head.position.y = .60;
  const coat = o.coat || [.62, .20, .045], pack = o.pack || [.035, .075, .15], jean = [.045, .06, .11], skin = [.46, .28, .19], fold = (x, y, z) => (noise3(x * 10 + 3, y * 12, z * 10) - .5) * .026;
  const torso = keep('torso' + coat, () => sculpt((x, y, z) => { let d = cap(x * .78, y, z, [0, .02, 0], [0, .40, 0], .138, .142); d = smin(d, cap(x, y, z, [-.14, .46, .0], [.14, .46, .0], .08, .08), .1); d = smin(d, cap(x, y, z, [0, .5, .01], [0, .56, .0], .07, .066), .05); d = smin(d, ell(x, y, z, [0, .50, .085], [.12, .075, .07]), .05); return max(d, -.07 - y) + fold(x, y, z); }, [-.3, -.12, -.24], [.3, .68, .26], .019, (x, y, z) => { const k = (y < -.03 ? .6 : 1) * (abs(x) < .008 && z < 0 ? .6 : 1); return coat.map(c => c * k); }));
  const bag = keep('pack' + pack, () => sculpt((x, y, z) => { let d = rbox(x, y, z, [0, .24, .22], [.155, .215, .085], .07); d = smin(d, rbox(x, y, z, [0, .15, .30], [.115, .1, .045], .035), .025); return d + fold(x, y, z) * .5; }, [-.22, -.04, .08], [.22, .52, .42], .018, (x, y, z) => abs(abs(x) - .075) < .014 && z > .2 && y > .05 ? [.30, .2, .1] : y > .36 && y < .375 ? pack.map(c => c * .4) : pack));
  const hd = keep('head' + !!kid, () => sculpt((x, y, z) => { let d = smin(ell(x, y, z, [0, .15, -.005], [.082, .112, .1]), cap(x, y, z, [0, -.02, .005], [0, .07, 0], .052, .05), .03); for (const q of [-1, 1]) d = smin(d, ell(x, y, z, [q * .084, .135, 0], [.014, .03, .02]), .01); const hair = max(ell(x, y, z, [0, .175, .01], [.097, .108, .114]), .1 - y - max(0, -z) * 1.1 + (z > 0 ? -.045 : 0)) + (noise3(x * 60, y * 34, z * 60) - .5) * .008; return min(d, hair); }, [-.13, -.09, -.15], [.13, .33, .16], .0115, (x, y, z) => { const h = max(ell(x, y, z, [0, .175, .01], [.097, .108, .114]), .1 - y - max(0, -z) * 1.1 + (z > 0 ? -.045 : 0)) < .004; const n = .7 + noise3(x * 70, y * 20, z * 70) * .6; return h ? [.055 * n, .032 * n, .02 * n] : skin; }));
  chest.add(join([torso.clone(), bag.clone()], SOFT)); head.add(join([hd.clone()], SOFT));
  if (kid) { head.scale.setScalar(1.17); const c = keep('cap', () => sculpt((x, y, z) => min(max(ell(x, y, z, [0, .185, .005], [.104, .108, .12]), .165 - y), rbox(x, y, z, [0, .172, -.14], [.075, .009, .07], .009)), [-.13, .14, -.24], [.13, .32, .15], .012, () => [.75, .47, .04])); head.add(join([c.clone()], SOFT)); }
  const seg = (r1, r2, L, c) => { const g = tint(new THREE.CylinderGeometry(r1, r2, L, 14, 5).translate(0, -L / 2, 0), ...c), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (noise3(p.getX(i) * 14, p.getY(i) * 16, p.getZ(i) * 14 + r1 * 90) - .5) * .22; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return [g, tint(new THREE.SphereGeometry(r1 * 1.02, 12, 9), ...c), tint(new THREE.SphereGeometry(r2 * 1.02, 12, 9).translate(0, -L, 0), ...c)]; };
  const limb = (parent, x, y, a, b, end) => { const A = new THREE.Group(), E = new THREE.Group(); A.position.set(x, y, 0); parent.add(A); A.add(join(seg(...a), SOFT)); E.position.y = -a[2]; A.add(E); E.add(join([...seg(...b), ...end], SOFT)); return [A, E]; };
  const fist = () => [tint(new THREE.SphereGeometry(.041, 12, 9).scale(.85, 1.25, 1).translate(0, -.285, -.005), ...skin)], shoe = () => [keep('shoe', () => sculpt((x, y, z) => smin(rbox(x, y, z, [0, .04, -.05], [.046, .042, .125], .035), cap(x, y, z, [0, .07, .03], [0, .13, .03], .046, .046), .04), [-.07, -.02, -.2], [.07, .2, .11], .0155, (x, y) => y < .016 ? [.55, .53, .48] : [.16, .085, .045])).clone().translate(0, -.47, 0)];
  const aL = limb(chest, -.215, .455, [.062, .05, .27, coat], [.05, .04, .24, coat], fist()), aR = limb(chest, .215, .455, [.062, .05, .27, coat], [.05, .04, .24, coat], fist()), lL = limb(hips, -.088, -.02, [.088, .066, .41, jean], [.064, .05, .40, jean], shoe()), lR = limb(hips, .088, -.02, [.088, .066, .41, jean], [.064, .05, .40, jean], shoe());
  root.scale.setScalar(kid ? .84 : 1); let t = 0, duck = 0, air = 0, run = 0;
  // rate: steps per second in radians. run: 0 standing, .45 walking, 1 running
  root.pose = (dt, p) => { const e = (a, b, k) => a + (b - a) * (1 - exp(-dt * k)); t += dt * (p.rate || 0); duck = e(duck, p.duck ? 1 : 0, 15); air = e(air, p.air ? 1 : 0, 13); run = e(run, p.run || 0, 9); const f = (1 - duck) * (1 - air) * run, s = sin(t), c = cos(t), idle = (1 - run) * (1 - duck);
    lL[0].rotation.x = s * .95 * f - air * .15 + duck * 1.5; lR[0].rotation.x = -s * .95 * f + air * .95 + duck * 1.25; lL[1].rotation.x = -(.12 + max(0, c) * 1.25) * f - air * 1.3 - duck * .5; lR[1].rotation.x = -(.12 + max(0, -c) * 1.25) * f - air * 1.2 - duck * 1.7;
    const sw = mix(.6, .95, run); aL[0].rotation.x = -s * sw * f + air * 2.0 - duck * .7; aR[0].rotation.x = s * sw * f + air * 1.5 - duck * .7; aL[0].rotation.z = -.14 - air * .45 - duck * .5; aR[0].rotation.z = .14 + air * .45 + duck * .5; aL[1].rotation.x = aR[1].rotation.x = mix(.18, 1.35, run * run) * (1 - air) + air * .5 + .1;
    hips.position.y = .90 + abs(c) * .05 * f - duck * .52 - idle * .004 * sin(t * .3); hips.rotation.x = -.16 * run * (1 - duck) + duck * .85; hips.position.z = duck * .12; chest.rotation.y = -s * .12 * f; hips.rotation.y = s * .07 * f; head.rotation.x = .1 * run - duck * .75; hips.rotation.z = (p.lean || 0) * -.2; root.rotation.z = 0; };
  root.pose(.001, {}); return root;
}

/* ---------- a small car. Returns a group with .roll(metres) ---------- */
function smallCar(red) {
  const body = new THREE.Group(), wheels = [], PAINT = new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: .34, clearcoat: 1, clearcoatRoughness: .07, envMapIntensity: 1.25}), GLASS = new THREE.MeshPhysicalMaterial({color: 0x0b1013, roughness: .06, metalness: .2, clearcoat: 1, envMapIntensity: 1.5}), RUBBER = std({roughness: .82}), CHROME = std({roughness: .2, metalness: .9});
  const wheel = (x, z, r, w, spokes) => { const g = new THREE.Group(), t = [tint(new THREE.TorusGeometry(r - w * .5, w * .5, 12, 40).rotateY(PI / 2).scale(spokes ? 1 : 1.25, 1, 1), .03)]; if (spokes) { const c = [tint(new THREE.TorusGeometry(r - w, .012, 6, 40).rotateY(PI / 2), .6), tint(new THREE.CylinderGeometry(.022, .022, .09, 10).rotateZ(PI / 2), .5)]; for (let i = 0; i < 20; i++) { const a = i / 20 * PI * 2; c.push(tint(rod(V3((i % 2 - .5) * .05, 0, 0), V3(0, cos(a) * (r - w), sin(a) * (r - w)), .0022, .0022, 4), .6)); } g.add(join(c, CHROME)); } else { t.push(tint(new THREE.CylinderGeometry(r * .69, r * .69, w * .7, 24).rotateZ(PI / 2), .04)); const c = [], q = Math.sign(x); for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; c.push(tint(rod(V3(q * w * .4, 0, 0), V3(q * w * .44, cos(a) * r * .66, sin(a) * r * .66), .026, .034, 6), .62)); } c.push(tint(new THREE.TorusGeometry(r * .67, .018, 8, 32).rotateY(PI / 2).translate(q * w * .44, 0, 0), .66), tint(new THREE.SphereGeometry(.045, 10, 8).translate(q * w * .45, 0, 0), .7)); g.add(join(c, CHROME)); } g.add(join(t, RUBBER)); g.position.set(x, r, z); g.r = r; body.add(g); wheels.push(g); return g; };
  const lo = [.79, 1.25], hi = [.60, .73], cab = (x, y, z) => { const t = clamp((y - .9) / .55, -.3, 1.2), hx = mix(.79, .61, t), hz = mix(1.28, .80, t), c = mix(.50, .62, t); return rbox(x * .79 / hx, y, (z - c) * 1.28 / hz, [0, 1.06, 0], [.79, .42, 1.28], .17) * .8; };
  const low = (x, y, z) => { const e = z / 2, k = 1 + .11 * e * e * e * e; return rbox(x * k, y + .085 * smooth(-.5, -2, z) + .03 * smooth(1.4, 2.1, z), z, [0, .60, 0], [.875, .32, 2.0], .2) * .92; };
  const shell = (x, y, z) => { let d = smin(low(x, y, z), cab(x, y, z), .1); for (const a of [-1.27, 1.27]) { d = smin(d, max(hypot(y - .34, z - a) - .445, abs(x) - .90, .3 - y), .05); d = max(d, -max(hypot(y - .33, z - a) - .375, .56 - abs(x))); } const t = clamp((y - .9) / .55, 0, 1), xn = abs(x) / mix(.79, .61, t), zn = (z - mix(.5, .62, t)) / mix(1.28, .8, t); const w = max(y - 1.34, .985 - y, min((xn - .84) * .6, max(abs(zn) - .80, .045 - abs(zn - .1)) * .9)); return max(d, -w); };
  const coat = (x, y, z) => y < .40 || (y > .45 && y < .53 && abs(z) > 1.9) ? [.035, .036, .04] : red;
  const S = .026; { const skin = keep('carshell', () => sculpt(shell, [-.97, .2, -2.08], [.97, 1.56, 2.08], S, (x, y, z) => { const c = coat(x, y, z); return c === red ? [9, 9, 9] : c; })).clone(), v = skin.attributes.color; for (let n = 0; n < v.count; n++) if (v.getX(n) > 5) v.setXYZ(n, ...red); body.add(join([skin], PAINT)); }
  body.add(new THREE.Mesh(keep('carglass', () => sculpt((x, y, z) => max(cab(x, y, z) + .024, y - 1.37, .94 - y), [-.84, .9, -.95], [.84, 1.42, 1.9], .034, () => [1, 1, 1])), GLASS));
  const blk = [], chr = [], sof = [], lamp = new THREE.MeshBasicMaterial({color: new THREE.Color(1.5, .035, .02)});
  for (const q of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12).scale(.10, .115, .05), lamp); l.position.set(q * .66, .735, 1.955); body.add(l); chr.push(tint(new THREE.TorusGeometry(.108, .014, 8, 26).scale(.93, 1.07, 1).translate(q * .66, .735, 1.965), .75)); blk.push(tint(new THREE.SphereGeometry(.1, 14, 10).scale(1.0, .75, .6).translate(q * .97, .99, -.42), ...red)); blk.push(tint(rod(V3(q * .8, .93, -.42), V3(q * .95, .97, -.42), .02), .05)); }
  blk.push(tint(new THREE.BoxGeometry(.5, .115, .015).translate(0, .485, 2.005), .78, .76, .68)); blk.push(tint(tube([V3(-.52, .9, 1.93), V3(-.56, .66, 2.005), V3(-.5, .585, 2.01), V3(.5, .585, 2.01), V3(.56, .66, 2.005), V3(.52, .9, 1.93)], .006, 50), .05, .004, .003)); chr.push(tint(rod(V3(-.13, .655, 2.02), V3(.13, .655, 2.02), .013), .8)); blk.push(tint(rod(V3(-.5, .965, 1.83), V3(-.02, 1.06, 1.80), .008), .03));
  chr.push(tint(new THREE.CylinderGeometry(.032, .032, .16, 14, 1, true).rotateX(PI / 2).translate(-.48, .29, 2.0), .6));

  body.add(join(blk, PAINT), join(chr, CHROME)); for (const z of [-1.27, 1.27]) for (const q of [-1, 1]) wheel(q * .76, z, .335, .2);
  const front = new THREE.MeshBasicMaterial({color: new THREE.Color(5, 4.3, 3.2)}); for (const q of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(.1, 14, 10), front); l.position.set(q * .6, .66, -1.93); body.add(l); const g = glow(0xfff0d0, 1.7, .75); g.position.set(q * .6, .66, -2.05); body.add(g); const r = glow(0xff3a20, .9, .55); r.position.set(q * .66, .735, 2.05); body.add(r); }
  body.roll = d => { for (const w of wheels) w.rotation.x -= d / w.r; }; return body;
}
// A gold coin that turns
const coinGeo = () => keep('coin', () => { const g = join([tint(new THREE.CylinderGeometry(.27, .27, .05, 30).rotateX(PI / 2), 1), tint(new THREE.TorusGeometry(.27, .035, 8, 34), 1), tint(new THREE.TorusGeometry(.15, .018, 6, 24).translate(0, 0, .03), 1), tint(new THREE.TorusGeometry(.15, .018, 6, 24).translate(0, 0, -.03), 1)], null).geometry; return g; });
const coinMat = () => new THREE.MeshStandardMaterial({color: new THREE.Color(1, .62, .14), metalness: .85, roughness: .24, emissive: new THREE.Color(.55, .25, .02), emissiveIntensity: .7});
// Words painted on a board
function sign(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function fitText(x, text, cx, cy, w, size, lines = 2, face = '"Alegreya Sans",sans-serif') { let s = size, L; do { x.font = `800 ${s}px ${face}`; L = ['']; for (const k of text.split(' ')) { const n = L[L.length - 1] ? L[L.length - 1] + ' ' + k : k; if (x.measureText(n).width > w && L[L.length - 1]) L.push(k); else L[L.length - 1] = n; } s -= 2; } while (s > 14 && (L.length > lines || L.some(l => x.measureText(l).width > w))); x.textAlign = 'center'; x.textBaseline = 'middle'; L.forEach((l, i) => x.fillText(l, cx, cy + (i - (L.length - 1) / 2) * (s + 2) * 1.02)); }


/* ---------- indoor light: boxes of light all round, for reflections ---------- */
// boxes: [x, y, z, width, height, [r, g, b]] on a small sphere around the scene
function roomLight(renderer, scene, base, boxes, amount = 1) { const e = new THREE.Scene(); e.add(new THREE.Mesh(new THREE.SphereGeometry(8, 20, 14), new THREE.MeshBasicMaterial({color: new THREE.Color(...base), side: THREE.BackSide}))); for (const [x, y, z, w, h, c] of boxes) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .2), new THREE.MeshBasicMaterial({color: new THREE.Color(...c)})); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); } const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(e, .03).texture; p.dispose(); scene.environmentIntensity = amount; }
function spot(scene, color, power, from, to, angle, o = {}) { const l = new THREE.SpotLight(color, power, o.reach || 0, angle, o.soft ?? .6, o.decay ?? 1.6); l.position.set(...from); l.target.position.set(...to); if (o.shadow !== false) { l.castShadow = true; l.shadow.mapSize.set(o.map || 1024, o.map || 1024); l.shadow.bias = -.0006; l.shadow.normalBias = .02; l.shadow.radius = o.blur || 4; l.shadow.camera.near = .5; l.shadow.camera.far = o.far || 40; } scene.add(l, l.target); return l; }
// Where a finger or mouse points on a flat plane. plane: THREE.Plane
function pointer(canvas, camera) { const r = new THREE.Raycaster(), v = new THREE.Vector2(), out = V3(0, 0, 0); const aim = e => { const b = canvas.getBoundingClientRect(); v.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); r.setFromCamera(v, camera); return r; }; return {on: (e, plane) => aim(e).ray.intersectPlane(plane, out) ? out.clone() : null, hit: (e, list) => aim(e).intersectObjects(list, true)[0]}; }
// Dust and small puffs. puff(position, velocity, size, life, [r, g, b], alpha)
function dusty(scene, n, U, pull = -1.2) { const P = new Float32Array(n * 3), D = new Float32Array(n * 2), C = new Float32Array(n * 3), q = Array.from({length: n}, () => ({l: 9, m: 1})); let at = 0; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('d', new THREE.BufferAttribute(D, 2)); g.setAttribute('c', new THREE.BufferAttribute(C, 3)); const px = {value: 500}, m = new THREE.Points(g, new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {px, uN: U.uN}, vertexShader: 'attribute vec2 d; attribute vec3 c; uniform float px; varying float a; varying vec3 k; varying vec2 o; void main(){ a=d.y; k=c; o=position.xy*.1; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=a>0.?min(300.,d.x*px/max(.3,-p.z)):0.; }', fragmentShader: `uniform sampler2D uN; varying float a; varying vec3 k; varying vec2 o; void main(){ float r=length(gl_PointCoord-.5), n=texture2D(uN,gl_PointCoord*.16+o).r; gl_FragColor=vec4(k,a*smoothstep(.5,.05,r+(.5-n)*.35));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`})); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
  return {px, puff(p, v, s, life, c, a = .3) { const i = at++ % n; P.set([p.x, p.y, p.z], i * 3); C.set(c, i * 3); q[i] = {v: v.clone ? v.clone() : V3(...v), l: 0, m: life, s, a}; }, step(dt) { for (let i = 0; i < n; i++) { const e = q[i]; if (e.l >= e.m) { D[i * 2 + 1] = 0; continue; } e.l += dt; const u = e.l / e.m; P[i * 3] += e.v.x * dt; P[i * 3 + 1] += e.v.y * dt; P[i * 3 + 2] += e.v.z * dt; e.v.multiplyScalar(exp(-dt * 1.6)); e.v.y += pull * dt; D[i * 2] = e.s * (1 + u * 1.8); D[i * 2 + 1] = smooth(0, .12, u) * (1 - u) * e.a; } for (const k of ['position', 'd', 'c']) g.attributes[k].needsUpdate = true; }}; }
const noiseU = () => ({uN: {value: keep('noise', () => noiseTexture(8))}, uT: {value: 0}});
const woodSkin = (name, dark, light, rough = .45) => keep('wood' + name, () => surface(512, (u, v) => { const warp = fbm2(u, v, 4, 3, 21), ring = .5 + .5 * sin((v * 7 + warp * 3.4) * PI * 2), grain = vnoise(u * 8, v * 128, 128, 5) * .5 + vnoise(u * 16, v * 256, 256, 6) * .5, st = fbm2(u, v, 5, 4, 33), t = ring * .3 + grain * .42 + st * .4; return [mix(dark[0], light[0], t), mix(dark[1], light[1], t), mix(dark[2], light[2], t), grain * .5 + ring * .2, rough + st * .25 - ring * .06]; }, 1.5));

/* ---------- the engine every game runs on ---------- */
// make({renderer, scene, camera, canvas, on}) returns {step(dt), size(w, h, ratio), state(), close()}
function play3d(root, opts, make) {
  const abort = new AbortController(), canvas = document.createElement('canvas'); canvas.tabIndex = 0; canvas.setAttribute('aria-label', opts.label || 'Game'); canvas.style.cssText = 'display:block;position:absolute;inset:0;width:100%;height:100%;touch-action:none;outline:none;-webkit-touch-callout:none';
  const on = (el, t, f) => el.addEventListener(t, f, {signal: abort.signal}), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .15, 3000); let renderer, game, raf, last = 0, gone = false, ratio = 1, w = 1, h = 1, n = 0, sum = 0, ro;
  const dispose = () => { if (gone) return; gone = true; cancelAnimationFrame(raf); abort.abort(); ro?.disconnect(); game?.close?.(); scene.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) v?.isTexture && v.dispose(); m.dispose(); } if (o.isLight) o.dispose?.(); }); scene.environment?.dispose(); renderer?.dispose(); renderer?.forceContextLoss(); canvas.remove(); };
  const fit = () => { if (gone) return; renderer.setSize(floor(w * ratio), floor(h * ratio), false); camera.aspect = w / h; game.size(w, h, ratio); camera.updateProjectionMatrix(); };
  root.append(canvas);
  try {
    if (!canvas.getContext('webgl2', {antialias: true, alpha: false, powerPreference: 'high-performance'})) throw Error('WebGL2 is unavailable');
    renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'}); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    w = max(1, root.clientWidth); h = max(1, root.clientHeight); ratio = min(devicePixelRatio || 1, 1.8, sqrt(1300000 / (w * h))); game = make({renderer, scene, camera, canvas, on, calm: matchMedia('(prefers-reduced-motion:reduce)').matches}); fit(); game.step(0); renderer.render(scene, camera);
  } catch (e) { dispose(); throw e; }
  on(canvas, 'contextmenu', e => e.preventDefault()); on(canvas, 'webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); });
  ro = new ResizeObserver(() => { w = max(1, root.clientWidth); h = max(1, root.clientHeight); fit(); }); ro.observe(root);
  const tick = t => { if (gone) return; raf = requestAnimationFrame(tick); const raw = last ? (t - last) / 1000 : 0; last = t; if (opts.blocked?.() || document.hidden) return; game.step(min(.07, raw)); if (gone) return; renderer.render(scene, camera);
    if (raw > 0 && raw < .3) { sum += raw; if (++n >= 45) { if (sum / n > .0225 && ratio > .7) { ratio = max(.7, ratio * .84); fit(); } n = 0; sum = 0; } } };
  raf = requestAnimationFrame(tick); return {dispose, state: () => game.state()};
}
window.KIT = {THREE, mergeGeometries, mergeVertices, keep, V3, clamp, mix, smooth, wrapA, hash, vnoise, fbm2, noise3, fbm3, worley, noiseTexture, surface, tint, norm, join, plank, rod, tube, sculpt, cap, ell, rbox, smin, std, glow, haze, leafCard, leafMaterial, seeded, outdoors, painted, withRd, sheet, plant, grass, cloth, person, smallCar, coinGeo, coinMat, sign, fitText, play3d, roomLight, spot, pointer, dusty, noiseU, woodSkin, treeGeo};
