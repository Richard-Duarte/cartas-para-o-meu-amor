// envelopes.html — bancada dos envelopes e selos: mostra(envelope, selo, abertura 0..1, giro) e selo(id)
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { criarEnvelope, criarSelo } from '../src/components/delivery/envelope3d.js';
import { iluminarEnvelope } from '../src/components/delivery/envelopeLuz.js';
const R = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setPixelRatio(1);
const S = new THREE.Scene(); S.background = new THREE.Color('#f6eee6'); iluminarEnvelope(R, S, RoomEnvironment);
const C = new THREE.PerspectiveCamera(35, 1, 0.1, 50); let E = null, Q = null;
const lim = () => { if (E) E.dispose(); if (Q) S.remove(Q.g); E = Q = null; };
const nomes = (c, t) => { const g = c.getContext('2d'); g.clearRect(0, 0, 1024, 280); g.textAlign = 'center'; g.fillStyle = t.nome; g.font = 'italic 600 120px serif'; g.fillText('Para: Meu amor', 512, 140); g.fillStyle = t.menor; g.font = '500 76px serif'; g.fillText('De: Você', 512, 250); };
const foto = (d, y = 0.05) => { R.setSize(innerWidth, innerHeight); C.aspect = innerWidth / innerHeight; C.position.set(0, y + 0.05, d); C.lookAt(0, y, 0); C.updateProjectionMatrix(); R.render(S, C); };
window.L = {
  mostra(e, s, ab = 0, giro = 0.25, d = 2.9, sel = 0) { lim(); E = criarEnvelope({ envelopeId: e, sealId: s, letra: 'M', paintNames: nomes }); S.add(E.grupo); E.grupo.rotation.set(0.06, giro, 0); if (sel) E.selo(sel); if (ab) { E.selo(2); E.aba(ab); } foto(d, ab ? 0.3 : 0); },
  selo(s, giro = 0.35) { lim(); Q = criarSelo(s, { letra: 'M' }); Q.g.rotation.set(-0.25, giro, 0); S.add(Q.g); foto(1.15, 0); },
  mini(e, s) { lim(); E = criarEnvelope({ envelopeId: e, sealId: s, letra: 'M', mini: true }); S.add(E.grupo); let t = 0; E.grupo.traverse((o) => { if (o.isMesh) t += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); foto(2.9); return Math.round(t); },
};
window.PRONTO = 1;
