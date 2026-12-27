/* eslint-disable */
// @ts-nocheck
// Envelope em 3D: papel, forro, aba, selo e enfeites. É o mesmo objeto na escolha, na viagem,
// no bico/boca/costas do animal e na abertura — só muda o detalhe (cheio | mini).
// Ids e preços ficam em lib/envelopes.ts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const EW = 1.6, EH = 1.05, ED = 0.07;
const TAU = Math.PI * 2;

/* ---------- sorteio estável ---------- */
const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

/* ---------- pincéis das texturas ---------- */
const tela = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
function coracao(g, x, y, r, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.beginPath(); g.moveTo(0, r * 0.95);
  g.bezierCurveTo(-r * 0.3, r * 0.55, -r * 1.15, r * 0.1, -r, -r * 0.42); g.bezierCurveTo(-r * 0.86, -r * 0.98, -r * 0.2, -r * 0.98, 0, -r * 0.4);
  g.bezierCurveTo(r * 0.2, -r * 0.98, r * 0.86, -r * 0.98, r, -r * 0.42); g.bezierCurveTo(r * 1.15, r * 0.1, r * 0.3, r * 0.55, 0, r * 0.95); g.fill(); g.restore();
}
function estrela(g, x, y, r, n = 4, dentro = 0.32, rot = 0) {
  g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + (i / (n * 2)) * TAU - Math.PI / 2, q = i % 2 ? r * dentro : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill();
}
function folha(g, x, y, l, a) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -l * 0.28, l, 0); g.quadraticCurveTo(l * 0.5, l * 0.28, 0, 0); g.fill(); g.restore(); }
function ramo(g, x, y, l, a, cor, flor, r) {
  g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = cor; g.fillStyle = cor; g.lineWidth = Math.max(1.4, l * 0.012); g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -l * 0.16, l, 0); g.stroke();
  for (let i = 1; i < 9; i++) { const t = i / 9, yy = -l * 0.32 * t * (1 - t); folha(g, l * t, yy, l * (0.2 - t * 0.09), i % 2 ? 0.85 : -0.9); }
  if (flor) { g.fillStyle = flor; for (let k = 0; k < 3; k++) { const t = 0.35 + k * 0.28, yy = -l * 0.32 * t * (1 - t) + (k % 2 ? 1 : -1) * l * 0.1; for (let p = 0; p < 5; p++) { g.beginPath(); g.ellipse(l * t + Math.cos((p / 5) * TAU) * l * 0.035, yy + Math.sin((p / 5) * TAU) * l * 0.035, l * 0.034, l * 0.022, (p / 5) * TAU, 0, TAU); g.fill(); } } }
  g.restore();
}
function fibra(g, w, h, forca, seed) {
  const r = rng(seed); const n = (w * h) / 90;
  for (let i = 0; i < n; i++) { const claro = r() > 0.5; g.fillStyle = claro ? `rgba(255,255,255,${r() * 0.09 * forca})` : `rgba(70,45,25,${r() * 0.055 * forca})`; g.fillRect(r() * w, r() * h, 1 + r() * 2.4, 1); }
}

