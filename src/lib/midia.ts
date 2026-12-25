/**
 * Som, voz, carrossel e montagem de fotos: o formato único usado pelo rascunho, pelo carrinho, pelo
 * servidor e pela carta. Os arquivos (fotos e áudios) ficam à parte, por id: neste aparelho enquanto a
 * carta é rascunho (lib/midia-local) e em `letter_media` depois do envio. Aqui não entra arquivo nenhum.
 */
import type { LetterPage } from "./pages";
import { getTrilha } from "./trilhas.ts";

export type FonteSom = "trilha" | "youtube" | "audio";

/** Um som com o trecho escolhido. */
export type Som = {
  fonte: FonteSom;
  /** trilha: id em lib/trilhas; youtube: código do vídeo; audio: id do arquivo. */
  id: string;
  titulo: string;
  autor?: string;
  /** Duração da faixa inteira em segundos (0 = ainda não se sabe). */
  duracao: number;
  /** Trecho em segundos. `fim` 0 = até o final. */
  inicio: number;
  fim: number;
  /** Recomeça o trecho quando acaba (só na música da carta). */
  repetir?: boolean;
};

export type FotoMontagem = {
  id: string;
  w: number;
  h: number;
  legenda?: string;
  /** Ponto que não pode ser cortado, de 0 a 1 (rosto). */
  foco?: [number, number];
};
export type Ritmo = "calmo" | "medio" | "animado";
/** Montagem romântica: um vídeo em pé (9:16) desenhado na hora a partir das fotos. */
export type Montagem = {
  v: 1;
  fotos: FotoMontagem[];
  /** Id do estilo (lib/montagem/estilos). */
  estilo: string;
  titulo: string;
  final: string;
  ritmo: Ritmo;
  som: Som | null;
};

export const LIMITES = {
  fotosMontagem: { min: 3, max: 20 },
  fotosCarrossel: { min: 2, max: 10 },
  vozes: 5,
  /** Segundos de um recado de voz. */
  vozSegundos: 180,
  /** Trecho mínimo de música, em segundos. */
  trecho: 5,
  /** Bytes por arquivo. A Netlify aceita 6 MB por pedido, e o corpo binário cresce um terço no caminho. */
  foto: 900 * 1024,
  audio: 3_600 * 1024,
};

/** Foto posta na folha como adesivo: `src: "midia:<id>"`. (Cartas antigas trazem a imagem inteira em `data:`.) */
export const srcDaFoto = (id: string) => `midia:${id}`;
export const fotoDoSrc = (src: string | undefined) => (src?.startsWith("midia:") ? src.slice(6) : undefined);

/** Nome de arquivo: 32 letras de hexadecimal, sorteadas neste aparelho. */
export const novoIdMidia = () => crypto.randomUUID().replace(/-/g, "");
export const idMidiaValido = (id: unknown): id is string => typeof id === "string" && /^[0-9a-f]{32}$/.test(id);

const ID_SOM: Record<FonteSom, (id: string) => boolean> = {
  trilha: (id) => Boolean(getTrilha(id)),
  youtube: (id) => /^[\w-]{11}$/.test(id),
  audio: idMidiaValido,
};

const texto = (v: unknown, max: number) =>
  typeof v === "string"
    ? v
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
    : "";
const numero = (v: unknown, min: number, max: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(Math.min(max, Math.max(min, n)) * 100) / 100 : min;
};
function objeto(raw: unknown): Record<string, unknown> | null {
  let v = raw;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v);
    } catch {
      return null;
    }
  }
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

/** Confere um som vindo de fora (rascunho, pedido, banco). Inválido = sem som. */
export function limparSom(raw: unknown): Som | null {
  const s = objeto(raw);
  if (!s) return null;
  const fonte = s.fonte as FonteSom;
  const id = String(s.id ?? "");
  if (!ID_SOM[fonte]?.(id)) return null;
  const duracao = numero(s.duracao, 0, 36_000);
  const inicio = numero(s.inicio, 0, Math.max(0, (duracao || 36_000) - LIMITES.trecho));
  let fim = numero(s.fim, 0, duracao || 36_000);
  if (fim && fim < inicio + LIMITES.trecho) fim = 0;
  if (duracao && fim >= duracao - 0.05) fim = 0;
  const autor = texto(s.autor, 80);
  return {
    fonte,
    id,
    titulo: texto(s.titulo, 120) || "Música",
    ...(autor ? { autor } : {}),
    duracao,
    inicio,
    fim,
    ...(s.repetir ? { repetir: true } : {}),
  };
}

