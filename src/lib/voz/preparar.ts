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
  let som: Blob | null = origem;
  // Áudio comprido do aparelho: só o começo é aberto, para não encher a memória do celular.
  if (origem.size > 1_500_000) som = (await reempacotar(origem, "igual").catch(() => null)) ?? (origem.size < 40_000_000 ? origem : null);
  if (som) {
    try {
      return await decodificar(som);
    } catch {
      /* tenta em outra embalagem */
    }
  }
  // iPhone com iOS até 18.3 não abre o .opus do WhatsApp, mas toca o mesmo som dentro de WebM ou MP4.
  for (const embalagem of ["webm", "mp4"] as const) {
    try {
      const outro = await reempacotar(origem, embalagem);
      if (outro) return await decodificar(outro);
    } catch {
      /* próxima */
    }
  }
  throw new ErroVoz("Não deu para abrir este áudio aqui. Tente um arquivo M4A, MP3 ou um áudio do WhatsApp.");
}

async function decodificar(origem: Blob): Promise<AudioBuffer> {
  const Contexto = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  const dados = await origem.arrayBuffer();
  // Com funções de retorno: o Safari antigo não devolve promessa aqui.
  return new Promise((ok, erro) => void new Contexto(1, 1, TAXA).decodeAudioData(dados, ok, erro)?.catch(erro));
}

/** Copia o som, sem recomprimir, para outra embalagem, até pouco depois do limite. `null` = já cabe do jeito que está. */
async function reempacotar(origem: Blob, embalagem: "igual" | "webm" | "mp4"): Promise<Blob | null> {
  const m = await import("mediabunny");
  const entrada = new m.Input({ source: new m.BlobSource(origem), formats: m.ALL_FORMATS });
  try {
    const faixa = await entrada.getPrimaryAudioTrack();
    const codec = await faixa?.getCodec();
    if (!faixa || !codec) return null;
    const ate = LIMITES.vozSegundos + 10;
    if (embalagem === "igual" && ((await entrada.getDurationFromMetadata()) ?? Infinity) <= ate) return null;
    const formato =
      embalagem === "webm" ? new m.WebMOutputFormat()
      : embalagem === "mp4" || codec === "aac" ? new m.Mp4OutputFormat()
      : codec === "mp3" ? new m.Mp3OutputFormat()
      : codec === "flac" ? new m.FlacOutputFormat()
      : codec.startsWith("pcm") ? new m.WavOutputFormat()
      : new m.OggOutputFormat();
    const saida = new m.Output({ format: formato, target: new m.BufferTarget() });
    const fonte = new m.EncodedAudioPacketSource(codec);
    saida.addAudioTrack(fonte);
    await saida.start();
    const decoderConfig = (await faixa.getDecoderConfig()) ?? undefined;
    for await (const pacote of new m.EncodedPacketSink(faixa).packets()) {
      if (pacote.timestamp > ate) break;
      await fonte.add(pacote, { decoderConfig });
    }
    await saida.finalize();
    return new Blob([saida.target.buffer as ArrayBuffer]);
  } finally {
    entrada.dispose();
  }
}

/** Traz o gravador de AAC enquanto a pessoa fala: ao terminar, já está aqui. */
export async function aquecer() {
  const { canEncodeAudio } = await import("mediabunny");
  if (!(await canEncodeAudio("aac", { numberOfChannels: 1, sampleRate: TAXA, bitrate: BITRATE }))) await import("@mediabunny/aac-encoder");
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