/* ---------- modelos de envelope ---------- */
// cor: papel | forro: função que pinta o avesso | aba: desenho do recorte | tinta: cor dos nomes
const ouro = '#d9b25c';
const MODELOS = {
  classico: { cor: '#f3e7d1', forroCor: '#e3c9a0', aba: 'curva', tinta: '#7a2e40', tinta2: 'rgba(90,62,50,.85)',
    forro(g, w, h) { g.strokeStyle = 'rgba(150,110,60,.28)'; g.lineWidth = 2; for (let i = -h; i < w; i += 22) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); } } },
  rosa: { cor: '#f6d3d6', forroCor: '#e58a9d', aba: 'redonda', tinta: '#8e2c48', tinta2: 'rgba(120,52,74,.85)',
    forro(g, w, h) { g.fillStyle = 'rgba(255,240,240,.75)'; let l = 0; for (let y = 24; y < h; y += 46, l++) for (let x = l % 2 ? 24 : 52; x < w; x += 56) coracao(g, x, y, 10); } },
  kraft: { cor: '#c79f6d', forroCor: '#f1e4cb', aba: 'reta', tinta: '#4a2b16', tinta2: 'rgba(74,43,22,.85)', enfeite: 'barbante',
    fora(g, w, h) { const r = rng(91); for (let i = 0; i < 900; i++) { g.strokeStyle = r() > 0.5 ? `rgba(90,55,25,${r() * 0.22})` : `rgba(250,225,185,${r() * 0.24})`; g.lineWidth = 0.8; const x = r() * w, y = r() * h, a = r() * TAU; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 6); g.stroke(); } },
    forro(g, w, h) { const r = rng(5); g.fillStyle = 'rgba(150,95,45,.5)'; for (let i = 0; i < 70; i++) coracao(g, r() * w, r() * h, 4 + r() * 4, r() - 0.5); } },
  aereo: { cor: '#f7f3ea', forroCor: '#2f5d95', aba: 'reta', tinta: '#23446f', tinta2: 'rgba(35,68,111,.8)', borda: 'aerea',
    forro(g, w, h) { g.strokeStyle = 'rgba(255,255,255,.32)'; g.lineWidth = 2; for (let y = 14; y < h; y += 20) { g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / 22 + y) * 4); g.stroke(); } } },
  jardim: { cor: '#f1efe0', forroCor: '#35573f', aba: 'curva', tinta: '#2f4a35', tinta2: 'rgba(47,74,53,.82)',
    fora(g, w, h) { for (const [x, y, l, a, f] of [[20, h - 30, 260, -0.75, '#d98a93'], [w - 20, h - 30, 260, -2.4, '#e2b45f'], [6, h * 0.5, 170, -1.1, null], [w - 6, h * 0.5, 170, -2.05, null], [170, h - 6, 190, -0.25, '#e2b45f'], [w - 170, h - 6, 190, -2.9, '#d98a93'], [30, 26, 230, 0.35, '#e2b45f'], [w - 30, 26, 230, 2.8, '#d98a93']]) ramo(g, x, y, l, a, f ? '#6d8f68' : '#8caa7c', f); },
    forro(g, w, h) { const r = rng(17); for (let i = 0; i < 40; i++) ramo(g, r() * w, r() * h, 90 + r() * 70, r() * TAU, ['#5d8a63', '#7ea872', '#4a7452'][i % 3], i % 4 ? null : '#f0c9a8'); } },
  noite: { cor: '#1d2748', forroCor: '#d9b25c', aba: 'curva', tinta: '#f3dfae', tinta2: 'rgba(243,223,174,.85)', filete: ouro,
    fora(g, w, h) { const r = rng(33); g.fillStyle = '#e8c878'; for (let i = 0; i < 95; i++) { const q = r(); estrela(g, r() * w, r() * h, q > 0.86 ? 11 : q > 0.6 ? 6 : 2.6, 4, 0.28); } },
    metal(g, w, h) { this.fora(g, w, h); },
    forro(g, w, h) { g.strokeStyle = 'rgba(80,50,10,.35)'; g.lineWidth = 2; for (let k = 1; k < 16; k++) { g.beginPath(); g.arc(w / 2, h, k * 46, Math.PI, TAU); g.stroke(); } } },
  cordel: { cor: '#e9d7ae', forroCor: '#b5452c', aba: 'reta', tinta: '#231a14', tinta2: 'rgba(35,26,20,.85)', etiqueta: '#f3e6c4',
    fora(g, w, h) { g.fillStyle = '#231a14'; const cacto = (x, y, s) => { const b = (cx, cy, bw, bh) => { g.beginPath(); g.roundRect(x + cx * s, y + cy * s, bw * s, bh * s, (bw * s) / 2); g.fill(); }; b(-9, -120, 18, 120); b(-40, -86, 13, 42); b(-40, -56, 36, 12); b(27, -104, 13, 46); b(6, -70, 34, 12); g.save(); g.strokeStyle = '#e9d7ae'; g.lineWidth = 2; for (const d of [-3, 3]) { g.beginPath(); g.moveTo(x + d * s, y - 112 * s); g.lineTo(x + d * s, y - 6 * s); g.stroke(); } g.restore(); };
      cacto(104, h - 34, 1.25); cacto(w - 104, h - 34, 1.25); cacto(196, h - 34, 0.72); cacto(w - 196, h - 34, 0.72);
      g.fillRect(0, h - 36, w, 9); for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, h - 22); g.lineTo(x + 8, h - 10); g.lineTo(x + 16, h - 22); g.fill(); }
      g.beginPath(); g.arc(w / 2, 104, 46, 0, TAU); g.fill(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; g.save(); g.translate(w / 2, 104); g.rotate(a); g.beginPath(); g.moveTo(54, -8); g.lineTo(i % 2 ? 78 : 94, 0); g.lineTo(54, 8); g.fill(); g.restore(); }
      for (const [x, y, d] of [[250, 120, 1], [330, 74, 1], [w - 250, 120, -1], [w - 330, 74, -1]]) { g.save(); g.translate(x, y); g.scale(d, 1); g.beginPath(); g.moveTo(-26, 0); g.quadraticCurveTo(-8, -20, 4, -2); g.quadraticCurveTo(18, -20, 32, -8); g.quadraticCurveTo(14, -4, 4, 12); g.quadraticCurveTo(-6, 0, -26, 0); g.fill(); g.restore(); } },
    forro(g, w, h) { g.fillStyle = '#f0dcb0'; for (let y = 20; y < h; y += 44) for (let x = 20; x < w; x += 44) estrela(g, x, y, 13, 8, 0.45); } },
  azulejo: { cor: '#f4f6f6', forroCor: '#2b5a9b', aba: 'redonda', tinta: '#1f4279', tinta2: 'rgba(31,66,121,.85)',
    fora(g, w, h) { ladrilho(g, w, h, 86, '#2f62a8', '#8db0d8'); g.fillStyle = 'rgba(244,246,246,.93)'; g.beginPath(); g.roundRect(w * 0.2, h * 0.72, w * 0.6, h * 0.25, 18); g.fill(); g.strokeStyle = '#2f62a8'; g.lineWidth = 3; g.stroke(); },
    forro(g, w, h) { ladrilho(g, w, h, 64, '#f2f5f8', '#86aad6'); } },
  renda: { cor: '#f7eeec', forroCor: '#d9a7b4', aba: 'bicos', tinta: '#8a5563', tinta2: 'rgba(138,85,99,.85)', rendaAba: true,
    fora(g, w, h) { rendado(g, w, h); },
    forro(g, w, h) { g.fillStyle = 'rgba(255,255,255,.5)'; for (let y = 18; y < h; y += 28) for (let x = (y / 28) % 2 < 1 ? 14 : 28; x < w; x += 28) { g.beginPath(); g.arc(x, y, 3.4, 0, TAU); g.fill(); } } },
  veludo: { cor: '#6a1730', forroCor: '#e9cf98', aba: 'curva', tinta: '#f4dca8', tinta2: 'rgba(244,220,168,.88)', filete: ouro, material: 'veludo',
    fora(g, w, h) { g.save(); g.globalAlpha = 0.2; g.strokeStyle = '#2f0614'; g.lineWidth = 5; for (let y = 0; y < h + 90; y += 90) for (let x = (y / 90) % 2 ? 45 : 0; x < w + 90; x += 90) { g.beginPath(); g.moveTo(x, y - 40); g.bezierCurveTo(x + 40, y - 12, x + 20, y + 22, x, y + 42); g.bezierCurveTo(x - 20, y + 22, x - 40, y - 12, x, y - 40); g.stroke(); } g.restore(); },
    forro(g, w, h) { g.fillStyle = 'rgba(110,30,45,.5)'; for (let y = 26; y < h; y += 52) for (let x = (y / 52) % 2 < 1 ? 26 : 52; x < w; x += 52) { estrela(g, x, y, 12, 4, 0.4); } } },
  perola: { cor: '#f1ecf5', forroCor: '#c9b8dd', aba: 'redonda', tinta: '#5a4675', tinta2: 'rgba(90,70,117,.85)', material: 'perola',
    forro(g, w, h) { const gr = g.createLinearGradient(0, 0, w, h); ['#f7d9e3', '#d8d5f5', '#cfeef0', '#f7ead2', '#ecd1ea'].forEach((c, i) => gr.addColorStop(i / 4, c)); g.fillStyle = gr; g.fillRect(0, 0, w, h); } },
};
function ladrilho(g, w, h, T, a, b) {
  for (let y = 0; y < h; y += T) for (let x = 0; x < w; x += T) { const cx = x + T / 2, cy = y + T / 2;
    g.strokeStyle = b; g.lineWidth = 1.5; g.strokeRect(x, y, T, T); g.fillStyle = b; g.beginPath(); g.arc(cx, cy, T * 0.36, 0, TAU); g.arc(cx, cy, T * 0.31, 0, TAU, true); g.fill();
    g.fillStyle = a; estrela(g, cx, cy, T * 0.29, 4, 0.34); g.fillStyle = b; estrela(g, cx, cy, T * 0.2, 4, 0.4, Math.PI / 4); g.fillStyle = a; g.beginPath(); g.arc(cx, cy, T * 0.055, 0, TAU); g.fill();
    for (const [dx, dy] of [[0, 0], [T, 0], [0, T], [T, T]]) { g.beginPath(); g.arc(x + dx, y + dy, T * 0.15, 0, TAU); g.fill(); } }
}
function rendado(g, w, h) {
  g.strokeStyle = 'rgba(255,255,255,.95)'; g.fillStyle = 'rgba(214,160,174,.36)';
  for (let y = 0; y < h + 70; y += 70) for (let x = (y / 70) % 2 ? 42 : 0; x < w + 84; x += 84) { for (let p = 0; p < 6; p++) { const a = (p / 6) * TAU; g.beginPath(); g.ellipse(x + Math.cos(a) * 17, y + Math.sin(a) * 17, 11, 5.5, a, 0, TAU); g.fill(); g.lineWidth = 1.6; g.stroke(); } g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); }
}
const escuro = (c) => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) < 130; };
export const modeloEnvelope = (id) => MODELOS[id] || MODELOS.classico;
/** Cores dos nomes na frente, para o papel escuro continuar legível. */
export const tintaEnvelope = (id) => { const m = modeloEnvelope(id); return { nome: m.tinta, menor: m.tinta2 }; };

