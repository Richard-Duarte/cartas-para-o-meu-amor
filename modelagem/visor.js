// visor.html?m=/caminho.glb — ferramenta: confere modelo e grava prévias
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { acabar } from '../src/components/animals3d/acabamento.js';
const q = new URLSearchParams(location.search), R = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, alpha: true, preserveDrawingBuffer: true });
R.setPixelRatio(q.get('dpr') || 1); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1;
const S = new THREE.Scene(), C = new THREE.PerspectiveCamera(28, 1, .05, 50), pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .55;
if (!q.get('alpha')) S.background = new THREE.Color('#f6eee6');
const sun = new THREE.DirectionalLight(0xffe8cf, 2.4); sun.position.set(1.6, 3, 2.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1 }); sun.shadow.radius = 6; sun.shadow.normalBias = .01; S.add(sun, new THREE.HemisphereLight(0xfff6ea, 0xd8c3ac, .9));
const rim = new THREE.DirectionalLight(0xffc9d4, 1.6); rim.position.set(-2, 1.6, -2); S.add(rim);
const chao = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: .2, color: 0x7a4a2a })); chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; S.add(chao);
const g = await new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('/draco/')).setMeshoptDecoder(MeshoptDecoder).loadAsync(q.get('m'));
g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } if (/Branch|^Lid_/.test(o.name)) o.visible = false; }); S.add(g.scene);
const AC = q.get('cru') ? null : acabar(g.scene, q.get('m').match(/(\w+)(\.\w+)*\.glb/)[1].split('.')[0], { anisotropia: 8 });
const mx = new THREE.AnimationMixer(g.scene), clip = (n) => g.animations.find((a) => a.name === n); let act;
if (q.get('mapa')) g.scene.traverse((o) => { const p = o.geometry?.attributes._pelo; if (o.name === 'Pelagem') o.visible = false; else if (p) { const c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set([p.getX(i), p.getY(i) * .5, p.getX(i) < .01 ? 1 : 0], i * 3); o.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }); } });
window.V = { cena: S, ac: AC, nomes: g.animations.map((a) => [a.name, a.duration]), lid: (k) => g.scene.traverse((o) => { if (/^Lid_/.test(o.name)) { o.visible = k > 0; o.morphTargetInfluences?.fill(0); if (k > 0 && o.morphTargetInfluences) o.morphTargetInfluences[Math.round(k * 4) - 1] = 1; } }),
  pose(n, t, az = .55, el = .22, d = 2, ty = .31) { if (act?.getClip().name !== n) { mx.stopAllAction(); act = mx.clipAction(clip(n)); act.play(); } act.paused = false; mx.setTime(t); C.position.set(Math.sin(az) * Math.cos(el) * d, ty + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); C.lookAt(0, ty, 0); R.setSize(innerWidth, innerHeight); C.aspect = innerWidth / innerHeight; C.updateProjectionMatrix(); R.render(S, C); } };
V.pose(q.get('a') || 'Idle_Wait', +(q.get('t') || 0)); window.PRONTO = 1;
// ---- mídia das páginas: quadro de um roteiro em laço (função pura do tempo), usado por midia.mjs
const AR = /pigeon|stork|swan|plane/.test(q.get('m') || ''), rampa = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
V.roteiro = (passos, dur) => { // passos: [clipe, início, fim]; cruza 0,35 s entre um e outro, inclusive na volta do laço
  mx.stopAllAction(); act = null; const cz = 0.35;
  const as = passos.map(([n, a, b], i) => { const ac = mx.clipAction(clip(n).clone()); ac.play(); return { ac, a, b, d: clip(n).duration, i }; });
  if (AR) { R.shadowMap.enabled = true; }
  return (t, az, el, d, ty, alto = 0) => {
    let soma = 0; const ws = as.map(({ a, b }) => { let w = 0; for (const k of [-dur, 0, dur]) { const x = t + k; w = Math.max(w, Math.min(a === 0 && passos.length === 1 ? 1 : rampa(a - cz / 2, a + cz / 2, x), b === dur && passos.length === 1 ? 1 : 1 - rampa(b - cz / 2, b + cz / 2, x))); } soma += w; return w; });
    as.forEach(({ ac, a, d: D }, i) => { ac.setEffectiveWeight(ws[i] / soma); ac.time = (((t - a) % D) + D) % D; }); mx.update(0);
    g.scene.position.y = alto; if (AC) AC.tick(t, 0);
    C.position.set(Math.sin(az) * Math.cos(el) * d, ty + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); C.lookAt(0, ty, 0); R.setSize(innerWidth, innerHeight); C.aspect = innerWidth / innerHeight; C.updateProjectionMatrix(); R.render(S, C);
  };
};
// fundo de estúdio: claro no centro e igual ao cartão (#f6eee6) nas bordas
V.estudio = () => { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), gr = x.createRadialGradient(256, 250, 20, 256, 256, 256); gr.addColorStop(0, '#fffaf4'); gr.addColorStop(0.55, '#fbf4ec'); gr.addColorStop(1, '#f6eee6'); x.fillStyle = gr; x.fillRect(0, 0, 512, 512); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; S.background = tx; };
