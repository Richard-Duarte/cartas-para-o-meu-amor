/* eslint-disable */
// @ts-nocheck
// "Do céu à terra": a cena da página inicial, um plano só. O quadro é função do avanço da rolagem (p, 0..1)
// e do tempo (t). Quem rola faz os animais andarem; quem para vê cada um respirar e olhar em volta.
import * as THREE from 'three';
import { criarPos } from './pos.js';
import { criarCeu, comAr, PALETAS } from './ceu.js';
import { criarNuvens, nuvensProntas } from './nuvens.js';
import { criarCarta, criarBando } from './carta.js';
import { criarBicho, PASSO } from './bichos.js';
import { criarPegadas } from './pegadas.js';
import { criarTerreno, criarFlores, altura, caminhoX, distLago, rumoCaminho, LAGO, CORES_RELVA } from './terreno.js';
import { criarBosque } from './bosque.js';
import { criarAgua, SO_TELA } from './agua.js';
import * as OB from './objetos.js';
import { CAPITULOS, BRANCO } from './capitulos.js';
import { preso, lerp, faixa, suave, suave5, rampa, janela, trilha, semente, amortece } from './util.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), ALT = 60, PI = Math.PI;
const CAP = Object.fromEntries(CAPITULOS.map((c) => [c.id, c])), local = (id, p) => (p - CAP[id].de) / (CAP[id].ate - CAP[id].de);
const ORDEM = ['plane', 'pigeon', 'stork', 'swan', 'horse', 'donkey', 'dog', 'cat', 'turtle'];