/* ---------- recortes da aba (y de 0 a -0,64) ---------- */
function abaShape(tipo) {
  const s = new THREE.Shape(), a = EW / 2; s.moveTo(-a, 0); s.lineTo(a, 0);
  if (tipo === 'reta') { s.lineTo(0.09, -0.6); s.quadraticCurveTo(0, -0.67, -0.09, -0.6); s.lineTo(-a, 0); }
  else if (tipo === 'redonda') { s.bezierCurveTo(a * 0.96, -0.36, 0.42, -0.65, 0, -0.65); s.bezierCurveTo(-0.42, -0.65, -a * 0.96, -0.36, -a, 0); }
  else if (tipo === 'bicos') { const n = 7; const P = []; for (let i = 0; i <= n * 2; i++) { const t = i / (n * 2); const x = a * (1 - 2 * t), y = -0.62 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t))), 0.9); P.push([x, y]); }
    for (let i = 1; i < P.length; i++) { const [x0, y0] = P[i - 1], [x1, y1] = P[i]; const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); s.quadraticCurveTo(mx + (dy / l) * -0.06 * -1 * -1, my - Math.abs(dx / l) * 0.075, x1, y1); } }
  else { s.quadraticCurveTo(0.12, -0.5, 0, -0.64); s.quadraticCurveTo(-0.12, -0.5, -a, 0); }
  return s;
}

/* ---------- texturas (cache por modelo e tamanho) ---------- */
const cacheTex = new Map();
function texturas(id, px) {
  const key = id + px; if (cacheTex.has(key)) return cacheTex.get(key);
  const M = modeloEnvelope(id), K = 1024, h0 = 672, e = px / K;
  const faz = (fn, srgb = true) => { const [c, g] = tela(px, Math.round(h0 * e)); g.scale(e, e); fn(g, K, h0); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
  const lisa = M.material === 'veludo' ? 0.4 : M.material === 'perola' ? 0.25 : 1;
  const fora = faz((g, w, h) => { g.fillStyle = M.cor; g.fillRect(0, 0, w, h); if (M.fora) M.fora(g, w, h); fibra(g, w, h, lisa, 7);
    if (M.borda === 'aerea') { const b = 30, p = 66; g.save(); g.beginPath(); g.rect(0, 0, w, h); g.rect(b, b, w - 2 * b, h - 2 * b); g.clip('evenodd'); for (let x = -h; x < w + h; x += p) { g.fillStyle = (Math.round((x + h) / p) % 2) ? '#c8424a' : '#2f5d95'; g.beginPath(); g.moveTo(x, h); g.lineTo(x + p * 0.55, h); g.lineTo(x + p * 0.55 + h * 0.6, 0); g.lineTo(x + h * 0.6, 0); g.fill(); } g.restore(); } });
  const dentro = faz((g, w, h) => { g.fillStyle = M.forroCor; g.fillRect(0, 0, w, h); M.forro && M.forro(g, w, h); fibra(g, w, h, 0.7, 13); });
  const relevo = faz((g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 9000; i++) { const v = 100 + r() * 60 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(r() * w, r() * h, 1 + r() * 5, 1 + r() * 1.4); } }, false);
  const metal = M.metal ? faz((g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const f = g.fillStyle; M.metal(g, w, h); }, false) : null;
  const o = { fora, dentro, relevo, metal }; cacheTex.set(key, o); return o;
}

function plano(geo, dy = 0) { // UV pela posição: a estampa continua entre corpo, bolso e aba
  const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) + EW / 2) / EW; uv[i * 2 + 1] = (p.getY(i) + dy + EH / 2) / EH; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
}

