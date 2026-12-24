// campo.html — bancada do campo: L.v(x,y,z, ax,ay,az, fov, foco, abertura) escolhe a câmera
import * as THREE from 'three';
import { criarPos } from '../src/components/mundo/pos.js';
import { criarCeu, PALETAS } from '../src/components/mundo/ceu.js';
import { criarNuvens } from '../src/components/mundo/nuvens.js';
import { criarTerreno, criarFlores, altura, caminhoX, distLago, rumoCaminho } from '../src/components/mundo/terreno.js';
import { criarBosque } from '../src/components/mundo/bosque.js';
import { criarBicho } from '../src/components/mundo/bichos.js';
import { criarAgua } from '../src/components/mundo/agua.js';
import * as OB from '../src/components/mundo/objetos.js';
import { semente } from '../src/components/mundo/util.js';
const q = new URLSearchParams(location.search), dpr = +(q.get('dpr') || 1), R = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: false }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
const S = new THREE.Scene(), C = new THREE.PerspectiveCamera(34, 1, .08, 300), pos = criarPos(R, { foco: true, raios: true }), ceu = criarCeu({ paleta: PALETAS[q.get('pal') || 'dia'], sol: new THREE.Vector3(-.55, .5, -.62) }); S.add(ceu.malha, ceu.luz, ceu.luz.target, ceu.hemi); S.environment = ceu.ambiente(R, '#a9c178'); S.environmentIntensity = .5;
Object.assign(ceu.luz.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 60 }); ceu.luz.castShadow = true; ceu.luz.shadow.mapSize.set(2048, 2048); ceu.luz.shadow.normalBias = .03; ceu.luz.shadow.radius = 5;
const T = criarTerreno(ceu.U); S.add(T.grupo); const r = semente(4), arv = [];
for (let i = 0; i < 90; i++) { const z = 14 - r() * 80, d = (3.4 + r() ** 1.6 * 34) * (r() > .5 ? 1 : -1), x = caminhoX(z) + d; if (distLago(x, z) < 1.25) continue; arv.push({ x, y: altura(x, z) - .03, z, s: .95 + r() * .6, gira: r() * 6.3, forma: ['redonda', 'alta', 'larga', 'moita', 'moita'][Math.floor(r() * 5)], tom: ['verde', 'verde', 'menta', 'rosa', 'oliva', 'pinho'][Math.floor(r() * 6)] }); }
S.add(criarBosque(arv, ceu.U)); const fl = [[], [], []]; for (let i = 0; i < 2600; i++) { const z = 10 - r() * 60, lado = r() > .5 ? 1 : -1, d = .42 + r() ** 2 * 7, x = caminhoX(z) + lado * d; if (distLago(x, z) < 1.16) continue; const g = Math.sin(x * 1.3 + z * .9) + Math.sin(z * 1.7 - x * .6), t = g > .7 ? 0 : g < -.8 ? 2 : g > .1 ? 1 : -1; if (t < 0) continue; fl[t].push([x, z, (.1 + r() * .07) * (t === 2 ? 1.25 : 1), t === 0 ? ['#fffaf2', '#fff3f6'][Math.floor(r() * 2)] : t === 1 ? ['#f0708f', '#ffb3c4', '#ffd36b'][Math.floor(r() * 3)] : ['#a68be0', '#c3a8f0'][Math.floor(r() * 2)], r() * 6.3]); }
fl.forEach((l, i) => S.add(criarFlores(i, l, ceu.U, T.U))); const nv = []; for (let i = 0; i < 34; i++) { const a = r() * 6.28, d = 70 + r() * 80; nv.push({ x: Math.cos(a) * d, y: 11 + r() * 22, z: Math.sin(a) * d - 20, s: 22 + r() * 30 }); } const nuv = criarNuvens(nv, ceu.U); S.add(nuv.malha);
const agua = criarAgua(ceu.U); S.add(agua.malha); T.grupo.traverse((o) => { if (/Relva/.test(o.name)) o.layers.set(1); }); C.layers.enable(1);
const h3 = (x, z) => [x, altura(x, z), z];
const casa = OB.casinha(ceu.U); casa.grupo.position.set(3.2, altura(3.2, -14) - .02, -14); casa.grupo.rotation.y = .3; S.add(casa.grupo); const cx = OB.caixaDeCorreio(ceu.U); cx.position.set(...h3(1.5, -12.4)); S.add(cx);
S.add(OB.cercaRustica([[2.4, -1], [2.6, -2.2], [2.7, -3.4], [2.6, -4.6], [2.5, -5.8]].map(([x, z]) => h3(x, z)), ceu.U), OB.cercaBranca([[4.6, -1], [5.6, -1.4], [6.6, -1.6]].map(([x, z]) => h3(x, z)), ceu.U)); const mu = OB.muro([-2.2, -1], [-2.4, -5], .42, ceu.U); mu.position.y = altura(-2.3, -3) - .02; S.add(mu);
const dc = OB.casinhaCachorro(ceu.U); dc.position.set(...h3(5.6, -3.4)); S.add(dc); S.add(OB.cogumelos([[4, altura(4, -.4), -.4, 1], [4.25, altura(4.25, -.2), -.2, .6, '#f2a65a'], [3.8, altura(3.8, -.15), -.15, .45]], ceu.U), OB.girassois([0, 1, 2, 3, 4].map((i) => { const x = 7.4 + i * .3, z = -3.2 - (i % 2) * .4; return [x, altura(x, z), z, .8 + (i % 3) * .2, .3 * i - .6]; }), ceu.U), OB.pedras([[3.4, altura(3.4, .2), .2, .16], [3.1, altura(3.1, .1), .1, .09]], ceu.U)); const vr = OB.varal(h3(4.2, -5.6), h3(7.2, -6.2), 9, ceu.U); S.add(vr.grupo); casa.luz(+(q.get('luz') || 0));
const b = q.get('m') ? await criarBicho(q.get('m')) : null; if (b) S.add(b.grupo);
window.L = { casa, agua, R, S, C, pos, ceu, T, U: pos.U, b, altura, caminhoX, cam: [0, .5, 4, 0, .3, 0, 34], t: 1, v(...a) { L.cam = a; },
  bicho(z, fase = .3) { b.grupo.position.set(caminhoX(z), 0, z); b.grupo.rotation.y = rumoCaminho(z); b.pose({ Travel: [1, fase] }); b.vida(1, 0); T.pes(0, caminhoX(z), z, .3, 1); return z; },
  q(p, t = 1) { const [x, y, z, a, h, c, f = 34, foco = 0, ab = 0] = L.cam; const w = innerWidth, k = innerHeight; R.setPixelRatio(1); R.setSize(w * dpr, k * dpr, false); R.domElement.style.width = w + 'px'; R.domElement.style.height = k + 'px'; pos.tamanho(w * dpr, k * dpr); C.fov = f; C.aspect = w / k; C.updateProjectionMatrix(); C.position.set(x, y, z); C.lookAt(a, h, c); C.updateMatrixWorld(); ceu.tick(t); T.foco(x + (a - x) * .62, z + (c - z) * .62); ceu.luz.target.position.set(a, h, c); ceu.luz.position.copy(ceu.luz.target.position).addScaledVector(ceu.dir, 25); nuv.ordenar(C, true); const s = ceu.dir.clone().multiplyScalar(100).add(C.position).project(C); pos.U.sol.value.set(s.x * .5 + .5, s.y * .5 + .5); pos.U.foco.value = foco || 3; pos.U.abertura.value = ab; pos.render(S, C); },
  tempo(n = 40) { const gl = R.getContext(), px = new Uint8Array(4), a = performance.now(); for (let i = 0; i < n; i++) L.q(0, i / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return +((performance.now() - a) / n).toFixed(2); } };
await new Promise((r) => setTimeout(r, 400)); L.q(0); window.PRONTO = 1;
