/* eslint-disable */
// @ts-nocheck
// A carta: envelope de papel com selo de cera, que abre e mostra a folha. Também o bando de cartinhas do céu.
import * as THREE from 'three';
import { preso, suave, semente } from './util.js';

function papel(cor, { w = 512, linhas = false, borda = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * 0.7); const x = c.getContext('2d'), r = semente(5); x.fillStyle = cor; x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 2600; i++) { const a = r() * 0.05; x.strokeStyle = r() > 0.5 ? `rgba(255,255,255,${a * 1.6})` : `rgba(140,96,70,${a})`; x.lineWidth = 0.6 + r(); const px = r() * w, py = r() * c.height, an = r() * 6.28, l = 4 + r() * 16; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(an) * l, py + Math.sin(an) * l, px + Math.cos(an + 0.7) * l * 1.6, py + Math.sin(an + 0.7) * l * 1.6); x.stroke(); }
  if (borda) { const e = w * 0.03; x.save(); x.beginPath(); x.rect(0, 0, w, c.height); x.rect(w - e, e, -(w - 2 * e), c.height - 2 * e); x.clip('evenodd'); const p = e * 1.7; for (let i = -c.height; i < w + c.height; i += p * 3) { for (const [d, k] of [[0, '#e85a7a'], [p * 1.5, '#f4b8c5']]) { x.fillStyle = k; x.beginPath(); x.moveTo(i + d, 0); x.lineTo(i + d + p * 0.8, 0); x.lineTo(i + d + p * 0.8 - c.height * 0.6, c.height); x.lineTo(i + d - c.height * 0.6, c.height); x.fill(); } } x.restore(); }
  if (linhas) linhas(x, w, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Forma de coração (altura ~1, centro na origem). */
export function formaCoracao(s = 1) { const h = new THREE.Shape(); h.moveTo(0, -0.46 * s); h.bezierCurveTo(-0.2 * s, -0.26 * s, -0.56 * s, -0.04 * s, -0.52 * s, 0.22 * s); h.bezierCurveTo(-0.49 * s, 0.46 * s, -0.16 * s, 0.54 * s, 0, 0.27 * s); h.bezierCurveTo(0.16 * s, 0.54 * s, 0.49 * s, 0.46 * s, 0.52 * s, 0.22 * s); h.bezierCurveTo(0.56 * s, -0.04 * s, 0.2 * s, -0.26 * s, 0, -0.46 * s); return h; }
const ret = (w, h, r) => { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return s; };
function uvPlano(g, w, h) { const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / w + 0.5; uv[i * 2 + 1] = p.getY(i) / h + 0.5; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }

/** Envelope com 1 de largura. `abrir(k)`: 0 fechado, 1 aberto com a folha para fora. */
export function criarCarta({ sombra = true, texto } = {}) {
  const W = 1, H = 0.68, g = new THREE.Group(); g.name = 'Carta';
  const frente = papel('#fdf6ec', { borda: true }), liso = papel('#fbf1e4'), dentro = papel('#f7c6d0');
  const mat = (map, o = {}) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.86, sheen: 0.4, sheenRoughness: 0.7, sheenColor: new THREE.Color('#fff3e6'), side: THREE.DoubleSide, ...o });
  const fundo = new THREE.Mesh(uvPlano(new THREE.ExtrudeGeometry(ret(W, H, 0.035), { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 3, curveSegments: 6 }), W, H), mat(dentro)); fundo.position.z = -0.022; g.add(fundo);
  // bolso: duas abas laterais e a de baixo, com leve volume
  const aba = (pts, z, m) => { const s = new THREE.Shape(); s.moveTo(...pts[0]); for (const q of pts.slice(1)) q.length === 4 ? s.quadraticCurveTo(...q) : s.lineTo(...q); const k = new THREE.Mesh(uvPlano(new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 10 }), W, H), m); k.position.z = z; g.add(k); return k; };
  const a = W / 2 - 0.006, b = H / 2 - 0.006, mp = mat(frente);
  aba([[-a, -b], [-0.05, -0.03, -0.045, 0.0], [-0.05, 0.03, -a, b]], 0.004, mp); aba([[a, -b], [0.05, -0.03, 0.045, 0.0], [0.05, 0.03, a, b]], 0.004, mp);
  aba([[-a, -b], [a, -b], [0.05, 0.03], [0, 0.075, -0.05, 0.03]], 0.012, mp);
  // folha
  const folhaT = papel('#fffaf2', { linhas: (x, w, h) => { x.fillStyle = '#b8506a'; x.textAlign = 'center'; x.textBaseline = 'middle'; const l = texto || ['Meu amor,', 'cheguei.']; l.forEach((q, i) => { x.font = `${i ? 'italic ' : 'italic '}${Math.round(h * 0.2)}px "Cormorant Garamond", Georgia, serif`; x.fillText(q, w / 2, h * (0.36 + i * 0.26)); }); } });
  const folha = new THREE.Mesh(uvPlano(new THREE.ExtrudeGeometry(ret(W * 0.92, H * 0.9, 0.012), { depth: 0.004, bevelEnabled: false }), W * 0.92, H * 0.9), mat(folhaT)); folha.position.set(0, -0.012, -0.004); g.add(folha);
  // tampa com dobradiça em cima
  const dob = new THREE.Group(); dob.position.set(0, H / 2 - 0.004, 0.02); g.add(dob);
  const st = new THREE.Shape(); st.moveTo(-a, 0); st.lineTo(a, 0); st.quadraticCurveTo(a * 0.99, -0.03, 0.07, -H * 0.56); st.quadraticCurveTo(0, -H * 0.63, -0.07, -H * 0.56); st.quadraticCurveTo(-a * 0.99, -0.03, -a, 0);
  const tg = new THREE.ExtrudeGeometry(st, { depth: 0.006, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 12 }); { const p = tg.attributes.position, uv = tg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / H + 1); }
  const tampa = new THREE.Mesh(tg, mat(liso)); dob.add(tampa);
  // selo de cera
  const cera = new THREE.MeshPhysicalMaterial({ color: '#d93a60', roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.25 }), selo = new THREE.Group(); selo.position.set(0, -H * 0.5, 0.012);
  { const d = new THREE.Shape(), n = 72; const raio = Array.from({ length: n }, (_, i) => 0.1 + 0.005 * Math.sin((i / n) * 6.2832 * 5) + 0.0045 * Math.sin((i / n) * 6.2832 * 8 + 1) + 0.003 * Math.sin((i / n) * 6.2832 * 13 + 2)); for (let i = 0; i <= n; i++) { const q = (i % n) / n * 6.2832, k = raio[i % n]; i ? d.lineTo(Math.cos(q) * k, Math.sin(q) * k) : d.moveTo(Math.cos(q) * k, Math.sin(q) * k); }
    selo.add(new THREE.Mesh(new THREE.ExtrudeGeometry(d, { depth: 0.012, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 4 }), cera));
    const c = new THREE.Mesh(new THREE.ExtrudeGeometry(formaCoracao(0.105), { depth: 0.008, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 4, curveSegments: 14 }), cera); c.position.z = 0.022; selo.add(c); }
  dob.add(selo); g.traverse((o) => { if (o.isMesh) { o.castShadow = sombra; o.receiveShadow = true; } });
  return { grupo: g, folha, tampa: dob, selo,
    abrir(k) { const f = suave(preso(k / 0.5)), s = suave(preso((k - 0.35) / 0.65)); dob.rotation.x = -f * 3.22; dob.position.z = 0.02 - f * 0.045; folha.position.y = -0.012 + s * H * 0.86; folha.rotation.x = -s * 0.06; folha.position.z = -0.004; },
    dispose() { g.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); } };
}