/* ---------- selos ---------- */
// desenha o carimbo (branco = relevo). Tela 256, centro 128.
const CARIMBOS = {
  coracao: (g) => coracao(g, 128, 132, 58),
  infinito: (g) => { g.lineWidth = 17; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 80; i++) { const t = (i / 80) * TAU, d = 1 + Math.sin(t) ** 2; g.lineTo(128 + (74 * Math.cos(t)) / d, 128 + (92 * Math.sin(t) * Math.cos(t)) / d); } g.stroke(); },
  patinha: (g) => { g.beginPath(); g.moveTo(128, 118); g.bezierCurveTo(158, 118, 178, 152, 168, 174); g.bezierCurveTo(158, 190, 142, 178, 128, 178); g.bezierCurveTo(114, 178, 98, 190, 88, 174); g.bezierCurveTo(78, 152, 98, 118, 128, 118); g.fill(); for (const [x, y, a] of [[74, 118, -0.45], [104, 82, -0.14], [152, 82, 0.14], [182, 118, 0.45]]) { g.beginPath(); g.ellipse(x, y, 15, 21, a, 0, TAU); g.fill(); } },
  rosa: (g) => { g.strokeStyle = '#fff'; g.lineCap = 'round'; const cx = 128, cy = 112; g.lineWidth = 7; g.beginPath(); for (let t = 0; t < 11; t += 0.15) { const r = 4 + t * 2.6; g.lineTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r * 0.9); } g.stroke(); for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + 0.3; g.lineWidth = 8; g.beginPath(); g.arc(cx + Math.cos(a) * 25, cy + Math.sin(a) * 23, 27, a - 1.15, a + 1.15); g.stroke(); } g.lineWidth = 7; g.beginPath(); g.moveTo(128, 160); g.quadraticCurveTo(134, 180, 126, 200); g.stroke(); folha(g, 130, 184, 44, -0.45); folha(g, 128, 190, 42, Math.PI + 0.45); },
  lua: (g) => { g.beginPath(); g.arc(116, 130, 56, 0, TAU); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(142, 116, 48, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; estrela(g, 160, 104, 22, 5, 0.42); estrela(g, 182, 146, 12, 5, 0.42); estrela(g, 140, 146, 9, 5, 0.42); },
  pomba: (g) => { g.beginPath(); g.moveTo(52, 128); g.quadraticCurveTo(70, 112, 90, 116); g.quadraticCurveTo(88, 78, 130, 54); g.quadraticCurveTo(126, 88, 146, 106); g.quadraticCurveTo(168, 96, 182, 108); g.lineTo(200, 116); g.lineTo(182, 122); g.quadraticCurveTo(170, 160, 122, 160); g.quadraticCurveTo(92, 158, 82, 142); g.quadraticCurveTo(66, 142, 52, 128); g.fill(); coracao(g, 196, 142, 14); g.save(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 5; g.beginPath(); g.moveTo(100, 122); g.quadraticCurveTo(112, 96, 126, 82); g.moveTo(114, 124); g.quadraticCurveTo(124, 106, 136, 100); g.stroke(); g.restore(); },
  chave: (g) => { g.save(); g.translate(128, 128); g.rotate(-Math.PI / 4); g.lineWidth = 13; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(-18, 0); g.lineTo(72, 0); g.stroke(); g.fillRect(48, 0, 11, 26); g.fillRect(66, -2, 11, 32); coracaoOco(g); g.restore(); },
  inicial: (g, letra) => { g.textAlign = 'center'; g.font = '600 124px "Fraunces", "Cormorant Garamond", serif'; g.textBaseline = 'alphabetic'; const m = g.measureText(letra); const y = 128 + ((m.actualBoundingBoxAscent || 90) - (m.actualBoundingBoxDescent || 0)) / 2; g.fillText(letra, 128, y); },
};
function coracaoOco(g) { g.save(); g.translate(-44, 0); g.rotate(Math.PI / 2); coracao(g, 0, 0, 36); g.globalCompositeOperation = 'destination-out'; coracao(g, 0, -1, 17); g.restore(); }
const SELOS = {
  coracao: { cera: 0xb92f4e, rugos: 0.32 },
  infinito: { cera: 0xd9788e, rugos: 0.34 },
  patinha: { cera: 0xb5702f, rugos: 0.33 },
  rosa: { cera: 0x7a1229, rugos: 0.3 },
  lua: { cera: 0x24356e, rugos: 0.3, folha: 0xe8bd5a },
  pomba: { cera: 0xefe6da, rugos: 0.28, folha: 0xffffff, perola: true },
  chave: { cera: 0x8a6238, rugos: 0.42, metal: 0.8 },
  inicial: { cera: 0xd6a744, rugos: 0.26, metal: 0.88 },
};
function relevoDe(id, letra) {
  const N = 256; const [c, g] = tela(N, N); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; (CARIMBOS[id] || CARIMBOS.coracao)(g, letra);
  const cru = g.getImageData(0, 0, N, N).data; let a = new Float32Array(N * N); for (let i = 0; i < a.length; i++) a[i] = cru[i * 4 + 3] / 255;
  const nit = a.slice(); // borrar deixa a rampa do carimbo macia, como cera de verdade
  for (let k = 0; k < 2; k++) for (const s of [1, N]) { const b = new Float32Array(N * N), R = 3; for (let i = 0; i < a.length; i++) { let v = 0, n = 0; for (let d = -R; d <= R; d++) { const j = i + d * s; if (j >= 0 && j < a.length) { v += a[j]; n++; } } b[i] = v / n; } a = b; }
  const le = (A) => (x, y) => { const px = Math.min(N - 1.01, Math.max(0, (x * 0.5 + 0.5) * N)), py = Math.min(N - 1.01, Math.max(0, (0.5 - y * 0.5) * N)); const i = px | 0, j = py | 0, u = px - i, v = py - j; return (A[j * N + i] * (1 - u) + A[j * N + i + 1] * u) * (1 - v) + (A[(j + 1) * N + i] * (1 - u) + A[(j + 1) * N + i + 1] * u) * v; };
  return { alt: le(a), cor: le(nit) };
}
function ceraGeo(id, letra, mini) {
  const R = 0.215, an = mini ? 22 : 74, sg = mini ? 40 : 132, S = SELOS[id] || SELOS.coracao, rv = relevoDe(id, letra);
  const pos = [], cor = [], ix = []; const base = new THREE.Color(S.cera), fo = new THREE.Color(S.folha ?? S.cera).lerp(new THREE.Color(0xffffff), S.folha ? 0 : 0.1), c = new THREE.Color();
  for (let i = 0; i <= an; i++) { const q = i / an; for (let j = 0; j < sg; j++) { const a = (j / sg) * TAU;
    const borda = 1 + (Math.sin(a * 3 + 1) * 0.022 + Math.sin(a * 5 + 2.4) * 0.018 + Math.sin(a * 8 + 0.6) * 0.009) * q; const r = q * R * borda, x = Math.cos(a) * r, y = Math.sin(a) * r;
    // perfil: gota de cera com o carimbo afundado e o beiço em volta
    const beico = Math.exp(-(((q - 0.84) / 0.085) ** 2)) * 0.021, fim = q > 0.9 ? Math.sqrt(Math.max(0, 1 - ((q - 0.9) / 0.1) ** 2)) : 1;
    const m = q < 0.78 ? rv.alt(Math.cos(a) * q * 1.12, Math.sin(a) * q * 1.12) : 0; const anel = Math.exp(-(((q - 0.7) / 0.018) ** 2)) * 0.006;
    pos.push(x, y, (0.034 + beico + Math.sin(a * 4 + 1.3) * 0.003 * q) * fim + m * 0.017 + anel);
    const k = S.folha ? (q < 0.78 ? rv.cor(Math.cos(a) * q * 1.12, Math.sin(a) * q * 1.12) : 0) + (anel > 0.003 ? 1 : 0) : m * 0.7; c.copy(base).lerp(fo, Math.min(1, k)); if (!S.folha && !S.metal && q < 0.78) c.multiplyScalar(0.86 + 0.2 * m); cor.push(c.r, c.g, c.b); } }
  for (let i = 0; i < an; i++) for (let j = 0; j < sg; j++) { const a = i * sg + j, b = i * sg + ((j + 1) % sg), d = a + sg, e = b + sg; ix.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** Fita com espessura seguindo uma curva; `larg(t)` dá a largura e `giro(t)` a torção. */
function fita(pontos, larg, seg, giro = () => 0) {
  const cv = new THREE.CatmullRomCurve3(pontos.map((p) => new THREE.Vector3(...p))); const pos = [], ix = [], uv = []; const nz = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i <= seg; i++) { const t = i / seg, p = cv.getPoint(t), tg = cv.getTangent(t); const lado = new THREE.Vector3().crossVectors(nz, tg).normalize().applyAxisAngle(tg, giro(t)); const w = larg(t) / 2;
    for (let j = 0; j <= 4; j++) { const s = j / 2 - 1; pos.push(p.x + lado.x * w * s, p.y + lado.y * w * s, p.z + lado.z * w * s + (1 - s * s) * 0.006); uv.push(t, j / 4); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j; ix.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function laco(mini) {
  const g = new THREE.Group(), sg = mini ? 14 : 40; const mat = new THREE.MeshPhysicalMaterial({ color: 0xc92f55, roughness: 0.34, sheen: 1, sheenRoughness: 0.3, sheenColor: new THREE.Color(0xffb7c6), side: THREE.DoubleSide, transparent: true });
  for (const d of [-1, 1]) {
    const alca = fita([[0, 0, 0.045], [0.1 * d, 0.06, 0.1], [0.225 * d, 0.105, 0.105], [0.27 * d, 0.03, 0.075], [0.2 * d, -0.035, 0.045], [0.08 * d, -0.02, 0.035], [0, 0, 0.04]], (t) => 0.045 + 0.085 * Math.sin(Math.PI * t), sg, (t) => d * 0.9 * Math.sin(Math.PI * t)); g.add(new THREE.Mesh(alca, mat));
    const ponta = fita([[0, 0, 0.035], [0.075 * d, -0.055, 0.05], [0.16 * d, -0.1, 0.03], [0.235 * d, -0.155, 0.045]], (t) => 0.04 + 0.045 * t, sg >> 1, (t) => d * 0.5 * Math.sin(t * 4)); g.add(new THREE.Mesh(ponta, mat)); }
  const no = new THREE.Mesh(new THREE.SphereGeometry(0.042, mini ? 10 : 24, mini ? 8 : 16), mat); no.scale.set(0.85, 1.05, 0.8); no.position.z = 0.06; g.add(no); return { g, mats: [mat] };
}
/** Junta as peças de um grupo numa malha por material: o selo de flor tinha 45 peças, cada uma desenhada duas vezes. */
function juntaPecas(g) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), por = new Map(); g.traverse((o) => { if (o.isMesh) por.set(o.material, [...(por.get(o.material) || []), o]); });
  g.clear(); for (const [m, os] of por) { const gs = os.map((o) => { const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); return q.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); }); g.add(new THREE.Mesh(mergeGeometries(gs), m)); new Set(os.map((o) => o.geometry)).forEach((q) => q.dispose()); }
}
function florSeca(mini) {
  const g = new THREE.Group(); const m = (c, r = 0.85, ex = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, side: THREE.DoubleSide, transparent: true, ...ex });
  const cau = m(0x7c8a52), pet = m(0xfaf3e2, 0.7), mio = m(0xdba13a), fio = m(0xb98a55, 0.95), lav = m(0x9a86bd);
  const talo = (P, r = 0.006) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p))), mini ? 6 : 18, r, mini ? 4 : 7), cau);
  g.add(talo([[0.02, -0.24, 0.02], [0, -0.1, 0.035], [-0.02, 0.03, 0.04], [-0.02, 0.1, 0.05]])); g.add(talo([[-0.03, -0.23, 0.02], [0, -0.1, 0.03], [0.08, 0.05, 0.035], [0.12, 0.16, 0.035]], 0.0045)); g.add(talo([[0.05, -0.21, 0.02], [0, -0.1, 0.03], [-0.1, 0.03, 0.03], [-0.16, 0.12, 0.03]], 0.0045));
  const fs = new THREE.Shape(); fs.moveTo(0, 0); fs.bezierCurveTo(0.028, 0.03, 0.03, 0.09, 0, 0.115); fs.bezierCurveTo(-0.03, 0.09, -0.028, 0.03, 0, 0); const pg = new THREE.ShapeGeometry(fs, mini ? 3 : 8); { const p = pg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getY(i) / 0.115) * Math.PI) * 0.02 - p.getX(i) ** 2 * 6); pg.computeVertexNormals(); }
  const flor = new THREE.Group(); flor.position.set(-0.02, 0.1, 0.055); const n = 14; for (let i = 0; i < n; i++) { const p = new THREE.Mesh(pg, pet); p.rotation.set(0, 0, (i / n) * TAU); p.position.z = (i % 2) * 0.006; p.scale.setScalar(0.92 + ((i * 7) % 5) * 0.035); flor.add(p); } const mi = new THREE.Mesh(new THREE.SphereGeometry(0.036, mini ? 10 : 22, mini ? 6 : 14), mio); mi.scale.z = 0.55; mi.position.z = 0.016; flor.add(mi); g.add(flor);
  const bg = new THREE.SphereGeometry(0.0135, mini ? 6 : 10, mini ? 5 : 8); const q = rng(8); for (const [x, y, sx] of [[0.12, 0.16, 1], [-0.16, 0.12, -1]]) for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(bg, lav); const t = i / 12; b.position.set(x * (0.55 + 0.55 * t) + (q() - 0.5) * 0.026, y * (0.35 + 0.8 * t) + (q() - 0.5) * 0.02, 0.036 + q() * 0.014); b.scale.set(1, 1.35, 1); g.add(b); }
  for (const d of [-1, 1]) { const f = new THREE.Shape(); f.moveTo(0, 0); f.quadraticCurveTo(0.03, 0.04, 0, 0.1); f.quadraticCurveTo(-0.03, 0.04, 0, 0); const l = new THREE.Mesh(new THREE.ShapeGeometry(f, 6), cau); l.position.set(0.01 * d, -0.12, 0.034); l.rotation.set(0.2, 0, -d * 1.15); g.add(l); }
  for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0052, mini ? 5 : 8, mini ? 12 : 28), fio); t.rotation.set(Math.PI / 2 + 0.15, 0.1 * i, 0); t.position.set(0, -0.098 - i * 0.0105, 0.032); g.add(t); }
  juntaPecas(g); return { g, mats: [cau, pet, mio, fio, lav] };
}
/** Selo inteiro, apoiado em z = 0. `mats` são os materiais que somem quando ele salta. */
export function criarSelo(id, { letra = 'A', mini = false } = {}) {
  if (id === 'laco') return laco(mini); if (id === 'flor') return florSeca(mini);
  const S = SELOS[id] || SELOS.coracao; const ok = SELOS[id] ? id : 'coracao';
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: S.rugos, metalness: S.metal || 0, clearcoat: S.metal ? 0.15 : 0.55, clearcoatRoughness: 0.35, transparent: true, side: THREE.DoubleSide });
  if (S.perola) { mat.iridescence = 0.7; mat.iridescenceIOR = 1.35; }
  const m = new THREE.Mesh(ceraGeo(ok, letra, mini), mat); m.castShadow = true; const g = new THREE.Group(); g.add(m); return { g, mats: [mat] };
}
/** Primeira letra de um nome, já sem acento de fora do alfabeto. */
export const letraDe = (nome) => { const m = String(nome || '').trim().match(/[\p{L}\p{N}]/u); return m ? m[0].toUpperCase() : '♥'; };

