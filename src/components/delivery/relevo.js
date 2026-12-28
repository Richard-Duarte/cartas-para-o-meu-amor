/* eslint-disable */
// @ts-nocheck
// O chão de um pedaço do mapa ao vivo: lê o relevo, pinta como papel e calcula a malha. São umas centenas de milhares
// de contas por pedaço; feitas na página, cada pedaço que chegava dava uma travada no animal. Por isso rodam no
// relevoWorker.js. Onde não há OffscreenCanvas, rodam na própria página, com o mesmo código.
const RELEVO = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
const preso = (x, a, b) => Math.min(b, Math.max(a, x));
// cores por altitude: papel tingido à mão
const TERRA = [[0, [222, 226, 200]], [60, [214, 222, 192]], [350, [222, 221, 194]], [800, [231, 217, 190]], [1500, [226, 200, 172]], [2600, [236, 222, 208]], [4200, [252, 248, 244]]];
const MAR = [[0, [174, 209, 214]], [200, [170, 206, 213]], [6000, [146, 191, 206]]];
function cor(T, h, o) { let i = 1; while (i < T.length - 1 && h > T[i][0]) i++; const [a, A] = T[i - 1], [b, B] = T[i], k = preso((h - a) / (b - a), 0, 1); o[0] = A[0] + (B[0] - A[0]) * k; o[1] = A[1] + (B[1] - A[1]) * k; o[2] = A[2] + (B[2] - A[2]) * k; }
const tela = (w) => { if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, w); const c = document.createElement('canvas'); c.width = c.height = w; return c; };

/** Lado da grade de alturas que volta para a página (a malha e a fita da rota leem dela). */
export const GRADE = 65;
/** Altura num ponto (u, v de 0 a 1) da grade. */
export function alturaNa(G, u, v) { const L = GRADE - 1, X = preso(u, 0, 1) * L, Y = preso(v, 0, 1) * L, x = Math.min(L - 1, X | 0), y = Math.min(L - 1, Y | 0), a = X - x, b = Y - y, i = y * GRADE + x; return (G[i] * (1 - a) + G[i + 1] * a) * (1 - b) + (G[i + GRADE] * (1 - a) + G[i + GRADE + 1] * a) * b; }

const lidos = new Map(); // relevo cru, no máximo zoom 15; um pedaço grande serve a vários vizinhos
function relevo(z, x, y) {
  const k = `${z}/${x}/${y}`; let p = lidos.get(k); if (p) return p;
  p = fetch(RELEVO(z, x, y), { mode: 'cors' }).then(async (r) => {
    if (!r.ok) throw new Error(r.status); const im = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), g = tela(256).getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0); im.close && im.close(); const d = g.getImageData(0, 0, 256, 256).data, h = new Float32Array(65536); for (let i = 0; i < 65536; i++) h[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768; return h;
  });
  p.catch(() => lidos.delete(k)); lidos.set(k, p); if (lidos.size > 60) lidos.delete(lidos.keys().next().value); return p;
}

/**
 * Pinta e dá forma a um pedaço. `H` = relevo 256x256 já pronto (lugar inventado ou chão plano); sem ele, busca o de verdade.
 * @param {{ z: number, x: number, y: number, dz: number, H?: Float32Array, S: number, mpp: number, lado: number, rel: number, N: number }} q
 */
