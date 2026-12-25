import type { Montagem } from "@/lib/midia";
import { duracaoDoTrecho } from "@/lib/midia";
import { urlDaMidia } from "@/lib/midia-local";
import { abrirAudio, garantirAac } from "@/lib/som/arquivo";
import { arquivoDaTrilha } from "@/lib/trilhas";
import { abreFilme, desenhaQuadro } from "./motor";

/** O som do YouTube não pode ser gravado: o arquivo sai mudo e quem baixa é avisado antes. */
export const somVaiNoArquivo = (m: Montagem) => Boolean(m.som && m.som.fonte !== "youtube");

export class SemGravacao extends Error {}

/** O filme inteiro em MP4 (1080 × 1920, 30 quadros por segundo), feito no próprio aparelho. */
export async function gravarFilme(m: Montagem, aoAndar: (k: number) => void, sinal: AbortSignal): Promise<Blob> {
  const mb = await import("mediabunny");
  let tamanho: [number, number] | undefined;
  let codec: "avc" | "hevc" | "vp9" | undefined;
  for (const [w, h] of [[1080, 1920], [720, 1280]] as const) {
    codec = (await mb.getFirstEncodableVideoCodec(["avc", "hevc", "vp9"], { width: w, height: h })) as typeof codec;
    if (codec) {
      tamanho = [w, h];
      break;
    }
  }
  if (!codec || !tamanho) throw new SemGravacao("Este navegador não grava vídeo. Abra a carta no Chrome ou no Safari atualizado para baixar.");
  const [W, H] = tamanho;
  const filme = await abreFilme(m, 1800);
  const total = filme.r.total;
  const tela = document.createElement("canvas");
  tela.width = W;
  tela.height = H;
  const g = tela.getContext("2d", { alpha: false });
  if (!g) throw new SemGravacao("Faltou memória para gravar. Feche outras abas e tente de novo.");
  const saida = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target: new mb.BufferTarget() });
  const video = new mb.CanvasSource(tela, { codec, bitrate: W > 800 ? 6_000_000 : 3_500_000, keyFrameInterval: 2 });
  saida.addVideoTrack(video, { frameRate: 30 });
  let audio: InstanceType<typeof mb.AudioBufferSource> | undefined;
  let trilha: AudioBuffer | undefined;
  if (somVaiNoArquivo(m) && m.som) {
    await garantirAac();
    const url = m.som.fonte === "trilha" ? arquivoDaTrilha(m.som.id) : await urlDaMidia(m.som.id);
    trilha = await mistura(await abrirAudio(await (await fetch(url)).blob()), m.som.inicio, duracaoDoTrecho(m.som), total);
    audio = new mb.AudioBufferSource({ codec: "aac", bitrate: 160_000 });
    saida.addAudioTrack(audio);
  }
  await saida.start();
  if (audio && trilha) await audio.add(trilha);
  const n = Math.round(total * 30);
  try {
    for (let i = 0; i < n; i++) {
      if (sinal.aborted) throw new DOMException("Cancelado", "AbortError");
      desenhaQuadro(g, W, H, filme, i / 30);
      await video.add(i / 30, 1 / 30);
      if (i % 10 === 0) {
        aoAndar(i / n);
        // Devolve a vez à tela, para a barra andar e o botão de cancelar responder.
        await new Promise((r) => setTimeout(r));
      }
    }
    await saida.finalize();
  } catch (e) {
    await saida.cancel().catch(() => undefined);
    throw e;
  }
  aoAndar(1);
  if (!saida.target.buffer) throw new Error("Não deu para gravar o vídeo. Tente de novo.");
  return new Blob([saida.target.buffer], { type: "video/mp4" });
}

/** O trecho escolhido, repetido se for menor que o filme, com entrada e saída suaves. */
async function mistura(b: AudioBuffer, inicio: number, dura: number, total: number) {
  const d = Math.min(dura || b.duration - inicio, b.duration - inicio);
  const ctx = new OfflineAudioContext(2, Math.ceil(total * 44_100), 44_100);
  const volume = ctx.createGain();
  volume.gain.setValueAtTime(0, 0);
  volume.gain.linearRampToValueAtTime(1, 0.25);
  volume.gain.setValueAtTime(1, Math.max(0.3, total - 2.2));
  volume.gain.linearRampToValueAtTime(0, total);
  volume.connect(ctx.destination);
  for (let t = 0; t < total; t += d) {
    const f = ctx.createBufferSource();
    f.buffer = b;
    f.connect(volume);
    f.start(t, inicio, Math.min(d, total - t));
  }
  return ctx.startRendering();
}