/** Bando de cartinhas batendo as abas como asas, em arcos lentos. */
export function criarBando(n, { centro = [0, 0, 0], raio = 10, escala = 0.3, semear = 9, comAr: ar } = {}) {
  const r = semente(semear), g = new THREE.BufferGeometry(); // duas asas em V + corpo
  const V = [-0.5, 0, 0.3, 0, 0, 0.3, 0, 0, -0.3, -0.5, 0, -0.3, 0, 0, 0.3, 0.5, 0, 0.3, 0.5, 0, -0.3, 0, 0, -0.3]; g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(8).fill([0, 1, 0]).flat(), 3));
  const m = new THREE.MeshStandardMaterial({ color: '#fff6ea', roughness: 0.9, side: THREE.DoubleSide, emissive: '#ffd9c6', emissiveIntensity: 0.12 }), U = { uT: { value: 0 } };
  m.onBeforeCompile = (sh) => { sh.uniforms.uT = U.uT; sh.vertexShader = 'uniform float uT; attribute vec4 aV;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', 'float bt = sin( uT * ( 5. + aV.y * 3. ) + aV.x * 6.28 ) * .62 * ( .55 + .45 * sin( uT * .7 + aV.x * 20. ) ) + .3; vec3 objectNormal = normalize( vec3( -sign( position.x ) * sin( bt ), cos( bt ), 0. ) );').replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.y += abs( position.x ) * sin( bt ); transformed.x *= cos( bt );'); };
  m.customProgramCacheKey = () => 'bando'; ar && ar(m); const malha = new THREE.InstancedMesh(g, m, n); malha.frustumCulled = false; const av = new Float32Array(n * 4), P = [];
  for (let i = 0; i < n; i++) { const fila = i - (n - 1) / 2; av[i * 4] = r(); av[i * 4 + 1] = r(); P.push({ dx: fila * 0.9 + r() * 0.6, dy: r() * 1.6 - 0.8, dz: Math.abs(fila) * 0.75 + r() * 0.8, s: escala * (0.75 + r() * 0.5), f: r() * 6 }); } g.setAttribute('aV', new THREE.InstancedBufferAttribute(av, 4));
  const O = new THREE.Object3D();
  return { malha, tick(t, avanco = 0) { U.uT.value = t; const a = t * 0.045 + avanco; for (let i = 0; i < n; i++) { const q = P[i], an = a - q.dz / raio, R = raio + q.dx; O.position.set(centro[0] + Math.cos(an) * R, centro[1] + q.dy + Math.sin(t * 0.6 + q.f) * 0.25, centro[2] + Math.sin(an) * R); O.rotation.set(0, -an, 0); O.rotation.z = 0.25; O.scale.setScalar(q.s); O.updateMatrix(); malha.setMatrixAt(i, O.matrix); } malha.instanceMatrix.needsUpdate = true; }, dispose() { g.dispose(); m.dispose(); } };
}