export async function fazChao({ z, x, y, dz, H, S, mpp, lado, rel, N }) {
  const f = 1 << dz, R = H || (await relevo(z - dz, x >> dz, y >> dz)), ox = ((x % f) * 256) / f, oy = ((y % f) * 256) / f;
  const h = (u, v) => { const X = preso(ox + u / f, 0, 255), Y = preso(oy + v / f, 0, 255), x0 = X | 0, y0 = Y | 0, x1 = Math.min(255, x0 + 1), y1 = Math.min(255, y0 + 1), a = X - x0, b = Y - y0; return (R[y0 * 256 + x0] * (1 - a) + R[y0 * 256 + x1] * a) * (1 - b) + (R[y1 * 256 + x0] * (1 - a) + R[y1 * 256 + x1] * a) * b; };
  // pintura: cor por altitude + luz da tarde nas encostas + fibra de papel. Uma altura por ponto, com moldura para as encostas.
  const M = 258, A = new Float32Array(M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) A[j * M + i] = h(i - 1, j - 1);
  const papel = tela(256), gp = papel.getContext('2d'), im = gp.createImageData(256, 256), D = im.data, q = [0, 0, 0], forca = (z < 8 ? 4 : z < 10 ? 2.4 : z < 12 ? 1.5 : z < 14 ? 1.1 : 0.55) / (2 * mpp);
  for (let j = 0; j < 256; j++) for (let k = 0; k < 256; k++) {
    const c = (j + 1) * M + k + 1, e = A[c], i = (j * 256 + k) * 4; let l;
    if (e <= 0) { cor(MAR, -e, q); l = 1; } else { const sx = (A[c + 1] - A[c - 1]) * forca, sy = (A[c + M] - A[c - M]) * forca; cor(TERRA, e, q); l = 0.62 + (0.52 * preso((sx * 0.55 + sy * 0.5 + 0.67) / Math.hypot(sx, sy, 1), 0, 1)) / 0.72; l = preso(l, 0.64, 1.07); }
    const gr = 1 + ((((k * 73856093) ^ (j * 19349663) ^ (x * 83492791)) & 15) / 15) * 0.022 - 0.011; D[i] = q[0] * l * gr; D[i + 1] = q[1] * (l < 1 ? 0.06 + 0.94 * l : l) * gr - (l < 1 ? (1 - l) * 14 : 0); D[i + 2] = q[2] * (0.1 + 0.9 * l) * gr; D[i + 3] = 255;
  }
  gp.putImageData(im, 0, 0); const c = tela(S), g = c.getContext('2d', { alpha: false }); g.imageSmoothingQuality = 'high'; g.drawImage(papel, 0, 0, S, S);
  const W = N + 3, pos = new Float32Array(W * W * 3); // moldura abaixada em volta: esconde a emenda entre níveis
  for (let j = 0, n = 0; j < W; j++) for (let i = 0; i < W; i++) { const u = preso((i - 1) / N, 0, 1), v = preso((j - 1) / N, 0, 1), fora = i === 0 || j === 0 || i === W - 1 || j === W - 1; pos[n++] = u * lado; pos[n++] = Math.max(0, h(u * 256, v * 256)) * rel - (fora ? lado * 0.05 : 0); pos[n++] = v * lado; }
  const alturas = new Float32Array(GRADE * GRADE); for (let j = 0; j < GRADE; j++) for (let i = 0; i < GRADE; i++) alturas[j * GRADE + i] = h((i / (GRADE - 1)) * 256, (j / (GRADE - 1)) * 256);
  return { imagem: c.transferToImageBitmap ? c.transferToImageBitmap() : c, pos, alturas };
}

let oficina = null, conta = 0; const espera = new Map();
/** Pede o chão de um pedaço, feito fora da linha que desenha a tela. */
export function pedeChao(q) {
  if (oficina === null) {
    oficina = false;
    if (typeof Worker === 'function' && typeof OffscreenCanvas === 'function') try {
      oficina = new Worker(new URL('./relevoWorker.js', import.meta.url), { type: 'module' });
      oficina.onmessage = ({ data: d }) => { const e = espera.get(d.id); espera.delete(d.id); if (e) d.erro ? e.nao(new Error(d.erro)) : e.sim(d); };
      oficina.onerror = () => { oficina = false; for (const e of espera.values()) fazChao(e.q).then(e.sim, e.nao); espera.clear(); };
    } catch { oficina = false; }
  }
  if (!oficina) return fazChao(q);
  return new Promise((sim, nao) => { const id = ++conta; espera.set(id, { sim, nao, q }); oficina.postMessage({ id, q }); });
}
