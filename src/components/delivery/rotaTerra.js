/* eslint-disable */
// @ts-nocheck
// Caminho de quem anda: contorna baías e enseadas usando o mesmo relevo aberto do mapa (Terrain Tiles).
// Procura o menor caminho numa grade; pisar no mar custa caro, mas não é proibido (ilhas têm travessia).
const PI = Math.PI, merc = (lat, lng) => { const s = Math.sin(Math.min(85, Math.max(-85, lat)) * PI / 180); return [lng / 360 + 0.5, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * PI)]; };
const volta = ([x, y]) => [(Math.atan(Math.sinh(PI * (1 - 2 * y))) * 180) / PI, (x - 0.5) * 360];

/** Menor caminho (A*) de `a` a `b` numa grade n×n. `mar[i]` = 1 no mar, 0 em terra. */
export function menorCaminho(mar, n, a, b) {
  const ini = a[1] * n + a[0], fim = b[1] * n + b[0], g = new Float64Array(n * n).fill(Infinity), de = new Int32Array(n * n).fill(-1), feito = new Uint8Array(n * n), heap = [];
  const sobe = (q) => { heap.push(q); let i = heap.length - 1; while (i && heap[(i - 1) >> 1][0] > heap[i][0]) { const p = (i - 1) >> 1; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const tira = () => { const t = heap[0], u = heap.pop(); if (heap.length) { heap[0] = u; let i = 0; for (;;) { let m = i; for (const f of [2 * i + 1, 2 * i + 2]) if (f < heap.length && heap[f][0] < heap[m][0]) m = f; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
  const perto = (i) => { const x = i % n, y = (i / n) | 0; let s = 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const X = x + u, Y = y + v; if (X >= 0 && Y >= 0 && X < n && Y < n) s += mar[Y * n + X]; } return s / 25; };
  g[ini] = 0; sobe([0, ini]);
  while (heap.length) { const [, i] = tira(); if (feito[i]) continue; feito[i] = 1; if (i === fim) break; const x = i % n, y = (i / n) | 0;
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { if (!u && !v) continue; const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const j = Y * n + X; if (feito[j]) continue; const c = g[i] + Math.hypot(u, v) * (mar[j] ? 60 : 1 + perto(j) * 5); if (c < g[j]) { g[j] = c; de[j] = i; sobe([c + Math.hypot(X - b[0], Y - b[1]), j]); } } }
  const l = []; for (let i = fim; i >= 0; i = de[i]) l.push([i % n, (i / n) | 0]); return l.reverse();
}
/** Alisa e distribui os pontos por distância. As pontas não saem do lugar. */
export function alisa(l, m = 200, vezes = 3, raio = 9) {
  const L = [0]; for (let i = 1; i < l.length; i++) L.push(L[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); const tot = L[L.length - 1] || 1; let i = 0;
  let p = Array.from({ length: m + 1 }, (_, k) => { const d = (k / m) * tot; while (i < l.length - 2 && L[i + 1] < d) i++; const u = (d - L[i]) / Math.max(1e-12, L[i + 1] - L[i]); return [l[i][0] + (l[i + 1][0] - l[i][0]) * u, l[i][1] + (l[i + 1][1] - l[i][1]) * u]; });
  for (let v = 0; v < vezes; v++) p = p.map((q, k) => { const r = Math.min(raio, k, m - k); if (!r) return q; let x = 0, y = 0; for (let j = -r; j <= r; j++) { x += p[k + j][0]; y += p[k + j][1]; } return [x / (2 * r + 1), y / (2 * r + 1)]; });
  return p;
}
async function altitudes(z, x, y) { const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`, { mode: 'cors' }); if (!r.ok) throw new Error(r.status); const im = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); im.close && im.close(); return g.getImageData(0, 0, 256, 256).data; }

/** Devolve `t => [lat, lng]` por terra, ou null quando a rota direta já serve. */
export async function rotaPorTerra(de, para, direta) {
  const A = merc(...de), B = merc(...para), vao = Math.max(Math.abs(A[0] - B[0]), Math.abs(A[1] - B[1]), 1e-6), lado = vao * 1.9, x0 = (A[0] + B[0]) / 2 - lado / 2, y0 = (A[1] + B[1]) / 2 - lado / 2, z = Math.min(14, Math.max(1, Math.floor(Math.log2(1.6 / lado)))), n2 = 2 ** z, pecas = new Map(), pede = [];
  for (let y = Math.floor(y0 * n2); y <= Math.floor((y0 + lado) * n2); y++) for (let x = Math.floor(x0 * n2); x <= Math.floor((x0 + lado) * n2); x++) if (y >= 0 && y < n2) pede.push(altitudes(z, ((x % n2) + n2) % n2, y).then((d) => pecas.set(`${x}/${y}`, d)));
  await Promise.all(pede);
  const alt = (x, y) => { const X = x * n2, Y = y * n2, d = pecas.get(`${Math.floor(X)}/${Math.floor(Y)}`); if (!d) return 1; const i = (Math.floor((Y - Math.floor(Y)) * 256) * 256 + Math.floor((X - Math.floor(X)) * 256)) * 4; return d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768; };
  let molhado = 0; for (let i = 1; i < 120; i++) if (alt(...merc(...direta(i / 120))) <= 0) molhado++; if (molhado < 2) return null;
  const n = 150, mar = new Uint8Array(n * n), cel = lado / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) mar[j * n + i] = alt(x0 + (i + 0.5) * cel, y0 + (j + 0.5) * cel) <= 0 ? 1 : 0;
  const c = (p) => [Math.floor((p[0] - x0) / cel), Math.floor((p[1] - y0) / cel)], l = menorCaminho(mar, n, c(A), c(B)).map(([i, j]) => [x0 + (i + 0.5) * cel, y0 + (j + 0.5) * cel]); if (l.length < 3) return null; l[0] = A; l[l.length - 1] = B;
  const p = alisa(l, 200, 2, 5).map(volta), m = p.length - 1;
  return (t) => { const u = Math.min(1, Math.max(0, t)) * m, i = Math.min(m - 1, Math.floor(u)), f = u - i; return [p[i][0] + (p[i + 1][0] - p[i][0]) * f, p[i][1] + (p[i + 1][1] - p[i][1]) * f]; };
}
