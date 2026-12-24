/* eslint-disable */
// @ts-nocheck
// Contas curtas usadas por todas as cenas. Tudo é função pura do avanço (0..1) ou do tempo.
export const preso = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, k) => a + (b - a) * k;
/** Avanço de x dentro da faixa a..b, preso em 0..1. */
export const faixa = (x, a, b) => preso((x - a) / (b - a || 1e-9));
export const suave = (k) => k * k * (3 - 2 * k);
export const suave5 = (k) => k * k * k * (k * (k * 6 - 15) + 10);
export const rampa = (x, a, b) => suave(faixa(x, a, b));
/** Sobe em a..b e desce em c..d. */
export const janela = (x, a, b, c, d) => suave(faixa(x, a, b)) * (1 - suave(faixa(x, c, d)));
export const sai = (k) => 1 - (1 - k) ** 3;
export const amortece = (a, b, vel, dt) => lerp(b, a, Math.exp(-vel * dt));
/** Gerador fixo: a mesma semente monta sempre o mesmo cenário. */
export const semente = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/**
 * Tabela de quadros-chave [p, ...valores] com curva cúbica monótona: passa suave por todos os pontos,
 * sem ultrapassar nenhum, e para de verdade quando dois pontos seguidos são iguais.
 */
export function trilha(tab) {
  const n = tab.length, m = tab[0].length - 1, T = [];
  for (let j = 1; j <= m; j++) {
    const d = [], t = new Array(n).fill(0); for (let i = 0; i < n - 1; i++) d.push((tab[i + 1][j] - tab[i][j]) / (tab[i + 1][0] - tab[i][0]));
    for (let i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) continue; const h0 = tab[i][0] - tab[i - 1][0], h1 = tab[i + 1][0] - tab[i][0], a = 2 * h1 + h0, b = h1 + 2 * h0; t[i] = (a + b) / (a / d[i - 1] + b / d[i]); }
    T.push(t);
  }
  const out = new Array(m); let i = 0;
  return (p) => {
    if (p <= tab[0][0]) { for (let j = 0; j < m; j++) out[j] = tab[0][j + 1]; return out; } if (p >= tab[n - 1][0]) { for (let j = 0; j < m; j++) out[j] = tab[n - 1][j + 1]; return out; }
    if (p < tab[i][0]) i = 0; while (p > tab[i + 1][0]) i++;
    const h = tab[i + 1][0] - tab[i][0], u = (p - tab[i][0]) / h, u2 = u * u, u3 = u2 * u, a = 2 * u3 - 3 * u2 + 1, b = u3 - 2 * u2 + u, c = -2 * u3 + 3 * u2, e = u3 - u2;
    for (let j = 0; j < m; j++) out[j] = a * tab[i][j + 1] + b * h * T[j][i] + c * tab[i + 1][j + 1] + e * h * T[j][i + 1]; return out;
  };
}
