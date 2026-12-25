/* eslint-disable */
// @ts-nocheck
// Pálpebras dos mensageiros. Gato, Spitz e tartaruga trazem a pálpebra no modelo; nos outros ela é
// construída aqui, a partir da posição dos olhos gravada em /models/<id>_eyes.json.
import * as THREE from 'three';

// Olho fechado: a cor é a da pelagem em volta do olho, e uma linha curva de cílios mostra que ele está dormindo, não faltando.
const PELE = { cat: ['#1b181c', '#6d6670'], dog: ['#b8703a', '#3a1f12'], horse: ['#8c5a38', '#3a1a0c'], donkey: ['#8d8175', '#332c28'], pigeon: ['#b5a99e', '#3b3331'], turtle: ['#a5a55a', '#3e4622'], swan: [null, '#3a3230'], stork: [null, '#3a3230'] };
function peleDoOlho(id, corLida) {
  const [c, l] = PELE[id] || [null, '#2c2422'], U = { uFecha: { value: 0 }, uCilio: { value: new THREE.Color(l) } };
  const m = new THREE.MeshStandardMaterial({ color: c ? new THREE.Color(c) : new THREE.Color().setRGB(...(corLida || [0.7, 0.67, 0.64]), THREE.SRGBColorSpace), roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  m.userData.palpebra = U.uFecha;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = 'attribute vec2 aLid; varying vec2 vLid;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLid = aLid;');
    s.fragmentShader = 'uniform float uFecha; uniform vec3 uCilio; varying vec2 vLid;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 q = vLid; float g = fract( sin( dot( floor( q * 26. ), vec2( 12.9, 78.2 ) ) ) * 43758.5 ); diffuseColor.rgb *= .93 + .14 * g;
        float y = abs( q.y + .34 - .46 * q.x * q.x ), w = .1 * ( 1. - .55 * abs( q.x ) ), aa = fwidth( q.y ) + .02;
        diffuseColor.rgb = mix( diffuseColor.rgb, uCilio, ( 1. - smoothstep( w, w + aa, y ) ) * ( 1. - smoothstep( .8, .92, abs( q.x ) ) ) * smoothstep( .8, 1., uFecha ) ); }`);
  };
  m.customProgramCacheKey = () => 'palpebra'; return m;
}
/** Pálpebra que já vem no modelo: grava onde cada vértice fica no olho fechado (-1 a 1), para desenhar os cílios. */
function medeLid(o) {
  const g = o.geometry; if (g.attributes.aLid) return; const p = g.attributes.position, m = g.morphAttributes.position?.at(-1), rel = g.morphTargetsRelative, n = p.count, X = [], Y = [];
  for (let i = 0; i < n; i++) { X.push(m ? m.getX(i) + (rel ? p.getX(i) : 0) : p.getX(i)); Y.push(m ? m.getY(i) + (rel ? p.getY(i) : 0) : p.getY(i)); }
  const a = Math.min(...X), b = Math.max(...X), c = Math.min(...Y), d = Math.max(...Y), L = new Float32Array(n * 2); for (let i = 0; i < n; i++) { L[i * 2] = ((X[i] - a) / (b - a || 1)) * 2 - 1; L[i * 2 + 1] = ((Y[i] - c) / (d - c || 1)) * 2 - 1; }
  g.setAttribute('aLid', new THREE.BufferAttribute(L, 2));
}

const cache = new Map();
/** Dados dos olhos (uma busca por mensageiro). */
export function dadosDosOlhos(id) {
  // Cachorro, gato e tartaruga têm pálpebra no próprio modelo; os dois primeiros nem têm este arquivo.
  if (id === 'dog' || id === 'cat') return Promise.resolve(null);
  if (!cache.has(id)) cache.set(id, fetch(`/models/${id}_eyes.json`).then((r) => (r.ok ? r.text() : null)).catch(() => null));
  return cache.get(id).then((t) => (t ? JSON.parse(t) : null));
}

/** Devolve a função que fecha as pálpebras (0 = aberto, 1 = fechado). */
export function criarPalpebras(raiz, AID, EYES, headBone = null) {
const LID_IN_MODEL = { turtle: 1, dog: 1, cat: 1 }[AID];
const lids = [];
/* R7n turtle: modelled eyelids (Lid_0/Lid_1, skinned to the head, morphs Blink25..Blink100) replace the runtime lids */
const TLIDS = []; if (LID_IN_MODEL) raiz.traverse((o) => { if (o.isMesh && /^Lid_/.test(o.name) && o.morphTargetInfluences) { o.frustumCulled = false; o.visible = false; o.userData.mlid = true; medeLid(o); o.material = peleDoOlho(AID); TLIDS.push(o); } });
if (EYES && !TLIDS.length) {
  raiz.updateMatrixWorld(true);
  const bn = EYES.bone.replace(/[\[\]\.:\/]/g, '').replace(/\s/g, '_'); let hb = null; raiz.traverse((o) => { if (!hb && o.isBone && o.name === bn) hb = o; });
  if (!hb) hb = raiz.getObjectByName(bn) || headBone;
  // rigid (bone-parented) model (the plane): read the eye domes straight from the loaded 'Eye' material meshes
  { let sk = false; raiz.traverse((o) => { if (o.isSkinnedMesh) sk = true; });
    if (!sk) { const pts = []; const v = new THREE.Vector3(); raiz.traverse((o) => { if (o.isMesh && /^Eye/.test(o.material.name)) { const pa = o.geometry.attributes.position; for (let i = 0; i < pa.count; i++) pts.push(v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld).clone()); } });
      if (pts.length) { const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length; EYES.eyes = [1, -1].map((sg) => { const q = pts.filter((p) => (p.x - cx) * sg > 0); const bb = new THREE.Box3().setFromPoints(q); const c = bb.getCenter(new THREE.Vector3()); const sz = bb.getSize(new THREE.Vector3()); const r = Math.max(sz.x, sz.y) / 2; const n = new THREE.Vector3(0, 0, 1); const base = c.clone(); base.z = bb.min.z + 0.002; const apex = base.clone().addScaledVector(n, Math.max(sz.z, r * 0.5));
        const k = 1.25 * r; const P = { xp: base.clone().add(new THREE.Vector3(k, 0, 0)), xm: base.clone().add(new THREE.Vector3(-k, 0, 0)), yp: base.clone().add(new THREE.Vector3(0, k, 0)), ym: base.clone().add(new THREE.Vector3(0, -k, 0)) };
        return { c: apex.toArray(), n: [0, 0, 1], rw: r, rh: r, skin: [0.11, 0.13, 0.27], P: Object.fromEntries(Object.entries(P).map(([kk, vv]) => [kk, vv.toArray()])) }; }); } } }
  // R6: refine every eye against the real texture: centre on the dark painted eye, size from its spread,
  // and lid colour = median skin colour in a ring just around the eye
  let LB = null; raiz.traverse((o) => { if (o.isSkinnedMesh && !/Envelope|Satchel/.test(o.name) && (!LB || o.geometry.attributes.position.count > LB.geometry.attributes.position.count)) LB = o; });
  const TS = (() => { const img = LB && LB.material && LB.material.map && LB.material.map.image; if (!img || !img.width) return null; const w = Math.min(512, img.width), h = Math.min(512, img.height); const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0, w, h); const d = cx.getImageData(0, 0, w, h).data; return (u, v) => { const x = Math.min(w - 1, Math.max(0, Math.floor((u - Math.floor(u)) * w))), y = Math.min(h - 1, Math.max(0, Math.floor((v - Math.floor(v)) * h))); const i = (y * w + x) * 4; return [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]; }; })();
  // R7j+: refine against geometry-space positions when meshopt remapped the body (Q folded into boneInverses)
  let geoInv = null;
  if (LB && LB.isSkinnedMesh && LB.skeleton) {
    raiz.updateMatrixWorld(true); LB.updateMatrixWorld(true);
    const hi0 = Math.max(0, LB.skeleton.bones.findIndex((b) => b.name === bn || b.name.endsWith(bn)));
    geoInv = new THREE.Matrix4().multiplyMatrices(new THREE.Matrix4().multiplyMatrices(LB.skeleton.bones[hi0].matrixWorld, LB.skeleton.boneInverses[hi0]), LB.bindMatrix).premultiply(LB.bindMatrixInverse).premultiply(LB.matrixWorld).invert().multiply(raiz.matrixWorld);
  }
  if (TS && LB.geometry.attributes.uv) for (const e of EYES.eyes) {
    const P = LB.geometry.attributes.position, UV = LB.geometry.attributes.uv, NN = LB.geometry.attributes.normal; const c0 = new THREE.Vector3(...e.c); if (geoInv) c0.applyMatrix4(geoInv); let n0 = new THREE.Vector3(...e.n).normalize(); const R0 = Math.max(e.rw, e.rh) * 2.2; const v = new THREE.Vector3(), nv = new THREE.Vector3();
    const dark = [], ring = [], darkN = [];
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const d = v.distanceTo(c0); if (d > R0 * 1.25) continue; if (NN) { nv.fromBufferAttribute(NN, i); if (nv.dot(n0) < 0.2) continue; } const col = TS(UV.getX(i), UV.getY(i)); const lum = 0.3 * col[0] + 0.59 * col[1] + 0.11 * col[2]; if (lum < 0.2 && d < R0) { dark.push(v.clone()); if (NN) darkN.push(nv.clone()); } else if (d > R0 * 0.75) ring.push(col); }
    if (AID !== 'turtle' && dark.length >= 4) { const cd = dark.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / dark.length); const sh = cd.clone().sub(c0); sh.addScaledVector(n0, -sh.dot(n0)); if (sh.length() < Math.max(e.rw, e.rh) * 1.2) { let shM = sh.clone(); if (geoInv) { const invG = geoInv.clone().invert(); const a = c0.clone().applyMatrix4(invG), b = c0.clone().add(sh).applyMatrix4(invG); shM = b.sub(a); } for (const k of Object.keys(e.P)) e.P[k] = new THREE.Vector3(...e.P[k]).add(shM).toArray(); e.c = new THREE.Vector3(...e.c).add(shM).toArray(); } e.refined = dark.length; }
    if (ring.length >= 6) { const bright = ring.filter((c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2] > 0.28); const src = bright.length >= 4 ? bright : ring; const med = [0, 1, 2].map((k) => { const a = src.map((c) => c[k]).sort((x, y) => x - y); return a[a.length >> 1]; }); e.skin = med; }
  }
  if (AID === 'turtle') for (const e of EYES.eyes) {
    // eyes.json centers from eyes2; chibi eyes face +Z — build shutter axes in model space (not lateral hit normals)
    e.rw = Math.max(e.rw * 1.9, 0.03); e.rh = Math.max(e.rh * 2.5, 0.028);
    const c = new THREE.Vector3(...e.c);
    const n = new THREE.Vector3(Math.sign(c.x || 1) * 0.15, 0.05, 1).normalize(); // slight outward
    e.n = n.toArray();
    const up = new THREE.Vector3(0, 1, 0), rt = new THREE.Vector3().crossVectors(up, n).normalize();
    up.copy(new THREE.Vector3().crossVectors(n, rt).normalize()); // re-orthonormalize
    const k = 1.45;
    e.P = { xp: c.clone().addScaledVector(rt, e.rw * k).toArray(), xm: c.clone().addScaledVector(rt, -e.rw * k).toArray(),
            yp: c.clone().addScaledVector(up, e.rh * k).toArray(), ym: c.clone().addScaledVector(up, -e.rh * k).toArray() };
    e.refined = e.refined || 1;
  }
  if (AID === 'donkey') for (const e of EYES.eyes) {
    // R7o3: face-matched tan-grey (blend ring sample toward clean muzzle grey); forward normal
    e.rw = Math.max(e.rw, 0.026); e.rh = Math.max(e.rh, 0.026);
    const n = new THREE.Vector3(...e.n).normalize();
    n.z = Math.max(n.z, 0.82); n.normalize(); e.n = n.toArray();
    const face = [0.78, 0.72, 0.64];
    if (e.skin) { const lum = 0.3 * e.skin[0] + 0.59 * e.skin[1] + 0.11 * e.skin[2];
      e.skin = e.skin.map((x, i) => Math.min(0.9, (lum > 0.4 ? x * 0.55 + face[i] * 0.45 : face[i]))); }
    else e.skin = face;
  }
  for (const e of EYES.eyes) {
    if (AID === 'plane') continue; // r7p: no lids
    const c = new THREE.Vector3(...e.c); let n = new THREE.Vector3(...e.n).normalize(); if (n.z < 0.2) n.z = 0.2; n.normalize();
    const up0 = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y).normalize(), rt0 = new THREE.Vector3().crossVectors(up0, n).normalize();
    const steps = [];
    let Rh;
    const up = up0, rt = rt0;
    const rw = e.rw * (AID === 'turtle' ? 2.1 : 1.6), rh = e.rh * (AID === 'turtle' ? 2.3 : 1.55); Rh = Math.max(rw, rh) * 2.4; const eps = Math.max(rw, rh) * (AID === 'turtle' ? 0.32 : 0.12);
    const PV = (k) => new THREE.Vector3(...e.P[k]); const sc_ = AID === 'turtle' ? 1.2 : 0.9;
    const QX = PV('xp').sub(PV('xm')).multiplyScalar(0.5 * sc_), QY = PV('yp').sub(PV('ym')).multiplyScalar(0.5 * sc_);
    const QXX = PV('xp').add(PV('xm')).multiplyScalar(0.5).sub(c).multiplyScalar(sc_ * sc_), QYY = PV('yp').add(PV('ym')).multiplyScalar(0.5).sub(c).multiplyScalar(sc_ * sc_);
    n.crossVectors(QX, QY).normalize(); if (n.z < 0) n.negate();
    for (let s = 1; s <= 8; s++) {
      const k = s / 8, pos = [], idx = [], lid = [], NA = 14, NB = 8;
      for (let j = 0; j <= NB; j++) for (let i = 0; i <= NA; i++) {
        const u = i / NA * 2 - 1; const top = 1.0; const closeK = AID === 'horse' ? 2.25 : 2.12; const low = 1 - closeK * k + 0.2 * k * u * u; const v = j / NB; const vv = top + (low - top) * v;
        const span = Math.pow(Math.max(0.0005, 1 - Math.pow(Math.abs(vv) / 1.02, 2.3)), 1 / 2.3); const uu = u * span;
        const p = c.clone().addScaledVector(QX, uu).addScaledVector(QY, vv).addScaledVector(QXX, uu * uu).addScaledVector(QYY, vv * vv).addScaledVector(n, eps * (1 - 0.35 * Math.abs(uu)) * (1 - 0.2 * vv * vv)); pos.push(p.x, p.y, p.z); lid.push(uu, vv);
        if (i < NA && j < NB) { const q = j * (NA + 1) + i; idx.push(q, q + NA + 1, q + 1, q + 1, q + NA + 1, q + NA + 2); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aLid', new THREE.Float32BufferAttribute(lid, 2)); g.setIndex(idx); g.computeVertexNormals(); steps.push(g);
    }
    const m = new THREE.Mesh(steps[0], peleDoOlho(AID, e.skin));
    m.visible = false; m.userData.steps = steps; lids.push(m);
    let body = null; raiz.traverse((o) => { if (o.isSkinnedMesh && !/Envelope/.test(o.name) && (!body || o.geometry.attributes.position.count > body.geometry.attributes.position.count)) body = o; });
    if (body) {
      /* Meshopt (pigeon/swan/horse/turtle/stork) folds dequant Q into boneInverses -> geometry != model space.
         Q = boneWorld(rest)*boneInverse ≈ I when uncompressed, so this inv is safe for every skinned animal. */
      const inv = new THREE.Matrix4();
      const bp = body.geometry.attributes.position, si = body.geometry.attributes.skinIndex, sw = body.geometry.attributes.skinWeight;
      raiz.updateMatrixWorld(true); body.updateMatrixWorld(true);
      const hi = Math.max(0, body.skeleton.bones.findIndex((b) => b.name === bn || b.name.endsWith(bn)));
      inv.multiplyMatrices(new THREE.Matrix4().multiplyMatrices(body.skeleton.bones[hi].matrixWorld, body.skeleton.boneInverses[hi]), body.bindMatrix).premultiply(body.bindMatrixInverse).premultiply(body.matrixWorld).invert().multiply(raiz.matrixWorld);
      const cl = c.clone().applyMatrix4(inv), near = []; const tv = new THREE.Vector3(); const lim = (Rh * (AID === 'turtle' ? 1.35 : 0.9)) ** 2;
      const headIdx = hi;
      for (let i = 0; i < bp.count; i++) {
        tv.fromBufferAttribute(bp, i); if (tv.distanceToSquared(cl) > lim) continue;
        let hw = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === headIdx) hw += sw.getComponent(i, k);
        if (AID === 'turtle' && hw < 0.35) continue;
        near.push(i);
      }
      if (near.length < 8) { for (let i = 0; i < bp.count; i++) { tv.fromBufferAttribute(bp, i); if (tv.distanceToSquared(cl) < lim) near.push(i); } }
      for (const g of steps) {
        const gp = g.attributes.position, SI = new Uint16Array(gp.count * 4), SW = new Float32Array(gp.count * 4);
        for (let v = 0; v < gp.count; v++) { tv.fromBufferAttribute(gp, v).applyMatrix4(inv); gp.setXYZ(v, tv.x, tv.y, tv.z); let best = near[0] ?? 0, bd = 1e9; for (const i of near) { const d = (bp.getX(i) - tv.x) ** 2 + (bp.getY(i) - tv.y) ** 2 + (bp.getZ(i) - tv.z) ** 2; if (d < bd) { bd = d; best = i; } } for (let k = 0; k < 4; k++) { SI[v * 4 + k] = si.getComponent(best, k); SW[v * 4 + k] = sw.getComponent(best, k); } }
        g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); g.computeVertexNormals();
      }
      const sm = new THREE.SkinnedMesh(steps[0], m.material); sm.visible = false; sm.frustumCulled = false; sm.userData.steps = steps; body.parent.add(sm); sm.position.copy(body.position); sm.quaternion.copy(body.quaternion); sm.scale.copy(body.scale); sm.bind(body.skeleton, body.bindMatrix); lids[lids.length - 1] = sm;
    } else { raiz.add(m); hb.attach(m); }
  }
}
function setLids(k) {
  for (const l of [...TLIDS, ...lids]) l.material.userData.palpebra.value = k;
  for (const l of TLIDS) { if (k <= 0.02) { l.visible = false; continue; } l.visible = true; const x = Math.min(4, k * 4), i = Math.min(3, Math.floor(x)), fr = x - i, mi = l.morphTargetInfluences; mi.fill(0); if (x >= 4) mi[3] = 1; else { if (i > 0) mi[i - 1] = 1 - fr; mi[i] = fr; } }
  for (const l of lids) {
    if (k <= 0.02) { l.visible = false; continue; }
    l.visible = true;
    l.geometry = l.userData.steps[Math.min(7, Math.max(0, Math.round(k * 8) - 1))];
  }
}
setLids.lista = lids; setLids.doModelo = TLIDS;
return setLids;
}