/* ---------- envelope inteiro ---------- */
/**
 * grupo: x para a direita, y para cima, frente (aba e selo) em +z. Medidas EW × EH × ED.
 * detalhe 'mini' = o que o animal carrega: mesma arte, menos triângulos, sem a folha.
 */
export function criarEnvelope({ envelopeId = 'classico', sealId = 'coracao', letra = 'A', paintNames = null, mini = false } = {}) {
  const M = modeloEnvelope(envelopeId), T = texturas(MODELOS[envelopeId] ? envelopeId : 'classico', mini ? 512 : 1024); const lixo = [], env = new THREE.Group(); env.name = 'EnvelopeEscolhido';
  const guarda = (x) => { lixo.push(x); return x; };
  const papel = (map, tom = 0xffffff, ex = {}) => { const b = { color: tom, map, roughness: 0.82, bumpMap: mini ? null : T.relevo, bumpScale: 0.6, ...ex };
    if (M.material === 'veludo') return guarda(new THREE.MeshPhysicalMaterial({ ...b, roughness: 0.95, sheen: 1, sheenRoughness: 0.42, sheenColor: new THREE.Color(0xe0688a) }));
    if (M.material === 'perola') return guarda(new THREE.MeshPhysicalMaterial({ ...b, roughness: 0.3, metalness: 0.12, iridescence: 1, iridescenceIOR: 1.5, iridescenceThicknessRange: [180, 520], clearcoat: 0.4, clearcoatRoughness: 0.3 }));
    if (T.metal && map === T.fora) return guarda(new THREE.MeshStandardMaterial({ ...b, metalnessMap: T.metal, metalness: 0.7, roughness: 0.62 }));
    return guarda(new THREE.MeshStandardMaterial(b)); };
  const bev = mini ? 1 : 3;
  const corpoM = papel(T.fora), dobraM = papel(T.fora, 0xf4f0ea), abaM = papel(T.fora, 0xfdfbf8), forroM = guarda(new THREE.MeshStandardMaterial({ map: T.dentro, roughness: 0.8, side: THREE.DoubleSide }));
  const add = (o, g, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(guarda(g), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; o.add(q); return q; };
  // corpo
  { const w = EW, h = EH, r = 0.05, s = new THREE.Shape(); s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    const g = new THREE.ExtrudeGeometry(s, { depth: ED, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: bev, curveSegments: mini ? 3 : 10 }); g.translate(0, 0, -ED / 2); add(env, plano(g), corpoM); }
  const inner = add(env, new THREE.PlaneGeometry(EW - 0.06, EH - 0.06), forroM, 0, 0, ED / 2 + 0.013);
  // bolso da frente: três dobras coladas
  const pocket = new THREE.Group(); pocket.position.z = ED / 2 + 0.05; env.add(pocket);
  const dobra = (pts, mat, z) => { const s = new THREE.Shape(); s.moveTo(...pts[0]); for (const p of pts.slice(1)) p.length === 4 ? s.quadraticCurveTo(...p) : s.lineTo(...p); add(pocket, plano(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.004, bevelSegments: mini ? 1 : 2, curveSegments: mini ? 4 : 12 })), mat, 0, 0, z); };
  const a = EW / 2, b = EH / 2;
  dobra([[-a, -b], [-0.04, -0.035], [0.0, 0, -0.04, 0.035], [-a, b]], dobraM, 0); dobra([[a, -b], [a, b], [0.04, 0.035], [0, 0, 0.04, -0.035]], dobraM, 0.004); dobra([[-a, -b], [a, -b], [0.07, 0.03], [0, 0.08, -0.07, 0.03]], corpoM, 0.01);
  // aba com o forro por dentro
  const flapPivot = new THREE.Group(); flapPivot.position.set(0, EH / 2, ED / 2 + 0.075); env.add(flapPivot);
  const fs = abaShape(M.aba); add(flapPivot, plano(new THREE.ExtrudeGeometry(fs, { depth: 0.01, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.004, bevelSegments: mini ? 1 : 2, curveSegments: mini ? 8 : 36 }), EH / 2), abaM);
  if (!mini) { const g = plano(new THREE.ShapeGeometry(fs, 36), EH / 2); const f = add(flapPivot, g, forroM, 0, -0.012, -0.0065); f.scale.set(0.955, 0.95, 1); f.castShadow = false; }
  const contorno = (cor, r, metal, afasta = 0.965) => { const P = fs.getPoints(mini ? 8 : 40).filter((p) => p.y < -0.004).map((p) => new THREE.Vector3(p.x * afasta, p.y * afasta + 0.004, 0.0155)); const cv = new THREE.CatmullRomCurve3(P, false, 'catmullrom', 0.1); add(flapPivot, new THREE.TubeGeometry(cv, mini ? 24 : 150, r, mini ? 4 : 7), guarda(new THREE.MeshStandardMaterial({ color: cor, metalness: metal, roughness: 0.3 }))); };
  if (M.filete) contorno(M.filete, 0.0055, 0.85);
  if (M.rendaAba) { contorno(0xffffff, 0.006, 0, 0.985); const bg = guarda(new THREE.SphereGeometry(0.0125, mini ? 6 : 12, mini ? 4 : 8)), bm = guarda(new THREE.MeshPhysicalMaterial({ color: 0xfdf6ee, roughness: 0.22, iridescence: 0.5, clearcoat: 0.6 })); const P = fs.getSpacedPoints(74).filter((p) => p.y < -0.03); const im = new THREE.InstancedMesh(bg, bm, P.length); const m4 = new THREE.Matrix4(); P.forEach((p, i) => im.setMatrixAt(i, m4.makeTranslation(p.x * 0.9, p.y * 0.9 + 0.004, 0.017))); im.castShadow = false; flapPivot.add(im); }
  // selo (preso na ponta da aba)
  const seal = new THREE.Group(); seal.position.set(0, -0.6, 0.02); flapPivot.add(seal); const s3 = criarSelo(sealId, { letra, mini }); s3.g.traverse((o) => { if (o.geometry) guarda(o.geometry); if (o.isMesh) o.castShadow = true; }); s3.mats.forEach(guarda); seal.add(s3.g);
  const alvo = new THREE.Mesh(guarda(new THREE.SphereGeometry(0.32, 10, 8)), guarda(new THREE.MeshBasicMaterial({ visible: false }))); seal.add(alvo);
  // barbante em cruz: some junto com o selo
  const soltos = [...s3.mats]; let amarra = null;
  if (M.enfeite === 'barbante' || sealId === 'laco') { const cetim = sealId === 'laco'; amarra = new THREE.Group(); env.add(amarra); const y = EH / 2 - 0.6; const fr = ED / 2 + 0.098, tr = -ED / 2 - 0.018, ax = EW / 2 + 0.018, ay = EH / 2 + 0.018;
    if (cetim) { const m = guarda(new THREE.MeshPhysicalMaterial({ color: 0xc92f55, roughness: 0.36, sheen: 1, sheenRoughness: 0.3, sheenColor: new THREE.Color(0xffb7c6), transparent: true, side: THREE.DoubleSide })); soltos.push(m); for (const [w, h, px, py] of [[2 * ax, 0.075, 0, y], [0.075, 2 * ay, 0, 0]]) { add(amarra, new THREE.BoxGeometry(w, h, 0.004), m, px, py, fr); add(amarra, new THREE.BoxGeometry(w, h, 0.004), m, px, py, tr); if (w > h) for (const d of [-1, 1]) add(amarra, new THREE.BoxGeometry(0.004, h, fr - tr), m, d * ax, py, (fr + tr) / 2); else for (const d of [-1, 1]) add(amarra, new THREE.BoxGeometry(w, 0.004, fr - tr), m, px, d * ay, (fr + tr) / 2); } }
    else { const m = guarda(new THREE.MeshStandardMaterial({ color: 0xe6d3ac, roughness: 0.95, transparent: true })); soltos.push(m); const volta = (hor, d, r) => { const P = hor ? [[-ax, d, tr], [ax, d, tr], [ax, d, fr], [-ax, d, fr]] : [[d, -ay, tr], [d, ay, tr], [d, ay, fr], [d, -ay, fr]]; const cp = new THREE.CurvePath(); const V = P.map((p) => new THREE.Vector3(...p)); V.forEach((v, i) => cp.add(new THREE.LineCurve3(v, V[(i + 1) % 4]))); for (const c of cp.curves) add(amarra, new THREE.TubeGeometry(c, mini ? 1 : 60, r, mini ? 5 : 8), m); };
      volta(true, y + 0.012, 0.0085); volta(true, y - 0.012, 0.0085); volta(false, -0.012, 0.0085); volta(false, 0.012, 0.0085); }
    seal.position.z = 0.028; }
  // nomes na frente
  let namesTex = null;
  if (paintNames) { const [nc] = tela(1024, 280); const t = tintaEnvelope(envelopeId); const pinta = () => { paintNames(nc, t); namesTex && (namesTex.needsUpdate = true); }; pinta(); namesTex = guarda(new THREE.CanvasTexture(nc)); namesTex.colorSpace = THREE.SRGBColorSpace; namesTex.anisotropy = 4; const names = new THREE.Mesh(guarda(new THREE.PlaneGeometry(0.92, 0.25)), guarda(new THREE.MeshBasicMaterial({ map: namesTex, transparent: true, toneMapped: false, depthWrite: false }))); const cartao = M.etiqueta || amarra; const nz = ED / 2 + (amarra ? 0.118 : cartao ? 0.092 : 0.082); names.position.set(0, -0.418, nz + 0.0045); names.scale.setScalar(0.94); env.add(names); names.renderOrder = 2;
    if (cartao) { const w = 0.92, h = 0.225, q = 0.03, f = new THREE.Shape(); f.moveTo(-w / 2 + q, -h / 2); f.lineTo(w / 2 - q, -h / 2); f.lineTo(w / 2, -h / 2 + q); f.lineTo(w / 2, h / 2 - q); f.lineTo(w / 2 - q, h / 2); f.lineTo(-w / 2 + q, h / 2); f.lineTo(-w / 2, h / 2 - q); f.lineTo(-w / 2, -h / 2 + q); f.closePath(); add(env, new THREE.ExtrudeGeometry(f, { depth: 0.004, bevelEnabled: false }), guarda(new THREE.MeshStandardMaterial({ color: M.etiqueta || (escuro(M.cor) ? M.cor : '#fbf3e4'), roughness: 0.85 })), 0, -0.418, nz - 0.001); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(pinta); }
  const seloZ = seal.position.z;
  const api = {
    grupo: env, seal, flapPivot, pocket, inner, alvo, seloZ,
    /** 0 = fechada, 1 = aberta para trás da folha. */
    aba(e) { flapPivot.rotation.x = -Math.PI * 1.18 * e; const v = Math.min(1, Math.max(0, (e - 0.8) / 0.08)); flapPivot.position.z = (ED / 2 + 0.075) * (1 - v) + (ED / 2 + 0.004) * v; },
    /** Selo estufa (0..1) e depois salta e some (1..2); laços e barbante escorregam junto. */
    selo(k, escala = 1) { const inc = Math.min(1, k), sai = Math.max(0, k - 1); seal.visible = sai < 1; seal.position.set(0, -0.6 + sai * 0.5, seloZ + sai * 1.4); seal.rotation.z = sai * 3; seal.scale.setScalar(Math.max(0.01, escala * (1 + 0.45 * inc) * (1 - sai))); soltos.forEach((m) => (m.opacity = 1 - sai)); if (amarra) { amarra.visible = sai < 1; amarra.scale.setScalar(1 + sai * 0.35); amarra.position.y = -sai * 0.5; } },
    /** Selo carimbando de volta (0..1). */
    carimba(u) { seal.visible = true; seal.position.set(0, -0.6, seloZ); seal.rotation.z = 0; seal.scale.setScalar(Math.max(0.01, u)); soltos.forEach((m) => (m.opacity = Math.min(1, u * 1.4))); if (amarra) { amarra.visible = true; amarra.position.y = 0; amarra.scale.setScalar(1 + Math.max(0, 1 - u) * 0.12); } },
    dispose() { lixo.forEach((x) => { try { x.dispose(); } catch (e) {} }); if (env.parent) env.parent.remove(env); },
  };
  return api;
}

