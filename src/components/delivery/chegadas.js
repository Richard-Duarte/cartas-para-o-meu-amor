/* eslint-disable */
// @ts-nocheck
// Uma chegada para cada mensageiro. Cada função recebe o palco (`p`) e agenda o que é só dela: a câmera de
// entrada, o rastro e o gesto final. Tudo anda no relógio do palco, então pausa e aba oculta não atrapalham.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, sai = (k) => 1 - (1 - k) ** 3, vai = (k) => k * k * (3 - 2 * k), R = (a, b) => a + Math.random() * (b - a);
const mola = (k) => k >= 1 ? 1 : 1 - Math.exp(-6 * k) * Math.cos(9 * k);
// Flor numa peça só (pétalas e miolo juntos, cor por vértice): são dezenas em cena de uma vez.
const geoTalo = () => new THREE.CylinderGeometry(0.004, 0.005, 0.13, 5);
function geoFlor(cor) {
  const tinge = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); return g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }, ps = [];
  for (let i = 0; i < 6; i++) ps.push(tinge(new THREE.SphereGeometry(0.021, 8, 6).scale(0.8, 0.28, 1.25).rotateY(i * PI / 3).translate(Math.sin(i * PI / 3) * 0.025, 0, Math.cos(i * PI / 3) * 0.025), cor));
  ps.push(tinge(new THREE.SphereGeometry(0.014, 8, 6).translate(0, 0.006, 0), 0xe8b04c)); return mergeGeometries(ps);
}
const pintado = {};
function tex(nome, f) { if (pintado[nome]) return pintado[nome]; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); f(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (pintado[nome] = t); }
const luz = () => tex('luz', (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const pata = () => tex('pata', (g) => { g.shadowColor = '#ffb14a'; g.shadowBlur = 14; g.fillStyle = '#ffe9b8'; for (let v = 0; v < 2; v++) { g.beginPath(); g.moveTo(64, 104); g.bezierCurveTo(28, 108, 32, 78, 46, 68); g.bezierCurveTo(56, 58, 72, 58, 82, 68); g.bezierCurveTo(96, 78, 100, 108, 64, 104); g.fill(); for (const [x, y, a] of [[29, 58, -0.4], [50, 36, -0.12], [78, 36, 0.12], [99, 58, 0.4]]) { g.beginPath(); g.ellipse(x, y, 10, 14, a, 0, 7); g.fill(); } } });
const pena = () => tex('pena', (g) => { g.translate(64, 64); g.rotate(0.5); g.fillStyle = '#f7f1ec'; g.beginPath(); g.moveTo(0, -58); g.bezierCurveTo(26, -30, 22, 26, 0, 46); g.bezierCurveTo(-22, 26, -26, -30, 0, -58); g.fill(); g.strokeStyle = '#c9b9b0'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -48); g.lineTo(0, 62); g.stroke(); g.lineWidth = 1; for (let i = -40; i < 40; i += 7) { g.beginPath(); g.moveTo(0, i + 8); g.lineTo(17, i - 4); g.moveTo(0, i + 8); g.lineTo(-17, i - 4); g.stroke(); } });
const petala = () => tex('petala', (g) => { const r = g.createLinearGradient(0, 10, 0, 118); r.addColorStop(0, '#fbd3dc'); r.addColorStop(1, '#ea8ba4'); g.fillStyle = r; g.beginPath(); g.moveTo(64, 116); g.bezierCurveTo(14, 84, 22, 20, 56, 14); g.quadraticCurveTo(64, 26, 72, 14); g.bezierCurveTo(106, 20, 114, 84, 64, 116); g.fill(); });

export function criarChegada(p) {
  const { cena, D, at, segue, raiz, camera, orbita, C0, T0, H } = p; let t0 = p.agora(); const passou = () => p.agora() - t0;
  // ---- peças comuns
  /** Câmera de entrada: do ponto `de` até o enquadramento normal. Se a pessoa arrastar, a câmera é dela. */
  function entra(de, alvo, seg, curva = vai) {
    let dela = false; const solta = () => { dela = true; orbita.enabled = true; }; p.palco.addEventListener('pointerdown', solta, { once: true });
    const a = V(...de), b = V(...alvo); orbita.enabled = false; camera.position.copy(a); orbita.target.copy(b); camera.lookAt(b);
    segue(() => { if (dela) return false; const k = Math.min(1, passou() / seg), c = curva(k); camera.position.lerpVectors(a, C0, c); orbita.target.lerpVectors(b, T0, c); camera.lookAt(orbita.target); if (k >= 1) { orbita.enabled = true; p.palco.removeEventListener('pointerdown', solta); return false; } });
  }
  function voador(mapa, { pos, vida = 2, tam = 0.06, move, luzinha = false, op = 1, cor = 0xffffff }) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mapa, color: cor, transparent: true, opacity: 0, depthWrite: false, blending: luzinha ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false })); s.position.copy(pos); s.scale.setScalar(tam); cena.add(s); let i = 0;
    segue((dt) => { i += dt; const k = i / vida; if (k >= 1) { cena.remove(s); s.material.dispose(); return false; } s.material.opacity = op * Math.min(1, k * 7) * Math.min(1, (1 - k) * 3); move && move(s, i, dt, k); }); return s;
  }
  function decalque(mapa, pos, tam, giro, vida, cor = 0xffffff, op = 1, soma = true) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: mapa, color: cor, transparent: true, opacity: 0, depthWrite: false, blending: soma ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false })); m.rotation.set(-PI / 2, 0, giro); m.position.copy(pos); m.renderOrder = 3; cena.add(m); let i = 0;
    segue((dt) => { i += dt; const k = i / vida; if (k >= 1) { cena.remove(m); m.geometry.dispose(); m.material.dispose(); return false; } m.scale.setScalar(tam * (0.6 + 0.4 * mola(Math.min(1, i * 2.5)))); m.material.opacity = op * Math.min(1, i * 6) * Math.min(1, (1 - k) * 2.2); });
  }
  const poeira = (pos, n, f = 1) => { for (let i = 0; i < n; i++) { const a = R(0, 2 * PI), v = V(Math.cos(a) * R(0.15, 0.5) * f, R(0.05, 0.28) * f, Math.sin(a) * R(0.15, 0.5) * f); voador(p.PT.dust, { pos: pos.clone().add(V(R(-0.08, 0.08), 0.03, R(-0.08, 0.08))), vida: R(0.8, 1.6), tam: R(0.09, 0.16), op: 0.6, cor: 0xe0c49c, move: (s, t, dt) => { v.multiplyScalar(1 - 1.8 * dt); s.position.addScaledVector(v, dt); s.scale.setScalar(s.scale.x + dt * 0.16); } }); } };
  /** Treme a câmera por cima do que ela já faz. */
  const treme = (f, seg) => { let i = 0; const u = V(); segue((dt) => { camera.position.sub(u); i += dt; if (i > seg) return false; const k = f * 0.7 * Math.min(1, i / 0.06) * (1 - i / seg) ** 2; u.set(Math.sin(i * 31) * k, Math.sin(i * 43) * k, Math.sin(i * 27) * k * 0.4); camera.position.add(u); }); };
  /** Chama `f` a cada `cm` andados até `fim` segundos. */
  const rastro = (passo, fim, f) => { let ult = null, n = 0; segue(() => { if (passou() > fim) return false; const q = raiz(); if (!ult) ult = q.clone(); if (Math.hypot(q.x - ult.x, q.z - ult.z) >= passo) { f(q, Math.atan2(q.x - ult.x, q.z - ult.z), n++); ult.copy(q); } }); };
  const flor = (x, z, y, s, cor, espera) => at(espera, () => {
    const g = new THREE.Group(), h = new THREE.Mesh(geoTalo(), new THREE.MeshStandardMaterial({ color: 0x7c9a55, roughness: 0.8 })); h.position.y = 0.065; g.add(h);
    const c = new THREE.Mesh(geoFlor(cor), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 })); c.position.y = 0.13; c.rotation.x = 0.35; g.add(c);
    g.position.set(x, y, z); g.rotation.y = R(-0.6, 1.2); g.traverse((o) => (o.castShadow = true)); g.scale.setScalar(0.001); cena.add(g); let i = 0; const f = R(0, 6);
    segue((dt) => { i += dt; g.scale.setScalar(Math.max(0.001, s * mola(Math.min(1, i / 1.1)))); c.rotation.z = Math.sin(i * 1.4 + f) * 0.1; });
  });
  const brilho = (pos, n = 1, cor = 0xffd98a) => { for (let i = 0; i < n; i++) { const vx = R(-0.05, 0.05), vy = R(0.05, 0.2); voador(luz(), { pos: pos.clone().add(V(R(-0.12, 0.12), R(0, 0.06), R(-0.12, 0.12))), vida: R(1.2, 2.6), tam: R(0.03, 0.075), luzinha: true, cor, move: (s, t, dt) => { s.position.x += (vx + Math.sin(t * 3 + i) * 0.04) * dt; s.position.y += vy * dt; } }); } };

  // ---- uma por mensageiro
  const chegadas = {
    // a câmera desce do céu com ele e as penas caem devagar, de um lado para o outro
    pombo() {
      entra([0.35, 2.5, 3.5], [0, 0.95, -0.2], D * 0.92, sai);
      for (let i = 0; i < 22; i++) at(R(0, D * 0.75), () => { const b = raiz(), x = R(-0.75, 0.75), z = R(-0.35, 0.85), f = R(0, 6), a = R(0.05, 0.13), base = b.x + x; voador(pena(), { pos: V(base, b.y + R(0.55, 1.35), z), vida: R(3.6, 5.5), tam: R(0.06, 0.12), move: (s, t, dt) => { s.position.y -= 0.2 * dt * (1 + 0.5 * Math.cos(t * 4.4 + f)); s.position.x = base + Math.sin(t * 2.2 + f) * a; s.material.rotation = Math.cos(t * 2.2 + f) * 0.8; } }); });
      at(D * 0.36, () => { for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI; voador(pena(), { pos: V(Math.cos(a) * 0.1, 0.12, Math.sin(a) * 0.1), vida: 1.9, tam: 0.06, move: (s, t, dt) => { s.position.x += Math.cos(a) * 0.5 * Math.exp(-t * 2) * dt; s.position.z += Math.sin(a) * 0.5 * Math.exp(-t * 2) * dt; s.position.y += (0.22 - t * 0.28) * dt; s.material.rotation = a + t; } }); } });
    },
    // escreve um coração de fumaça no céu, atrás dele
    aviao() {
      entra([2.3, 0.05, 0.9], [0.2, 0.22, -0.4], D * 0.24); const N = 120, T1 = D * 0.1, T2 = D * 0.8;
      // o tamanho sai do quadro (deitado no computador, em pé no celular): sobra margem em volta e o avião aparece o caminho todo
      const olha = p.T0.clone().sub(C0), longe = olha.length() + 1.9, d = V(olha.x, 0, olha.z).normalize(), lado = V(-d.z, 0, d.x), meioH = Math.tan((p.camera.fov * PI) / 360) * longe, EX = Math.min((meioH * 0.74) / (14.6 * 0.05), (meioH * p.camera.aspect * 0.72) / (16 * 0.052)), c = C0.clone().addScaledVector(olha.normalize(), longe).add(V(0, 2.4 * 0.05 * EX, 0));
      const ponto = (k) => { const a = k * 2 * PI, x = 16 * Math.sin(a) ** 3, y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); return c.clone().addScaledVector(lado, x * 0.052 * EX).add(V(0, y * 0.05 * EX, 0)); };
      for (let i = 0; i < N; i++) at(T1 + (i / N) * (T2 - T1), () => { const q = ponto(i / N), s0 = R(0.24, 0.36) * Math.min(1, EX / 1.3), vx = R(-0.012, 0.012), vy = R(-0.006, 0.02); voador(p.PT.soft, { pos: q, vida: 7.5 - i / N * 2, tam: 0.05, op: 0.8, cor: i % 5 ? 0xf08aa6 : 0xffd0da, move: (s, t, dt) => { s.scale.setScalar(s0 * (0.35 + 0.65 * sai(Math.min(1, t))) + t * 0.012); s.position.x += vx * dt; s.position.y += vy * dt; } }); });
      // é ele quem desenha: segue o traço de lado, com a fumaça saindo da cauda, e depois vem para perto
      const r = p.grupo, p0 = r.position.clone(), g0 = r.rotation.y, q0 = V(), alvo = V(); let gira = 0;
      segue(() => { const s = passou(), k = Math.min(1, Math.max(0, (s - T1) / (T2 - T1))); if (s > D * 1.02) { r.position.copy(p0); r.rotation.set(0, g0, 0); r.scale.setScalar(1); return false; }
        r.rotation.set(0, g0, 0); r.position.copy(p0); r.updateMatrixWorld(true); q0.copy(raiz()); const volta = vai(Math.min(1, Math.max(0, (s - T2) / (D * 0.98 - T2)))), w = 1 - volta, a = ponto(Math.min(1, k + 0.004)), b = ponto(Math.max(0, k - 0.004)), dx = a.clone().sub(b); alvo.copy(ponto(k)).sub(q0); alvo.y -= 0.3; r.position.copy(p0).addScaledVector(alvo, w);
        const quer = Math.atan2(dx.x, dx.z); gira += Math.atan2(Math.sin(quer - gira), Math.cos(quer - gira)) * 0.18; r.rotation.set(0, g0 + Math.atan2(Math.sin(gira - g0), Math.cos(gira - g0)) * w, 0); });
      let ac = 0; segue((dt) => { if (passou() > D * 0.8) return false; ac += dt; while (ac > 0.03) { ac -= 0.03; const q = raiz(); voador(p.PT.soft, { pos: q.add(V(R(-0.02, 0.02), 0.12, -0.2)), vida: 1.6, tam: 0.07, op: 0.7, move: (s, t, dt) => { s.position.z -= 0.35 * dt; s.scale.setScalar(0.07 + t * 0.13); } }); } });
    },
    // uma espiral de pétalas sobe em volta dela e se abre como um buquê
    cegonha() {
      entra([0.5, -0.45, 2.5], [0.05, 0.62, -0.1], D * 0.95);
      for (let i = 0; i < 64; i++) at(i / 64 * D * 0.8, () => { const f = i * 0.62, tam = R(0.05, 0.1); voador(petala(), { pos: V(0, 0, 0), vida: 3.6, tam, move: (s, t, dt, k) => { const q = raiz(), a = f + t * 2.3, r = 0.24 + k * 0.42 + Math.max(0, k - 0.6) * 1.3; s.position.set(q.x + Math.cos(a) * r, q.y - 0.25 + k * 1.35 - Math.max(0, k - 0.68) ** 2 * 5, q.z + Math.sin(a) * r); s.material.rotation = a * 1.4; } }); });
    },
    // pousa rente à água e deixa um rastro dourado aberto em V
    cisne() {
      entra([-0.55, 0.2, 2.35], [0, 0.2, -0.3], D * 1.05);
      let ac = 0; segue((dt) => { const t = passou(); if (t > D * 0.95) return false; ac += dt; const q = raiz(); while (ac > 0.028) { ac -= 0.028; for (const l of [-1, 1]) { const vx = l * R(0.14, 0.3); voador(luz(), { pos: V(q.x + l * R(0.05, 0.14), 0.012, q.z - R(0.02, 0.3)), vida: R(2.2, 3.6), tam: R(0.03, 0.07), luzinha: true, op: 0.32, cor: 0xffb53c, move: (s, i, dt) => { s.position.x += vx * Math.exp(-i * 0.7) * dt; s.position.z -= 0.24 * Math.exp(-i * 0.6) * dt; s.position.y = 0.012 + Math.sin(i * 5 + vx * 90) * 0.006; } }); } if (Math.random() < 0.25) brilho(V(q.x, 0.1, q.z), 1); } });
      for (let i = 0; i < 9; i++) at(D * (0.22 + i * 0.075), () => { const q = raiz(); p.onda(q.x, q.z, 0.004, 0.12, 2.6); if (i < 4) decalque(luz(), V(q.x, 0.008, q.z), 0.9 + i * 0.2, 0, 2.6, 0xe08a2a, 0.2); });
      at(D * 0.3, () => { for (let i = 0; i < 26; i++) { const a = R(0, 2 * PI), v = V(Math.cos(a) * 0.55, R(0.5, 1.15), Math.sin(a) * 0.55); voador(p.PT.splash, { pos: V(0, 0.03, -0.1), vida: 0.95, tam: R(0.03, 0.06), move: (s, t, dt) => { v.y -= 2.6 * dt; s.position.addScaledVector(v, dt); } }); } });
    },
    // vem a galope, a poeira sobe, ele empina e o chão responde
    cavalo() {
      entra([0.42, 0.26, 2.2], [0, 0.36, -0.7], D * 0.62); rastro(0.07, D * 0.42, (q) => { poeira(V(q.x, 0, q.z - 0.1), 3); }); for (let i = 0; i < 6; i++) at(0.12 + i * 0.24, () => treme(0.008, 0.2));
      at(D * 0.79, () => { const q = raiz(); treme(0.042, 0.6); poeira(V(q.x, 0, q.z + 0.16), 24, 1.7); p.som && p.som('passo'); for (let i = 0; i < 14; i++) { const a = R(-0.4, PI + 0.4), v = V(Math.cos(a) * R(0.3, 0.8), R(0.5, 1.1), Math.sin(a) * R(0.3, 0.7)); voador(p.PT.soft, { pos: V(q.x, 0.03, q.z + 0.15), vida: 0.9, tam: R(0.012, 0.028), cor: 0x9a7a55, move: (s, t, dt) => { v.y -= 3 * dt; s.position.addScaledVector(v, dt); if (s.position.y < 0.01) s.position.y = 0.01; } }); } });
    },
    // freia tarde demais: escorrega, levanta palha e balança para trás
    jegue() {
      entra([-1.25, 0.42, 1.9], [0, 0.3, -0.45], D * 0.6); rastro(0.08, D * 0.25, (q) => poeira(V(q.x, 0, q.z - 0.1), 1));
      const T = D * 0.27, r = p.grupo, z0 = r.position.z; let ac = 0; at(T, () => { const i0 = p.agora(); treme(0.012, 0.5); segue((dt) => { const k = Math.min(1, (p.agora() - i0) / 1.15); r.position.z = z0 + 0.2 * Math.sin(k * PI) * (1 - k * 0.35); r.rotation.x = -0.17 * Math.sin(Math.min(1, k * 1.25) * PI) + 0.05 * Math.sin(k * PI * 4) * (1 - k); ac += dt; if (k < 0.45) while (ac > 0.03) { ac -= 0.03; const q = raiz(); poeira(V(q.x, 0, q.z + 0.14), 2, 1.4); } if (k >= 1) { r.position.z = z0; r.rotation.x = 0; return false; } }); });
      at(T + 0.15, () => { const g = new THREE.CylinderGeometry(0.003, 0.003, 0.09, 5); for (let i = 0; i < 34; i++) { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: [0xe5c76f, 0xd6b45c, 0xf0dc98][i % 3], roughness: 0.9 })), q = raiz(), a = R(-0.5, PI + 0.5), v = V(Math.cos(a) * R(0.2, 0.75), R(0.7, 1.7), Math.sin(a) * R(0.1, 0.6)), w = V(R(-8, 8), R(-8, 8), R(-8, 8)); m.position.set(q.x, 0.05, q.z + 0.1); m.castShadow = true; cena.add(m); let vivo = true; segue((dt) => { if (!vivo) return false; v.y -= 2.3 * dt; v.x *= 1 - 0.5 * dt; m.position.addScaledVector(v, dt); m.rotation.x += w.x * dt; m.rotation.y += w.y * dt; m.rotation.z += w.z * dt; if (m.position.y < 0.008) { m.position.y = 0.008; m.rotation.set(PI / 2, 0, R(0, 6)); vivo = false; } }); } });
    },
    // por onde ela passa nascem flores; quando para, um canteiro inteiro se abre em volta
    tartaruga() {
      entra([0.12, 0.13, 1.35], [0, 0.13, -0.2], D * 0.95); const cores = [0xf08aa3, 0xfbe3e6, 0xf3c15e, 0xc6a5dc, 0xffffff], y = -0.035;
      rastro(0.05, D * 0.7, (q, _, n) => { for (const l of [-1, 1]) flor(q.x + l * R(0.27, 0.42), q.z - R(0.02, 0.18), y, R(0.7, 1.1), cores[(n * 2 + (l > 0 ? 1 : 0)) % 5], 0); });
      for (let i = 0; i < 26; i++) { const a = i / 26 * 2 * PI, r = R(0.46, 0.78), x = Math.cos(a) * r, z = Math.sin(a) * r; if ((x - 1.15) ** 2 + (z + 0.55) ** 2 < 1.45) continue; flor(x, z, y, R(0.75, 1.25), cores[i % 5], D * 0.6 + i * 0.045); }
      at(D * 0.62, () => { for (let i = 0; i < 14; i++) at(i * 0.09, () => brilho(V(R(-0.5, 0.5), 0.08, R(-0.3, 0.5)), 1)); });
    },
    // cada passo acende uma patinha no chão; o salto deixa uma chuva de luz
    gato() {
      entra([0.62, 0.24, 1.75], [-0.22, 0.32, -0.45], D * 0.72); rastro(0.085, D * 0.95, (q, a, n) => { if (q.y > 0.3) { brilho(q, 3, 0xffc6d2); return; } const l = n % 2 ? 1 : -1, x = q.x + Math.cos(a) * l * 0.05, z = q.z - Math.sin(a) * l * 0.05; decalque(pata(), V(x, 0.05, z), 0.17, a + PI, 7, 0xffb347, 1, false); brilho(V(x, 0.03, z), 1); });
      at(D * 0.63, () => { decalque(luz(), V(0, 0.03, 0), 1.25, 0, 1.8, 0xffc7a0, 0.55); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; decalque(pata(), V(Math.sin(a) * 0.42, 0.035, Math.cos(a) * 0.42), 0.16, a + PI, 5 + i * 0.2, 0xf0a030, 1, false); } });
    },
    // entra correndo, derrapa na curva e, de tão feliz, persegue o próprio rabo
    spitz() {
      entra([0.95, 0.22, 1.7], [0.15, 0.3, -0.7], D * 0.42); rastro(0.09, D * 0.4, (q) => poeira(V(q.x, 0, q.z), 2, 0.8)); at(D * 0.24, () => { const q = raiz(); poeira(V(q.x, 0, q.z + 0.1), 16, 1.4); treme(0.01, 0.35); });
    },
  };
  const nome = { pigeon: 'pombo', plane: 'aviao', stork: 'cegonha', swan: 'cisne', horse: 'cavalo', donkey: 'jegue', turtle: 'tartaruga', cat: 'gato', dog: 'spitz' }[p.id];
  chegadas[nome] && chegadas[nome]();
  return {
    /** Gesto depois da animação de chegada. Devolve true se cuidou do fim e vai chamar `pronto`. */
    depois(pronto) {
      if (p.id !== 'dog') return false; const g = p.grupo, corre = p.corre(); if (!corre) return false; const i0 = p.agora(), T = 1.9; let ac = 0; corre.fade(1);
      segue((dt) => { const k = Math.min(1, (p.agora() - i0) / T), a = vai(k) * 2 * PI * 3; g.rotation.y = -a; const r = 0.1 * Math.sin(k * PI); g.position.x = Math.sin(a) * r; g.position.z = Math.cos(a) * r - r; ac += dt; while (ac > 0.06) { ac -= 0.06; if (k > 0.1 && k < 0.85) poeira(V(Math.sin(a) * 0.16, 0, Math.cos(a) * 0.16), 1, 0.7); } if (k >= 1) { g.rotation.y = 0; g.position.x = g.position.z = 0; poeira(V(), 8, 0.8); pronto(); return false; } }); return true;
    },
  };
}
