/* eslint-disable */
// @ts-nocheck
// Quem rola conduz, a câmera vem atrás. Aqui ficam só as contas da viagem, sem tela:
//   passo    no celular cada cena ocupa uma altura de tela; o passo (0..11) diz entre quais delas a página está
//   avanço   p (0..1), o que a cena 3D entende. O mapa entre os dois passa por todas as paradas sem voltar atrás
//   câmera   mola que chega sem passar do ponto, com limite de velocidade: rolar depressa não faz a cena disparar
import { CAPITULOS } from './capitulos.js';
import { preso, lerp, janela, trilha } from './util.js';

/** Onde a câmera descansa em cada cena. O avião para antes do coração de fumaça; o cisne, ainda no céu, antes da nuvem; a tartaruga, antes de a câmera começar a virar para a casa. */
const EXATAS = { inicio: 0, plane: 0.1, swan: 0.395, terra: 0.545, turtle: 0.897, fim: 1 };
export const PARADAS = CAPITULOS.map((c) => EXATAS[c.id] ?? c.de + (c.ate - c.de) * 0.55);
export const ULTIMA = PARADAS.length - 1;

// Um ponto imaginário antes e outro depois: a câmera responde ao dedo desde o primeiro toque, também nas pontas.
const curva = trilha([[-1, 2 * PARADAS[0] - PARADAS[1]], ...PARADAS.map((p, k) => [k, p]), [ULTIMA + 1, 2 * PARADAS[ULTIMA] - PARADAS[ULTIMA - 1]]]);
export const avancoDoPasso = (s) => preso(curva(preso(s, 0, ULTIMA))[0]);

/** Cena com o cartão aberto (-1 = no meio do caminho). A que já está aberta demora um pouco mais a fechar: nada pisca na divisa. */
const ABRE = 0.32, FECHA = 0.36;
export function cenaAberta(s, aberta) {
  if (aberta >= 0 && Math.abs(s - aberta) <= FECHA) return aberta;
  const k = preso(Math.round(s), 0, ULTIMA); return Math.abs(s - k) <= ABRE ? k : -1;
}
/** Cena mais próxima, com folga na divisa. */
export function cenaPerto(s, perto) { return Math.abs(s - perto) <= 0.54 ? perto : preso(Math.round(s), 0, ULTIMA); }

/** tempo: atraso da mola (s). teto: avanço máximo por segundo; no coração de fumaça cai quase à metade. */
export const RITMO = { dedo: { tempo: 0.22, teto: 0.1 }, solto: { tempo: 0.38, teto: 0.1 }, mouse: { tempo: 0.28, teto: 0.16 } };
/** Quadro atrasado conta no máximo isto; e nenhum quadro anda mais que PULO. */
const QUADRO = 0.066, PULO = 0.018;

export function criarCamera() {
  let p = 0, v = 0;
  return {
    get p() { return p; },
    get v() { return v; },
    /** Muda de lugar sem viajar (primeira tela, atalho atrás da nuvem). */
    poe(x) { p = x; v = 0; },
    /** Um quadro atrás do alvo. Devolve `true` quando chegou e parou. */
    segue(alvo, dt, { tempo, teto }) {
      const d = p - alvo; if (Math.abs(d) < 4e-5 && Math.abs(v) < 6e-4) { p = alvo; v = 0; return true; }
      const h = Math.min(dt, QUADRO); if (h <= 0) return false;
      // mola criticamente amortecida; prender a distância prende também a velocidade
      const vmax = teto * lerp(1, 0.55, janela(p, 0.113, 0.126, 0.159, 0.172)) * Math.max(1, Math.abs(d) / 0.16);
      const w = 2 / tempo, x = w * h, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), falta = preso(d, -vmax * tempo, vmax * tempo), t = (v + w * falta) * h;
      let n = p - falta + (falta + t) * e; v = (v - w * t) * e;
      if (d < 0 === n > alvo) { n = alvo; v = 0; }
      p += preso(n - p, -PULO, PULO); return false;
    },
  };
}
