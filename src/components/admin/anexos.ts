/** O que vai junto com a carta (fotos, voz, música e vídeo), para a moderação ver e baixar. */
import { limparMontagem, limparSom, midiasDaCarta, type Som } from "@/lib/midia";
import type { LetterPage } from "@/lib/pages";
import { getTrilha } from "@/lib/trilhas";
import type { ZipEntry } from "@/lib/zip";

const min = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const trecho = (s: Som) => `${min(s.inicio)} até ${s.fim ? min(s.fim) : s.duracao ? min(s.duracao) : "o fim"}`;
export const FONTE: Record<Som["fonte"], string> = { trilha: "Trilha da casa", youtube: "YouTube", audio: "Áudio enviado pela pessoa" };

/** O que foi junto com a carta, lido do banco. */
export function anexosDaCarta(letter: Record<string, unknown>, pages: LetterPage[]) {
  const music = limparSom(letter.music_json);
  const montage = limparMontagem(letter.montage_json);
  const arquivos = midiasDaCarta({ pages, music, montage });
  const papel = new Map<string, string>();
  for (const p of pages)
    for (const b of p.blocks ?? []) {
      if (b.kind === "voz" && b.voz) papel.set(b.voz.id, "Recado de voz");
      if (b.kind === "carrossel") for (const f of b.carrossel?.fotos ?? []) papel.set(f.id, "Carrossel");
    }
  for (const f of montage?.fotos ?? []) papel.set(f.id, papel.has(f.id) ? `${papel.get(f.id)} e vídeo` : "Vídeo de fotos");
  if (music?.fonte === "audio") papel.set(music.id, "Música da carta");
  if (montage?.som?.fonte === "audio") papel.set(montage.som.id, papel.has(montage.som.id) ? "Música da carta e do vídeo" : "Música do vídeo");
  return { music, montage, arquivos: arquivos.map((a) => ({ ...a, papel: papel.get(a.id) ?? "Foto na folha" })) };
}
export type Anexos = ReturnType<typeof anexosDaCarta>;

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/wav": "wav", "audio/webm": "webm", "audio/ogg": "ogg" };
const VAZIO = { arquivos: [] as { nome: string; tipo: "foto" | "audio"; papel: string }[], texto: "" };

/** Baixa os arquivos da carta para o ZIP e descreve o que foi junto. Um arquivo que falta não derruba o resto. */
export async function anexosParaZip(anexos: Anexos, pasta: string, entradas: ZipEntry[]): Promise<typeof VAZIO> {
  const { music, montage, arquivos } = anexos;
  if (!music && !montage && !arquivos.length) return VAZIO;
  const saida: (typeof VAZIO)["arquivos"] = [];
  const faltam: string[] = [];
  const nomes = new Map<string, string>();
  let [fotos, audios] = [0, 0];
  for (const a of arquivos) {
    const base = a.tipo === "foto" ? `foto-${++fotos}` : `audio-${++audios}`;
    try {
      const r = await fetch(`/api/midia/${a.id}`);
      if (!r.ok) throw new Error(String(r.status));
      const mime = (r.headers.get("content-type") ?? "").split(";")[0];
      const nome = `anexos/${base}.${EXT[mime] ?? "bin"}`;
      entradas.push({ name: `${pasta}/${nome}`, data: new Uint8Array(await r.arrayBuffer()) });
      saida.push({ nome, tipo: a.tipo, papel: a.papel });
      nomes.set(a.id, nome);
    } catch {
      faltam.push(`${base} (${a.papel})`);
    }
  }
  const som = (s: Som) => `${s.titulo}${s.autor ? `, ${s.autor}` : ""} (${FONTE[s.fonte]}${s.fonte === "youtube" ? `: https://www.youtube.com/watch?v=${s.id}` : ""}; trecho de ${trecho(s)})${getTrilha(s.id)?.credito ? `\n  Crédito: ${getTrilha(s.id)?.credito}` : ""}`;
  const linhas = [
    ...saida.map((a) => `${a.nome}: ${a.papel}`),
    ...(music ? [`Música da carta: ${som(music)}`] : []),
    ...(montage
      ? [
          `Vídeo de fotos: estilo ${montage.estilo}; título "${montage.titulo}"; final "${montage.final}"; som: ${montage.som ? som(montage.som) : "nenhum"}`,
          ...montage.fotos.map((f, i) => `  ${i + 1}. ${nomes.get(f.id) ?? "arquivo não encontrado"}${f.legenda ? `: ${f.legenda}` : ""}`),
        ]
      : []),
    ...(faltam.length ? [`Não encontrados: ${faltam.join(", ")}`] : []),
  ];
  return { arquivos: saida, texto: `\nO que foi junto:\n${linhas.join("\n")}\n` };
}
