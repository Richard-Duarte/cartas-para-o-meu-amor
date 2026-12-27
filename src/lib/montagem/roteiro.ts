/**
 * O roteiro: que foto entra em que segundo. Com trilha da casa os cortes caem nos compassos; no YouTube e
 * no áudio da pessoa o passo é fixo, pelo ritmo. Só depende da montagem: a mesma carta dá o mesmo vídeo.
 */
import { duracaoDoTrecho, type FotoMontagem, type Montagem, type Ritmo } from "../midia.ts";
import { getTrilha } from "../trilhas.ts";
import { limita, QPS } from "./util.ts";

/** `de` é o corte: o instante em que a cena já tomou a tela. A passagem começa um pouco antes. */
export type Cena = { tipo: "abertura" | "fotos" | "final"; fotos: number[]; de: number; ate: number };
export type Roteiro = { cenas: Cena[]; dura: number };

/** O que o estilo muda no roteiro. */
export type Jeito = {
  /** A primeira foto já aparece na abertura, com o título (a legenda dela vira subtítulo). */
  capaComFoto?: boolean;
  /** Duas fotos deitadas seguidas dividem a tela. */
  duplas?: boolean;
};

const TEMPO: Record<Ritmo, { abre: number; foto: number; fecha: number }> = {
  calmo: { abre: 4.6, foto: 4.2, fecha: 6.6 },
  medio: { abre: 4.2, foto: 3.3, fecha: 6 },
  animado: { abre: 3.6, foto: 2.4, fecha: 5.4 },
};
const MIN = 20;
const MAX = 70;

export const deitada = (f: Pick<FotoMontagem, "w" | "h">) => f.w / f.h > 1.15;

function grupos(fotos: FotoMontagem[], { capaComFoto, duplas }: Jeito) {
  const g: number[][] = [];
  for (let i = capaComFoto ? 1 : 0; i < fotos.length; i++) {
    const par = duplas && fotos.length > 4 && i + 1 < fotos.length && deitada(fotos[i]) && deitada(fotos[i + 1]);
    g.push(par ? [i, ++i] : [i]);
  }
  return g;
}

/** Onde um corte pode cair: cada compasso e, mais fraco, o meio dele. */
function marcos(m: Montagem) {
  const s = m.som;
  const c = s?.fonte === "trilha" ? (getTrilha(s.id)?.compassos ?? []) : [];
  const r: { t: number; fraco: boolean }[] = [];
  c.forEach((v, i) => {
    r.push({ t: v - (s?.inicio ?? 0), fraco: false });
    const prox = c[i + 1];
    if (prox - v > 1.5) r.push({ t: (v + prox) / 2 - (s?.inicio ?? 0), fraco: true });
  });
  return r.filter((x) => x.t > 0.5);
}

const quadro = (t: number) => Math.round(t * QPS) / QPS;

export function roteiroDe(m: Montagem, jeito: Jeito = {}): Roteiro {
  const g = grupos(m.fotos, jeito);
  const n = g.length;
  const T = TEMPO[m.ritmo] ?? TEMPO.calmo;
  const cheio = T.abre + T.fecha + n * T.foto;
  let dura = limita(cheio, MIN, MAX);
  // O vídeo acaba junto com o trecho quando os dois têm quase o mesmo tamanho ou o trecho é menor.
  const cabe = m.som ? duracaoDoTrecho(m.som) : 0;
  const acabaJunto = cabe > 0 && cabe < dura + 5;
  if (acabaJunto) dura = limita(cabe, Math.min(dura, 7 + n * 1.7), MAX + 5);

  const k = dura / cheio;
  const abre = T.abre * limita(k, 0.7, 1.2);
  const fecha = T.fecha * limita(k, 0.7, 1.2);
  const passo = (dura - abre - fecha) / n;
  const pontos = marcos(m);
  const encaixa = (alvo: number, minimo: number) => {
    let melhor = alvo;
    let custo = passo * 0.55;
    for (const p of pontos) {
      if (p.t < minimo) continue;
      const c = Math.abs(p.t - alvo) + (p.fraco ? 0.3 : 0);
      if (c < custo) [melhor, custo] = [p.t, c];
    }
    return quadro(Math.max(melhor, minimo));
  };

  const cenas: Cena[] = [];
  let t = encaixa(abre, abre * 0.7);
  cenas.push({ tipo: "abertura", fotos: jeito.capaComFoto ? [0] : [], de: 0, ate: t });
  g.forEach((fotos, i) => {
    // O que falta é dividido de novo a cada corte: o encaixe não vai empurrando o fim.
    const alvo = t + (dura - fecha - t) / (n - i);
    const ate = encaixa(alvo, t + Math.min(1.5, passo * 0.7));
    cenas.push({ tipo: "fotos", fotos, de: t, ate });
    t = ate;
  });
  const fim = acabaJunto ? quadro(Math.max(dura, t + 3)) : encaixa(Math.max(dura, t + fecha * 0.85), t + fecha * 0.75);
  cenas.push({ tipo: "final", fotos: m.fotos.map((_, i) => i), de: t, ate: fim });
  return { cenas, dura: fim };
}

/** Índice da cena no segundo `t`. */
export function cenaEm(r: Roteiro, t: number) {
  let i = 0;
  while (i < r.cenas.length - 1 && t >= r.cenas[i + 1].de) i++;
  return i;
}

/** Instante em que a cena está inteira e parada: capa, miniaturas e versão calma. */
export function repouso(r: Roteiro, i: number) {
  const c = r.cenas[i];
  const p = c.tipo === "abertura" ? 0.72 : c.tipo === "final" ? 0.8 : 0.5;
  return c.de + (c.ate - c.de) * p;
}