/* ---------- o envelope que o animal carrega ---------- */
/**
 * Troca o envelope do modelo pelo escolhido: mede o original (centro, lados, lado do selo) e
 * prende o novo no mesmo osso, na mesma posição. Devolve o grupo (ou null se o modelo não tem).
 */
export function vestirEnvelope(original, mini, { giro = 0, curva = 0, escala = 1, afasta = 0, desce = 0, lado = 0 } = {}) {
  if (!original) return null; const malhas = []; original.traverse((o) => { if (o.isMesh) malhas.push(o); }); if (!malhas.length) return null;
  const ref = malhas[0], P = [], selo = [], v = new THREE.Vector3(); original.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(ref.matrixWorld).invert();
  for (const m of malhas) { const mx = m.isSkinnedMesh ? m.bindMatrix : new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld); const p = m.geometry.attributes.position; const eSelo = /seal/i.test(m.material && m.material.name || ''); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mx); (eSelo ? selo : P).push(v.clone()); } }
  let osso = ref, base = new THREE.Matrix4();
  if (ref.isSkinnedMesh) { const soma = new Map(); for (const m of malhas) { const w = m.geometry.attributes.skinWeight, s = m.geometry.attributes.skinIndex; for (let i = 0; i < w.count; i++) for (let k = 0; k < 4; k++) soma.set(s.getComponent(i, k), (soma.get(s.getComponent(i, k)) || 0) + w.getComponent(i, k)); } const bi = [...soma].sort((x, y) => y[1] - x[1])[0][0]; osso = ref.skeleton.bones[bi]; base.copy(ref.skeleton.boneInverses[bi]); }
  // eixos principais por potência da covariância
  const c = P.reduce((q, p) => q.add(p), new THREE.Vector3()).multiplyScalar(1 / P.length); const C = [0, 0, 0, 0, 0, 0, 0, 0, 0]; for (const p of P) { const d = [p.x - c.x, p.y - c.y, p.z - c.z]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i * 3 + j] += d[i] * d[j]; }
  const pot = (evita) => { let q = new THREE.Vector3(0.61, 0.53, 0.59); for (let k = 0; k < 90; k++) { const t = [q.x, q.y, q.z]; q.set(C[0] * t[0] + C[1] * t[1] + C[2] * t[2], C[3] * t[0] + C[4] * t[1] + C[5] * t[2], C[6] * t[0] + C[7] * t[1] + C[8] * t[2]); if (evita) q.addScaledVector(evita, -q.dot(evita)); q.normalize(); } return q; };
  const X = pot(null), Y = pot(X); const Z = new THREE.Vector3().crossVectors(X, Y);
  const lim = (e) => { let a = 1e9, b = -1e9; for (const p of P) { const d = p.dot(e); a = Math.min(a, d); b = Math.max(b, d); } return [a, b]; };
  if (selo.length) { const s = selo.reduce((q, p) => q.add(p), new THREE.Vector3()).multiplyScalar(1 / selo.length).sub(c); if (s.dot(Z) < 0) { Z.negate(); X.negate(); } }
  const lx = lim(X), ly = lim(Y), lz = lim(Z); const centro = new THREE.Vector3().addScaledVector(X, (lx[0] + lx[1]) / 2).addScaledVector(Y, (ly[0] + ly[1]) / 2).addScaledVector(Z, (lz[0] + lz[1]) / 2);
  const k = ((lx[1] - lx[0]) / EW) * escala; centro.addScaledVector(Z, afasta * k).addScaledVector(X, lado * k); centro.y -= desce * (ly[1] - ly[0]);
  const quadro = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(centro); if (giro) quadro.multiply(new THREE.Matrix4().makeRotationZ(giro)); quadro.scale(new THREE.Vector3(k, k, k));
  const g = new THREE.Group(); g.name = 'EnvelopeCarregado'; g.matrixAutoUpdate = false; g.matrix.copy(base).multiply(quadro); g.add(mini.grupo); osso.add(g);
  malhas.forEach((m) => (m.visible = false)); g.userData.eixos = { X: X.toArray(), Y: Y.toArray(), Z: Z.toArray(), k }; return g;
}
