/** Último recurso, para aparelho sem gravador de quadros: toca o vídeo inteiro e grava enquanto toca. */
import type { Montagem } from "../midia";
import type { Pcm } from "./grava";
import { ErroVideo } from "./exporta";
import { getEstilo } from "./estilos";
import { carregaFontes } from "./letras";
import { pinta, roteiro } from "./pinta";
import type { Acervo } from "./quadro";

// H.264 sempre que houver: um MP4 com VP9 dentro não abre no iPhone.
const TIPOS = ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4;codecs=avc1.42E01F,opus", "video/mp4;codecs=avc1.42E01F", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];

export async function aoVivo(m: Montagem, acervo: Acervo, pcm: Pcm | null, sinal: AbortSignal, aoAndar: (parte: number) => void): Promise<{ blob: Blob; W: number; H: number }> {
  const tipo = typeof MediaRecorder === "undefined" ? undefined : TIPOS.find((t) => MediaRecorder.isTypeSupported(t));
  const [W, H] = [720, 1280];
  const tela = document.createElement("canvas");
  if (!tipo || !tela.captureStream) throw new ErroVideo("Este navegador não grava vídeo. Abra a carta no Chrome ou no Safari atualizados para baixar.");
  tela.width = W;
  tela.height = H;
  const g = tela.getContext("2d", { alpha: false });
  if (!g) throw new ErroVideo("Faltou memória para gravar o vídeo. Feche outros apps e tente de novo.");
  await carregaFontes(getEstilo(m.estilo).fontes);
  const { dura } = roteiro(m);
  pinta(g, m, acervo, 0, { W, H });
  const fluxo = tela.captureStream(30);
  let ctx: AudioContext | undefined;
  let fonte: AudioBufferSourceNode | undefined;
  if (pcm) {
    ctx = new AudioContext();
    await ctx.resume().catch(() => undefined);
    const b = ctx.createBuffer(pcm.canais.length, pcm.canais[0].length, pcm.taxa);
    pcm.canais.forEach((c, i) => b.copyToChannel(c, i));
    fonte = ctx.createBufferSource();
    fonte.buffer = b;
    const sai = ctx.createMediaStreamDestination();
    fonte.connect(sai);
    sai.stream.getAudioTracks().forEach((f) => fluxo.addTrack(f));
  }
  const partes: Blob[] = [];
  const rec = new MediaRecorder(fluxo, { mimeType: tipo, videoBitsPerSecond: 4_500_000, audioBitsPerSecond: 160_000 });
  rec.ondataavailable = (e) => void (e.data.size && partes.push(e.data));
  try {
    await new Promise<void>((ok, erro) => {
      sinal.addEventListener("abort", () => erro(sinal.reason), { once: true });
      rec.onerror = () => erro(new ErroVideo("A gravação parou no meio. Deixe esta tela aberta e tente de novo."));
      rec.onstop = () => ok();
      rec.onstart = () => {
        const zero = performance.now();
        const zeroSom = ctx?.currentTime ?? 0;
        fonte?.start();
        const anda = () => {
          if (sinal.aborted) return;
          if (document.hidden) return erro(new ErroVideo("A gravação parou porque a tela saiu daqui. Tente de novo e deixe esta tela aberta."));
          const t = ctx ? ctx.currentTime - zeroSom : (performance.now() - zero) / 1000;
          pinta(g, m, acervo, Math.min(t, dura), { W, H });
          aoAndar(Math.min(1, t / dura));
          if (t >= dura) rec.stop();
          else requestAnimationFrame(anda);
        };
        anda();
      };
      rec.start(1000);
    });
  } finally {
    if (rec.state !== "inactive") rec.stop();
    fluxo.getTracks().forEach((f) => f.stop());
    void ctx?.close().catch(() => undefined);
    acervo.cofre?.esvazia();
  }
  return { blob: new Blob(partes, { type: tipo }), W, H };
}
