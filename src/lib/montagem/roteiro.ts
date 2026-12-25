import { duracaoDoTrecho, type Montagem } from "../midia.ts";
import { getTrilha } from "../trilhas.ts";

export type Cena = { tipo: "abre" | "foto" | "fim"; ini: number; fim: number; foto: number };
export type Roteiro = { cenas: Cena[]; total: number; troca: number };

const FOTO = { calmo: 4.4, medio: 3.3, animado: 2.3 } as const;
const TROCA = { calmo: 1.15, medio: 0.9, animado: 0.65 } as const;

/** Batidas da música dentro do trecho escolhido. Trocar no começo do compasso "pesa" menos, então ele ganha o empate. */
function batidas(m: Pick<Montagem, "som">, ate: number): { t: number; peso: number }[] {
  const trilha = m.som?.fonte === "trilha" ? getTrilha(m.som.id) : undefined;
  if (!trilha || !m.som) return [];
  const { inicio } = m.som;
  const dura = duracaoDoTrecho(m.som);
  const uma: { t: number; peso: number }[] = [];
  trilha.compassos.forEach((c, i) => {
    const prox = trilha.compassos[i + 1];
    const passo = ((prox ?? c + (c - (trilha.compassos[i - 1] ?? 0))) - c) / trilha.tempos;
    for (let b = 0; b < trilha.tempos; b++) {
      const t = c + b * passo - inicio;
      if (t > -0.05 && t < dura - 0.3) uma.push({ t: Math.max(0, t), peso: b === 0 ? 0 : passo * (b * 2 === trilha.tempos ? 0.35 : 0.5) });
    }
  });
  const todas: typeof uma = [];
  for (let v = 0; uma.length && v * dura < ate; v++) todas.push(...uma.map((b) => ({ ...b, t: b.t + v * dura })));
  return todas;
}

/** Abertura, uma cena por foto e o final. Com trilha da casa, toda troca cai numa batida da música. */
export function fazRoteiro(m: Pick<Montagem, "fotos" | "ritmo" | "som">): Roteiro {
  const n = m.fotos.length;
  const passo = FOTO[m.ritmo];
  const marcas = batidas(m, 12 + n * passo * 1.5);
  const cortes = [0];
  for (let i = 1; i <= n + 1; i++) {
    const antes = cortes[i - 1];
    const alvo = antes + (i === 1 ? 3.6 : passo);
    let melhor = alvo;
    let custo = passo * 0.4;
    for (const b of marcas) {
      const c = Math.abs(b.t - alvo) + b.peso;
      if (c < custo && b.t > antes + 1.2) [melhor, custo] = [b.t, c];
    }
    cortes.push(melhor);
  }
  cortes.push(cortes[n + 1] + 4.6);
  const cenas: Cena[] = cortes.slice(0, -1).map((ini, i) => ({ tipo: i === 0 ? "abre" : i === n + 1 ? "fim" : "foto", ini, fim: cortes[i + 1], foto: Math.max(0, Math.min(n - 1, i - 1)) }));
  return { cenas, total: cortes[cortes.length - 1], troca: TROCA[m.ritmo] };
}
