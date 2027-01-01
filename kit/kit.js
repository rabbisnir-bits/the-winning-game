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
window.KIT = {THREE, mergeGeometries, mergeVertices, keep, V3, clamp, mix, smooth, wrapA, hash, vnoise, fbm2, noise3, fbm3, worley, noiseTexture, surface, tint, norm, join, plank, rod, tube, sculpt, cap, ell, rbox, smin, std, glow, haze, leafCard, leafMaterial};