// ---------- trajetos dos que voam: [p, x, y, z] ----------
const CORACAO_C = [1.5, ALT + 1.7, 33], coracaoP = (u) => { const a = PI + u * 2 * PI, s = 0.27; return [CORACAO_C[0] - 16 * Math.sin(a) ** 3 * s, CORACAO_C[1] + (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * s, CORACAO_C[2]]; };
const tPlane = trilha([[0.03, 17, ALT + 6, 30], [0.055, 3.6, ALT + 2.0, 46], [0.086, 0.4, ALT + 0.5, 56.6], [0.111, 0.15, ALT + 0.35, 59], [0.1165, -1.0, ALT + 0.5, 59.5], [0.122, -2.3, ALT + 0.6, 56], [0.127, -2.1, ALT + 0.4, 49], [0.134, ...coracaoP(0)]]);
const tPigeon = trilha([[0.13, -6, ALT + 3, 12], [0.185, -1.2, ALT + 0.7, 24.2], [0.215, 0, ALT + 0.2, 22.2], [0.25, 0.4, ALT + 0.3, 19.6], [0.3, 7, ALT + 3.8, 8]]);
const tStork = trilha([[0.22, 7, ALT + 2.6, 3], [0.285, 1, ALT + 1.1, 9.4], [0.315, 0, ALT + 0.9, 7.4], [0.35, -0.6, ALT + 0.8, 4.8], [0.41, -9, ALT + 4.5, -7]]);
const tSwanA = trilha([[0.33, 8, ALT + 3.4, -1], [0.375, 1.2, ALT + 1.2, -4.6], [0.4, 0, ALT + 0.2, -7.6], [0.43, -0.4, ALT - 7.5, -13.5], [0.45, -0.4, ALT - 14, -17]]);
const AG = LAGO.nivel, tSwanB = trilha([[0.42, -2.6, 17, 25.5], [0.445, -3.2, 9.4, 19.6], [0.468, -3.8, 2.6, 14.4], [0.482, -4.2, AG + 0.42, 11.9], [0.49, -4.45, AG, 10.7], [0.505, -4.75, AG, 9.3], [0.525, -4.85, AG, 8.8]]);
// ---------- quem anda: z de partida e chegada no caminho ----------
const ANDA = { horse: [2.2, 0.2], donkey: [-6.2, -7.5], dog: [-12.6, -16.4], cat: [-22.2, -24.1], turtle: [-29.2, -29.75] };
const MURO = { a: [caminhoX(-20.6) - 1.0, -20.6], b: [caminhoX(-27.4) - 1.15, -27.4], alt: 0.46 };

// ---------- câmera ----------
// céu: [p, x,y,z, olha x,y,z, fov] · terra (junto do animal): [q, frente, direita, cima, olha frente, olha cima, fov]
const camInicio = trilha([[0, 0, ALT + 0.28, 68.7, 0, ALT + 0.14, 64, 32], [0.05, 0, ALT + 0.32, 67.6, 0.15, ALT + 0.26, 62, 32], [0.09, -0.2, ALT + 0.45, 65, 0.3, ALT + 0.4, 58, 33]]);
const camCoracao = trilha([[0.11, -1.5, ALT + 0.7, 58.6, 0.6, ALT + 1.1, 40, 36], [0.135, 0.2, ALT + 1.0, 54.4, 1.45, ALT + 1.7, 33, 36], [0.16, 0.7, ALT + 1.4, 49.5, 1.45, ALT + 1.7, 33, 36], [0.176, 1.3, ALT + 1.55, 38, 0.9, ALT + 1.2, 26, 40], [0.2, 1.4, ALT + 1.1, 28, 0, ALT + 0.4, 22, 38]]);
// depois da nuvem: o vale inteiro aparece, a câmera gira em volta do cisne e o recebe de frente no lago
const camDesce = trilha([[0.42, 2.6, 2.6, 7.2, 0.6, -2.6, -6, 48], [0.436, 2.5, 2.5, 6.6, 0.5, -1.7, -4, 47], [0.452, 2.9, 1.5, 4.0, 0.2, -0.3, -1.2, 42], [0.466, 3.0, 0.75, 0.4, 0, 0.22, 0, 38], [0.482, 1.9, 0.45, -2.6, 0, 0.3, 0, 34], [0.505, 1.25, 0.42, -2.35, 0, 0.29, 0, 32], [0.525, 0.7, 0.55, -2.7, 0, 0.3, 0, 32]]);
// junto de quem voa: [p, desvio x,y,z da câmera, desvio x,y,z do olhar, fov]
const PERTO = {
  plane: trilha([[0.07, -1.4, 0.3, 6.6, 0, 0.12, 0, 33], [0.09, -2.2, 0.62, 2.7, 0, 0.2, 0, 33], [0.112, -1.9, 0.5, 2.35, 0, 0.2, 0, 33], [0.117, -3.0, 0.9, 3.6, 0, 0.2, 0, 35], [0.123, -2.6, 1.2, 6.2, 0, 0.2, 0, 36]]),
  pigeon: trilha([[0.17, 2.0, 0.4, 7, 0, 0.1, 0, 38], [0.195, 1.9, 0.25, 2.2, 0, 0.22, 0, 35], [0.222, 2.1, 0.0, -1.5, 0, 0.26, 0, 33], [0.25, 1.7, -0.15, -2.1, 0, 0.27, 0, 33], [0.29, 1.4, -0.6, -2.6, 0, 0.5, 0, 36]]),
  stork: trilha([[0.25, 1.6, 0.6, 6.4, 0, 0.1, 0, 38], [0.285, -2.9, 0.1, 3.0, 0, 0.36, 0, 37], [0.31, -3.4, -0.05, -1.9, 0, 0.42, 0, 35], [0.35, -1.7, 0.1, -3.7, 0, 0.44, 0, 33], [0.39, 0.4, 1.4, -4.4, 0, 0.3, 0, 38]]),
  swan: trilha([[0.35, 1.9, 0.8, 3.4, 0, 0.2, 0, 38], [0.378, 2.2, 1.0, 2.4, 0, 0.3, 0, 35], [0.385, 2.9, 0.9, -1.2, 0, 0.27, 0, 35], [0.391, 0.1, 0.55, -3.0, 0, 0.24, 0, 35], [0.402, 0.5, 0.6, -3.0, 0, 0.22, 0, 35], [0.411, 2.7, 1.2, -0.6, 0, 0.1, -0.1, 37], [0.42, 2.7, 2.1, 4.0, 0.3, -0.9, -2, 42], [0.43, ...camDesce(0.43)], [0.45, ...camDesce(0.45)]]),
};
const camPonte = trilha([[0.515, -3.9, 0.75, 5.8, -4.0, 0.4, 9, 34], [0.545, -2.2, 1.5, 3.0, 0.4, 0.75, 7.4, 40], [0.58, 0.2, 0.9, -0.6, 1.4, 0.45, 4, 38]]);
const JUNTO = {
  horse: trilha([[-0.35, 1.2, -2.6, 1.5, -1.2, 0.5, 40], [0.12, 1.75, -1.5, 0.52, 0, 0.35, 33], [0.6, 1.72, -1.05, 0.4, 0.02, 0.34, 33], [1, 2.3, -0.2, 0.5, 0.1, 0.36, 34], [1.3, 3.6, 0.9, 0.9, 0.6, 0.4, 36]]),
  donkey: trilha([[-0.3, 0.6, -3.4, 1.2, 0.3, 0.5, 38], [0.15, 1.05, -1.95, 0.62, 0.05, 0.37, 33], [0.65, 1.55, -1.5, 0.45, 0.03, 0.35, 33], [1, 2.1, -1.2, 0.55, 0.1, 0.36, 34], [1.3, 3.6, -0.5, 1.1, 1, 0.4, 38]]),
  dog: trilha([[-0.35, 3.4, 2.8, 1.9, 0.4, 0.4, 38], [-0.1, 2.5, 2.6, 1.0, 0.2, 0.36, 35], [0.1, 1.75, 2.1, 0.5, 0, 0.32, 32], [0.55, 1.15, 1.75, 0.4, -0.03, 0.32, 32], [1, 0.75, 1.85, 0.42, -0.03, 0.33, 33], [1.3, 1.6, 2.6, 1.0, 1.4, 0.5, 38]]),
  cat: trilha([[-0.3, 2.6, 2.6, 0.9, 0.6, 0.4, 38], [0.12, 1.75, 1.75, 0.42, 0.05, 0.36, 32], [0.6, 1.62, 1.35, 0.3, 0, 0.35, 32], [1, 1.95, 1.0, 0.42, 0.05, 0.35, 33], [1.3, 2.9, 1.2, 0.8, 1.5, 0.2, 38]]),
  turtle: trilha([[-0.3, 1.7, 1.3, 0.62, 0.3, 0.2, 36], [0.12, 1.32, 0.92, 0.24, 0, 0.17, 31], [0.6, 1.36, 0.62, 0.21, 0, 0.17, 31], [1, 1.45, 0.8, 0.3, 0.1, 0.2, 33], [1.3, 0.9, 1.6, 0.8, 2.6, 0.7, 40]]),
};
// por onde a câmera passa no chão, de 1 em 1 m (medido na própria página): nenhuma planta nasce em cima dela
const TRILHO = [[-4.1,6.2],[-3.6,5.2],[-3.1,4.2],[-2.4,3.2],[-2.1,2.1],[-1.3,1.3],[-0.7,0.4],[-0.5,-0.7],[-0.9,-1.8],[-1.5,-2.8],[-2.1,-3.7],[-2.7,-4.6],[-3.2,-5.6],[-3.0,-6.7],[-2.5,-7.7],[-2.4,-8.8],[-2.4,-9.9],[-2.2,-11.0],[-1.8,-12.0],[-1.3,-13.0],[-0.5,-13.9],[0.4,-14.6],[0.5,-15.7],[0.6,-16.9],[0.8,-18.0],[0.9,-19.2],[0.9,-20.4],[1.0,-21.5],[1.0,-22.6],[0.8,-23.7],[0.2,-24.6],[0.4,-25.7],[0.7,-26.8],[1.0,-27.9],[1.3,-29.0],[1.7,-30.1],[1.6,-31.2],[2.4,-32.1],[3.4,-32.7],[4.5,-32.8],[3.9,-31.8],[2.8,-32.0],[1.8,-32.5],[1.4,-33.5]];
const noTrilho = (a) => TRILHO.some(([x, z]) => Math.hypot(a.x - x, a.z - z) < (a.forma === 'moita' ? 0.55 * a.s + 0.75 : 1.05 * a.s + 0.6));
const PATA = { horse: { t: 0.13, corpo: [0.36, 0.7] }, donkey: { t: 0.12, corpo: [0.36, 0.66] }, dog: { t: 0.13, corpo: [0.44, 0.6] }, cat: { t: 0.11, corpo: [0.26, 0.6] }, turtle: { t: 0.15, corpo: [0.5, 0.62] } };
const CASA = { x: caminhoX(-37.4), z: -38.3 };
const camFim = trilha([[0.9, CASA.x + 1.5, 0.7, -31, CASA.x, 0.9, -37, 40], [0.93, CASA.x + 0.9, 1.0, -32.6, CASA.x, 0.95, -37.4, 38], [0.965, CASA.x + 0.55, 0.92, -33.5, CASA.x + 0.05, 0.86, -37.5, 36], [1, CASA.x + 0.4, 0.88, -33.9, CASA.x + 0.06, 0.84, -37.5, 35]]);

export async function criarJornada(canvas, { nivel = 'media', dpr = 1, aoCarregar, folego = () => new Promise((k) => setTimeout(k, 0)) } = {}) {
  const baixo = nivel !== 'alta', leve = nivel === 'leve'; OB.economia(leve ? 2 : baixo ? 1 : 0); let nQ = 0;
  const R = new THREE.WebGLRenderer({ canvas, antialias: baixo, powerPreference: 'high-performance' }); R.setPixelRatio(1); R.toneMapping = THREE.NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
  const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, 0.1, 420), pos = baixo ? null : criarPos(R, { foco: true, raios: true }); cam.layers.enable(SO_TELA);
  const ceu = criarCeu({ paleta: PALETAS.amanhecer, sol: V3(-0.13, 0.115, -0.95) }); cena.add(ceu.malha, ceu.luz, ceu.luz.target, ceu.hemi); ceu.U.uNevoa.value.set(26, 110, 0);
  if (pos) pos.U.faixa.value = 1.3; // o animal inteiro cabe na faixa nítida
  Object.assign(ceu.luz.shadow.camera, { left: -4.2, right: 4.2, top: 4.2, bottom: -4.2, near: 2, far: 46 }); ceu.luz.castShadow = true; ceu.luz.shadow.mapSize.setScalar(baixo ? 1024 : 2048); ceu.luz.shadow.normalBias = 0.025; ceu.luz.shadow.bias = -0.0002; ceu.luz.shadow.radius = 4;
  const frente = new THREE.DirectionalLight('#fff1e6', 1.4); cena.add(frente, frente.target); // rebatedor: segue a câmera
  const ambCeu = ceu.ambiente(R, '#f3d9d2'); cena.environment = ambCeu; cena.environmentIntensity = 0.62; ceu.solido = 0.72; let ambTerra = null;
  const gCeu = new THREE.Group(), gTerra = new THREE.Group(); cena.add(gCeu, gTerra); gTerra.visible = false;

  // ===== céu =====
  const r = semente(21), nv = [];
  for (let z = 92; z > -110; z -= 3.6) for (let k = 0; k < (baixo ? 6 : 10); k++) { const l = (r() - 0.5) * 2, x = Math.sign(l) * Math.abs(l) ** 1.35 * 78, longe = Math.abs(x) / 78, s = lerp(8, 28, longe) * (0.75 + r() * 0.6) * (baixo ? 1.3 : 1); nv.push({ x, y: ALT - 6.2 - r() * 1.8 + longe * 2 + s * 0.1, z: z + (r() - 0.5) * 6, s, t: [4, 5, 6, 0, 1, 2][Math.floor(r() * 6)], e: 0.72 + r() * 0.3, mar: true }); }
  for (const [x, y, z, s, t] of [[-13, -0.6, 47, 15, 1], [13, 0.5, 38, 16, 0], [-11, -1, 27, 13, 1], [17, 1, 12, 22, 2], [-22, 2, 0, 28, 1], [26, 3, -16, 34, 0], [-36, 4, -40, 46, 1], [8, 0, -54, 40, 2], [44, 5, -66, 58, 0], [-64, 6, -68, 62, 0], [-8.5, -2.2, 64.5, 8, 6], [8.6, -2.6, 60, 9, 5], [7.5, -1.8, 17, 7, 6], [-7, -1.2, 9, 8, 0], [6.5, -1.6, -1, 8, 1], [-6, -2.4, -9, 9, 6], [5.5, -4.4, -13, 9, 2], [-4, -5, -15, 9, 0], [2, -6.6, -17, 12, 6]]) nv.push({ x, y: ALT + y, z, s, t });
  for (let i = 0; i < 14; i++) nv.push({ x: (r() - 0.5) * 110, y: ALT + 9 + r() * 16, z: 30 - r() * 110, s: 14 + r() * 22, t: 7, e: 0.6 });
  const nuvCeu = criarNuvens(nv, ceu.U, { perto: [0.9, 5] }); gCeu.add(nuvCeu.malha);
  // coração que o avião desenha com nuvenzinhas de algodão
  const NC = baixo ? 130 : 230, cor0 = Array.from({ length: NC }, (_, i) => { const u = (i + 0.5) / NC, c = coracaoP(u), a = r() * 6.28, d = Math.sqrt(r()) * 0.26; return { x: c[0] + Math.cos(a) * d, y: 0, oy: c[1] + Math.sin(a) * d, z: c[2] + (r() - 0.5) * 0.7, s: 1, t: i % 8, e: 1, u, m: 1.15 + r() * 0.75, g: r() * 6.28 }; });
  const nuvCor = criarNuvens(cor0, ceu.U, { perto: [0.4, 2.4], tufo: true }); nuvCor.malha.renderOrder = 21; nuvCor.U.uTinta.value.set(1.26, 1.0, 0.98, 0.97); gCeu.add(nuvCor.malha);
  const carta = criarCarta(); cena.add(carta.grupo);
  const bandos = [criarBando(9, { centro: [16, ALT + 4.2, 34], raio: 17, escala: 0.55, comAr: (m) => comAr(m, ceu.U) }), criarBando(7, { centro: [-9, ALT + 2.6, 14], raio: 10, escala: 0.34, semear: 4, comAr: (m) => comAr(m, ceu.U) })]; bandos.forEach((b) => gCeu.add(b.malha));
  // névoa da descida: um banco de nuvem logo atrás do cisne. O céu vira vale escondido por ela, e ele nunca some.
  const neblina = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { k: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: `varying vec2 vUv; uniform float k, t;
      float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); } float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h( i ), h( i + vec2( 1., 0. ) ), f.x ), mix( h( i + vec2( 0., 1. ) ), h( i + 1. ), f.x ), f.y ); }
      float nuv( vec2 p ) { float s = 0., a = .5; for ( int i = 0; i < 5; i++ ) { s += a * n( p ); p = p * 2.03 + 7.3; a *= .5; } return s; }
      void main() { vec2 p = vUv * vec2( 5.5, 3.6 ) + vec2( t * .05, -k * 1.6 ); float a = nuv( p + nuv( p * .7 + t * .04 ) * 1.6 ), b = nuv( p + vec2( .16, .22 ) + nuv( p * .7 + t * .04 ) * 1.6 ), luz = clamp( ( a - b ) * 3.2 + .5, 0., 1. );
        vec3 c = mix( vec3( .72, .56, .64 ), vec3( 1., .955, .90 ), smoothstep( .15, .8, luz * .6 + a * .45 ) ); gl_FragColor = vec4( c, clamp( k * 2.3 - 1.3 * ( 1. - a ) * ( 1. - k * k ), 0., 1. ) );
        #include <colorspace_fragment>
      }` })); neblina.renderOrder = 30; neblina.frustumCulled = false; neblina.layers.set(SO_TELA); neblina.visible = false; cena.add(neblina);
  // penas do pombo
  const pg = new THREE.PlaneGeometry(0.05, 0.17, 2, 6); { const P = pg.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i) / 0.17 + 0.5, w = Math.sin(Math.min(1, y * 1.15 + 0.06) * PI) ** 0.6; P.setX(i, P.getX(i) * w); P.setZ(i, Math.abs(P.getX(i)) * 0.35 + (y - 0.5) ** 2 * 0.07); } pg.computeVertexNormals(); }
  const penas = new THREE.InstancedMesh(pg, comAr(new THREE.MeshLambertMaterial({ color: '#e9e2de', side: THREE.DoubleSide }), ceu.U), 16); penas.frustumCulled = false; gCeu.add(penas);

  // ===== terra (montada em partes, para não travar a primeira tela) =====
  const T = { pronta: false }; const O = new THREE.Object3D(), h3 = (x, z, d = 0) => [x, altura(x, z) + d, z], respira = folego;
  async function montarTerra() {
    const q = semente(4), ter = (T.ter = criarTerreno(ceu.U, { baixo, leve })); gTerra.add(ter.grupo); ter.grupo.traverse((o) => { if (/Relva/.test(o.name)) o.layers.set(SO_TELA); }); await respira();
    const agua = (T.agua = criarAgua(ceu.U, { lado: baixo ? 320 : 896, baixo })); gTerra.add(agua.malha); await respira();
    const arv = [], livre = (x, z, d) => Math.abs(x - caminhoX(z)) > d && distLago(x, z) > 1.3 && Math.hypot(x - CASA.x, z - CASA.z) > 3.4 && !(Math.abs(x - MURO.a[0]) < 1.1 && z < -20 && z > -28.2);
    const fixa = [[-3.6, -3.5, 'larga', 'rosa', 1.25], [4.6, -3.4, 'redonda', 'verde', 1.2], [6.8, 1.5, 'alta', 'menta', 1.35], [-4.4, -9, 'redonda', 'oliva', 1.1], [6.6, -12, 'larga', 'verde', 1.3], [-4.8, -14.6, 'redonda', 'rosa', 1.25], [5.4, -18.6, 'redonda', 'menta', 1.1], [-6.8, -19.6, 'alta', 'pinho', 1.4], [-5.8, -23, 'larga', 'rosa', 1.3], [-4.7, -27.2, 'redonda', 'verde', 1.15], [5.2, -25, 'larga', 'oliva', 1.25], [5.6, -31.4, 'redonda', 'rosa', 1.2], [-5.2, -33.6, 'larga', 'verde', 1.35], [CASA.x - 3.9, -38.6, 'redonda', 'rosa', 1.35], [CASA.x + 3.7, -39.4, 'alta', 'menta', 1.5], [CASA.x + 2.5, -41.5, 'larga', 'verde', 1.6], [CASA.x - 2.6, -42, 'alta', 'pinho', 1.7]];
    for (const [x, z, forma, tom, s] of fixa) arv.push({ x, z, y: altura(x, z) - 0.04, s, forma, tom, gira: q() * 6.3 });
    for (let i = 0; i < (leve ? 60 : baixo ? 90 : 190); i++) { const z = 34 - q() * 116, x = caminhoX(z) + (4.4 + q() ** 1.5 * 52) * (q() > 0.5 ? 1 : -1); if (!livre(x, z, 3.4)) continue; arv.push({ x, z, y: altura(x, z) - 0.05, s: 0.95 + q() * 0.75, gira: q() * 6.3, forma: ['redonda', 'alta', 'larga', 'redonda', 'moita'][Math.floor(q() * 5)], tom: ['verde', 'verde', 'menta', 'rosa', 'oliva', 'pinho', 'verde'][Math.floor(q() * 7)] }); }
    for (let i = 0; i < 46; i++) { const z = 14 - q() * 56, x = caminhoX(z) + (1.5 + q() ** 1.4 * 7) * (q() > 0.5 ? 1 : -1); if (!livre(x, z, 1.4)) continue; arv.push({ x, z, y: altura(x, z) - 0.02, s: 0.6 + q() * 0.7, gira: q() * 6.3, forma: 'moita', tom: ['verde', 'menta', 'rosa', 'oliva'][Math.floor(q() * 4)] }); }
    for (const [dx, dz, tom] of [[-1.55, 0.75, 'verde'], [1.5, 0.85, 'rosa'], [-1.6, -0.3, 'menta'], [1.65, -0.4, 'verde'], [-0.9, 1.0, 'rosa']]) arv.push({ x: CASA.x + dx, z: CASA.z + dz, y: altura(CASA.x + dx, CASA.z + dz) - 0.03, s: 0.62 + q() * 0.25, gira: q() * 6, forma: 'moita', tom });
    gTerra.add(criarBosque(arv.filter((a) => !noTrilho(a)), ceu.U, { baixo, leve })); await respira();
    // flores: cada trecho do caminho tem o seu canteiro
    const fl = [[], [], []], poe = (t, x, z, k = 1) => { const lado = x - caminhoX(z); if (lado > 0 && lado < 2.4 && z < -29.2 && z > -32.8) return; /* por aqui passa a câmera da tartaruga */ if (lado > 0.95 && lado < 2.7 && z < -12.6 && z > -19) return; /* e a do Spitz */ if (Math.abs(lado) < 0.4 || distLago(x, z) < 1.17 || (Math.abs(x - CASA.x) < 1.35 && Math.abs(z - CASA.z) < 1.1)) return; fl[t].push([x, z, (0.1 + q() * 0.07) * (t === 2 ? 1.3 : t === 1 ? 1.15 : 1) * k, t === 0 ? ['#fffaf2', '#fff1f5', '#ffe9b8'][Math.floor(q() * 3)] : t === 1 ? ['#f0708f', '#ffb3c4', '#ffd36b', '#ff9a86'][Math.floor(q() * 4)] : ['#a68be0', '#c3a8f0', '#8f9be8'][Math.floor(q() * 3)], q() * 6.3]); };
    const nf = leve ? 0.3 : baixo ? 0.45 : 1; for (let i = 0; i < 2400 * nf; i++) { const z = 14 - q() * 60, x = caminhoX(z) + (q() > 0.5 ? 1 : -1) * (0.44 + q() ** 2 * 8), g = Math.sin(x * 1.3 + z * 0.9) + Math.sin(z * 1.7 - x * 0.6), t = g > 0.8 ? 0 : g < -0.9 ? 2 : -1; if (t >= 0) poe(t, x, z); }
    for (let i = 0; i < 1500 * nf; i++) { const z = -10.2 - q() * 9, fila = Math.floor(q() * 9), x = caminhoX(z) + (q() > 0.45 ? 1 : -1) * (0.62 + fila * 0.3 + (q() - 0.5) * 0.1); poe(1, x, z, 1.05); } // tulipas do Spitz, em fileiras
    for (let i = 0; i < 520 * nf; i++) { const a = q() * 6.28, d = Math.sqrt(q()) * 2.4, z = -29.6 + Math.sin(a) * d, x = caminhoX(-29.6) + Math.cos(a) * d; if (Math.hypot(x - caminhoX(-30.4) - 0.55, z + 30.5) < 0.62 || (x > caminhoX(z) && z < -29.5)) continue; // o lado da câmera fica livre: nada na frente do rosto
      poe(q() > 0.55 ? 0 : 2, x, z, 1.15); } // jardim da tartaruga
    for (let i = 0; i < 420 * nf; i++) { const z = -32 - q() * 5.4, x = caminhoX(z) + (q() > 0.5 ? 1 : -1) * (0.45 + q() * 1.6); poe(Math.floor(q() * 3), x, z, 1); }
    fl.forEach((l, i) => { const k = criarFlores(i, l, ceu.U, ter.U); k.layers.set(SO_TELA); gTerra.add(k); }); await respira();
    // objetos de cada trecho
    const cx = (z, d = 0) => caminhoX(z) + d, põe = (o, x, z, gira = 0, d = 0) => { o.position.set(x, altura(x, z) + d, z); o.rotation.y = gira; gTerra.add(o); return o; };
    gTerra.add(OB.cercaRustica([5.2, 4, 2.8, 1.6, 0.4, -0.8, -2, -3.2, -4.4].map((z) => h3(cx(z, 1.25 + 0.12 * Math.sin(z * 2)), z, -0.02)), ceu.U)); await respira();
    gTerra.add(OB.girassois(Array.from({ length: 17 }, (_, i) => { const z = -4.9 - (i % 6) * 0.66 - q() * 0.25, x = cx(z, 1.55 + Math.floor(i / 6) * 0.62 + q() * 0.2); return [x, altura(x, z) - 0.02, z, 0.72 + q() * 0.42, -1.25 + (q() - 0.5) * 0.7]; }), ceu.U)); await respira();
    põe(OB.casinhaCachorro(ceu.U), cx(-18.4, 2.5), -18.6, -0.75, -0.03); gTerra.add(OB.cercaBranca([[-15.6, 3.6], [-17, 3.9], [-18.4, 4.0], [-19.8, 3.8]].map(([z, d]) => h3(cx(z, d), z, -0.02)), ceu.U)); await respira();
    const mu = OB.muro(MURO.a, MURO.b, MURO.alt, ceu.U); gTerra.add(mu); T.varal = OB.varal(h3(cx(-21.4, -2.9), -21.4), h3(cx(-25.6, -2.7), -25.6), 13, ceu.U); gTerra.add(T.varal.grupo); await respira();
    const cg = (dx, z, s, c) => [cx(z, dx), altura(cx(z, dx), z) - 0.02, z, s, c]; gTerra.add(OB.cogumelos([cg(-0.78, -28.35, 1.15), cg(-1.06, -28.05, 0.75, '#f2b06a'), cg(-0.62, -27.95, 0.55), cg(-1.9, -30.6, 1.0, '#f2b06a'), cg(-2.2, -30.3, 0.65), cg(-1.5, -27.6, 1.7)], ceu.U), OB.pedras([[cx(-28.4, 0.75), 0, -28.4, 0.13], [cx(-28.2, 0.95), 0, -28.2, 0.08], [cx(-31.2, -0.8), 0, -31.2, 0.15], [cx(-9.6, -0.8), 0, -9.6, 0.12], [cx(-35.3, 0.8), 0, -35.3, 0.12], [cx(-35.1, -0.75), 0, -35.1, 0.1]], ceu.U)); await respira();
    const casa = (T.casa = OB.casinha(ceu.U)); põe(casa.grupo, CASA.x, CASA.z, 0, -0.02); põe(OB.caixaDeCorreio(ceu.U), cx(-36.5, -0.98), -36.5, 0.3, -0.02); await respira();
    // o que é miúdo no reflexo não entra nele: só árvores, chão, céu e cisne
    gTerra.children.forEach((o) => { if (o !== agua.malha && o !== ter.grupo && !o.children.some((c) => /^Copa/.test(c.name))) o.traverse((q) => q.layers.set(SO_TELA)); });
    // nuvens do horizonte e fumaça da chaminé
    const nt = []; for (let i = 0; i < (leve ? 14 : baixo ? 22 : 40); i++) { const a = q() * 6.283, d = 80 + q() * 90; nt.push({ x: Math.cos(a) * d, y: 9 + q() * 30, z: Math.sin(a) * d - 14, s: 24 + q() * 36, t: Math.floor(q() * 7) }); } T.nuv = criarNuvens(nt, ceu.U); gTerra.add(T.nuv.malha);
    T.fum = criarNuvens(Array.from({ length: 9 }, (_, i) => ({ x: 0, y: 0, z: 0, s: 0.1, t: [0, 6, 1][i % 3], k: i / 9 })), ceu.U, { perto: [0.2, 0.8], opacidade: 0.55, tufo: true }); T.fum.malha.renderOrder = 22; gTerra.add(T.fum.malha);
    // vaga-lumes
    const nl = baixo ? 40 : 90, lp = new Float32Array(nl * 4); for (let i = 0; i < nl; i++) { const z = -27.5 - q() * 11; lp.set([cx(z) + (q() - 0.5) * 7, 0.15 + q() * 1.5, z, q()], i * 4); } const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nl * 3), 3)); lg.setAttribute('aL', new THREE.BufferAttribute(lp, 4)); T.uL = { uT: ceu.U.uTempo, uK: { value: 0 }, uH: { value: 800 } };
    const lm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: T.uL, vertexShader: 'attribute vec4 aL; uniform float uT, uK, uH; varying float vB; void main(){ float s = aL.w * 50.; vec3 p = aL.xyz + vec3( sin( uT * .5 + s ) * .4 + sin( uT * 1.1 + s * 2. ) * .15, sin( uT * .7 + s * 3. ) * .2, cos( uT * .45 + s * 1.7 ) * .4 ); vB = uK * ( .25 + .75 * pow( .5 + .5 * sin( uT * ( 1.2 + aL.w ) + s ), 3. ) ); vec4 m = viewMatrix * vec4( p, 1. ); gl_PointSize = uH * .055 / -m.z; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying float vB; void main(){ float d = length( gl_PointCoord - .5 ) * 2.; float a = pow( max( 0., 1. - d ), 2.4 ) + smoothstep( .3, .12, d ) * 1.6; gl_FragColor = vec4( vec3( 1.9, 1.35, .5 ) * a * vB, 1. ); }' }); T.luzes = new THREE.Points(lg, lm); T.luzes.frustumCulled = false; gTerra.add(T.luzes);
    { const s = [ceu.pal].map(() => 0); ceu.paleta(PALETAS.dia); ceu.sol(-0.5, 0.5, -0.62); ambTerra = ceu.ambiente(R, '#cdbf98'); }
    T.pronta = true; await R.compileAsync(cena, cam).catch(() => {}); estreia('terra');
  }

  // ===== animais =====
  // O primeiro desenho de cada item manda malha, texturas e sombra para a placa e custa um tranco. Por isso ele estreia antes,
  // com a câmera parada, num cantinho de 8 pontos que o quadro normal cobre em seguida (ver `ensaia`). Aqui, em que p cada um aparece.
  const ESTREIA = { plane: [0.1], terra: [0.5, 0.545, 0.9, 0.97], pigeon: [0.225], stork: [0.325], swan: [0.395, 0.5], horse: [0.609], donkey: [0.6835], dog: [0.756], cat: [0.8285], turtle: [0.905] };
  const prontos = new Set(), fila = [], estreia = (id) => ESTREIA[id].forEach((p, i, l) => fila.push([p, i === l.length - 1 ? id : null])); let ensaio = false;
  const bichos = {}, est = {}; let falhou = null;
  /** Camadas de pelo por nível; o Spitz tem o fio mais longo e pede mais. 0 = o que a tabela do animal manda. */
  const camadas0 = (id) => (leve ? (id === 'dog' ? 11 : 7) : baixo ? (id === 'dog' ? 22 : 13) : bichos[id]?.ac.pelo?.P.cam || 0);
  const pegadas = criarPegadas(4); pegadas.malha.layers.set(SO_TELA); gTerra.add(pegadas.malha);
  async function trazer(id) { const b = await criarBicho(id, { baixo, camadas: camadas0(id) || undefined }); if (baixo) b.raiz.traverse((o) => { if (o.name === 'Pelagem') o.layers.set(SO_TELA); }); b.raiz.traverse((o) => { if (o.isMesh) o.renderOrder += 2; }); b.grupo.visible = false; cena.add(b.grupo); bichos[id] = b; est[id] = { w: 0, parado: 0, dist: 0 }; if (id === 'swan') b.grupo.scale.setScalar(1.1); await R.compileAsync(b.grupo, cam, cena).catch(() => {}); estreia(id); aoCarregar?.(Object.keys(bichos).length / ORDEM.length, id); return b; }
  const carregar = (async () => { await trazer('plane'); await montarTerra(); for (const id of ORDEM.slice(1)) await folego().then(() => trazer(id)).catch((e) => { falhou = e; }); })();

  // ===== quadro =====
  let W = 0, H = 0, D = dpr, antP = 0; const eye = V3(), alvo = V3(), e2 = V3(), a2 = V3(), tmp = V3(), Q = new THREE.Quaternion(), up = V3(0, 1, 0), foco = V3(); let F = 34, ab = 0.3, fio = 1; // de longe, menos camadas de pelo
  /** Leva a câmera ao novo enquadramento girando em volta do assunto (nunca atravessa o próprio alvo). `giro` é o lado preferido da volta. */
  const o1 = V3(), o2 = V3(), volta = (d, c) => { d = (d - c) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return d + c; };
  function mist(w, E, A, f, d, giro = 0) {
    if (w <= 0) return; if (w >= 1) { eye.copy(E); alvo.copy(A); F = f; ab = d; return; }
    o1.subVectors(eye, alvo); o2.subVectors(E, A); const r1 = o1.length(), r2 = o2.length(), y1 = Math.atan2(o1.x, o1.z), i1 = Math.asin(o1.y / r1), i2 = Math.asin(o2.y / r2), gira = volta(Math.atan2(o2.x, o2.z) - y1, giro);
    const rr = Math.exp(lerp(Math.log(r1), Math.log(r2), w)) * (1 + 0.35 * Math.sin(w * PI) * Math.min(1, Math.abs(gira) / 2.5)), y = y1 + gira * w, i = lerp(i1, i2, w); alvo.lerp(A, w); eye.set(alvo.x + rr * Math.cos(i) * Math.sin(y), alvo.y + rr * Math.sin(i), alvo.z + rr * Math.cos(i) * Math.cos(y));
    F = lerp(F, f, w); ab = lerp(ab, d, w) * (1 - 0.55 * Math.sin(w * PI) * Math.min(1, Math.abs(gira) / 1.6)); }
  const deriva = (f, p) => { const e = 0.0016, a = [...f(p - e)], b = f(p + e); return [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; };
  /** Coloca quem voa no trajeto, inclinado na curva. */
  function voa(b, f, p, { esc = 1, sobe = 0, mergulho = 1 } = {}) { const [x, y, z] = f(p), d = deriva(f, p), d0 = deriva(f, p - 0.004), rumo = Math.atan2(d[0], d[2]), g = Math.atan2(Math.sin(rumo - Math.atan2(d0[0], d0[2])), Math.cos(rumo - Math.atan2(d0[0], d0[2]))), h = Math.hypot(d[0], d[2]); b.grupo.position.set(x, y + sobe, z); b.grupo.rotation.set(-Math.atan2(d[1], Math.max(h, 1e-4)) * 0.55 * mergulho, rumo, preso(-g * 5, -0.5, 0.5), 'YXZ'); b.grupo.scale.setScalar(esc); }
  /** Cegonha voa com as pernas esticadas para trás, passando da cauda. */
  const pA = V3(), pB = V3(), dirA = V3(), dirB = V3(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion();
  function esticaPernas(b) { b.pernas ??= [['tripo0_Right_Limb_0', 'tripo0_Right_Limb_2'], ['tripo0_Left_Limb_0', 'tripo0_Left_Limb_2']].map(([a, z]) => [b.raiz.getObjectByName(a), b.raiz.getObjectByName(z)]).filter((x) => x[0] && x[1]); b.grupo.updateMatrixWorld(true);
    for (const [a, z] of b.pernas) { a.getWorldPosition(pA); z.getWorldPosition(pB); dirA.subVectors(pB, pA).normalize(); dirB.set(0, -0.12, -1).normalize().applyQuaternion(b.grupo.quaternion); qB.setFromUnitVectors(dirA, dirB); a.parent.getWorldQuaternion(qA); a.quaternion.premultiply(qA.clone().invert().multiply(qB).multiply(qA)); a.updateMatrixWorld(true); } }
  const vivo = (id, a, b, p) => { const x = bichos[id]; if (!x) return null; const v = p > a && p < b; x.grupo.visible = v; return v ? x : null; };
  /** Anda conforme a rolagem; parado, espera e às vezes faz um gesto. */
  function andar(b, z, dz, t, dt, peso) { const s = est[b.id], vel = dt > 0 ? Math.abs(z - (s.z ?? z)) / dt : 0; s.z = z; const nat = PASSO[b.id] / b.dur('Travel'), alvoW = peso ?? rampa(vel, nat * 0.12, nat * 0.55); s.w = dt > 0 ? amortece(s.w, alvoW, alvoW > s.w ? 9 : 4, dt) : alvoW; s.parado = s.w < 0.05 ? s.parado + dt : 0; const ps = { Travel: [s.w, (dz / PASSO[b.id]) * b.dur('Travel')], Idle_Wait: [1 - s.w, t] };
    if (s.gesto) { const k = t - s.t0, d = b.dur(s.gesto), w = janela(k, 0, 0.35, d - 0.4, d) * (1 - s.w); if (k > d || k < 0) { s.gesto = null; s.prox = 5 + Math.random() * 5; } else { ps[s.gesto] = [w, k, 1]; ps.Idle_Wait[0] = Math.max(0, (1 - s.w) * (1 - w)); } } else if (s.parado > (s.prox ?? 2.2)) { s.gesto = 'Fidget_' + (1 + (s.n = ((s.n ?? -1) + 1) % 3)); s.t0 = t; }
    b.pose(ps); b.vida(t, dt); }
  const junto = (b, tr, q, ox, oz) => { const v = tr(q), g = b.grupo, f = g.rotation.y, sx = Math.sin(f), sz = Math.cos(f); return { v, x: g.position.x + sx * v[0] - sz * v[1], y: g.position.y + v[2], z: g.position.z + sz * v[0] + sx * v[1], ax: g.position.x + sx * v[3], ay: g.position.y + v[4], az: g.position.z + sz * v[3], f: v[5] }; };

  const S = { R, cena, cam, pos, ceu, T, carta, bichos, prontos, U: pos?.U, carregar, ceuPronto: nuvensProntas(), get falhou() { return falhou; }, get dpr() { return D; }, set dpr(x) { D = x; if (W) S.tamanho(W, H); },
    /** Desenha fora de vista o próximo da fila; `false` = ninguém esperando. Chamar logo antes de um quadro normal. */
    ensaia(t) {
      const item = fila.shift(); if (!item) return false; const [p, id] = item, l = canvas.width, a = canvas.height; ensaio = true; R.setScissorTest(true); R.setScissor(0, 0, 8, 8); R.setViewport(0, 0, 8, 8);
      try { S.quadro(p, t, 0); } finally { ensaio = false; R.setScissorTest(false); R.setViewport(0, 0, l, a); }
      for (const k in est) est[k].z = undefined; nQ = 1; if (id) prontos.add(id); return true; // o próximo quadro refaz a sombra
    },
    /** 1 = tudo; menos que isso poupa pelo e relva em máquina apertada. */
    detalhe(k) { fio = k; T.ter?.detalhe(k); },
    tamanho(w, h, d) { if (d) D = d; W = w; H = h; R.setSize(Math.round(w * D), Math.round(h * D), false); canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; pos?.tamanho(Math.round(w * D), Math.round(h * D)); cam.aspect = w / h; if (T.uL) T.uL.uH.value = h * D; T.agua?.lado(...(baixo ? [320, 320] : [Math.min(1024, Math.round(w * D * 0.5)), Math.min(768, Math.round(h * D * 0.5))])); },
    quadro(p, t, dt = 0, peso) {
      // sombra e reflexo andam junto com o animal, em todo quadro; só a máquina no limite refaz o reflexo um sim, um não
      nQ++; if (T.agua) T.agua.espelha = fio > 0.6 || nQ % 2 === 1;
      p = preso(p); const noCeu = p < BRANCO || !T.pronta, largo = cam.aspect > 1; gCeu.visible = noCeu; gTerra.visible = !noCeu;
      // ---- hora do dia ----
      if (noCeu) { ceu.paleta(PALETAS.amanhecer, PALETAS.tarde, rampa(p, 0.24, 0.42) * 0.75); ceu.solido = 0.72; ceu.sol(lerp(-0.13, -0.3, faixa(p, 0.1, 0.4)), lerp(0.115, 0.26, faixa(p, 0.05, 0.4)), -0.95); ceu.U.uNevoa.value.set(26, 110, 0); cena.environment = ambCeu; }
      else { if (p < 0.8) ceu.paleta(PALETAS.dia, PALETAS.tarde, rampa(p, 0.56, 0.76)); else ceu.paleta(PALETAS.tarde, PALETAS.entardecer, rampa(p, 0.8, 0.94)); const k = rampa(p, 0.55, 0.95); ceu.solido = 0.92; ceu.sol(lerp(-0.5, -0.74, k), lerp(0.52, 0.2, k), lerp(-0.62, -0.5, k)); ceu.U.uNevoa.value.set(lerp(20, 13, k), lerp(80, 60, k), 0); cena.environment = ambTerra || ambCeu; if (p < 0.8) T.ter.cores('dia', 'tarde', rampa(p, 0.56, 0.76)); else T.ter.cores('tarde', 'entardecer', rampa(p, 0.82, 0.95)); T.casa.luz(rampa(p, 0.86, 0.94)); T.uL.uK.value = rampa(p, 0.85, 0.93); T.agua.U.uEsp.value = p < 0.6 ? 1 : 0; }
      ceu.tick(t);
      // ---- quem está em cena ----
      let b; for (const id in bichos) bichos[id].grupo.visible = false; penas.visible = false;
      if (noCeu) {
        bandos[0].tick(t, p * 7); bandos[1].tick(t, p * 9 + 2);
        const cu = faixa(p, 0.134, 0.16); if ((b = vivo('plane', 0.03, 0.172, p))) { const nf = (q) => (q < 0.134 ? tPlane(q) : q < 0.16 ? coracaoP(faixa(q, 0.134, 0.16)) : [CORACAO_C[0] + (q - 0.16) * 300, coracaoP(1)[1] - (q - 0.16) * 60, CORACAO_C[2] - (q - 0.16) * 900]); voa(b, nf, p, { esc: 1.15 + 1.5 * rampa(p, 0.122, 0.134) }); if (p > 0.134 && p < 0.16) { const d = deriva(nf, p); b.grupo.rotation.set(-Math.atan2(d[1], Math.abs(d[0])) * (Math.abs(d[0]) > 1e-5 ? 1 : 1), d[0] > 0 ? PI / 2 : -PI / 2, 0, 'YXZ'); } b.pose({ Travel: [1, t] }); b.vida(t, dt); }
        nuvCor.malha.visible = p > 0.13 && p < 0.2; if (nuvCor.malha.visible) { for (const c of nuvCor.itens) { const k = suave(preso((cu - c.u) * 9)); c.s = k * c.m; c.y = c.oy + Math.sin(t * 0.7 + c.u * 40) * 0.04; } nuvCor.ordenar(cam, true); }
        if ((b = vivo('pigeon', 0.135, 0.3, p))) { voa(b, tPigeon, p); const pl = janela(p, 0.235, 0.245, 0.27, 0.28) * 0.8; b.pose({ Travel: [1 - pl, t], Glide: [pl, t] }); b.vida(t, dt); b.grupo.position.y += Math.sin(t * 1.3) * 0.04; penas.visible = true; for (let i = 0; i < 16; i++) { const f = (t * 0.13 + i * 0.137) % 1, a = i * 2.4; O.position.set(b.grupo.position.x + Math.cos(a) * (0.35 + f * 1.1) + Math.sin(t * 1.6 + i) * 0.16, b.grupo.position.y + 0.3 - f * 1.9, b.grupo.position.z + Math.sin(a) * (0.35 + f * 1.1) + 0.5 + f * 1.2); O.rotation.set(Math.sin(t * 1.6 + i) * 0.8 + 1.1, a + t * 0.5, Math.cos(t * 1.6 + i) * 0.7); O.scale.setScalar(Math.sin(f * PI) ** 0.5 * (0.8 + (i % 3) * 0.2)); O.updateMatrix(); penas.setMatrixAt(i, O.matrix); } penas.instanceMatrix.needsUpdate = true; }
        if ((b = vivo('stork', 0.225, 0.405, p))) { voa(b, tStork, p, { esc: 1.15 }); const pl = 0.5 + 0.5 * Math.sin(t * 0.55); b.pose({ Travel: [1 - suave(pl) * 0.85, t * 0.9], Glide: [suave(pl) * 0.85, t] }); esticaPernas(b); b.vida(t, dt); b.grupo.position.y += Math.sin(t * 0.9) * 0.05; }
        if ((b = vivo('swan', 0.335, BRANCO + 0.01, p))) { voa(b, tSwanA, p, { esc: 1.1 }); const pl = rampa(p, 0.374, 0.386); b.pose({ Travel: [1 - pl, t], Glide: [pl, t] }); b.vida(t, dt); }
      } else {
        if ((b = vivo('swan', BRANCO - 0.01, 0.585, p))) { const ag = rampa(p, 0.4835, 0.4925); voa(b, tSwanB, p, { esc: 1.1, mergulho: 1 - ag }); const freio = janela(p, 0.462, 0.474, 0.486, 0.492), pl = rampa(p, 0.45, 0.465); b.pose({ Glide: [Math.max(0, (1 - ag) * (1 - freio) * (0.4 + 0.6 * (1 - pl)) + 1e-3), t], Travel: [Math.max(0, (1 - ag) * Math.max(freio, 0.6 * pl)), t * 1.15], Idle_Wait: [ag, t] }); b.vida(t, dt); if (ag > 0) { b.grupo.rotation.x *= 1 - ag; b.grupo.rotation.z *= 1 - ag; b.grupo.position.y = AG - 0.12 * ag + Math.sin(t * 1.4) * 0.008 * ag + (1 - ag) * (tSwanB(p)[1] - AG); }
          const g = b.grupo.position, rol = faixa(p, 0.4865, 0.51) * 4.2, l = []; for (let i = 0; i < 4; i++) { const id = rol - i * 0.75, q = tSwanB(0.4875 + i * 0.0035); l.push([q[0], q[2], id, id > 0 ? 1.15 : 0]); } l.push([g.x, g.z, (t * 0.5) % 2.6, ag * 0.42], [g.x, g.z, (t * 0.5 + 1.3) % 2.6, ag * 0.42]); T.agua.aneis(l); } else T.agua.aneis([]);
        pegadas.comeca(); for (const id of ['horse', 'donkey', 'dog', 'cat', 'turtle']) { const c = CAP[id], m = 0.42 * (c.ate - c.de); if (!(b = vivo(id, c.de - m * 1.6, c.ate + m, p))) continue; const q = local(id, p), [z0, z1] = ANDA[id], z = lerp(z0, z1, preso(q * 0.92 + 0.02, -0.45, 1.4)); if (id === 'cat') { const k = (z - MURO.a[1]) / (MURO.b[1] - MURO.a[1]); b.grupo.position.set(lerp(MURO.a[0], MURO.b[0], k), MURO.alt, z); b.grupo.rotation.y = Math.atan2(MURO.b[0] - MURO.a[0], MURO.b[1] - MURO.a[1]); } else { b.grupo.position.set(caminhoX(z), Math.max(0, altura(caminhoX(z), z)), z); b.grupo.rotation.y = rumoCaminho(z); } andar(b, z, z0 - z, t, dt, peso); pegadas.poe(b, id === 'cat' ? () => MURO.alt : (x, z) => Math.max(0, altura(x, z)), PATA[id]); } pegadas.termina();
      }
      // ---- câmera ----
      const passaCeu = p < BRANCO || !T.pronta; if (passaCeu) { let v = camInicio(p); eye.set(v[0], v[1], v[2]); alvo.set(v[3], v[4], v[5]); F = v[6]; ab = 0.3; const segue = (id, tr, w, d, giro) => { if (w <= 0) return; const [x, y, z] = tr(p), c = PERTO[id](p); e2.set(x + c[0], y + c[1], z + c[2]); a2.set(x + c[3], y + c[4], z + c[5]); mist(w, e2, a2, c[6], d, giro); };
        segue('plane', tPlane, suave5(faixa(p, 0.062, 0.092)), 0.42); v = camCoracao(p); e2.set(v[0], v[1], v[2]); a2.set(v[3], v[4], v[5]); mist(suave5(faixa(p, 0.121, 0.136)), e2, a2, v[6], 0.1); segue('pigeon', tPigeon, suave5(faixa(p, 0.17, 0.2)), 0.45); segue('stork', tStork, suave5(faixa(p, 0.252, 0.286)), 0.4, -2.9); segue('swan', tSwanA, suave5(faixa(p, 0.348, 0.38)), 0.36, -2.8); }
      else { const v = camDesce(Math.min(p, 0.525)), g = tSwanB(Math.min(p, 0.525)); eye.set(g[0] + v[0], g[1] + v[1], g[2] + v[2]); alvo.set(g[0] + v[3], g[1] + v[4], g[2] + v[5]); F = v[6]; ab = lerp(0.1, 0.55, rampa(p, 0.45, 0.485));
        const wp = suave5(faixa(p, 0.515, 0.545)); if (wp > 0) { const c = camPonte(p); e2.set(c[0], c[1], c[2]); a2.set(c[3], c[4], c[5]); mist(wp, e2, a2, c[6], 0.3); }
        const seq = ['horse', 'donkey', 'dog', 'cat', 'turtle']; for (const id of seq) { const c = CAP[id], b_ = bichos[id], w = suave5(faixa(p, c.de - 0.03, c.de + 0.004)); if (w <= 0) continue; if (!b_) continue; if (!b_.grupo.visible) { if (p > c.ate) continue; } const k = junto(b_, JUNTO[id], preso(local(id, p), -0.35, 1.3)); if (!b_.grupo.visible) continue; e2.set(k.x, k.y, k.z); a2.set(k.ax, k.ay, k.az); e2.y = Math.max(e2.y, altura(e2.x, e2.z) + 0.13); mist(w, e2, a2, k.f, id === 'turtle' ? 1.0 : 0.72); }
        const wf = suave5(faixa(p, 0.897, 0.93)); if (wf > 0) { const c = camFim(p); e2.set(c[0], c[1], c[2]); a2.set(c[3], c[4], c[5]); mist(wf, e2, a2, c[6], 0.42, -2.6); eye.y = Math.max(eye.y, altura(eye.x, eye.z) + 0.16); } }
      // respiração de câmera na mão, bem leve
      eye.x += Math.sin(t * 0.43) * 0.012; eye.y += Math.sin(t * 0.61 + 1) * 0.009;
      // enquadramento: abre espaço para o texto
      let lado = 0, soma = 0; for (const c of CAPITULOS) { const w = janela(p, c.de - 0.012, c.de + 0.014, c.ate - 0.012, c.ate + 0.014); if (w > 0) { soma += w; lado += w * (c.texto === 'esq' ? 1 : c.texto === 'dir' ? -1 : 0); } } lado /= soma || 1;
      const deslX = largo ? 0.36 * lado * preso((cam.aspect - 1) / 0.45) : 0, sobeY = largo ? 0 : lerp(0.3, 0.06, janela(p, 0.515, 0.535, 0.555, 0.575)); cam.position.copy(eye); cam.up.set(0, 1, 0); cam.lookAt(alvo); const abre = 1.42 + 0.3 * janela(p, 0.355, 0.375, 0.41, 0.43) + 0.75 * janela(p, 0.85, 0.875, 0.905, 0.925) + 0.42 * rampa(p, 0.93, 0.96), Fv = largo ? F : 2 * Math.atan(Math.tan((F * PI) / 360) * lerp(abre, 1, preso(cam.aspect))) * 180 / PI; cam.fov = Fv; cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] -= deslX; cam.projectionMatrix.elements[9] -= sobeY; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
      // ---- carta: abre a viagem e fecha a história ----
      const ci = 1 - rampa(p, 0.06, 0.085), cf = rampa(p, 0.9, 0.914); carta.grupo.visible = ci > 0.001 || (cf > 0.001 && T.pronta);
      if (ci > 0.001) { const k = suave(faixa(p, 0.03, 0.085)); carta.grupo.position.set(0 + k * 2.6, ALT + 0.12 + Math.sin(t * 0.9) * 0.05 + k * 2.2, 64 + k * 1.2); carta.grupo.rotation.set(-0.1 + Math.sin(t * 0.7) * 0.05, -0.42 + Math.sin(t * 0.5) * 0.12 + k * 1.4, 0.08 + Math.sin(t * 0.8) * 0.04 - k * 0.7); carta.grupo.scale.setScalar(1.3); carta.abrir(0); }
      else if (carta.grupo.visible) { const v = camFim(1), k = suave(faixa(p, 0.935, 0.972)), c = V3(CASA.x + 0.3, 0.72, -35.4); carta.grupo.position.set(lerp(c.x + 0.05, c.x, k), lerp(c.y + 0.22, c.y, k) + Math.sin(t * 1.1) * 0.02, lerp(c.z - 0.35, c.z, k)); carta.grupo.rotation.set(lerp(0.12, -0.04, k) + Math.sin(t * 0.8) * 0.03, lerp(-0.35, 0.16, k) + Math.sin(t * 0.6) * 0.05, lerp(0.16, 0.03, k)); const guia = 1 - rampa(p, 0.922, 0.945); if (guia > 0) { const u = faixa(p, 0.9, 0.945); tmp.set(lerp(0.3, -0.45, u) * Math.min(1, cam.aspect), -0.2 + Math.sin(u * 5) * 0.14 + (1 - u) * 0.3, -2.7).applyMatrix4(cam.matrixWorld); carta.grupo.position.lerp(tmp, guia); Q.copy(cam.quaternion); carta.grupo.quaternion.slerp(Q, guia); carta.grupo.rotateY(Math.sin(u * 6 + t * 0.7) * 0.45 * guia); carta.grupo.rotateZ((Math.sin(u * 7) * 0.22 + 0.1) * guia); } carta.grupo.scale.setScalar(0.52 * cf); carta.abrir(faixa(p, 0.968, 0.995)); }
      // ---- luzes seguem o assunto ----
      foco.copy(alvo); if (!noCeu && p < 0.475) foco.set(-4, 0, 9); ceu.luz.target.position.copy(foco); ceu.luz.position.copy(foco).addScaledVector(ceu.dir, 24); frente.target.position.copy(alvo); cam.getWorldDirection(tmp); frente.position.copy(eye).addScaledVector(up, 1.6).addScaledVector(tmp, -1); frente.intensity = noCeu ? 1.1 : lerp(0.75, 0.95, rampa(p, 0.8, 0.95)) + 0.75 * janela(p, 0.85, 0.875, 0.905, 0.925) + 1.1 * rampa(p, 0.94, 0.975); frente.color.set(noCeu ? '#fff1e6' : '#fff4e4');
      for (const id in bichos) { const x = bichos[id]; if (x.grupo.visible) x.ac.contorno(ceu.pal.luz, (noCeu ? 0.8 : 0.7) * (id === 'stork' || id === 'swan' ? 0.5 : 1)), x.ac.U.uDeOnde.value.copy(ceu.dir), x.ac.detalhe?.(Math.max(4, camadas0(id) * fio * preso(3.2 / Math.max(0.1, eye.distanceTo(x.grupo.position)), 0.35, 1))); }
      if (noCeu) nuvCeu.ordenar(cam); else { T.nuv.ordenar(cam); T.ter.foco(eye.x + (alvo.x - eye.x) * 0.7, eye.z + (alvo.z - eye.z) * 0.7); let i = 0; for (const id of ['horse', 'donkey', 'dog', 'turtle']) { const x = bichos[id]; if (x?.grupo.visible && i < 3) T.ter.pes(i++, x.grupo.position.x, x.grupo.position.z, id === 'turtle' ? 0.26 : 0.32, 1); } while (i < 3) T.ter.pes(i++, 0, 0, 0.1, 0); T.varal.tick(t); const ch = T.casa.chamine; for (const f of T.fum.itens) { const k = (t * 0.09 + f.k) % 1; f.x = CASA.x + ch.x + Math.sin(k * 5 + f.k * 9) * 0.1 * k + k * 0.5; f.y = ch.y + k * 1.5; f.z = CASA.z + ch.z + k * 0.2; f.s = (0.16 + k * 0.85) * Math.sin(Math.min(1, k * 1.05) * PI) ** 0.6; } T.fum.malha.visible = p > 0.88; if (T.fum.malha.visible) T.fum.ordenar(cam, true); }
      const branco = janela(p, 0.408, BRANCO - 0.002, BRANCO + 0.002, 0.452);
      neblina.visible = branco > 0.002; if (neblina.visible) { cam.getWorldDirection(tmp); const cis = bichos.swan?.grupo.position, d = Math.max(3, (cis ? tmp.dot(e2.copy(cis).sub(eye)) : 7) + 1.1), h = 2.6 * d * Math.tan((cam.fov * PI) / 360); neblina.position.copy(eye).addScaledVector(tmp, d); neblina.quaternion.copy(cam.quaternion); neblina.scale.set(h * Math.max(1, cam.aspect) * 1.5, h * 1.2, 1); neblina.material.uniforms.k.value = branco; neblina.material.uniforms.t.value = t; }
      if (pos) { const s = tmp.copy(ceu.dir).multiplyScalar(200).add(cam.position).project(cam), fr = cam.getWorldDirection(e2).dot(ceu.dir); pos.U.sol.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5); pos.U.raios.value = (noCeu ? 0.5 : 0.4) * rampa(fr, 0.55, 0.9); pos.U.tempo.value = t; pos.U.foco.value = lerp(eye.distanceTo(alvo), eye.distanceTo(carta.grupo.position), noCeu ? 0 : rampa(p, 0.948, 0.968)); pos.U.abertura.value = ab * (largo ? 1 : 0.8); pos.U.lavar.value = 0; pos.U.brilho.value = noCeu ? 0.32 : lerp(0.24, 0.42, rampa(p, 0.8, 0.95)); pos.render(cena, cam); } else R.render(cena, cam);
      S.branco = branco; antP = p;
    },
    dispose() { nuvCeu.dispose(); nuvCor.dispose(); ceu.dispose(); carta.dispose(); bandos.forEach((b) => b.dispose()); pegadas.dispose(); T.ter?.dispose(); T.agua?.dispose(); T.nuv?.dispose(); T.fum?.dispose(); for (const id in bichos) bichos[id].dispose(); cena.traverse((o) => { if (o.isMesh) { o.geometry?.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m?.dispose?.()); } }); pos?.dispose(); R.dispose(); } };
  return S;
}