/** Segundos do trecho (0 = desconhecido). */
export function duracaoDoTrecho(s: Pick<Som, "duracao" | "inicio" | "fim">) {
  const fim = s.fim || s.duracao;
  return fim ? Math.max(0, fim - s.inicio) : 0;
}

/** Confere uma montagem vinda de fora. Com menos de 3 fotos válidas não há montagem. */
export function limparMontagem(raw: unknown): Montagem | null {
  const m = objeto(raw);
  if (!m || !Array.isArray(m.fotos)) return null;
  const vistas = new Set<string>();
  const fotos: FotoMontagem[] = [];
  for (const f of m.fotos as Record<string, unknown>[]) {
    if (!f || !idMidiaValido(f.id) || vistas.has(f.id) || fotos.length >= LIMITES.fotosMontagem.max) continue;
    vistas.add(f.id);
    const legenda = texto(f.legenda, 60);
    const foco = Array.isArray(f.foco) && f.foco.length === 2 ? ([numero(f.foco[0], 0, 1), numero(f.foco[1], 0, 1)] as [number, number]) : undefined;
    fotos.push({ id: f.id, w: numero(f.w, 1, 8000), h: numero(f.h, 1, 8000), ...(legenda ? { legenda } : {}), ...(foco ? { foco } : {}) });
  }
  if (fotos.length < LIMITES.fotosMontagem.min) return null;
  const estilo = String(m.estilo ?? "");
  const ritmo = String(m.ritmo ?? "") as Ritmo;
  return {
    v: 1,
    fotos,
    estilo: /^[a-z0-9-]{2,24}$/.test(estilo) ? estilo : "classico",
    titulo: texto(m.titulo, 40),
    final: texto(m.final, 80),
    ritmo: ["calmo", "medio", "animado"].includes(ritmo) ? ritmo : "calmo",
    som: limparSom(m.som),
  };
}

/** O que a carta leva junto, no formato dos preços (lib/envelopes). Sai do conteúdo, nunca de um campo à parte. */
export function extrasDaCarta(c: { pages?: LetterPage[] | null; music?: Som | null; montage?: Montagem | null }) {
  const carrossel = (c.pages ?? []).some((p) => p?.blocks?.some((b) => b?.kind === "carrossel" && b.carrossel));
  return {
    musicId: c.music?.fonte ?? "nenhuma",
    montageId: c.montage ? "video" : "nenhuma",
    carouselId: carrossel ? "fotos" : "nenhum",
  };
}

export type MidiaUsada = { id: string; tipo: "foto" | "audio" };

/** Todo arquivo que uma carta usa: fotos do carrossel e da montagem, recados de voz e áudio da montagem. */
export function midiasDaCarta(c: { pages?: LetterPage[] | null; music?: Som | null; montage?: Montagem | null }): MidiaUsada[] {
  const usadas = new Map<string, MidiaUsada>();
  const usa = (id: unknown, tipo: MidiaUsada["tipo"]) => {
    if (idMidiaValido(id)) usadas.set(id, { id, tipo });
  };
  for (const p of c.pages ?? [])
    for (const b of p?.blocks ?? []) {
      usa(fotoDoSrc(b?.src), "foto");
      if (b?.kind === "voz") usa(b.voz?.id, "audio");
      if (b?.kind === "carrossel") for (const f of b.carrossel?.fotos ?? []) usa(f?.id, "foto");
    }
  for (const f of c.montage?.fotos ?? []) usa(f.id, "foto");
  for (const s of [c.music, c.montage?.som]) if (s?.fonte === "audio") usa(s.id, "audio");
  return [...usadas.values()];
}
