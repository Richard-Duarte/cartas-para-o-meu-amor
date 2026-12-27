// node envelopes-stories.mjs [ids]  -> refaz public/stories/envelope-*.webp e selo-*.webp: o envelope e o selo do 3D vistos de
// frente, sem fundo, para a imagem de compartilhar (src/lib/imagem-stories.ts). Visor ligado (PORTA, padrão 5199).
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { abrir } from './navegador.mjs';
const sharp = createRequire(import.meta.url)('sharp'), RAIZ = path.resolve(import.meta.dirname, '../..'), fora = '/@fs' + RAIZ + '/src/components/delivery/';
const ids = (n) => [...fs.readFileSync(RAIZ + '/src/lib/envelopes.ts', 'utf8').split(`export const ${n}`)[1].split('];')[0].matchAll(/id: "(\w+)"/g)].map((m) => m[1]);
const so = process.argv[2]?.split(','), dir = RAIZ + '/public/stories/'; fs.mkdirSync(dir, { recursive: true });
const b = await abrir(), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERRO', e.message));
await p.goto(`http://localhost:${process.env.PORTA || 5199}/envelopes.html`); await p.waitForFunction('window.PRONTO', null, { timeout: 60000 });
await p.addScriptTag({ type: 'module', content: `
import * as THREE from '/@id/three'; import { RoomEnvironment } from '/@id/three/examples/jsm/environments/RoomEnvironment.js';
import { criarEnvelope, EW, EH, ED } from '${fora}envelope3d.js'; import { iluminarEnvelope } from '${fora}envelopeLuz.js';
// Quadro de 1,72 x 1,17 (o envelope tem 1,6 x 1,05): sobra a volta da fita e do barbante.
const L = 1.72, A = 1.17, W = 1800, H = Math.round(W * A / L), D = 9, cv = document.createElement('canvas');
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setSize(W, H, false); R.setClearColor(0, 0);
const S = new THREE.Scene(); iluminarEnvelope(R, S, RoomEnvironment); S.environmentIntensity = 0.46; S.environmentRotation.y = -0.18;
// Envelope e câmera giram juntos sob a luz: de frente, mas com as cores do envelope virado que a pessoa viu ao escolher.
const mesa = new THREE.Group(); mesa.rotation.set(0.06, 0.3, 0); S.add(mesa);
const C = new THREE.PerspectiveCamera((2 * Math.atan(A / 2 / (D - 0.1)) * 180) / Math.PI, L / A, 1, 20); C.position.z = D; mesa.add(C);
const foto = (E) => { mesa.add(E.grupo); mesa.updateMatrixWorld(true); R.render(S, C); const u = cv.toDataURL('image/png'); E.dispose(); return u; };
window.envelope = (envelopeId) => { const E = criarEnvelope({ envelopeId, letra: ' ' }); E.seal.visible = false; return foto(E); };
// Só o selo (e a fita do laço) com a sombra que ele faz: no lugar do papel, um vidro que só mostra sombra.
window.selo = (sealId) => { const E = criarEnvelope({ envelopeId: 'classico', sealId, letra: ' ' });
  for (const g of [E.inner, E.pocket, E.grupo.children[0]]) g.visible = false; for (const o of E.flapPivot.children) if (o !== E.seal) o.visible = false;
  const vidro = new THREE.Mesh(new THREE.PlaneGeometry(EW, EH), new THREE.ShadowMaterial({ opacity: 0.3 })); vidro.position.z = ED / 2 + 0.09; vidro.receiveShadow = true; E.grupo.add(vidro); return foto(E); };
window.PRONTO2 = 1;` });
await p.waitForFunction('window.PRONTO2', null, { timeout: 60000 });
for (const [tipo, lista] of [['envelope', ids('ENVELOPES')], ['selo', ids('SEALS')]]) for (const id of lista) { if (so && !so.includes(id)) continue;
  const u = await p.evaluate(([t, id]) => window[t](id), [tipo, id]), o = `${dir}${tipo}-${id}.webp`;
  await sharp(Buffer.from(u.split(',')[1], 'base64')).resize(1200).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toFile(o); console.log(path.basename(o), Math.round(fs.statSync(o).size / 1024) + ' KB'); }
await b.close();
