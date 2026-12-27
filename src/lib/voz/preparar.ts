/**
 * Da gravação (ou de um áudio do aparelho) ao arquivo da carta: AAC em .m4a, mono, que toca em qualquer
 * celular. Abrir e tratar leva um instante; gravar o AAC segue sozinho enquanto a pessoa ouve a prévia.
 */
import { LIMITES } from "@/lib/midia";
import { paraWav, reduzir, tratar } from "./onda";
import type { PedidoOnda, RespostaOnda } from "./onda.worker";

const TAXA = 48_000;
const BITRATE = 64_000;

export type Preparado = {
  /** Segundos do recado pronto. */
  s: number;
  picos: number[];
  /** Exatamente o som que vai na carta, pronto para ouvir já. */
  previa: Blob;
  /** Voz quase inaudível. */
  baixinho: boolean;
  /** Passou do limite: ficou só o começo. */
  cortado: boolean;
  /** O arquivo da carta; `aoAndar` recebe de 0 a 1. */
  arquivo: Promise<Blob>;
  aoAndar: (f: (parte: number) => void) => void;
  /** Desiste do arquivo (gravou de novo, fechou). */
  cancelar: () => void;
};

export class ErroVoz extends Error {}

export async function preparar(origem: Blob): Promise<Preparado> {
  const som = await abrir(origem);
  if (som.duration < 0.4) throw new ErroVoz("Ficou curtinho demais. Grave de novo, com calma.");
  const canais = Array.from({ length: Math.min(2, som.numberOfChannels) }, (_, c) => som.getChannelData(c));
  const r = await tratarForaDaTela({ canais, taxa: som.sampleRate, maxSegundos: LIMITES.vozSegundos });
  let andou = (_: number) => {};
  const fim = new AbortController();
  const arquivo = gravarArquivo(r.pcm, som.sampleRate, fim.signal, (p) => andou(p));
  // Quem fecha antes da hora não espera a resposta.
  arquivo.catch(() => undefined);
  return {
    s: Math.round((r.pcm.length / som.sampleRate) * 10) / 10,
    picos: r.picos,
    previa: new Blob([r.wav], { type: "audio/wav" }),
    baixinho: !r.fala,
    cortado: r.cortado,
    arquivo,
    aoAndar: (f) => (andou = f),
    cancelar: () => fim.abort(),
  };
}

async function abrir(origem: Blob): Promise<AudioBuffer> {
  const Contexto = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  const dados = await origem.arrayBuffer();
  // Com funções de retorno: o Safari antigo não devolve promessa aqui.
  return new Promise((ok, erro) => void new Contexto(1, 1, TAXA).decodeAudioData(dados, ok, erro)?.catch(erro));
}

async function tratarForaDaTela(pedido: PedidoOnda): Promise<RespostaOnda> {
  try {
    return await new Promise((ok, erro) => {
      const w = new Worker(new URL("./onda.worker.ts", import.meta.url), { type: "module" });
      w.onmessage = (e: MessageEvent<RespostaOnda>) => {
        w.terminate();
        ok(e.data);
      };
      w.onerror = (e) => {
        w.terminate();
        erro(e);
      };
      w.postMessage(pedido);
    });
  } catch {
    const t = tratar(pedido.canais, pedido.taxa, pedido.maxSegundos);
    return { ...t, wav: paraWav(t.pcm, pedido.taxa) };
  }
}

async function gravarArquivo(pcm: Float32Array<ArrayBuffer>, taxa: number, sinal: AbortSignal, aoAndar: (p: number) => void): Promise<Blob> {
  const { canEncodeAudio } = await import("mediabunny");
  const formato = { numberOfChannels: 1, sampleRate: taxa, bitrate: BITRATE };
  if (await canEncodeAudio("aac", formato)) {
    try {
      return await paraM4a(pcm, taxa, sinal, aoAndar);
    } catch (err) {
      if (sinal.aborted) throw err;
      console.warn("[voz] AAC do aparelho", err);
    }
  }
  try {
    (await import("@mediabunny/aac-encoder")).registerAacEncoder();
    return await paraM4a(pcm, taxa, sinal, aoAndar);
  } catch (err) {
    if (sinal.aborted) throw err;
    console.warn("[voz] AAC", err);
  }
  const wav = new Blob([paraWav(reduzir(pcm), taxa / 3)], { type: "audio/wav" });
  if (wav.size > LIMITES.audio) throw new ErroVoz("Este aparelho não conseguiu preparar um recado tão longo. Grave um de até 1 minuto e 50.");
  return wav;
}

async function paraM4a(pcm: Float32Array<ArrayBuffer>, taxa: number, sinal: AbortSignal, aoAndar: (p: number) => void) {
  const { AudioSample, AudioSampleSource, BufferTarget, Mp4OutputFormat, Output, Quality } = await import("mediabunny");
  const saida = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const fonte = new AudioSampleSource({ codec: "aac", quality: new Quality({ bitrate: BITRATE }) });
  saida.addAudioTrack(fonte);
  await saida.start();
  try {
    for (let i = 0; i < pcm.length; i += taxa / 2) {
      sinal.throwIfAborted();
      const parte = new AudioSample({ data: pcm.subarray(i, i + taxa / 2), format: "f32", numberOfChannels: 1, sampleRate: taxa, timestamp: i / taxa });
      await fonte.add(parte);
      parte.close();
      aoAndar(i / pcm.length);
    }
    await saida.finalize();
  } catch (err) {
    await saida.cancel().catch(() => undefined);
    throw err;
  }
  aoAndar(1);
  return new Blob([saida.target.buffer as ArrayBuffer], { type: "audio/mp4" });
}
