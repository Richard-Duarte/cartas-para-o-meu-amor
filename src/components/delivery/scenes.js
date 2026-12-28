/* eslint-disable */
// @ts-nocheck
import { TIER } from './tier.js';
// Round 5: soft, rounded, clay-like dioramas built procedurally (no blocky low-poly kit).
// Everything is smooth-shaded: noise-displaced subdivided spheres (canopies, bushes, rocks, hills),
// lathe profiles (trunks, hay bales, mushrooms, posts), rounded boxes (barn planks, trim, cottage).
import * as THREE from 'three';
import { mergeVertices, mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const R = (a, b) => a + (b - a) * rnd();
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- noise ----------
function hash3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf); const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), L(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v),
    L(L(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), L(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v), w) * 2 - 1;
}
const fbm = (x, y, z) => vnoise(x, y, z) * 0.6 + vnoise(x * 2.1, y * 2.1, z * 2.1) * 0.28 + vnoise(x * 4.3, y * 4.3, z * 4.3) * 0.12;

// ---------- textures ----------
function canvasTex(w, h, draw, rep = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4; return t;
}
function speckle(g, w, h, base, cols, n, smin, smax, a0 = 0.05, a1 = 0.22) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.globalAlpha = R(a0, a1); const s = R(smin, smax); g.beginPath(); g.ellipse(R(0, w), R(0, h), s, s * R(0.5, 1), R(0, 3), 0, 7); g.fill(); }
  g.globalAlpha = 1;
}
const grassTex = (base = '#97ab78', cols = ['#8aa06c', '#a3b585', '#86996a', '#b0bd8c', '#7f9466']) => canvasTex(512, 512, (g, w, h) => speckle(g, w, h, base, cols, 3200, 4, 26, 0.04, 0.16), 14);
const _texMemo = new Map(); const memoTex = (k, f) => { if (!_texMemo.has(k)) _texMemo.set(k, f()); return _texMemo.get(k); };
const strawTex = () => memoTex('palha', () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d6bf86'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { g.strokeStyle = ['#c3a768', '#e4d1a0', '#b39657', '#cbb177'][i % 4]; g.globalAlpha = 0.55; g.lineWidth = R(0.6, 1.6); const x = R(0, w), y = R(0, h), a = R(-0.5, 0.5); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y + R(-3, 3), x + Math.cos(a) * 20, y + Math.sin(a) * 20); g.stroke(); } }, 1));
const barkTex = () => memoTex('bark', () => canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#9a7a60'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.strokeStyle = i % 2 ? '#7f6048' : '#b1917a'; g.globalAlpha = 0.45; g.lineWidth = R(2, 6); g.beginPath(); const x = R(0, w); g.moveTo(x, 0); g.bezierCurveTo(x + R(-10, 10), h / 3, x + R(-10, 10), h * 2 / 3, x + R(-6, 6), h); g.stroke(); } }, 1));
const woodTex = (base) => memoTex('wood' + base, () => canvasTex(64, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { g.strokeStyle = i % 2 ? 'rgba(60,35,20,.18)' : 'rgba(255,240,220,.12)'; g.lineWidth = R(1, 3); g.beginPath(); const x = R(0, w); g.moveTo(x, 0); g.bezierCurveTo(x + R(-4, 4), h / 3, x + R(-4, 4), 2 * h / 3, x, h); g.stroke(); } }, 1));
// path with soft, noisy, transparent edges + pebbles
const pathTex = () => canvasTex(256, 512, (g, w, h) => {
  speckle(g, w, h, '#cbb593', ['#bca382', '#d8c6a6', '#b49a78', '#e0d0b4'], 1800, 2, 10, 0.06, 0.25);
  for (let i = 0; i < 220; i++) { g.fillStyle = ['#a8968a', '#bdb0a2', '#958274'][i % 3]; g.globalAlpha = 0.55; g.beginPath(); g.ellipse(R(0, w), R(0, h), R(2, 5), R(1.5, 3.5), R(0, 3), 0, 7); g.fill(); }
  g.globalAlpha = 1; const img = g.getImageData(0, 0, w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = Math.abs(x / w - 0.5) * 2; const n = vnoise(x * 0.05, y * 0.05, 3.1) * 0.12 + vnoise(x * 0.2, y * 0.2, 1.7) * 0.05;
    const a = 1 - THREE.MathUtils.smoothstep(u, 0.62 + n, 0.98 + n); img.data[(y * w + x) * 4 + 3] = Math.max(0, Math.min(255, a * 255));
  }
  g.putImageData(img, 0, 0);
}, 1);

export function softTex(kind) {
  return memoTex('macia' + kind, () => canvasTex(128, 128, (g, w, h) => {
    if (kind === 'heart') { g.fillStyle = '#f08aa3'; g.beginPath(); g.moveTo(64, 108); g.bezierCurveTo(10, 70, 14, 22, 52, 26); g.bezierCurveTo(60, 28, 64, 36, 64, 40); g.bezierCurveTo(64, 36, 68, 28, 76, 26); g.bezierCurveTo(114, 22, 118, 70, 64, 108); g.fill(); return; }
    if (kind === 'star') { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.15, 'rgba(255,236,170,.9)'); gr.addColorStop(1, 'rgba(255,220,150,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 10 : 60; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.fill(); return; }
    if (kind === 'petal') { g.fillStyle = '#f6c6d2'; g.beginPath(); g.ellipse(64, 64, 26, 50, 0.4, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(58, 50, 8, 22, 0.4, 0, 7); g.fill(); return; }
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    const c = kind === 'dust' ? '214,196,165' : kind === 'splash' ? '235,248,255' : '255,255,255';
    gr.addColorStop(0, `rgba(${c},.9)`); gr.addColorStop(0.5, `rgba(${c},.35)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }));
}

// ---------- clay material ----------
// a textura de madeira ou casca já traz a cor; `tom` só clareia ou escurece por cima dela
const matCache = new Map();
function clay(color, o = {}) {
  const key = color + JSON.stringify({ ...o, map: o.map ? o.map.uuid : null }); if (matCache.has(key)) return matCache.get(key);
  const m = new (TIER.name === 'low' ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial)({ color: o.map ? (o.tom ?? 0xffffff) : color, roughness: o.rough ?? 0.72, metalness: 0, vertexColors: o.vc ?? false, ...(TIER.name === 'low' ? {} : { sheen: o.sheen ?? 0.35, sheenRoughness: 0.8, sheenColor: new THREE.Color(0xfff4e6) }), envMapIntensity: 0.55, map: o.map ?? null, side: o.side ?? THREE.FrontSide });
  matCache.set(key, m); return m;
}
const shade = (m) => { m.traverse?.((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); if (m.isMesh) { m.castShadow = m.receiveShadow = true; } return m; };

// colour per vertex: ambient-occlusion-ish darkening towards the bottom and a hue jitter
function paint(g, base, { dark = 0.62, jitter = 0.05, yMin, yMax, noise = 1.3, s = 0 } = {}) {
  const p = g.attributes.position, c = new THREE.Color(base), out = new Float32Array(p.count * 3), hsl = {}; c.getHSL(hsl);
  g.computeBoundingBox(); const y0 = yMin ?? g.boundingBox.min.y, y1 = yMax ?? g.boundingBox.max.y; const tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = THREE.MathUtils.clamp((y - y0) / Math.max(1e-4, y1 - y0), 0, 1);
    const n = fbm(x * noise + s, y * noise, z * noise);
    tmp.setHSL(hsl.h + n * jitter * 0.5, hsl.s * (1 + n * 0.15), hsl.l * (dark + (1 - dark) * Math.pow(k, 0.7)) * (1 + n * jitter * 2));
    out[i * 3] = tmp.r; out[i * 3 + 1] = tmp.g; out[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3)); return g;
}
// noise-displaced subdivided sphere ("clay blob")
function blobGeo(r, { detail = 4, amp = 0.16, freq = 1.6, sy = 1, sx = 1, sz = 1, flatBottom = false, s = R(0, 100) } = {}) {
  let g = new THREE.IcosahedronGeometry(1, Math.max(1, detail - TIER.dd)); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = V3(p.getX(i), p.getY(i), p.getZ(i)); const n = fbm(v.x * freq + s, v.y * freq, v.z * freq + s * 0.3);
    v.multiplyScalar(r * (1 + amp * n)); v.x *= sx; v.y *= sy; v.z *= sz; if (flatBottom && v.y < -r * sy * 0.35) v.y = -r * sy * 0.35 + (v.y + r * sy * 0.35) * 0.15;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
function lathe(profile, seg = 24) { const g = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), seg); g.computeVertexNormals(); return g; }
const moved = (g, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { const m = new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(s, s, s)); return g.clone().applyMatrix4(m); };
const noUV = (g) => { if (g.attributes.uv) g.deleteAttribute('uv'); return g; };

// ---------- props ----------
const PAL = {
  leaf: ['#7f9a5e', '#8ba566', '#73905a', '#97a96d', '#6f8a58'], trunk: '#c4a68c', rock: ['#b4aca0', '#a9a397', '#bfb6a6'],
  grassA: '#7f965f', grassB: '#b4c08a', bloom: ['#f2ede4', '#e9b9c4', '#e8cf7e', '#b7a6cf', '#f0c9a8'],
};
// folhas soltas na casca de cada tufo: tiram o aspecto de bola lisa e dão a silhueta de copa
function folhas(tufos, n, s) {
  const pos = [], nor = [], a = V3(), b = V3(), q = V3(), m = V3();
  for (const g of tufos) { const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < n; i++) { const k = Math.floor(R(0, P.count)); q.fromBufferAttribute(P, k); m.fromBufferAttribute(N, k); a.set(R(-1, 1), R(-1, 1), R(-1, 1)).cross(m).normalize(); b.crossVectors(m, a).multiplyScalar(0.55).addScaledVector(m, R(0.2, 0.9)); const t = s * R(0.7, 1.35); q.addScaledVector(m, -t * 0.2).addScaledVector(a, R(-1, 1) * t * 1.4); m.addScaledVector(a, R(-0.45, 0.45)).normalize();
    const v = [[-1, 0], [0, -0.5], [0, 0.5], [0, 0.5], [0, -0.5], [1, 0]]; for (const [u, w] of v) { pos.push(q.x + a.x * u * t + b.x * w * t * 1.3, q.y + a.y * u * t + b.y * w * t * 1.3, q.z + a.z * u * t + b.z * w * t * 1.3); nor.push(m.x, m.y, m.z); } } }
  const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); f.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); const bolas = tufos.map((g) => (g.index ? g.toNonIndexed() : g)), g = mergeGeometries([...bolas, f]); g.userData.ini = bolas.reduce((x, y) => x + y.attributes.position.count, 0); return g;
}
/** Um tom para cada folha (seis vértices), do mais fundo ao mais claro. */
function varia(g, q = 0.16) { const c = g.attributes.color; for (let i = g.userData.ini; i < c.count; i += 6) { const k = 1 + R(-q, q), y = 1 + R(0, q); for (let j = i; j < i + 6; j++) c.setXYZ(j, c.getX(j) * k * y, c.getY(j) * k * y, c.getZ(j) * k); } return g; }
function tree(h = 3, o = {}) {
  const g = new THREE.Group(); const lean = o.lean ?? R(-0.08, 0.08);
  // trunk: smooth lathe with root flare, slightly curved by shear
  const r0 = h * 0.055; const prof = [[0, 0]]; for (let i = 0; i <= 10; i++) { const y = (i / 10) * h * 0.72; prof.push([r0 * (0.75 + 1.1 * Math.exp(-y / (h * 0.06))) * (1 - 0.35 * i / 10), y]); } prof.push([0.001, h * 0.74]);
  const tg = lathe(prof, 20); const p = tg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + lean * y * y / h); } tg.computeVertexNormals();
  const tm = new THREE.Mesh(tg, clay(PAL.trunk, { map: barkTex() })); g.add(tm);
  // a couple of soft limbs reaching into the canopy
  for (let k = 0; k < 2; k++) { const a = R(0, 6.3); const c = new THREE.CatmullRomCurve3([V3(lean * h * 0.3, h * 0.5, 0), V3(Math.cos(a) * h * 0.12, h * 0.62, Math.sin(a) * h * 0.12), V3(Math.cos(a) * h * 0.2, h * 0.72, Math.sin(a) * h * 0.2)]); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 10, r0 * 0.35, 8), tm.material)); }
  // canopy: cluster of puffy noise blobs, merged into one vertex-coloured mesh; centre sits on the trunk top
  const parts = []; const cr = h * (o.crown ?? 0.3); const top = V3(lean * h * 0.5, h * 0.78, 0); const n = o.puffs ?? 7; const leafC = o.leaf ?? PAL.leaf[Math.floor(R(0, PAL.leaf.length))];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + R(-0.3, 0.3); const d = i === 0 ? 0 : cr * R(0.55, 0.85); const y = i === 0 ? cr * 0.35 : R(-0.2, 0.45) * cr;
    const rr = i === 0 ? cr * 1.0 : cr * R(0.55, 0.78);
    parts.push(moved(blobGeo(rr, { detail: (i === 0 ? 5 : 4) - (o.longe ? 2 : 0), amp: 0.14, freq: 1.4, sy: 0.88 }), top.x + Math.cos(a) * d, top.y + y, top.z + Math.sin(a) * d));
  }
  const cg = varia(paint(folhas(parts, o.longe ? 60 : TIER.name === 'low' ? 360 : 520, cr * (o.longe ? 0.105 : 0.058)), leafC, { dark: 0.9, jitter: 0.18, noise: 1.1 / cr }));
  const cm = new THREE.Mesh(cg, clay(0xffffff, { vc: true, rough: 0.8, sheen: 0.5, side: THREE.DoubleSide })); g.add(cm);
  shade(g); g.userData.collider = { r: Math.max(r0 * 2.2, 0.18), h }; g.userData.planta = 0.05; return g;
}
function bush(r = 0.5, color) {
  const parts = []; const n = 4; for (let i = 0; i < n; i++) { const a = (i / n) * 6.3 + R(-0.4, 0.4); parts.push(moved(blobGeo(r * R(0.55, 0.8), { detail: 3, amp: 0.15, sy: 0.85 }), Math.cos(a) * r * 0.45, r * R(0.35, 0.55), Math.sin(a) * r * 0.45)); }
  parts.push(moved(blobGeo(r * 0.75, { detail: 3, amp: 0.12, sy: 0.85 }), 0, r * 0.75, 0));
  const g = varia(paint(folhas(parts, TIER.name === 'low' ? 190 : 300, r * 0.1), color ?? PAL.leaf[Math.floor(R(0, 5))], { dark: 0.72, jitter: 0.18, yMin: 0, noise: 2 / r }));
  const b = shade(new THREE.Mesh(g, clay(0xffffff, { vc: true, rough: 0.8, sheen: 0.5, side: THREE.DoubleSide }))); b.userData.planta = 0.03; return b;
}
function rock(r = 0.3, color) {
  const g = paint(blobGeo(r, { detail: 4, amp: 0.22, freq: 1.3, sy: 0.6, flatBottom: true }), color ?? PAL.rock[Math.floor(R(0, 3))], { dark: 0.72, jitter: 0.06, noise: 3 / r });
  const m = shade(new THREE.Mesh(g, clay(0xffffff, { vc: true, rough: 0.85, sheen: 0.2 }))); m.position.y = r * 0.12; return m;
}
function hills(rad, y, color = '#9fb088') {
  const parts = []; const n = 22;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + R(-0.1, 0.1); const r = rad * R(0.95, 1.15); const s = rad * R(0.18, 0.3); parts.push(moved(blobGeo(s, { detail: 3, amp: 0.1, freq: 1.0, sy: R(0.28, 0.45), sx: R(1.3, 1.9) }), Math.cos(a) * r, y, Math.sin(a) * r, 0, -a, 0)); }
  // tiny distant trees dotting the hills
  for (let i = 0; i < 17; i++) { const a = R(0, 6.3), r = rad * R(0.8, 0.97), y0 = y + R(0.1, 0.9); for (let k = 0; k < 4; k++) { const s = R(0.45, 0.95); parts.push(moved(blobGeo(s, { detail: 1, amp: 0.2, sy: 0.9 }), Math.cos(a + (k - 1.5) * 0.045) * r + R(-0.3, 0.3), y0 + s * 0.35, Math.sin(a + (k - 1.5) * 0.045) * r + R(-0.3, 0.3))); } }
  const g = paint(mergeGeometries(parts), color, { dark: 0.85, jitter: 0.1, noise: 0.15, yMin: y - 1, yMax: y + rad * 0.12 });
  const m = new THREE.Mesh(g, clay(0xffffff, { vc: true, rough: 0.95, sheen: 0 })); m.receiveShadow = false; return m;
}
// ---------- chão pintado ----------
// Nos aparelhos comuns o cenário não projeta sombra (seria desenhar tudo duas vezes). A sombra das árvores e da casa, o escuro
// do contato de cada objeto com o chão e a areia da beira da água são pintados uma vez numa textura pequena, que o chão, o
// caminho e a grama leem. Não custa nenhuma chamada de desenho a mais.
const RS = 6.5, SOL = [2.5, 4.5, 2.2]; // raio coberto pela pintura; de onde vem o sol do palco
let chao = null; // { u: uniform da textura, alt(x, z): altura do terreno } do cenário que está sendo montado
const LE_CHAO = `
 vec3 pintaChao(vec3 c, vec3 p, float areia){
  vec4 s=texture2D(uPintura,p.xz/${(RS * 2).toFixed(1)}+.5); float d=length(p.xz);
  c*=1.+.07*sin(p.x*1.3+sin(p.z*.9)*1.7)*sin(p.z*1.1+1.3)+.04*sin(p.x*3.1+p.z*2.3);
  c=mix(c,vec3(.56,.46,.33),s.b*areia);
  c*=mix(vec3(1.),vec3(.50,.58,.62),s.r*.85)*mix(vec3(1.),vec3(.40,.40,.36),s.g*.8);
  return c*mix(1.08,.9,smoothstep(.7,5.,d)); }`;
function lePintura(m, { furo = 0, areia = 1 } = {}) {
  const u = chao.u; m.customProgramCacheKey = () => `chao${furo}|${areia}`;
  m.onBeforeCompile = (sh) => { sh.uniforms.uPintura = u;
    sh.vertexShader = 'varying vec3 vChao;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vChao=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = 'uniform sampler2D uPintura; varying vec3 vChao;\n' + LE_CHAO + '\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n ${furo ? `if(length(vChao.xz)<${furo.toFixed(2)}) discard;` : ''} diffuseColor.rgb=pintaChao(diffuseColor.rgb,vChao,${areia.toFixed(1)});`); };
  return m;
}
/** Pinta sombra, contato e areia do que já está no palco. `praias`: [x, z, raio]. */
function pintaCenario(root, y0, praias = []) {
  const N = TIER.name === 'low' ? 256 : 384, q = N / (RS * 2), sol = new Float32Array(N * N), pe = new Float32Array(N * N), kx = SOL[0] / SOL[1], kz = SOL[2] / SOL[1], v = [V3(), V3(), V3()], c = V3();
  const tri = (g, x0, z0, x1, z1, x2, z2, f) => { const i0 = Math.max(0, Math.floor(Math.min(x0, x1, x2))), i1 = Math.min(N - 1, Math.floor(Math.max(x0, x1, x2))), j0 = Math.max(0, Math.floor(Math.min(z0, z1, z2))), j1 = Math.min(N - 1, Math.floor(Math.max(z0, z1, z2))), d = (x1 - x0) * (z2 - z0) - (x2 - x0) * (z1 - z0), miudo = i1 - i0 < 2 && j1 - j0 < 2;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (!miudo) { if (Math.abs(d) < 1e-6) return; const x = i + 0.5 - x0, z = j + 0.5 - z0, a = (x * (z2 - z0) - (x2 - x0) * z) / d, b = ((x1 - x0) * z - x * (z1 - z0)) / d; if (a < -0.05 || b < -0.05 || a + b > 1.05) continue; } if (g[j * N + i] < f) g[j * N + i] = f; } };
  const px = (x) => (x + RS) * q;
  root.updateMatrixWorld(true);
  for (const obj of root.children) { if (obj.userData.semSombra) continue; const base = obj.userData.planta !== undefined || obj.userData.noChao ? obj.position.y : y0;
    obj.traverse((o) => { if (!o.isMesh || !o.castShadow || o.isInstancedMesh) return; const g = o.geometry; g.boundingSphere || g.computeBoundingSphere(); c.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld); if (Math.hypot(c.x, c.z) - g.boundingSphere.radius > RS + 1.5) return;
      const P = g.attributes.position, I = g.index, n = I ? I.count : P.count, passo = n > 9000 ? 9 : 3;
      for (let i = 0; i < n; i += passo) { let baixo = 1e9; for (let k = 0; k < 3; k++) { v[k].fromBufferAttribute(P, I ? I.getX(i + k) : i + k).applyMatrix4(o.matrixWorld); v[k].y -= base; if (v[k].y < baixo) baixo = v[k].y; }
        const [a, b, d] = v; if (baixo < 0.13) tri(pe, px(a.x), px(a.z), px(b.x), px(b.z), px(d.x), px(d.z), 1 - Math.max(0, baixo) / 0.13);
        if (TIER.name === 'low') tri(sol, px(a.x - a.y * kx), px(a.z - a.y * kz), px(b.x - b.y * kx), px(b.z - b.y * kz), px(d.x - d.y * kx), px(d.z - d.y * kz), 1); } }); }
  const borra = (g, r) => { const t = new Float32Array(N * N), l = 2 * r + 1; for (const [de, pa, p1, p2] of [[g, t, 1, N], [t, g, N, 1]]) for (let j = 0; j < N; j++) { let m = 0; for (let i = -r; i <= r; i++) m += de[j * p2 + Math.min(N - 1, Math.max(0, i)) * p1]; for (let i = 0; i < N; i++) { pa[j * p2 + i * p1] = m / l; m += de[j * p2 + Math.min(N - 1, i + r + 1) * p1] - de[j * p2 + Math.max(0, i - r) * p1]; } } return g; };
  borra(borra(sol, 3), 3); const largo = borra(borra(pe.slice(), 5), 4); borra(borra(pe, 1), 1);
  const px8 = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + 0.5) / q - RS, z = (j + 0.5) / q - RS, o = j * N + i, some = 1 - THREE.MathUtils.smoothstep(Math.hypot(x, z), RS * 0.8, RS * 0.98), claro = 0.82 + 0.3 * vnoise(x * 5, 1, z * 5); let ar = 0; for (const [cx, cz, r] of praias) { const d = Math.hypot(x - cx, z - cz) / r + vnoise(x * 2.2, 5, z * 2.2) * 0.07 + vnoise(x * 6, 9, z * 6) * 0.03; ar = Math.max(ar, 1 - THREE.MathUtils.smoothstep(d, 1.06, 1.24)); }
    px8[o * 4] = 255 * some * Math.min(1, sol[o] * claro); px8[o * 4 + 1] = 255 * some * Math.min(1, Math.max(pe[o], largo[o] * 0.9)); px8[o * 4 + 2] = 255 * ar; px8[o * 4 + 3] = 255; }
  const t = new THREE.DataTexture(px8, N, N, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
// ground with a flat play area that rolls gently into soft mounds further out
function groundMesh(y, r, tex, flat = 4.5, o = {}) {
  const n = TIER.ground, sub = new THREE.PlaneGeometry(r * 2, r * 2, n, n), alt = (x, z) => { const d = Math.hypot(x, z); return THREE.MathUtils.smoothstep(d, flat, flat + 6) * (fbm(x * 0.12, -z * 0.12, 2) * 1.4 + 0.3) + (d > r * 0.95 ? -2 : 0); };
  chao = { u: { value: null }, y, alt: (x, z) => { const p = (r * 2) / n, i = Math.floor((x + r) / p), j = Math.floor((z + r) / p), a = (x + r) / p - i, b = (z + r) / p - j, h = (u, w) => alt((i + u) * p - r, (j + w) * p - r); return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b; } };
  const p = sub.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, alt(p.getX(i), -p.getY(i)));
  sub.computeVertexNormals(); const m = new THREE.Mesh(sub, lePintura(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, envMapIntensity: 0.55 }), o)); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; m.userData.keep = true; return m;
}
// tufts of curved, tapered blades (one tuft = 7 blades), instanced, swaying in the wind
function tuftGeo() {
  const parts = [];
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + R(-0.3, 0.3), lean = R(0.25, 0.7), hgt = R(0.6, 1.0), seg = 3; const pos = [], idx = [], col = [];
    for (let i = 0; i <= seg; i++) { const t = i / seg; const w = 0.032 * (1 - t * 0.92); const bend = lean * t * t * 0.45; const x = Math.cos(a) * (0.03 + bend), z = Math.sin(a) * (0.03 + bend); const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
      pos.push(x + px, t * hgt, z + pz, x - px, t * hgt, z - pz); const k = 0.74 + 0.34 * t; col.push(k, k, k * 0.96, k, k, k * 0.96); if (i < seg) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); parts.push(g);
  }
  const g = mergeGeometries(parts); g.computeVertexNormals(); return g;
}
// a grama nasce em touceiras, mais fechada perto do animal; `focos` [x, z] são touceiras do primeiro plano
function grassTufts(n, rMin, rMax, y, avoid, colA = PAL.grassA, colB = PAL.grassB, size = [0.09, 0.17], focos = []) {
  n = Math.round(n * TIER.grass);
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.85, vertexColors: true });
  const uT = { value: 0 }, uP = chao.u;
  m.onBeforeCompile = (sh) => { sh.uniforms.uT = uT; sh.uniforms.uPintura = uP; sh.vertexShader = 'uniform float uT; uniform sampler2D uPintura;\n' + sh.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>\n vec4 oP=texture2D(uPintura,(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz/${(RS * 2).toFixed(1)}+.5); vColor.rgb*=(1.-.4*oP.r)*(1.-.25*oP.g);`).replace('#include <begin_vertex>', '#include <begin_vertex>\n vec4 ip=instanceMatrix*vec4(0,0,0,1); float w=sin(uT*1.5+ip.x*1.1+ip.z*0.8)*0.5+sin(uT*2.6+ip.z*2.0)*0.22; transformed.x+=w*0.25*position.y*position.y; transformed.z+=w*0.1*position.y*position.y;'); };
  const im = new THREE.InstancedMesh(tuftGeo(), m, n); const d = new THREE.Object3D(); const c = new THREE.Color(); const ca = new THREE.Color(colA), cb = new THREE.Color(colB);
  let k = 0;
  for (let i = 0; i < n && k < n; i++) {
    const a = R(0, Math.PI * 2), rc = rMin + (rMax - rMin) * Math.pow(rnd(), 0.8), foco = focos[i], cx = foco ? foco[0] : Math.cos(a) * rc, cz = foco ? foco[1] : Math.sin(a) * rc, junto = foco ? 9 : Math.floor(R(2, 6)), tom = R(0, 1);
    for (let q = 0; q < junto && k < n; q++) { const b = R(0, 6.3), e = Math.sqrt(rnd()) * (foco ? 0.2 : 0.16), x = cx + Math.cos(b) * e, z = cz + Math.sin(b) * e, r = Math.hypot(x, z); if (r < rMin || (avoid && avoid(x, z))) continue;
      const s = R(size[0], size[1]) * (1 + 0.6 * THREE.MathUtils.smoothstep(r, 3, 8)) * (q ? R(0.7, 1) : 1.15);
      d.position.set(x, y + (r > 3 ? chao.alt(x, z) : 0), z); d.rotation.set(R(-0.1, 0.1), R(0, 6.3), R(-0.1, 0.1)); d.scale.set(s * 1.4, s, s * 1.4); d.updateMatrix(); im.setMatrixAt(k, d.matrix); im.setColorAt(k, c.copy(ca).lerp(cb, THREE.MathUtils.clamp(tom + R(-0.25, 0.25), 0, 1))); k++; }
  }
  im.count = k; im.receiveShadow = true; im.userData.tick = (t) => (uT.value = t); return im;
}
// real flower shapes: stem + 5-6 rounded petals + centre; one merged geometry per kind, instanced
function flowerGeo(kind) {
  const parts = []; const stemH = kind === 'lav' ? 0.16 : R(0.1, 0.16);
  const stem = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(0.006, stemH * 0.5, 0), V3(0, stemH, 0.004)]), 4, 0.0035, 4); paint(stem, '#6f8a52', { dark: 0.7 }); parts.push(noUV(stem));
  const leaf = blobGeo(0.02, { detail: 1, amp: 0, sx: 0.5, sy: 0.12, sz: 1.2 }); paint(leaf, '#7a9659', { dark: 0.9 }); parts.push(moved(leaf, 0.012, stemH * 0.3, 0.012, 0, 0.7, 0.3));
  if (kind === 'lav') { for (let i = 0; i < 9; i++) { const b = blobGeo(0.008, { detail: 0, amp: 0 }); paint(b, '#a99ac7', { dark: 0.8 }); parts.push(moved(b, R(-0.004, 0.004), stemH + i * 0.009, R(-0.004, 0.004))); } }
  else {
    const col = { daisy: '#f1ece2', pink: '#e7b3c0', yellow: '#e9cf7c', peach: '#efc6a6' }[kind]; const np = kind === 'daisy' ? 8 : 5; const pr = kind === 'daisy' ? 0.016 : 0.018;
    for (let i = 0; i < np; i++) { const a = (i / np) * Math.PI * 2; const pg = blobGeo(pr, { detail: 0, amp: 0, sx: 0.55, sy: 0.18, sz: 1.0 }); paint(pg, col, { dark: 0.85 }); parts.push(moved(pg, Math.cos(a) * pr * 0.95, stemH + 0.004, Math.sin(a) * pr * 0.95, 0.25, -a + Math.PI / 2, 0)); }
    const cg = blobGeo(pr * 0.45, { detail: 1, amp: 0.1, sy: 0.6 }); paint(cg, kind === 'daisy' ? '#e3b552' : '#c98f4a', { dark: 0.8 }); parts.push(moved(cg, 0, stemH + 0.008, 0));
  }
  const g = mergeGeometries(parts.map((p) => { const q = p.index ? p.toNonIndexed() : p; for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') q.deleteAttribute(k); if (!q.attributes.normal) q.computeVertexNormals(); return q; })); return g;
}
function flowerField(n, rMin, rMax, y, avoid, kinds = ['daisy', 'pink', 'yellow', 'lav', 'peach'], focos = []) {
  n = Math.max(6, Math.round(n * TIER.flowers));
  const grp = new THREE.Group(); const mat = clay(0xffffff, { vc: true, rough: 0.7, sheen: 0.4, side: THREE.DoubleSide });
  kinds.forEach((kd, j) => {
    const im = new THREE.InstancedMesh(flowerGeo(kd), mat, Math.ceil(n / kinds.length)); const d = new THREE.Object3D(); let k = 0;
    for (let i = 0; i < n * 4 && k < im.count; i++) {
      // flowers grow in little clumps
      const ca = R(0, 6.3), cr = Math.sqrt(R(rMin * rMin, rMax * rMax)), foco = focos[i * kinds.length + j]; const cnt = foco ? 6 : Math.floor(R(3, 7)), fx = foco ? foco[0] : Math.cos(ca) * cr, fz = foco ? foco[1] : Math.sin(ca) * cr;
      for (let q = 0; q < cnt && k < im.count; q++) { const x = fx + R(-0.18, 0.18), z = fz + R(-0.18, 0.18); if (avoid && avoid(x, z)) continue; const s = R(0.8, 1.35); d.position.set(x, y + (chao && Math.hypot(x, z) > 3 ? chao.alt(x, z) : 0), z); d.rotation.set(R(-0.15, 0.15), R(0, 6.3), R(-0.15, 0.15)); d.scale.setScalar(s); d.updateMatrix(); im.setMatrixAt(k++, d.matrix); }
    }
    im.count = k; im.castShadow = false; im.receiveShadow = true; grp.add(im);
  });
  return grp;
}
function pathRibbon(points, width, y, groundTex) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => V3(p[0], y, p[1])));
  const N = 120, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = curve.getPointAt(t), tg = curve.getTangentAt(t); const nx = -tg.z, nz = tg.x; const w = width * (0.9 + 0.12 * Math.sin(t * 11) + 0.06 * Math.sin(t * 31));
    for (let j = 0; j <= 4; j++) { const s = j / 4 - 0.5; pos.push(p.x + nx * w * s, y, p.z + nz * w * s); uv.push(j / 4, t * curve.getLength() / (width * 2)); }
    if (i < N) for (let j = 0; j < 4; j++) { const a = i * 5 + j; idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, lePintura(new THREE.MeshStandardMaterial({ map: memoTex('caminho', pathTex), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 1, side: THREE.DoubleSide }), { areia: 0 })); m.receiveShadow = true; m.renderOrder = 1;
  m.userData.curve = curve; return m;
}
function skyDome(top, mid, bottom, radius = 80) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { top: { value: new THREE.Color(top) }, mid: { value: new THREE.Color(mid) }, bot: { value: new THREE.Color(bottom) } },
    vertexShader: 'varying vec3 vp; void main(){ vp=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 top,mid,bot; varying vec3 vp;
      float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y); }
      void main(){ float y=vp.y; vec3 c= y>0. ? mix(mid,top,pow(smoothstep(0.,.55,y),0.75)) : mix(mid,bot,smoothstep(0.,-0.3,y));
        // sol baixo atrás da colina e nuvens finas de fim de tarde
        float s=max(0.,dot(normalize(vp),normalize(vec3(-.55,.2,-.8)))); c+=vec3(1.,.72,.42)*(pow(s,7.)*.2+pow(s,90.)*.4)*smoothstep(-.45,.12,y);
        if(y>.015){ vec2 q=vp.xz/(y+.12)*vec2(.85,1.5); float n=n2(q)*.5+n2(q*2.1+3.)*.27+n2(q*4.3+7.)*.15+n2(q*8.7)*.08; float k=smoothstep(.5,.78,n)*smoothstep(.015,.12,y); c=mix(c,mix(vec3(1.,.93,.88),vec3(1.),smoothstep(.55,.85,n)),k*.8); }
        gl_FragColor=vec4(min(c,1.),1.);
#include <colorspace_fragment>
}`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), m); s.renderOrder = -10; return s;
}
// nuvem pintada: sombra azulada embaixo, corpo claro e luz quente em cima, com a borda desmanchando
const nuvemTex = (k) => memoTex('nuvem' + k, () => canvasTex(384, 224, (g, w, h) => {
  const bolas = []; for (let i = 0; i < 26; i++) { const u = (i + 0.5) / 26, m = Math.sin(Math.PI * u) ** 0.6 * (0.75 + 0.35 * Math.sin(u * 9 + k * 2)); bolas.push([w * (0.14 + 0.72 * u) + R(-8, 8), h * 0.68 - m * h * R(0.04, 0.4), h * (0.1 + 0.13 * m * R(0.7, 1.15))]); }
  const camada = (dx, dy, e, cor, a) => { for (const [x, y, r] of bolas) { const d = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r * e); d.addColorStop(0, `rgba(${cor},${a})`); d.addColorStop(0.72, `rgba(${cor},${a * 0.86})`); d.addColorStop(1, `rgba(${cor},0)`); g.fillStyle = d; g.fillRect(x + dx - r * e, y + dy - r * e, r * e * 2, r * e * 2); } };
  camada(0, 12, 1.25, '168,186,220', 0.5); camada(0, 3, 1.1, '224,232,247', 0.75); camada(-5, -8, 0.85, '255,253,249', 0.9); camada(-9, -15, 0.5, '255,244,226', 0.75);
}));
function nuvem(w, k) { const s = new THREE.Sprite(memoTex('mNuvem' + k, () => new THREE.SpriteMaterial({ map: nuvemTex(k), depthWrite: false }))); s.scale.set(w, w * 0.583, 1); return s; }
// Água com o céu refletido: perto da outra margem reflete o verde, depois o horizonte e, embaixo da câmera, o azul do alto.
// `ave` (x, z, força) desenha o reflexo claro de quem está boiando.
function water(radius, y, { ceu, fundo = 0x3f7f8c, raso = 0x9cbfae, beira = false } = {}) {
  const uT = { value: 0 }, uAve = { value: new THREE.Vector3() }, cor = (c) => ({ value: new THREE.Color(c) });
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0, envMapIntensity: 0.25, transparent: beira, depthWrite: !beira });
  m.customProgramCacheKey = () => 'agua' + beira;
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, { uT, uAve, uTopo: cor(ceu[0]), uHor: cor(ceu[1]), uFundo: cor(fundo), uRaso: cor(raso) });
    sh.vertexShader = 'varying vec3 vAgua; varying vec2 vLugar;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vLugar=position.xy/${radius.toFixed(2)}; vAgua=(modelMatrix*vec4(transformed,1.)).xyz;`);
    sh.fragmentShader = `uniform float uT; uniform vec3 uAve,uTopo,uHor,uFundo,uRaso; varying vec3 vAgua; varying vec2 vLugar;
      vec2 ondas(vec2 p){ p+=.16*vec2(sin(p.y*1.7+uT*.3),cos(p.x*1.9-uT*.25)); return vec2(.8,.6)*cos(dot(p,vec2(.8,.6))*8.+uT*1.1)*.5+vec2(-.6,.8)*cos(dot(p,vec2(-.6,.8))*13.-uT*1.3)*.35+vec2(.3,-.95)*cos(dot(p,vec2(.3,-.95))*21.+uT*1.9)*.22+vec2(-.9,-.4)*cos(dot(p,vec2(-.9,-.4))*35.-uT*2.3)*.12; }
      ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float rA=length(vLugar)+.018*sin(atan(vLugar.y,vLugar.x)*7.)+.012*sin(atan(vLugar.y,vLugar.x)*17.+uT*.8);
      diffuseColor.rgb=mix(uFundo,uRaso,smoothstep(.62,1.,rA)); ${beira ? 'diffuseColor.a=1.-smoothstep(.95,1.,rA);' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec2 g=ondas(vAgua.xz)*.045; vec3 V=normalize(cameraPosition-vAgua), N=normalize(vec3(g.x,1.,g.y)), r=reflect(-V,N); float h=max(r.y,0.), f=.08+.92*pow(1.-max(dot(N,V),0.),2.6);
        vec3 c=mix(uHor,uTopo,pow(smoothstep(.05,.62,h),.8)); c=mix(vec3(.33,.40,.22),c,smoothstep(.02,.19,h+g.y*.9)); c+=vec3(1.,.72,.42)*pow(max(0.,dot(r,normalize(vec3(-.55,.2,-.8)))),42.)*.55;
        vec2 q=vAgua.xz-uAve.xy, dc=normalize(cameraPosition.xz-uAve.xy+1e-4); float D=length(cameraPosition.xz-uAve.xy), a=dot(q,dc), l=dot(q,vec2(-dc.y,dc.x)), hr=a*max(.2,cameraPosition.y-vAgua.y)/max(.05,D-a); l+=g.x*(.25+a)-.1*dc.x*smoothstep(.24,.36,hr);
        float lg=mix(.19,.085,smoothstep(.2,.32,hr)), av=smoothstep(lg,lg*.3,abs(l))*smoothstep(-.02,.05,a)*smoothstep(.68,.45,hr)*uAve.z; c=mix(c,vec3(.95,.89,.80),av*.6); f=mix(f,max(f,.5),av);
        diffuseColor.rgb*=1.-f*.8; totalEmissiveRadiance+=c*f*.85; }`); };
  const w = new THREE.Mesh(new THREE.CircleGeometry(radius, 96), m); w.rotation.x = -Math.PI / 2; w.position.y = y; w.receiveShadow = true; w.userData.tick = (t) => (uT.value = t); w.userData.semSombra = true; w.userData.ave = uAve.value; return w;
}
function roundBale(r = 0.24, l = 0.38) {
  const c = r * 0.28; const prof = [[0.001, -l / 2]]; for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * Math.PI / 2; prof.push([r - c + Math.cos(a) * c, -l / 2 + c + Math.sin(a) * c]); }
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; prof.push([r - c + Math.cos(a) * c, l / 2 - c + Math.sin(a) * c]); } prof.push([0.001, l / 2]);
  const g = lathe(prof, 36); const tex = strawTex(); tex.repeat.set(3, 1);
  const b = new THREE.Mesh(g, clay(0xffffff, { map: tex, rough: 0.95, sheen: 0.5 })); b.rotation.z = Math.PI / 2;
  const grp = new THREE.Group(); grp.add(b);
  // spiral rolled face + twine bands
  for (const s of [-1, 1]) { const sp = []; for (let i = 0; i < 90; i++) { const a = i * 0.32, rr = (i / 90) * r * 0.85; sp.push(V3(s * (l / 2 + 0.002), Math.sin(a) * rr, Math.cos(a) * rr)); } grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp), 200, 0.004, 4), clay('#b09251', { rough: 1 }))); }
  for (const x of [-0.12, 0.12]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r + 0.003, 0.005, 6, 40), clay('#c45c48')); t.rotation.y = Math.PI / 2; t.position.x = x * l * 2; grp.add(t); }
  shade(grp); grp.position.y = r; return grp;
}
function rbox(w, h, d, r, color, o = {}) { return shade(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, TIER.name === "low" ? 1 : 3, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)), clay(color, o))); }
function barn(w = 2.4, d = 2.0, h = 1.5) {
  const g = new THREE.Group(); const red = '#b8604c', trim = '#f4ebdc';
  // vertical planks with slight tone variation
  const n = Math.round(w / 0.16); const plankTex = woodTex(red), tom = () => new THREE.Color(0xffffff).multiplyScalar(R(0.84, 1)).getHex();
  for (const side of [1, -1]) for (let i = 0; i < n; i++) { const p = rbox(w / n - 0.01, h, 0.06, 0.02, red, { map: plankTex, tom: tom() }); p.position.set(-w / 2 + (i + 0.5) * (w / n), h / 2, side * d / 2); g.add(p); }
  for (const side of [1, -1]) for (let i = 0; i < Math.round(d / 0.16); i++) { const m = Math.round(d / 0.16); const p = rbox(0.06, h, d / m - 0.01, 0.02, red, { map: plankTex, tom: tom() }); p.position.set(side * w / 2, h / 2, -d / 2 + (i + 0.5) * (d / m)); g.add(p); }
  // gable ends: rounded (arched) wall pieces
  const arch = new THREE.Shape(); arch.moveTo(-w / 2, 0); arch.absarc(0, 0, w / 2, Math.PI, 0, true); arch.lineTo(-w / 2, 0);
  for (const side of [1, -1]) { const e = shade(new THREE.Mesh(new THREE.ExtrudeGeometry(arch, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 24 }), clay(red))); e.scale.y = 0.55; e.position.set(0, h, side * d / 2 - 0.03); g.add(e); }
  // rounded roof: half-cylinder shell with overhang + ridge cap
  const roof = shade(new THREE.Mesh(new THREE.CylinderGeometry(w / 2 + 0.12, w / 2 + 0.12, d + 0.4, 40, 1, true, -Math.PI / 2, Math.PI), clay('#8a6a58', { side: THREE.DoubleSide, rough: 0.8 })));
  roof.rotation.x = -Math.PI / 2; roof.scale.set(1, 1, 0.55); roof.position.y = h; g.add(roof);
  for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI; const seam = shade(new THREE.Mesh(new THREE.CapsuleGeometry(0.018, d + 0.36, 3, 8), clay('#765848'))); seam.rotation.x = Math.PI / 2; seam.position.set(Math.sin(a) * (w / 2 + 0.13), h + Math.cos(a) * (w / 2 + 0.13) * 0.55, 0); g.add(seam); }
  // white trim: corner boards, door with X brace, round loft window
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) { const t = rbox(0.1, h + 0.02, 0.1, 0.03, trim); t.position.set(x, h / 2, z); g.add(t); }
  const door = new THREE.Group(); const dw = w * 0.36, dh = h * 0.72; const dp = rbox(dw, dh, 0.04, 0.02, red, { map: plankTex, tom: 0xc4aca4 }); dp.position.y = dh / 2; door.add(dp);
  for (const [x, y, ww, hh] of [[0, dh - 0.04, dw + 0.08, 0.08], [0, 0.04, dw + 0.08, 0.08], [-dw / 2, dh / 2, 0.08, dh], [dw / 2, dh / 2, 0.08, dh]]) { const t = rbox(ww, hh, 0.05, 0.025, trim); t.position.set(x, y, 0.03); door.add(t); }
  for (const s of [1, -1]) { const t = rbox(Math.hypot(dw, dh) * 0.95, 0.07, 0.05, 0.025, trim); t.rotation.z = s * Math.atan2(dh, dw); t.position.set(0, dh / 2, 0.035); door.add(t); }
  door.position.set(0, 0, d / 2 + 0.05); g.add(door);
  const win = shade(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 10, 32), clay(trim))); win.position.set(0, h + w * 0.27 * 0.55 + 0.05, d / 2 + 0.03); g.add(win);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.16, 28), clay('#3e3a36', { rough: 0.4 })); glass.position.copy(win.position).add(V3(0, 0, -0.01)); g.add(glass);
  // little hay peeking from the loft
  const hay = shade(new THREE.Mesh(blobGeo(0.12, { detail: 2, amp: 0.3, sy: 0.6 }), clay('#d6bf86'))); hay.position.set(0, h + w * 0.27 * 0.55 - 0.06, d / 2 + 0.02); g.add(hay);
  g.userData.collider = { r: Math.hypot(w, d) / 2 + 0.2, h: h * 1.6 }; g.userData.planta = 0.02; return g;
}
function cottage(w = 1.9, d = 1.6, h = 1.4) {
  const g = new THREE.Group();
  const walls = rbox(w, h, d, 0.12, '#efe3cf'); walls.position.y = h / 2; g.add(walls);
  // thick soft roof slabs (rounded boxes) meeting at the ridge
  const pitch = 0.62, sl = (w / 2 + 0.25) / Math.cos(pitch);
  for (const s of [1, -1]) { const r = rbox(sl, 0.14, d + 0.4, 0.06, '#b9806a', { rough: 0.8 }); r.rotation.z = -s * pitch; r.position.set(s * (w / 4 + 0.06), h + Math.tan(pitch) * (w / 4) + 0.06, 0); g.add(r); }
  const gab = new THREE.Shape(); gab.moveTo(-w / 2, 0); gab.lineTo(w / 2, 0); gab.lineTo(0, Math.tan(pitch) * w / 2); gab.lineTo(-w / 2, 0);
  for (const s of [1, -1]) { const e = shade(new THREE.Mesh(new THREE.ExtrudeGeometry(gab, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), clay('#efe3cf'))); e.position.set(0, h - 0.02, s * (d / 2) - 0.025); g.add(e); }
  const door = new THREE.Shape(); door.moveTo(-0.17, 0); door.lineTo(0.17, 0); door.lineTo(0.17, 0.42); door.absarc(0, 0.42, 0.17, 0, Math.PI, false); door.lineTo(-0.17, 0);
  const dm = shade(new THREE.Mesh(new THREE.ExtrudeGeometry(door, { depth: 0.04, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 3, curveSegments: 16 }), clay('#8e6a52', { map: woodTex('#8e6a52') }))); dm.position.set(0.25, 0, d / 2); g.add(dm);
  for (const x of [-0.45]) { const f = rbox(0.38, 0.38, 0.06, 0.04, '#f8f3ea'); f.position.set(x, h * 0.55, d / 2 + 0.01); g.add(f); const gl = rbox(0.3, 0.3, 0.05, 0.03, '#5b6f78', { rough: 0.25 }); gl.position.set(x, h * 0.55, d / 2 + 0.02); g.add(gl); const box = rbox(0.42, 0.08, 0.12, 0.03, '#8e6a52'); box.position.set(x, h * 0.55 - 0.24, d / 2 + 0.06); g.add(box); const fl = flowerField(14, 0, 0.001, 0, null, ['pink', 'daisy']); fl.position.set(x, h * 0.55 - 0.2, d / 2 + 0.06); fl.scale.setScalar(0.8); g.add(fl); }
  g.userData.collider = { r: Math.hypot(w, d) / 2 + 0.2, h: h * 1.8 }; g.userData.planta = 0.02; return g;
}
function fence(points, y = 0) {
  const g = new THREE.Group(); const wood = '#a88a6c';
  for (let i = 0; i < points.length; i++) { const [x, z] = points[i]; const p = shade(new THREE.Mesh(lathe([[0.001, 0], [0.045, 0], [0.045, 0.5], [0.03, 0.56], [0.001, 0.58]], 12), clay(wood, { map: woodTex(wood) }))); p.position.set(x, y, z); g.add(p);
    if (i) { const [x0, z0] = points[i - 1]; const L = Math.hypot(x - x0, z - z0); for (const hh of [0.22, 0.42]) { const r = shade(new THREE.Mesh(new THREE.CapsuleGeometry(0.025, L - 0.02, TIER.name === 'low' ? 2 : 4, TIER.name === 'low' ? 6 : 10), clay(wood))); r.rotation.z = Math.PI / 2; r.rotation.y = -Math.atan2(z - z0, x - x0); r.position.set((x + x0) / 2, y + hh, (z + z0) / 2); g.add(r); } } }
  return g;
}
const anelTex = () => memoTex('aneis', () => canvasTex(96, 96, (g, w, h) => { g.fillStyle = '#a98a6c'; g.fillRect(0, 0, w, h); g.fillStyle = '#e2cba2'; g.beginPath(); g.arc(48, 48, 43, 0, 7); g.fill(); g.strokeStyle = '#b8966a'; for (let r = 6; r < 42; r += 6.2) { g.globalAlpha = 0.5; g.lineWidth = 1.6; g.beginPath(); g.ellipse(48 + R(-1, 1), 48 + R(-1, 1), r, r * R(0.92, 1), 0, 0, 7); g.stroke(); } }));
function toras() {
  const g = new THREE.Group(); for (const [x, y, z] of [[0.13, 0, 0], [-0.13, 0, 0.04], [0, 0.22, 0.02]]) { const l = shade(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.125, 0.66, 18, 1, true), clay('#8a6c55', { map: barkTex() }))); l.rotation.x = Math.PI / 2; l.position.set(x, y + 0.122, z); g.add(l); for (const s of [1, -1]) { const e = shade(new THREE.Mesh(new THREE.CircleGeometry(0.121, 24), clay('#d9bf96', { map: anelTex() }))); e.position.set(x, y + 0.122, z + s * 0.33); if (s < 0) e.rotation.y = Math.PI; g.add(e); } }
  g.userData.collider = { r: 0.45, h: 0.5 }; return g;
}
function mushroom(s = 1, cap = '#c8735e') { const g = new THREE.Group(); const st = shade(new THREE.Mesh(lathe([[0.001, 0], [0.03, 0], [0.025, 0.07], [0.022, 0.1], [0.001, 0.1]], 14), clay('#efe6d6'))); g.add(st); const c = shade(new THREE.Mesh(lathe([[0.001, 0.13], [0.04, 0.125], [0.07, 0.1], [0.075, 0.085], [0.06, 0.08], [0.001, 0.09]], 20), clay(cap))); g.add(c); for (let i = 0; i < 5; i++) { const a = R(0, 6.3), rr = R(0.015, 0.05); const d = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), clay('#f4ece0')); d.position.set(Math.cos(a) * rr, 0.13 - rr * 0.5, Math.sin(a) * rr); g.add(d); } g.scale.setScalar(s); return g; }
function lily(r = 0.12) { const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.008, 28, 1, false, 0.3, Math.PI * 2 - 0.6), clay('#7d985e', { rough: 0.6 })); g.receiveShadow = true; return g; }
function lotus() { const g = new THREE.Group(); for (let l = 0; l < 2; l++) for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + l * 0.5; const p = new THREE.Mesh(blobGeo(0.03 - l * 0.008, { detail: 2, amp: 0, sx: 0.5, sy: 0.25, sz: 1 }), clay(l ? '#f6e8ea' : '#e8b3c1')); p.position.set(Math.cos(a) * 0.025, 0.012 + l * 0.01, Math.sin(a) * 0.025); p.rotation.set(0.6, -a + Math.PI / 2, 0); g.add(p); } const c = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), clay('#e3c16a')); c.position.y = 0.02; g.add(c); return shade(g); }
function reeds(n, a0, a1, r0, r1, y = 0) {
  const parts = [], heads = []; if (TIER.name === 'low') n = Math.round(n * 0.55);
  for (let i = 0; i < n; i++) { const a = R(a0, a1), r = R(r0, r1), x = Math.cos(a) * r, z = Math.sin(a) * r, hh = R(0.45, 0.95), l = R(-0.08, 0.08);
    parts.push(noUV(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(x, y, z), V3(x + l * 0.3, y + hh * 0.5, z), V3(x + l, y + hh, z + l * 0.4)]), 6, 0.007, 5)));
    if (i % 2 === 0) heads.push(moved(new THREE.CapsuleGeometry(0.018, 0.09, 4, 8), x + l * 0.95, y + hh - 0.05, z + l * 0.38));
    if (i % 3 === 0) { const leaf = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(x, y, z), V3(x + 0.05, y + hh * 0.4, z + 0.02), V3(x + 0.16, y + hh * 0.6, z + 0.05)]), 6, 0.01, 4); parts.push(noUV(leaf)); } }
  const g = new THREE.Group(); g.add(shade(new THREE.Mesh(paint(mergeGeometries(parts), '#7f9258', { dark: 0.6 }), clay(0xffffff, { vc: true })))); g.add(shade(new THREE.Mesh(mergeGeometries(heads.map(noUV)), clay('#7a5a40'))));
  return g;
}
function nest(r = 0.32) {
  const g = new THREE.Group(); const parts = [];
  for (let i = 0; i < 110; i++) { const a = R(0, 6.3), rr = r * R(0.7, 1.05); const p0 = V3(Math.cos(a) * rr, R(0, 0.14), Math.sin(a) * rr); const b = a + R(0.6, 1.2); const p1 = V3(Math.cos(b) * rr * R(0.8, 1.1), R(0, 0.14), Math.sin(b) * rr * R(0.8, 1.1)); parts.push(noUV(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p0, p0.clone().lerp(p1, 0.5).multiplyScalar(1.08), p1]), 5, 0.008, 4))); }
  g.add(shade(new THREE.Mesh(paint(mergeGeometries(parts), '#9a7b5a', { dark: 0.6, jitter: 0.15, noise: 8 }), clay(0xffffff, { vc: true, rough: 1 }))));
  const bowl = shade(new THREE.Mesh(new THREE.TorusGeometry(r * 0.82, r * 0.25, 12, 30), clay('#8a6c4e', { rough: 1 }))); bowl.rotation.x = Math.PI / 2; bowl.position.y = 0.06; g.add(bowl);
  return g;
}
// a perch branch that grows out of a trunk and runs exactly under the animal's feet (feet at origin, branch top at y=0)
function perchBranch(trunkPt, r0, r1, rTip, tipPt) {
  const under = V3(0, -rTip, 0);
  const curve = new THREE.CatmullRomCurve3([trunkPt, trunkPt.clone().lerp(under, 0.45).add(V3(0, 0.06, 0)), under.clone().add(V3(-0.25, 0, 0)), under, tipPt]);
  const N = 40, tube = new THREE.TubeGeometry(curve, N, 1, 12, false); const pa = tube.attributes.position;
  for (let i = 0; i < pa.count; i++) { const seg = Math.floor(i / 13) / N; const p = curve.getPointAt(Math.min(1, seg)); const v = V3(pa.getX(i), pa.getY(i), pa.getZ(i)).sub(p); const t = Math.min(1, seg / 0.8); const rr = seg < 0.8 ? r0 + (r1 - r0) * t : r1 + (rTip * 0.6 - r1) * (seg - 0.8) / 0.2; v.multiplyScalar(rr); pa.setXYZ(i, p.x + v.x, p.y + v.y, p.z + v.z); }
  tube.computeVertexNormals(); const g = new THREE.Group(); const m = clay(PAL.trunk, { map: barkTex() }); g.add(shade(new THREE.Mesh(tube, m)));
  const tip = shade(new THREE.Mesh(new THREE.SphereGeometry(rTip * 0.6, 12, 8), m)); tip.position.copy(tipPt); g.add(tip);
  // leaf clusters on the tip and a twig
  const lv = paint(mergeGeometries([0, 1, 2, 3, 4, 5, 6].map((i) => moved(blobGeo(0.05, { detail: 2, amp: 0.05, sx: 0.5, sy: 0.18, sz: 1.0 }), tipPt.x + R(-0.08, 0.08), tipPt.y + R(-0.02, 0.07), tipPt.z + R(-0.08, 0.08), R(-0.6, 0.6), R(0, 6.3), R(-0.5, 0.5)))), '#86a062', { dark: 0.75, jitter: 0.1 });
  g.add(shade(new THREE.Mesh(lv, clay(0xffffff, { vc: true, side: THREE.DoubleSide }))));
  // R7: measure the real bark top right under the perch point (0,?,0) and shift so the feet (y=0) grip it 3 mm deep
  let best = 1e9, top = 0; for (let i = 0; i <= 400; i++) { const sg = i / 400, p = curve.getPointAt(sg); const d = Math.hypot(p.x, p.z); if (d < best) { best = d; const t = Math.min(1, sg / 0.8); const rr = sg < 0.8 ? r0 + (r1 - r0) * t : r1 + (rTip * 0.6 - r1) * (sg - 0.8) / 0.2; top = p.y + rr; } }
  g.position.y += 0.006 - top; g.userData.perchTop = 0.006;
  return g;
}

