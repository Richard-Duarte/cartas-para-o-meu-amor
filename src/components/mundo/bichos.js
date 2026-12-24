/* eslint-disable */
// @ts-nocheck
// Carrega um mensageiro pronto para cena: modelo + pelagem + pálpebras + animações.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { acabar } from '../animals3d/acabamento.js';
import { criarPalpebras, dadosDosOlhos } from '../animals3d/palpebras.js';

export const VERSAO_MODELOS = 3;
/** Distância que o animal anda em um ciclo do clipe Travel (medida na sola, em unidades do modelo). */
export const PASSO = { horse: 0.412 * 1.03, donkey: 0.285 * 1.03, dog: 0.752, cat: 0.746, turtle: 0.103 * 3.33 };
const fonte = new Map(); let loader = null;

export function abrirModelo(id) {
  if (!loader) loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('/draco/')).setMeshoptDecoder(MeshoptDecoder);
  if (!fonte.has(id)) fonte.set(id, Promise.all([loader.loadAsync(`/models/${id}.glb?v=${VERSAO_MODELOS}`), dadosDosOlhos(id)]).then(([g, olhos]) => { emendar(g.animations, id); return { g, olhos }; }).catch((e) => { fonte.delete(id); throw e; }));
  return fonte.get(id);
}
// o exportador grava a primeira amostra velha em cada trilha; aqui ela é refeita a partir das duas seguintes
function emendar(clipes, id) {
  for (const cl of clipes) for (const tr of cl.tracks) {
    if (/morphTargetInfluences/.test(tr.name)) { if (id === 'stork') tr.setInterpolation(THREE.InterpolateDiscrete); continue; } if (tr.times.length < 3) continue;
    const v = tr.values, c = v.length / tr.times.length; for (let k = 0; k < c; k++) v[k] = 2 * v[c + k] - v[2 * c + k];
    if (c === 4 && /quaternion/.test(tr.name)) { const l = Math.hypot(v[0], v[1], v[2], v[3]) || 1; for (let k = 0; k < 4; k++) v[k] /= l; }
  }
}
export function limitarTexturas(raiz, max) {
  const feitas = new Set(); raiz.traverse((o) => { for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) {
    const t = m[k]; if (!t?.image || feitas.has(t.uuid)) continue; feitas.add(t.uuid); const { width: w, height: h } = t.image; if (!w || Math.max(w, h) <= max) continue;
    const c = document.createElement('canvas'), e = max / Math.max(w, h); c.width = Math.round(w * e); c.height = Math.round(h * e); c.getContext('2d').drawImage(t.image, 0, 0, c.width, c.height); t.image.close?.(); t.image = c; t.needsUpdate = true; } });
}

/**
 * @returns {Promise<{id:string, raiz:THREE.Object3D, ac:object, clipes:object, pose:(pesos:object,t:number)=>void, piscar:(k:number)=>void, vida:(t:number,dt:number)=>void, dispose:()=>void}>}
 */
export async function criarBicho(id, { baixo = false, msaa = true, sombra = true, camadas } = {}) {
  const { g, olhos } = await abrirModelo(id); limitarTexturas(g.scene, baixo ? 1024 : 2048);
  const raiz = clone(g.scene); raiz.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = sombra; o.receiveShadow = true; } if (/^Branch/.test(o.name)) o.visible = false; });
  const palp = criarPalpebras(raiz, id, olhos && structuredClone(olhos)); const ac = acabar(raiz, id, { baixo, msaa, anisotropia: 8, camadas });
  const mix = new THREE.AnimationMixer(raiz), clipes = {}; for (const c of g.animations) clipes[c.name] = c; const atos = {};
  let semPiscar = 1.5 + Math.random() * 3;
  const grupo = new THREE.Group(); grupo.add(raiz); grupo.name = 'Bicho_' + id;
  return { id, grupo, raiz, ac, clipes, mix,
    dur: (n) => clipes[n]?.duration || 1,
    /** Mistura clipes com tempo dado (segundos): { Travel: [peso, tempo], ... }. O resultado só depende da entrada. */
    pose(p) {
      let soma = 0; for (const n in p) soma += p[n][0]; if (!soma) return;
      for (const n in atos) if (!p[n] || p[n][0] <= 0) atos[n].setEffectiveWeight(0);
      for (const n in p) { if (p[n][0] <= 0 || !clipes[n]) continue; const a = atos[n] || (atos[n] = mix.clipAction(clipes[n]).play()), d = clipes[n].duration; a.enabled = true; a.setEffectiveWeight(p[n][0] / soma); a.time = p[n][2] ? Math.min(d - 1e-3, Math.max(0, p[n][1])) : ((p[n][1] % d) + d) % d; }
      mix.update(0);
    },
    piscar: palp,
    vida(t, dt) { ac.tick(t, dt); if (id === 'plane') return; semPiscar -= dt; const x = -semPiscar; palp(x < 0 ? 0 : x < 0.07 ? x / 0.07 : x < 0.12 ? 1 : x < 0.22 ? 1 - (x - 0.12) / 0.1 : 0); if (x > 0.22) semPiscar = Math.random() < 0.2 ? 0.12 : 2 + Math.random() * 4; },
    dispose() { mix.stopAllAction(); ac.dispose(); grupo.removeFromParent(); } };
}
