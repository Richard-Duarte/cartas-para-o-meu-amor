/** Contas do trecho da música: a régua, o servidor e os testes usam as mesmas. Tempos em segundos. */
import { LIMITES } from "../midia.ts";

export type Trecho = { inicio: number; fim: number };
export type LimitesTrecho = { min?: number; max?: number };

const prende = (n: number, min: number, max: number) => Math.min(Math.max(min, max), Math.max(min, n));
/** Décimos de segundo: a régua não promete mais precisão do que isso. */
const decimos = (n: number) => Math.round(n * 10) / 10;

/** 83 → "1:23"; com `fina`, 83.4 → "1:23,4". */
export function relogio(s: number, fina = false) {
  const t = Math.max(0, fina ? decimos(s) : Math.floor(s + 0.05));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const seg = t % 60;
  const txt = String(Math.floor(seg)).padStart(2, "0") + (fina && Math.round((seg % 1) * 10) ? `,${Math.round((seg % 1) * 10)}` : "");
  return h ? `${h}:${String(m).padStart(2, "0")}:${txt}` : `${m}:${txt}`;
}

/** O mesmo tempo para leitor de tela: "1 minuto e 23 segundos". */
export function tempoFalado(s: number) {
  const t = Math.max(0, Math.round(s));
  const partes = [
    [Math.floor(t / 3600), "hora"],
    [Math.floor((t % 3600) / 60), "minuto"],
    [t % 60, "segundo"],
  ] as const;
  const fala = partes.filter(([n]) => n).map(([n, nome]) => `${n} ${nome}${n > 1 ? "s" : ""}`);
  return fala.length > 1 ? `${fala.slice(0, -1).join(", ")} e ${fala[fala.length - 1]}` : (fala[0] ?? "0 segundo");
}

/** Põe o trecho dentro da música, com o tamanho mínimo e o máximo. */
export function ajustaTrecho(t: Trecho, duracao: number, { min = LIMITES.trecho, max = Infinity }: LimitesTrecho = {}): Trecho {
  const menor = Math.min(min, duracao);
  const inicio = prende(t.inicio, 0, duracao - menor);
  const fim = prende(t.fim || duracao, inicio + menor, Math.min(duracao, inicio + max));
  return { inicio: decimos(inicio), fim: decimos(fim) };
}

/** Desliza a janela inteira, sem mudar o tamanho. */
export function moveTrecho(t: Trecho, para: number, duracao: number): Trecho {
  const tamanho = t.fim - t.inicio;
  const inicio = decimos(prende(para, 0, duracao - tamanho));
  return { inicio, fim: decimos(inicio + tamanho) };
}

/** Estica ou encolhe por uma borda; a outra fica no lugar. */
export function puxaBorda(t: Trecho, borda: "inicio" | "fim", para: number, duracao: number, { min = LIMITES.trecho, max = Infinity }: LimitesTrecho = {}): Trecho {
  const menor = Math.min(min, duracao);
  return borda === "inicio"
    ? { inicio: decimos(prende(para, Math.max(0, t.fim - max), t.fim - menor)), fim: t.fim }
    : { inicio: t.inicio, fim: decimos(prende(para, t.inicio + menor, Math.min(duracao, t.inicio + max))) };
}

/** Trecho para começar: do ponto pedido, com o tamanho do vídeo (ou 30 s). */
export function trechoSugerido(duracao: number, alvo = 30, inicio = 0): Trecho {
  const tamanho = Math.min(duracao, Math.max(LIMITES.trecho, alvo));
  return moveTrecho({ inicio: 0, fim: tamanho }, inicio, duracao);
}

/** A música toda? (o que sobra nas pontas não se ouve) */
export const ehInteira = (t: Trecho, duracao: number) => t.inicio < 0.05 && (!t.fim || t.fim >= duracao - 0.05);

/**
 * Pedaço da música que a régua mostra: perto o bastante para acertar o dedo, sempre com o trecho dentro.
 * Música curta ou trecho grande aparecem inteiros.
 */
export function vistaDaRegua(t: Trecho, duracao: number): { de: number; ate: number } {
  const largura = Math.min(duracao, Math.max(20, (t.fim - t.inicio) * 2.4));
  const de = prende((t.inicio + t.fim) / 2 - largura / 2, 0, duracao - largura);
  return { de, ate: de + largura };
}

/**
 * Relógio que anda liso. O player do YouTube conta o tempo aos pulos, umas quatro vezes por segundo; o vídeo
 * de fotos precisa de um tempo que não treme nem volta.
 */
export function relogioLiso(agora: () => number = () => performance.now() / 1000) {
  let base = 0;
  let desde = agora();
  let anda = false;
  let lido = 0;
  const bruto = () => (anda ? base + (agora() - desde) : base);
  const marca = (t: number) => {
    base = t;
    desde = agora();
  };
  return {
    /** O que o player diz agora. Diferença pequena se corrige aos poucos; grande é pulo de verdade. */
    noticia(t: number, tocando: boolean) {
      const diferenca = t - bruto();
      const salto = Math.abs(diferenca) > 0.4;
      marca(salto || !tocando ? t : bruto() + diferenca * 0.2);
      anda = tocando;
      if (salto) lido = t;
    },
    /** A pessoa (ou a volta do trecho) mandou para outro ponto. */
    pula(t: number) {
      marca(t);
      lido = t;
    },
    le() {
      lido = Math.max(lido, bruto());
      return lido;
    },
  };
}
