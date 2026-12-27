/**
 * "Meu áudio": abre a música do aparelho, desenha a onda e guarda só o trecho escolhido, em AAC (.m4a), que
 * toca em qualquer celular. Tudo acontece aqui no aparelho; o arquivo original nunca sai dele.
 */
import { LIMITES } from "@/lib/midia";
import { guardarLocal } from "@/lib/midia-local";
import { medirPicos } from "@/lib/voz/onda";

/** Mais do que isto não cabe na carta com bom som (3,6 MB). */
export const MAX_AUDIO = 360;
/** Músicas maiores encheriam a memória do celular ao abrir. */
const MAX_ABERTO = 15 * 60;
const TAXA = 48_000;

export class ErroAudio extends Error {}

export type AudioAberto = {
  nome: string;
  duracao: number;
  picos: number[];
  pcm: AudioBuffer;
  /** O som inteiro, para ouvir enquanto escolhe. */
  url: string;
};

const nomeDe = (arquivo: File) =>
  arquivo.name
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/[_]+/g, " ")
    .replace(/^\d{1,3}\s*[-.]\s+/, "")
    .trim()
    .slice(0, 120) || "Minha música";

export async function abrirAudio(arquivo: File): Promise<AudioAberto> {
  if (/\.(m4p|aax|wma)$/i.test(arquivo.name)) throw new ErroAudio("Esta música é protegida e não abre fora do aplicativo dela. Tente outro arquivo ou uma música do YouTube.");
  if (arquivo.size > 80_000_000) throw new ErroAudio("Este arquivo é grande demais para o celular abrir. Tente um MP3 ou M4A.");
  const m = await import("mediabunny");
  const entrada = new m.Input({ source: new m.BlobSource(arquivo), formats: m.ALL_FORMATS });
  try {
    // Só a etiqueta do arquivo: diz o tamanho antes de abrir tudo na memória.
    const s = await entrada.getDurationFromMetadata().catch(() => null);
    if (s && s > MAX_ABERTO) throw new ErroAudio("Este áudio passa de 15 minutos. Escolha um mais curto.");
  } finally {
    entrada.dispose();
  }
  let pcm: AudioBuffer;
  try {
    const Contexto = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
    const dados = await arquivo.arrayBuffer();
    // Com funções de retorno: o Safari antigo não devolve promessa aqui.
    pcm = await new Promise((ok, erro) => void new Contexto(2, 1, TAXA).decodeAudioData(dados, ok, erro)?.catch(erro));
  } catch {
    throw new ErroAudio("Não deu para abrir este arquivo. Tente uma música em MP3 ou M4A.");
  }
  if (pcm.duration < LIMITES.trecho) throw new ErroAudio("Este áudio tem menos de 5 segundos. Escolha um maior.");
  if (pcm.duration > MAX_ABERTO) throw new ErroAudio("Este áudio passa de 15 minutos. Escolha um mais curto.");
  const n = Math.round(Math.min(900, Math.max(120, pcm.duration * 3)));
  const picos = medirPicos(pcm.getChannelData(0), n).map((p) => p / 100);
  if (!picos.some(Boolean)) throw new ErroAudio("Este áudio está sem som. Confira o arquivo ou escolha outro.");
  return { nome: nomeDe(arquivo), duracao: Math.round(pcm.duration * 100) / 100, picos, pcm, url: URL.createObjectURL(arquivo) };
}

/** Bits por segundo que cabem no limite da carta, com folga para a embalagem. */
const bitrateDe = (s: number) => Math.min(128_000, Math.floor((LIMITES.audio * 8 * 0.94) / s / 1000) * 1000);

/** Grava o trecho e guarda no aparelho. Devolve o id do arquivo e o tamanho em segundos. */
export async function gravarTrecho(audio: AudioAberto, inicio: number, fim: number, sinal: AbortSignal, aoAndar: (p: number) => void): Promise<{ id: string; duracao: number }> {
  const { pcm } = audio;
  const taxa = pcm.sampleRate;
  const de = Math.round(inicio * taxa);
  const ate = Math.min(pcm.length, Math.round((fim || pcm.duration) * taxa));
  const segundos = (ate - de) / taxa;
  const canais = Math.min(2, pcm.numberOfChannels);
  const bitrate = bitrateDe(segundos);
  const m = await import("mediabunny");
  const grava = async () => {
    const saida = new m.Output({ format: new m.Mp4OutputFormat({ fastStart: "in-memory" }), target: new m.BufferTarget() });
    const fonte = new m.AudioSampleSource({ codec: "aac", quality: new m.Quality({ bitrate }) });
    saida.addAudioTrack(fonte);
    await saida.start();
    try {
      const pontas = Math.round(taxa * 0.012);
      for (let i = de; i < ate; i += taxa) {
        sinal.throwIfAborted();
        const n = Math.min(taxa, ate - i);
        const dados = new Float32Array(n * canais);
        for (let c = 0; c < canais; c++) {
          const parte = pcm.getChannelData(c).subarray(i, i + n);
          dados.set(parte, c * n);
        }
        // Corte no meio da música: 12 ms para não estalar.
        for (let k = 0; k < n; k++) {
          const perto = Math.min(i + k - de, ate - 1 - i - k);
          if (perto < pontas) for (let c = 0; c < canais; c++) dados[c * n + k] *= perto / pontas;
        }
        const amostra = new m.AudioSample({ data: dados, format: "f32-planar", numberOfChannels: canais, sampleRate: taxa, timestamp: (i - de) / taxa });
        await fonte.add(amostra);
        amostra.close();
        aoAndar((i - de) / (ate - de));
      }
      await saida.finalize();
    } catch (err) {
      await saida.cancel().catch(() => undefined);
      throw err;
    }
    return new Blob([saida.target.buffer as ArrayBuffer], { type: "audio/mp4" });
  };
  let blob: Blob | null = null;
  if (await m.canEncodeAudio("aac", { numberOfChannels: canais, sampleRate: taxa, bitrate })) {
    blob = await grava().catch((err) => {
      if (sinal.aborted) throw err;
      return null;
    });
  }
  if (!blob) {
    try {
      (await import("@mediabunny/aac-encoder")).registerAacEncoder();
      blob = await grava();
    } catch (err) {
      if (sinal.aborted) throw err;
      console.warn("[musica] AAC", err);
      throw new ErroAudio("Este aparelho não conseguiu preparar a música. Tente de novo ou escolha uma trilha da casa.");
    }
  }
  if (blob.size > LIMITES.audio) throw new ErroAudio("O trecho ficou grande demais. Escolha uma parte menor.");
  sinal.throwIfAborted();
  const id = await guardarLocal(blob).catch(() => {
    throw new ErroAudio("Não há espaço livre neste aparelho para guardar a música.");
  });
  aoAndar(1);
  return { id, duracao: Math.round(segundos * 100) / 100 };
}
