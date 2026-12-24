// capa.html — cena da prévia de link (1200x630): gato, Spitz e pombo em volta do envelope do produto. Foto: ferramentas/capa.mjs
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { acabar } from '../src/components/animals3d/acabamento.js';
import { criarEnvelope } from '../src/components/delivery/envelope3d.js';
const q = new URLSearchParams(location.search), R = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
R.setPixelRatio(2); R.setSize(1200, 630, false); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.02;
const S = new THREE.Scene(), C = new THREE.PerspectiveCamera(24, 1200 / 630, .05, 60); S.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .5;
{ const c = document.createElement('canvas'); c.width = 1200; c.height = 630; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 630); g.addColorStop(0, '#fbe9dc'); g.addColorStop(.62, '#f8d6cb'); g.addColorStop(1, '#f1b9b2'); x.fillStyle = g; x.fillRect(0, 0, 1200, 630); const s = x.createRadialGradient(850, 250, 20, 850, 250, 430); s.addColorStop(0, 'rgba(255,248,232,.95)'); s.addColorStop(1, 'rgba(255,240,225,0)'); x.fillStyle = s; x.fillRect(0, 0, 1200, 630); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; S.background = t; }
const sun = new THREE.DirectionalLight(0xffe2c2, 2.7); sun.position.set(-1.8, 3, 3); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 6; Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1 }); sun.shadow.bias = -.0004; S.add(sun);
const rim = new THREE.DirectionalLight(0xffb7c4, 2.2); rim.position.set(2, 1.6, -2.4); S.add(rim);
const chao = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: .26, color: 0x7d2f3a })); chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; S.add(chao);
const L = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('/draco/')).setMeshoptDecoder(MeshoptDecoder);
async function bicho(id, clipe, t, x, y, z, ry, s) {
  const g = await L.loadAsync(`/models/${id}.glb`); g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } if (/Branch|^Lid_/.test(o.name) || o.name === 'Envelope') o.visible = false; });
  S.add(g.scene); const ac = acabar(g.scene, id, { anisotropia: 8 }); const m = new THREE.AnimationMixer(g.scene); m.clipAction(g.animations.find((a) => a.name === clipe) || g.animations[0]).play(); m.setTime(t); g.scene.position.set(x, y, z); g.scene.rotation.y = ry; g.scene.scale.multiplyScalar(s); if (ac) ac.tick(t, 0); return g.scene;
}
const env = criarEnvelope({ envelopeId: 'veludo', sealId: 'coracao' }); env.grupo.scale.setScalar(.62); env.grupo.position.set(.52, .335, -.12); env.grupo.rotation.set(-.1, -.2, .03); env.grupo.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; for (const m of [o.material].flat()) if (m.clearcoat) { m.clearcoat *= .35; m.roughness = Math.max(m.roughness, .5); m.envMapIntensity = .5; } } }); S.add(env.grupo);
await Promise.all([bicho('cat', 'Idle_Wait', .6, .09, 0, .28, .3, 1), bicho('dog', 'Idle_Wait', .9, .97, 0, .26, -.36, 1), bicho('pigeon', 'Idle_Wait', .4, .56, .635, -.14, -.12, .62)]);
C.position.set(.06, .62, 3.3); C.lookAt(.06, .47, 0); await document.fonts.ready; await new Promise((r) => setTimeout(r, 400)); R.render(S, C); window.PRONTO = 1;
