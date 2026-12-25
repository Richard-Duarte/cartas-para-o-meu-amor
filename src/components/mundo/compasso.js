/* eslint-disable */
// @ts-nocheck
// O compasso da viagem: quanta rolagem cada cena pede e o peso com que a cena responde.
// A rolagem é a do navegador, sem interceptar roda nem dedo; quem tem peso é a cena.
//  - cada cena dura cerca de três gestos (1,8 tela), contra um só quando tudo corria por igual;
//  - as passagens, onde a câmera anda mais, recebem o dobro de rolagem que a leitura;
//  - uma mola sem repique leva a cena até a rolagem: arranca macia, assenta macia, e um gesto forte tem teto.
import { CAPITULOS } from './capitulos.js';
import { trilha } from './util.js';

const TELAS_DE = { inicio: 1.2, plane: 2.2, pigeon: 1.8, stork: 2.2, swan: 3.4, terra: 1.1, horse: 1.8, donkey: 1.7, dog: 1.8, cat: 1.7, turtle: 1.8, fim: 2 };
const PASSAGENS = [[0.1, 0.13], [0.16, 0.19], [0.255, 0.275], [0.355, 0.42], [0.52, 0.545], [0.62, 0.64], [0.695, 0.715], [0.765, 0.785], [0.838, 0.855], [0.892, 0.93]];
/** Telas de rolagem da viagem inteira. */
export const TELAS = Object.values(TELAS_DE).reduce((a, b) => a + b, 0);
/** Sobra no fim, em telas: a última cena assenta antes de a página seguir. */
export const CAUDA = 1.5;

const nos = [[0, 0]];
for (const c of CAPITULOS) {
  const n = Math.round((c.ate - c.de) / 0.005), pesos = Array.from({ length: n }, (_, i) => { const p = c.de + ((i + 0.5) * (c.ate - c.de)) / n; return PASSAGENS.some(([a, b]) => p > a && p < b) ? 2 : 1; }), soma = pesos.reduce((a, b) => a + b, 0);
  let x = nos[nos.length - 1][0]; const x0 = x; pesos.forEach((w, i) => { x += (w / soma) * TELAS_DE[c.id]; if ((i + 1) % 3 === 0 || i === n - 1) nos.push([i === n - 1 ? x0 + TELAS_DE[c.id] : x, c.de + ((i + 1) * (c.ate - c.de)) / n]); });
}
const ida = trilha(nos);
/** Telas roladas → avanço da cena (0..1). */
export const avanco = (x) => ida(x)[0];
/** Avanço da cena → telas roladas (para atalhos e foco do teclado). */
export function rolagemDe(p) { let a = 0, b = TELAS; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (avanco(m) < p) a = m; else b = m; } return (a + b) / 2; }

/** Mola criticamente amortecida, com teto de velocidade que cresce com a distância: gesto forte não atropela cenas nem cria fila. */
export function criarMola({ tempo = 0.42, teto = 1.25, folga = 1.1 } = {}) {
  let x = 0, v = 0;
  return {
    get x() { return x; }, get parada() { return v === 0; },
    vai(para) { x = para; v = 0; },
    /** `atraso` = quanto a cena pode ficar para trás (telas); o que passar disso é recuperado aos poucos, nunca num estalo. */
    passo(alvo, dt, atraso = Infinity) {
      if (dt <= 0) return x; const w = 2 / tempo, k = w * dt, e = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k), max = Math.max(teto, Math.abs(alvo - x) / folga) * tempo, d = Math.min(max, Math.max(-max, x - alvo)), t = (v + w * d) * dt, antes = x;
      v = (v - w * t) * e; x = x - d + (d + t) * e;
      if ((alvo - antes > 0) === (x > alvo)) { x = alvo; v = 0; }
      const sobra = Math.abs(alvo - x) - atraso; if (sobra > 0) x += Math.sign(alvo - x) * sobra * (1 - Math.exp(-2.5 * dt));
      if (Math.abs(alvo - x) < 0.0006 && Math.abs(v) < 0.004) { x = alvo; v = 0; }
      return x;
    },
  };
}