// merge every static, non-instanced mesh into one mesh per (material, attribute layout) -> few draw calls
function mergeStatic(root, keep) {
  root.updateMatrixWorld(true); const groups = new Map(), victims = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.tick) return;
    for (let p = o; p && p !== root; p = p.parent) if (keep.has(p) || p.userData.tick || p.userData.keep) return;
    const m = o.material; if (Array.isArray(m) || m.transparent) return;
    const g = o.geometry;
    // untextured clay: bake the material colour into vertex colours so different colours share one draw call
    const bake = m.isMeshStandardMaterial && !m.onBeforeCompile.toString().includes('uT');
    const attrs = Object.keys(g.attributes).filter((k) => !bake || (k !== 'color' && k !== 'uv1' && (k !== 'uv' || m.map))).sort().join(',');
    const key = (bake ? 'VC|' + (m.map ? m.map.uuid : '') + '|' + m.roughness.toFixed(2) + '|' + m.side : m.uuid) + '|' + attrs + '|' + (g.index ? 'i' : 'n') + '|' + o.castShadow + o.receiveShadow;
    if (!groups.has(key)) groups.set(key, { m, list: [], cs: o.castShadow, rs: o.receiveShadow, bake }); groups.get(key).list.push(o);
  });
  for (const { m, list, cs, rs, bake } of groups.values()) {
    if (list.length < 2) continue;
    const geos = list.map((o) => { const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); for (const k of Object.keys(g.morphAttributes)) delete g.morphAttributes[k];
      if (bake) { const mc = o.material.color, n = g.attributes.position.count, old = o.material.vertexColors && g.attributes.color, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = mc.r * (old ? old.getX(i) : 1); col[i * 3 + 1] = mc.g * (old ? old.getY(i) : 1); col[i * 3 + 2] = mc.b * (old ? old.getZ(i) : 1); } for (const k of (o.material.map ? ['uv1', 'color'] : ['uv', 'uv1', 'color'])) if (g.attributes[k]) g.deleteAttribute(k); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
      return g; });
    const mg = mergeGeometries(geos); if (!mg) continue; geos.forEach((g) => g.dispose());
    const mm = new THREE.Mesh(mg, bake ? clay(0xffffff, { vc: true, rough: m.roughness, side: m.side, ...(m.map ? { map: m.map } : {}) }) : m); mm.castShadow = cs && TIER.name !== 'low'; mm.receiveShadow = rs; mm.matrixAutoUpdate = false; root.add(mm); victims.push(...list);
  }
  victims.forEach((o) => o.removeFromParent());
}
export function buildScene(id, _kit, hgt) {
  seed = 7 + id.length * 13;
  const root = new THREE.Group(); const ticks = []; const S = { colliders: [] };
  chao = null;
  const add = (o, x = 0, y = 0, z = 0, ry = 0) => { o.position.x += x; o.position.y += y; o.position.z += z; if (o.userData.planta !== undefined && chao) o.position.y += chao.alt(o.position.x, o.position.z) - o.userData.planta; o.rotation.y += ry; root.add(o); if (o.userData.tick) ticks.push(o.userData.tick); if (o.userData.collider) S.colliders.push({ c: V3(o.position.x, o.position.y + o.userData.collider.h * 0.5, o.position.z), r: o.userData.collider.r, h: o.userData.collider.h, y0: o.position.y }); return o; };
  const ring = (n, r0, r1, y, mk, avoidFront = true) => { if (TIER.name === "low") n = Math.ceil(n * 0.65); for (let i = 0; i < n; i++) { let a = (i / n) * Math.PI * 2 + R(-0.2, 0.2); if (avoidFront && Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.55) continue; const r = R(r0, r1); add(mk(i), Math.cos(a) * r, y, Math.sin(a) * r, R(0, 6.3)); } };
  // enquadramento do palco; devolve o ponto do chão que fica `a` metros à direita e `d` ao fundo do animal, visto da câmera
  const enquadra = (cam, alvo) => { S.cam = cam; S.target = alvo; const dx = cam[0] - alvo[0], dz = cam[2] - alvo[2], l = Math.hypot(dx, dz); return (a, d) => [alvo[0] + (a * dz - d * dx) / l, alvo[2] - (a * dx + d * dz) / l]; };
  const poe = (o, [x, z], ry = 0, y = S.groundY) => add(o, x, y, z, ry);
  S.groundY = 0;
  // soft, desaturated, warm palette shared by all sets (sky top, horizon, below-horizon), fog matches the horizon
  S.sky = ['#6fa8d8', '#f6e3cd', '#dcdcc8']; S.fog = [0xe8e2d2, 7, 34];

  if (id === 'pigeon') {
    const gy = -1.15; S.groundY = gy; S.perchY = 0; const P = enquadra([1.06, 0.52, 2.64], [0, 0.26, 0]), focos = [P(-0.95, 1.6), P(1.05, 1.5), P(0.35, 1.9), P(1.2, 2.3), P(-0.45, 2.5), P(-1.2, 2.2)];
    add(groundMesh(gy, 40, grassTex())); add(grassTufts(2600, 0.3, 9, gy, null, undefined, undefined, undefined, focos)); add(flowerField(260, 0.6, 6, gy, null, undefined, focos));
    add(tree(3.4, { lean: 0.03, crown: 0.3 }), -1.75, gy, -0.55);
    // branch grows from the trunk (at its surface) and passes right under the feet
    add(perchBranch(V3(-1.62, -0.05, -0.5), 0.06, 0.035, 0.03, V3(0.6, 0.06, 0.18)));
    add(tree(2.5), 3.0, gy, -3.4); add(tree(2.8), -4.4, gy, -4.2); poe(bush(0.42), P(1.75, 2.9)); poe(bush(0.3), P(-1.5, 2.9));
    // garden bench with rounded slats
    const bench = new THREE.Group(); for (let i = 0; i < 3; i++) { const p = rbox(1.2, 0.045, 0.12, 0.02, '#8fa59a'); p.position.set(0, 0.42, i * 0.14 - 0.14); bench.add(p); } for (let i = 0; i < 2; i++) { const p = rbox(1.2, 0.1, 0.045, 0.02, '#8fa59a'); p.position.set(0, 0.6 + i * 0.14, -0.24); bench.add(p); }
    for (const x of [-0.52, 0.52]) for (const z of [-0.2, 0.12]) { const l = rbox(0.06, 0.42, 0.06, 0.02, '#4b4743'); l.position.set(x, 0.21, z); bench.add(l); }
    bench.userData.collider = { r: 0.75, h: 0.8 }; poe(bench, P(0.95, 2.7), 0.12);
    for (let i = 0; i < 7; i++) add(rock(R(0.08, 0.16)), -0.6 + i * 0.4, gy, 1.4 + Math.sin(i) * 0.2);
    ring(16, 6, 12, gy, (i) => (i % 3 ? tree(R(2.1, 3.0), { longe: true }) : bush(R(0.5, 0.9))));
    add(hills(24, gy - 0.5));
  } else if (id === 'stork') {
    // lower perch so the dropped bundle can be seen landing on the lawn
    const gy = -1.05; S.groundY = gy; S.perchY = 0;
    const P = enquadra([1.24, 0.46, 2.85], [0.1, 0.3, 0]), focos = [P(-1.05, 1.5), P(1.05, 1.4), P(1.3, 2.2), P(-0.5, 2.4), P(0.6, 2.7)], longe = (x, z) => Math.hypot(x - 0.05, z - 0.45) < 0.45;
    add(groundMesh(gy, 40, grassTex())); add(grassTufts(2400, 0.35, 9, gy, longe, undefined, undefined, undefined, focos)); add(flowerField(220, 0.9, 6, gy, longe, undefined, focos));
    // a casa inteira aparece ao fundo, com o ninho na chaminé
    const casa = cottage(), ch = rbox(0.28, 0.8, 0.28, 0.05, '#b9806a'), ns = nest(0.32); ch.position.set(-0.45, 1.95, -0.1); ns.position.set(-0.45, 2.35, -0.1); casa.add(ch, ns); poe(casa, P(1.05, 4.6), 0.1);
    add(tree(3.0, { lean: -0.03, crown: 0.28 }), -2.2, gy, -0.9);
    add(perchBranch(V3(-2.05, -0.12, -0.82), 0.075, 0.045, 0.035, V3(0.55, 0.05, 0.12)));
    poe(bush(0.36), P(-1.1, 2.7)); poe(bush(0.3), P(2.0, 3.3));
    ring(14, 6.5, 13, gy, (i) => (i % 3 ? tree(R(2.1, 3.0), { longe: true }) : bush(R(0.5, 0.9))));
    add(hills(24, gy - 0.5));
  } else if (id === 'swan') {
    S.groundY = 0; S.waterY = 0.0; S.sink = -0.11 * hgt / 0.62;
    S.sky = ['#8fa9dc', '#fbdfd2', '#dccfc4']; S.fog = [0xf0dfd2, 7, 34]; const P = enquadra([1.12, 0.68, 2.3], [0, 0.26, 0]);
    const lago = add(water(3.75, 0, { ceu: S.sky })); S.ave = lago.userData.ave; S.praias = [[0, 0, 3.5]];
    add(groundMesh(0.04, 40, grassTex(), 5, { furo: 3.5 })); add(grassTufts(2600, 3.95, 10, 0.04, null));
    const NR = TIER.name === 'low' ? 18 : 30; for (let i = 0; i < NR; i++) { const a = (i / NR) * 6.3 + R(-0.12, 0.12), r = R(3.5, 3.75); add(rock(R(0.1, 0.28)), Math.cos(a) * r, 0, Math.sin(a) * r); }
    for (const [a, d, r, l] of [[-0.82, 0.05, 0.15, 1], [-0.62, -0.2, 0.1, 0], [-1.15, 0.6, 0.17, 0], [0.98, 0.75, 0.16, 1], [1.22, 0.45, 0.11, 0], [0.66, -0.85, 0.13, 0], [-1.5, 1.7, 0.16, 1], [1.7, 1.6, 0.15, 0]]) { const [x, z] = P(a, d); add(lily(r), x, 0.006, z, R(0, 6)); if (l) add(lotus(), x, 0.008, z); }
    add(reeds(60, 3.35, 3.95, 3.15, 3.65, 0)); add(reeds(34, 4.85, 5.2, 3.2, 3.65, 0));
    add(flowerField(160, 4.0, 7, 0.04, null));
    ring(18, 5.5, 12, 0.04, (i) => (i % 3 ? tree(R(1.9, 2.8), { longe: true }) : bush(R(0.5, 0.9))));
    add(hills(24, -0.4));
    S.ripples = true;
  } else if (id === 'plane') {
    S.groundY = null; S.sky = ['#5f9ddb', '#cfe4f6', '#fdeadb']; S.fog = [0xe6edf5, 8, 46];
    const clouds = new THREE.Group(); root.add(clouds); S.clouds = clouds;
    // longe, um mar de nuvens embaixo e algumas soltas na altura dele
    for (let i = 0; i < 34; i++) { const layer = i % 3, c = nuvem([R(8, 12), R(5, 8), R(1.9, 3.2)][layer], i % 4), z = [R(-30, -17), R(-14, -3), R(-11, -5)][layer]; c.position.set(((i / 34) * 7 % 1) * 44 - 24, [R(-3, 5), R(-4.2, -2.2), R(-1.4, 2.6)][layer], z); c.userData.v = [0.25, 0.5, 0.8][layer] * R(0.7, 1.3); clouds.add(c); }
    ticks.push((t, dt) => { clouds.children.forEach((s) => { s.position.x -= s.userData.v * dt * (S.cloudBoost || 1); if (s.position.x < -30) s.position.x = 30; }); });
    S.cam = [1.5, 0.35, 1.6]; S.target = [0, 0.18, 0];
  } else if (id === 'horse') {
    add(groundMesh(0, 40, grassTex()));
    const pathPts = [[-0.4, 10], [0.2, 4], [0, 0], [-0.5, -3], [0.4, -9]]; add(pathRibbon(pathPts, 1.3, 0.004));
    const onPath = (x, z) => Math.abs(x - 0.05 * Math.sin(z)) < 0.55;
    const P = enquadra([1.35, 0.7, 2.07], [0, 0.32, 0]), focos = [P(0.72, -0.75), P(1.05, -0.1), P(-1.0, 0.75), P(-1.3, 1.5), P(0.55, -0.95)];
    add(grassTufts(3200, 0.4, 10, 0, onPath, undefined, undefined, undefined, focos)); add(flowerField(300, 1, 7, 0, (x, z) => Math.abs(x) < 0.75, undefined, focos));
    const fp = []; for (let i = -7; i <= 7; i++) fp.push([-1.3 + Math.sin(i * 0.5) * 0.05, i * 1.0]); add(fence(fp));
    add(tree(2.7), 2.8, 0, -3.8); add(tree(2.5), -3.6, 0, -4.6); add(tree(2.6), 3.6, 0, 1.0);
    const log = shade(new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.8, 6, 16), clay('#8a6c55', { map: barkTex() }))); log.rotation.z = Math.PI / 2; log.position.y = 0.13; log.userData.collider = { r: 0.55, h: 0.3 }; add(log, 1.6, 0, 0.9, 0.8);
    add(rock(0.22), -2.0, 0, 1.4); add(rock(0.14), 1.2, 0, -1.6); add(bush(0.45), 2.2, 0, -0.6); add(mushroom(1.2), 1.3, 0, 1.3);
    ring(18, 6.5, 13, 0, (i) => (i % 3 ? tree(R(1.9, 2.9), { longe: true }) : bush(R(0.5, 1.0))));
    add(hills(24, -0.5));
    S.sky = ['#6fa8d8', '#fbe3bd', '#ddd8bf']; S.fog = [0xefe2c6, 7, 34]; S.dust = true;
  } else if (id === 'donkey') {
    add(groundMesh(0, 40, grassTex('#a3ab78', ['#949e6a', '#b4b886', '#9aa070', '#c0bd8e'])));
    add(pathRibbon([[0.5, 10], [0, 4], [0, 0], [0.4, -3], [-0.6, -9]], 1.35, 0.004));
    const P = enquadra([1.28, 0.74, 2.18], [0, 0.32, 0]), focos = [P(0.72, -0.75), P(1.05, -0.1), P(-1.25, 0.7), P(0.55, -0.95)];
    add(grassTufts(2800, 0.4, 10, 0, (x, z) => Math.abs(x) < 0.6, '#879461', '#bfbf8a', undefined, focos)); add(flowerField(200, 1.2, 7, 0, (x, z) => Math.abs(x) < 0.75, ['daisy', 'yellow', 'lav'], focos));
    const cel = barn(); cel.scale.setScalar(0.82); poe(cel, P(-1.35, 5.2), 0.62);
    // fardos empilhados entre o animal e o celeiro
    const fard = new THREE.Group(); for (const [x, y, z, g] of [[0, 0, 0, 0.1], [0.42, 0, -0.3, -0.12], [0.2, 0.42, -0.14, 0.05]]) { const b = roundBale(0.23, 0.38); b.position.set(x, 0.23 + y, z); b.rotation.y = g; fard.add(b); } fard.userData.collider = { r: 0.6, h: 0.9 }; poe(fard, P(-1.35, 1.35), 0.75);
    for (let i = 0; i < 30; i++) { const s = shade(new THREE.Mesh(new THREE.CapsuleGeometry(0.003, R(0.06, 0.14), 2, 4), clay('#d6bf86'))); { const [x, z] = P(R(-1.7, -0.75), R(0.6, 1.7)); s.position.set(x, 0.005, z); } s.rotation.set(Math.PI / 2, 0, R(0, 6.3)); root.add(s); }
    const fp = []; for (let i = -6; i <= 6; i++) fp.push([2.3 + Math.sin(i * 0.4) * 0.06, i * 1.0]); add(fence(fp));
    poe(toras(), P(1.75, 2.4), 0.9);
    const pumpkin = (s) => { const g = new THREE.Group(); const b = shade(new THREE.Mesh(blobGeo(0.13, { detail: 4, amp: 0.05, sy: 0.75 }), clay('#d98d4f'))); const p = b.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 - 0.06 * Math.pow(Math.abs(Math.cos(a * 4)), 6); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } b.geometry.computeVertexNormals(); b.position.y = 0.1; g.add(b); const st = shade(new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.04, 3, 8), clay('#6f7a4c'))); st.position.y = 0.21; st.rotation.z = 0.3; g.add(st); g.scale.setScalar(s); return g; };
    poe(pumpkin(1), P(-0.86, 0.62), 0.4); poe(pumpkin(0.75), P(-1.08, 0.5)); poe(pumpkin(0.6), P(-0.84, 0.38));
    // wheat as soft tufts
    add(grassTufts(400, 0, 1.6, 0, null, '#c9b06a', '#e5d39a', [0.25, 0.35]), 3.6, 0, -0.6);
    ring(16, 7, 13, 0, (i) => (i % 3 ? tree(R(1.9, 2.9), { longe: true }) : bush(R(0.5, 1.0))));
    add(hills(24, -0.5, '#aab08a'));
    S.sky = ['#7fadd6', '#f8e2bf', '#ddd8c0']; S.fog = [0xeee4d0, 7, 34]; S.dust = true;
  } else if (id === 'cat') {
    // jardim da casinha: o gato vem pela grama, pula o canteiro e pousa no tapete da varanda
    add(groundMesh(0, 40, grassTex()));
    const noTapete = (x, z) => Math.hypot(x, z) < 0.62; const canteiro = (x, z) => Math.abs((x + 0.27) * 0.8 + (z + 0.4) * 0.6) < 0.62 && Math.abs(-(x + 0.27) * 0.6 + (z + 0.4) * 0.8) < 0.13;
    const P = enquadra([1.24, 0.67, 2.15], [0, 0.32, 0]), focos = [P(-0.78, -0.45), P(0.95, -0.15), P(1.05, 0.5), P(-1.05, 0.6)];
    add(grassTufts(2800, 0.7, 9, 0, canteiro, undefined, undefined, undefined, focos)); add(flowerField(240, 0.95, 6, 0, (x, z) => Math.hypot(x, z) < 0.72 || canteiro(x, z) || (x < -0.3 && z < -0.4 && x > -1.5 && z > -1.8), undefined, focos));
    // tapete redondo de crochê (anéis alternados) com bico
    const tap = new THREE.Group(); ['#e9b9c4', '#fbf1e6', '#e08aa0', '#fbf1e6', '#e9b9c4'].forEach((c, i) => { const r = 0.6 - i * 0.12; const a = shade(new THREE.Mesh(lathe([[0.001, 0], [r, 0], [r + 0.012, 0.006], [r, 0.013 + i * 0.0006], [0.001, 0.013 + i * 0.0006]], 56), clay(c, { rough: 0.95, sheen: 0.8 }))); tap.add(a); });
    for (let i = 0; i < 44; i++) { const a = (i / 44) * Math.PI * 2, f = shade(new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.007, 12), clay(i % 2 ? '#fbf1e6' : '#e9b9c4', { rough: 0.95, sheen: 0.8 }))); f.position.set(Math.cos(a) * 0.606, 0.005, Math.sin(a) * 0.606); tap.add(f); } // bico de crochê
    tap.position.y = -0.008; add(tap); S.tapete = 0.006;
    // canteiro baixo de madeira, bem no meio do salto
    const cx = new THREE.Group(); const cxM = '#a88a6c'; for (const [x, z, w, d] of [[0, 0.1, 1.1, 0.035], [0, -0.1, 1.1, 0.035], [-0.54, 0, 0.035, 0.2], [0.54, 0, 0.035, 0.2]]) { const t = rbox(w, 0.12, d, 0.014, cxM, { map: woodTex(cxM) }); t.position.set(x, 0.06, z); cx.add(t); }
    const terra = rbox(1.06, 0.05, 0.18, 0.02, '#6d5140', { rough: 1 }); terra.position.y = 0.085; cx.add(terra); const tul = (x, z, c, h) => { const g = new THREE.Group(); const st = shade(new THREE.Mesh(new THREE.CapsuleGeometry(0.004, h, 2, 6), clay('#6f8a52'))); st.position.y = h / 2; g.add(st); for (let i = 0; i < 3; i++) { const p = shade(new THREE.Mesh(blobGeo(0.019, { detail: 2, amp: 0, sx: 0.62, sy: 1.25, sz: 0.62 }), clay(c, { sheen: 0.6 }))); const a = (i / 3) * 6.28; p.position.set(Math.cos(a) * 0.009, h + 0.014, Math.sin(a) * 0.009); p.rotation.z = -Math.cos(a) * 0.16; p.rotation.x = Math.sin(a) * 0.16; g.add(p); } const f = shade(new THREE.Mesh(blobGeo(0.03, { detail: 2, amp: 0, sx: 0.28, sy: 1.4, sz: 0.1 }), clay('#7a9659'))); f.position.set(0.012, h * 0.38, 0); f.rotation.z = -0.35; g.add(f); g.position.set(x, 0.1, z); g.rotation.set(R(-0.1, 0.1), R(0, 6), R(-0.1, 0.1)); return g; };
    for (let i = 0; i < 21; i++) cx.add(tul(-0.48 + i * 0.048 + R(-0.012, 0.012), R(-0.05, 0.05), ['#e26d86', '#f3b7c3', '#fbf1e6', '#e7b45c'][i % 4], R(0.07, 0.13)));
    cx.userData.collider = { r: 0.4, h: 0.3 }; add(cx, -0.6, 0, -0.66, -0.64);
    // casinha com jardineira, muro baixo de pedras e vasos de barro
    poe(cottage(2.0, 1.6, 1.4), P(1.15, 6), 0.15);
    const vaso = (s, c) => { const g = new THREE.Group(); g.add(shade(new THREE.Mesh(lathe([[0.001, 0], [0.07, 0], [0.095, 0.13], [0.108, 0.135], [0.108, 0.165], [0.09, 0.165], [0.085, 0.145], [0.001, 0.145]], 28), clay('#c47d5c', { rough: 0.85 })))); const f = bush(0.12, c); f.position.y = 0.13; g.add(f); for (let i = 0; i < 7; i++) { const b = shade(new THREE.Mesh(blobGeo(0.018, { detail: 1, amp: 0.1 }), clay(['#e26d86', '#fbf1e6'][i % 2]))); const a = R(0, 6.3), h = R(0.2, 0.33); b.position.set(Math.cos(a) * 0.1, h, Math.sin(a) * 0.1); g.add(b); } g.scale.setScalar(s); g.userData.collider = { r: 0.16 * s, h: 0.36 * s }; return g; };
    poe(vaso(1.1, '#7f9a5e'), P(0.92, 0.95)); poe(vaso(0.8, '#8ba566'), P(1.16, 0.75)); poe(vaso(0.9, '#73905a'), P(-0.98, 0.3));
    for (let i = 0; i < 13; i++) add(rock(R(0.13, 0.19), i % 2 ? '#c9bfae' : '#bdb2a2'), -2.5 + i * 0.2, R(0, 0.03), -1.9 + Math.sin(i * 0.7) * 0.06, R(0, 6)); for (let i = 0; i < 11; i++) add(rock(R(0.1, 0.15), '#d2c8b8'), -2.4 + i * 0.21, 0.14, -1.9 + Math.sin(i * 0.7) * 0.05, R(0, 6));
    // novelo de lã com fio solto
    const nov = new THREE.Group(); nov.add(shade(new THREE.Mesh(new THREE.SphereGeometry(0.085, 28, 20), clay('#e26d86', { rough: 0.95, sheen: 1 })))); for (let k = 0; k < 9; k++) { const t = shade(new THREE.Mesh(new THREE.TorusGeometry(0.0855, 0.0052, 6, 44), clay(k % 2 ? '#d85c78' : '#ee8ba0', { rough: 0.95, sheen: 1 }))); t.rotation.set(R(0, 3), R(0, 3), R(0, 3)); nov.add(t); } nov.position.y = 0.085; add(nov, 0.72, 0, 0.42);
    const fio = new THREE.CatmullRomCurve3([V3(0.72, 0.012, 0.5), V3(0.62, 0.008, 0.66), V3(0.42, 0.008, 0.62), V3(0.36, 0.008, 0.78), V3(0.14, 0.008, 0.82), V3(0.02, 0.008, 0.74)]); root.add(shade(new THREE.Mesh(new THREE.TubeGeometry(fio, 60, 0.0052, 6), clay('#e26d86', { rough: 0.95 }))));
    // pires de leite
    const pir = new THREE.Group(); pir.add(shade(new THREE.Mesh(lathe([[0.001, 0], [0.05, 0], [0.095, 0.022], [0.1, 0.026], [0.092, 0.028], [0.05, 0.01], [0.001, 0.009]], 36), clay('#f4f7fa', { rough: 0.3 })))); const leite = new THREE.Mesh(new THREE.CircleGeometry(0.074, 32), clay('#fffdf8', { rough: 0.25 })); leite.rotation.x = -Math.PI / 2; leite.position.y = 0.019; pir.add(leite); add(pir, -0.72, 0, 0.5);
    add(tree(2.6), -3.6, 0, -3.4); add(tree(2.7), 3.7, 0, -0.4); add(bush(0.42), 2.6, 0, 0.7); add(bush(0.36, '#8ba566'), -1.9, 0, -1.2);
    ring(16, 7.5, 13, 0, (i) => (i % 3 ? tree(R(1.9, 2.9), { longe: true }) : bush(R(0.5, 0.9)))); add(hills(24, -0.5));
  } else if (id === 'dog') {
    // quintal do Spitz: casinha com coração, cerca branca, caixa de correio e brinquedos
    add(groundMesh(0, 40, grassTex('#9db27a', ['#8fa56d', '#a9bb88', '#8aa06a', '#b7c592'])));
    const trilho = [[1.3, -10], [1.05, -4.2], [0.62, -2.2], [0.1, -0.3], [0, 0.9], [-0.3, 3.4], [-0.6, 9]]; add(pathRibbon(trilho, 1.05, 0.004));
    const noTrilho = (x, z) => { const k = z < -2.2 ? 0.62 + (-2.2 - z) * 0.14 : z < 0.9 ? 0.62 * Math.max(0, (0.6 - z) / 2.8) : -0.12 * (z - 0.9); return Math.abs(x - k) < 0.5; };
    const P = enquadra([1.28, 0.65, 2.15], [0, 0.31, 0]), focos = [P(0.75, -0.7), P(1.05, 0), P(-1.25, 0.55), P(1.2, 1.1)];
    add(grassTufts(3000, 0.42, 9, 0, noTrilho, undefined, undefined, undefined, focos)); add(flowerField(260, 0.9, 6, 0, noTrilho, ['daisy', 'pink', 'yellow', 'peach'], focos));
    const casa = new THREE.Group(); const cw = 0.86, cd = 0.8, ch = 0.52; const tab = woodTex('#d9a06a');
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const t = rbox(0.045, ch / 4 - 0.008, cd, 0.014, '#d9a06a', { map: tab }); t.position.set(s * cw / 2, (i + 0.5) * (ch / 4), 0); casa.add(t); }
    const fr = new THREE.Shape(); fr.moveTo(-cw / 2, 0); fr.lineTo(cw / 2, 0); fr.lineTo(cw / 2, ch); fr.lineTo(0, ch + 0.4); fr.lineTo(-cw / 2, ch); fr.lineTo(-cw / 2, 0); const bu = new THREE.Path(); bu.moveTo(-0.2, 0.04); bu.lineTo(-0.2, 0.3); bu.absarc(0, 0.3, 0.2, Math.PI, 0, true); bu.lineTo(0.2, 0.04); bu.lineTo(-0.2, 0.04); const fr2 = fr.clone(); fr.holes.push(bu);
    const ex = { depth: 0.04, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 20 }; const f1 = shade(new THREE.Mesh(new THREE.ExtrudeGeometry(fr, ex), clay('#e2ab76'))); f1.position.z = cd / 2 - 0.02; casa.add(f1); const f2 = shade(new THREE.Mesh(new THREE.ExtrudeGeometry(fr2, ex), clay('#8a5c3c'))); f2.position.z = -cd / 2 - 0.02; casa.add(f2);
    const dentro = rbox(cw - 0.06, 0.02, cd - 0.06, 0.008, '#6b4a38'); dentro.position.y = 0.03; casa.add(dentro); const alm = shade(new THREE.Mesh(blobGeo(0.24, { detail: 3, amp: 0.04, sy: 0.3 }), clay('#f3b7c3', { sheen: 0.9 }))); alm.position.set(0, 0.09, 0.12); casa.add(alm);
    const inc = Math.atan2(0.4, cw / 2), lt = Math.hypot(0.4, cw / 2) + 0.14; for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const t = rbox(lt / 4 + 0.018, 0.05, cd + 0.2, 0.018, i % 2 ? '#d9647e' : '#e57890'); const u = (i + 0.5) * (lt / 4); t.position.set(s * Math.cos(inc) * u, ch + 0.4 - Math.sin(inc) * u + 0.035 + (3 - i) * 0.003, 0); t.rotation.z = -s * inc; casa.add(t); }
    const cum = rbox(0.09, 0.05, cd + 0.22, 0.022, '#fbf1e6'); cum.position.set(0, ch + 0.45, 0); casa.add(cum);
    const co = new THREE.Shape(); co.moveTo(0, -0.06); co.bezierCurveTo(-0.01, -0.04, -0.08, -0.01, -0.07, 0.03); co.bezierCurveTo(-0.06, 0.065, -0.015, 0.07, 0, 0.035); co.bezierCurveTo(0.015, 0.07, 0.06, 0.065, 0.07, 0.03); co.bezierCurveTo(0.08, -0.01, 0.01, -0.04, 0, -0.06); const cor = shade(new THREE.Mesh(new THREE.ExtrudeGeometry(co, { depth: 0.02, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3 }), clay('#fbf1e6'))); cor.position.set(0, ch + 0.13, cd / 2 + 0.035); casa.add(cor);
    casa.scale.setScalar(1.18); casa.userData.collider = { r: 0.72, h: 1.2 }; add(casa, -1.55, 0, -1.35, 0.62);
    // cerca de ripas brancas com ponta arredondada
    const ripa = (() => { const s = new THREE.Shape(); s.moveTo(-0.045, 0); s.lineTo(0.045, 0); s.lineTo(0.045, 0.42); s.absarc(0, 0.42, 0.045, 0, Math.PI, false); s.lineTo(-0.045, 0); return new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 10 }); })();
    const cerca = (n, x, z, ry) => { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const m = shade(new THREE.Mesh(ripa, clay('#faf4ea'))); m.position.set((i - n / 2) * 0.15, 0.02, 0); m.rotation.z = R(-0.02, 0.02); g.add(m); } for (const h of [0.14, 0.34]) { const t = rbox(n * 0.15, 0.045, 0.02, 0.008, '#f1e8da'); t.position.set(-0.075, h, -0.015); g.add(t); } add(g, x, 0, z, ry); };
    cerca(15, -1.7, -2.75, 0.06); cerca(18, 2.75, -2.6, -0.1); cerca(12, 2.3, 0.2, -1.42);
    // caixa de correio com a bandeirinha levantada
    const cc = new THREE.Group(); const po = shade(new THREE.Mesh(lathe([[0.001, 0], [0.032, 0], [0.028, 0.62], [0.001, 0.62]], 14), clay('#a88a6c', { map: woodTex('#a88a6c') }))); cc.add(po); const cp = shade(new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.2, 8, 24), clay('#d9647e', { rough: 0.4 }))); cp.rotation.x = Math.PI / 2; cp.position.y = 0.74; cp.scale.set(1, 1, 0.9); cc.add(cp); const bo = shade(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 32), clay('#fbf1e6'))); bo.position.set(0, 0.74, 0.15); cc.add(bo); const ha = rbox(0.014, 0.17, 0.014, 0.005, '#e7b45c'); ha.position.set(0.13, 0.84, 0); cc.add(ha); const ban = rbox(0.012, 0.06, 0.09, 0.005, '#e7b45c'); ban.position.set(0.13, 0.9, 0.04); cc.add(ban); const ca2 = rbox(0.1, 0.07, 0.012, 0.004, '#fffaf0'); ca2.position.set(0, 0.76, 0.24); ca2.rotation.set(-0.35, 0.15, 0.1); cc.add(ca2); cc.userData.collider = { r: 0.22, h: 1 }; poe(cc, P(0.62, 2.3), 0.35);
    // osso, bolinha, tigela
    const oss = new THREE.Group(); const om = clay('#f7ecd9', { rough: 0.6 }); const oc = shade(new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.14, 5, 14), om)); oc.rotation.z = Math.PI / 2; oss.add(oc); for (const s of [1, -1]) for (const z of [1, -1]) { const b = shade(new THREE.Mesh(new THREE.SphereGeometry(0.033, 16, 12), om)); b.position.set(s * 0.088, 0, z * 0.024); oss.add(b); } oss.position.y = 0.032; poe(oss, P(-0.66, -0.05), 0.5);
    const bola = new THREE.Group(); bola.add(shade(new THREE.Mesh(new THREE.SphereGeometry(0.066, 28, 20), clay('#ecc06c', { rough: 0.5 })))); for (const r of [0.6, -0.6]) { const t = shade(new THREE.Mesh(new THREE.TorusGeometry(0.0655, 0.003, 6, 44), clay('#fbe9c4'))); t.rotation.set(r, 0.4, 0); bola.add(t); } bola.position.y = 0.066; poe(bola, P(0.62, 0.05));
    const tig = shade(new THREE.Mesh(lathe([[0.001, 0], [0.12, 0], [0.1, 0.07], [0.092, 0.075], [0.08, 0.07], [0.07, 0.04], [0.001, 0.036]], 34), clay('#8fb1c4', { rough: 0.35 }))); add(tig, -0.95, 0, -0.32); const ra = shade(new THREE.Mesh(blobGeo(0.07, { detail: 3, amp: 0.25, freq: 6, sy: 0.35 }), clay('#9a6a45'))); ra.position.y = 0.05; add(ra, -0.95, 0, -0.32);
    add(tree(2.7), 3.0, 0, -4.4); add(tree(2.5), -3.8, 0, -4.2); add(bush(0.42, '#8ba566'), 1.9, 0, -1.7); add(bush(0.36), -2.6, 0, 0.1); add(bush(0.3, '#97a96d'), 1.75, 0, 0.95);
    ring(16, 7, 12.5, 0, (i) => (i % 3 ? tree(R(1.9, 2.9), { longe: true }) : bush(R(0.5, 0.9)))); add(hills(24, -0.5, '#a5b48a'));
    S.sky = ['#6eb0e2', '#f7e6d0', '#dfdcc6']; S.dust = true;
  } else { // turtle
    // só um dedinho para dentro da pedra: a sola encosta sem afundar
    S.sink = -0.006;
    S.sky = ['#79b7de', '#f3f0d8', '#d8dfc6']; S.fog = [0xe9ecd6, 7, 34]; const P = enquadra([1.04, 0.56, 1.8], [0, 0.15, 0]), focos = [P(-0.62, -0.5), P(-0.85, 0.3), P(-0.5, 0.95)];
    add(groundMesh(-0.035, 40, grassTex(), 3.5)); add(water(1.13, -0.02, { ceu: S.sky, beira: true }), 1.15, 0, -0.55); S.praias = [[1.15, -0.55, 1.1]];
    const lg = lathe([[0.001, 0], [0.36, 0], [0.4, -0.006], [0.425, -0.022], [0.43, -0.05]].reverse(), 56), lp = lg.attributes.position; for (let i = 0; i < lp.count; i++) { const k = 1 + 0.09 * vnoise(lp.getX(i) * 5, 3, lp.getZ(i) * 5); lp.setX(i, lp.getX(i) * k); lp.setZ(i, lp.getZ(i) * k); } lg.computeVertexNormals(); const stone = shade(new THREE.Mesh(paint(lg, '#cfc4b0', { dark: 0.8, jitter: 0.08, noise: 9 }), clay(0xffffff, { vc: true, rough: 0.9, side: THREE.DoubleSide }))); add(stone); S.stone = stone; S.stoneTop = 0.0;
    { const l = stone.clone(); l.scale.set(0.95, 1, 0.92); l.rotation.y = 2.1; add(l, 0.03, -0.002, -0.74); } // a laje de trás: a tartaruga já entra pisando em pedra
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.3; add(rock(R(0.07, 0.13)), 1.15 + Math.cos(a) * 1.12, -0.04, -0.55 + Math.sin(a) * 1.12); }
    add(lily(0.09), 1.3, -0.012, -0.4); add(lily(0.12), 0.9, -0.012, -0.9); add(lotus(), 0.9, -0.012, -0.9);
    add(reeds(18, 4.6, 5.6, 1.0, 1.2, -0.03), 1.15, 0, -0.55);
    add(grassTufts(2600, 0.45, 7, -0.035, (x, z) => (x - 1.15) ** 2 + (z + 0.55) ** 2 < 1.4, PAL.grassA, PAL.grassB, [0.06, 0.12], focos));
    add(mushroom(1.1), -0.7, -0.035, -0.4); add(mushroom(0.8, '#d6a067'), -0.82, -0.035, -0.3); add(mushroom(0.7), -0.9, -0.035, 0.3);
    add(flowerField(260, 0.7, 5, -0.035, (x, z) => (x - 1.15) ** 2 + (z + 0.55) ** 2 < 1.5 || (z > -0.4 && Math.abs(x) < 0.45 && z < 1.6), undefined, focos));
    add(bush(0.4), -1.3, -0.035, -1.1); add(bush(0.3), 0.4, -0.035, -1.8);
    ring(12, 4.5, 9, -0.035, () => bush(R(0.4, 0.8)));
    for (const [h, a, d] of [[2.5, -1.75, 3.2], [2.9, 1.5, 4.4], [2.7, 3.4, 2.6], [2.8, -4, 1.2]]) poe(tree(h, { longe: true }), P(a, d), a);
    add(hills(22, -0.5));
    S.ripples = true;
  }
  if (id !== 'plane') { // vida no ar: pólen dourado contra o sol e duas borboletas
    const y0 = S.groundY ?? 0, n = TIER.name === 'low' ? 26 : 50, pol = [], tx = softTex('soft'); S.ar = new THREE.Group(); root.add(S.ar);
    const pp = new Float32Array(n * 3), pc = new Float32Array(n * 3), pt = new Float32Array(n), pg = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { pol.push({ x: R(-2.6, 2.6), y: y0 + R(0.15, 2.1), z: R(-2.8, 1.2), f: R(0, 6.3), v: R(0.15, 0.4), b: i % 4 ? 0.39 : 1, g: i % 4 ? 0.77 : 1 }); pt[i] = R(0.018, 0.045) * 3.27; }
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3)); pg.setAttribute('aTam', new THREE.BufferAttribute(pt, 1));
    const pm = new THREE.PointsMaterial({ map: tx, size: 1, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); pm.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute float aTam;\n' + sh.vertexShader.replace('gl_PointSize = size;', 'gl_PointSize = aTam;'); };
    const pts = new THREE.Points(pg, pm); pts.frustumCulled = false; S.ar.add(pts);
    const asa = new THREE.Shape(); asa.moveTo(0, 0); asa.bezierCurveTo(0.01, 0.05, 0.07, 0.06, 0.065, 0.02); asa.bezierCurveTo(0.062, 0, 0.03, 0, 0.02, -0.004); asa.bezierCurveTo(0.05, -0.01, 0.045, -0.045, 0.02, -0.04); asa.bezierCurveTo(0.008, -0.036, 0, -0.015, 0, 0); const ag = new THREE.ShapeGeometry(asa, 8); ag.rotateX(-Math.PI / 2);
    const borb = ['#f08aa3', '#f3c15e'].map((c, i) => { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.6, emissive: c, emissiveIntensity: 0.15 }); const d = new THREE.Mesh(ag, m), e = new THREE.Mesh(ag, m); e.scale.x = -1; g.add(d, e); S.ar.add(g); return { g, d, e, f: i * 2.7, r: 0.8 + i * 0.35 }; });
    ticks.push((t) => { pol.forEach((b, i) => { pp[i * 3] = b.x + Math.sin(t * b.v + b.f) * 0.3; pp[i * 3 + 1] = b.y + Math.sin(t * b.v * 1.7 + b.f * 2) * 0.12; pp[i * 3 + 2] = b.z + Math.cos(t * b.v * 0.8 + b.f) * 0.25; const o = Math.max(0, 0.3 + 0.35 * Math.sin(t * 1.3 + b.f * 3)); pc[i * 3] = o; pc[i * 3 + 1] = o * b.g; pc[i * 3 + 2] = o * b.b; }); pg.attributes.position.needsUpdate = pg.attributes.color.needsUpdate = true;
      for (const b of borb) { const a = t * 0.42 + b.f, x = Math.cos(a) * b.r, z = Math.sin(a * 1.3) * b.r * 0.35 - 0.75; b.g.position.set(x, y0 + 0.62 + Math.sin(t * 1.9 + b.f) * 0.14 + b.f * 0.06, z); b.g.rotation.y = -a; const w = Math.sin(t * 17 + b.f) * 0.95 + 0.2; b.d.rotation.z = w; b.e.rotation.z = -w; } });
  }
  if (chao) chao.u.value = pintaCenario(root, chao.y, S.praias);
  mergeStatic(root, new Set([S.clouds, S.ar].filter(Boolean)));
  S.dome = skyDome(...S.sky); root.add(S.dome);
  S.root = root; S.tick = (t, dt) => ticks.forEach((f) => f(t, dt));
  return S;
}
