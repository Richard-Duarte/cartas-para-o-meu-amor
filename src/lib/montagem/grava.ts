/** Grava a montagem em MP4 (H.264 + AAC) quadro a quadro. Serve na tela e no worker, sem saber onde está. */
import { AudioSample, AudioSampleSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality, canEncodeVideo } from "mediabunny";
import type { Montagem } from "../midia";
import { getEstilo } from "./estilos";
import { carregaFontes } from "./letras";
import { pinta, roteiro } from "./pinta";
import { novaTela, type Foto, type Pincel } from "./quadro";
import { ALT, LARG, QPS } from "./util";

export type Pcm = { canais: Float32Array<ArrayBuffer>[]; taxa: number };
export type PedidoGrava = { m: Montagem; fotos: Foto[]; pcm: Pcm | null };
export type Gravado = { dados: ArrayBuffer; W: number; H: number };

/** Tamanhos em ordem de preferência: o aparelho fica com o maior que consegue. */
const TAMANHOS = [
  { W: 1080, bitrate: 6_000_000 },
  { W: 720, bitrate: 3_800_000 },
  { W: 540, bitrate: 2_400_000 },
];
const AUDIO = 160_000;

export class SemGravador extends Error {}

export async function grava(p: PedidoGrava, op: { sinal: AbortSignal; aoAndar: (parte: number) => void; traduzAac: () => Promise<void> }): Promise<Gravado> {
  await carregaFontes(getEstilo(p.m.estilo).fontes);
  // Sempre o mesmo gravador de AAC: o de cada aparelho atrasa o som de um jeito (medimos 55 ms no WebKit),
  // e o nosso põe a batida no quadro certo. O do aparelho fica de reserva.
  if (p.pcm) await op.traduzAac().catch((err) => console.warn("[vídeo] AAC", err));
  let falha: unknown;
  for (const { W, bitrate } of TAMANHOS) {
    const H = (W * ALT) / LARG;
    const quality = new Quality({ bitrate });
    if (!(await canEncodeVideo("avc", { width: W, height: H, quality }))) continue;
    try {
      return { dados: await umaVez(p, W, H, quality, op), W, H };
    } catch (err) {
      if (op.sinal.aborted) throw err;
      falha = err;
      console.warn(`[vídeo] ${W}×${H}`, err);
    }
  }
  throw falha ?? new SemGravador("sem H.264");
}

async function umaVez({ m, fotos, pcm }: PedidoGrava, W: number, H: number, quality: Quality, { sinal, aoAndar }: { sinal: AbortSignal; aoAndar: (parte: number) => void }) {
  const tela = novaTela(W, H);
  const g = tela.getContext("2d", { alpha: false }) as Pincel | null;
  if (!g) throw new Error("sem memória para desenhar");
  const acervo = { fotos, cofre: null as import("./quadro").Cofre | null };
  const saida = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const video = new CanvasSource(tela, { codec: "avc", quality, keyFrameInterval: 2 });
  saida.addVideoTrack(video, { frameRate: QPS });
  const audio = pcm ? new AudioSampleSource({ codec: "aac", quality: new Quality({ bitrate: AUDIO }) }) : null;
  if (audio) saida.addAudioTrack(audio);
  try {
    await saida.start();
    const n = Math.round(roteiro(m).dura * QPS);
    for (let i = 0; i < n; i++) {
      sinal.throwIfAborted();
      if (audio && pcm && i % QPS === 0) {
        // Um segundo de som de cada vez, junto com a imagem dele.
        const [de, ate] = [(i / QPS) * pcm.taxa, Math.min(n / QPS, i / QPS + 1) * pcm.taxa].map(Math.round);
        const tam = ate - de;
        const dados = new Float32Array(tam * pcm.canais.length);
        pcm.canais.forEach((c, k) => dados.set(c.subarray(de, ate), k * tam));
        const parte = new AudioSample({ data: dados, format: "f32-planar", numberOfChannels: pcm.canais.length, sampleRate: pcm.taxa, timestamp: de / pcm.taxa });
        await audio.add(parte);
        parte.close();
      }
      // Um tico à frente: conta quebrada não joga o corte para o quadro seguinte.
      pinta(g, m, acervo, i / QPS + 1e-4, { W, H });
      await video.add(i / QPS, 1 / QPS);
      aoAndar((i + 1) / n);
      // Na tela, devolve a vez para os toques.
      if (typeof document !== "undefined" && i % 3 === 0) await new Promise((ok) => setTimeout(ok));
    }
    await saida.finalize();
    return saida.target.buffer as ArrayBuffer;
  } catch (err) {
    await saida.cancel().catch(() => undefined);
    throw err;
  } finally {
    (acervo.cofre as import("./quadro").Cofre | null)?.esvazia();
    tela.width = tela.height = 0;
  }
}
