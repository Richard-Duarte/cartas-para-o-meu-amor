/** Do botão "Baixar" ao arquivo com a música dentro: worker, depois a própria tela e, por fim, gravação ao vivo. */
import type { Montagem, Som } from "../midia";
import { urlDaMidia } from "../midia-local";
import { arquivoDaTrilha } from "../trilhas";
import { Fotos } from "./acervo";
import type { Pcm, PedidoGrava } from "./grava";
import type { RespostaGrava } from "./grava.worker";
import { roteiro } from "./pinta";
import { limita } from "./util";

const TAXA = 48_000;
export type Andamento = { fase: "preparando" | "gravando" | "ao-vivo"; parte: number };
export type VideoPronto = { arquivo: File; como: "worker" | "tela" | "ao-vivo"; W: number; H: number };
export class ErroVideo extends Error {}

/** A música do YouTube não pode ser copiada para um arquivo. */
export const podeGravarSom = (som: Som | null) => som?.fonte !== "youtube";

const nomeDe = (m: Montagem) =>
  (m.titulo || "video-de-fotos")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "video-de-fotos";

export async function exportar(m: Montagem, op: { sinal: AbortSignal; aoAndar: (a: Andamento) => void }): Promise<VideoPronto> {
  const { sinal, aoAndar } = op;
  const caixa = new Fotos(m.fotos.length > 10 ? 1280 : 1600);
  const trava = await (navigator as { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen").catch(() => null);
  try {
    aoAndar({ fase: "preparando", parte: 0 });
    const pcm = await abreSom(m.som, roteiro(m).dura);
    sinal.throwIfAborted();
    await caixa.traz(m, (n) => aoAndar({ fase: "preparando", parte: n / m.fotos.length }), sinal);
    sinal.throwIfAborted();
    const acervo = caixa.acervo(m);
    if (!acervo) throw new ErroVideo("As fotos não abriram. Confira a internet e tente de novo.");
    const anda = (parte: number) => aoAndar({ fase: "gravando", parte });
    const pronto = (dados: ArrayBuffer, como: VideoPronto["como"], W: number, H: number, tipo = "video/mp4"): VideoPronto => ({
      arquivo: new File([dados], `${nomeDe(m)}.${tipo.includes("webm") ? "webm" : "mp4"}`, { type: tipo.split(";")[0] }),
      como,
      W,
      H,
    });
    if (typeof VideoEncoder !== "undefined") {
      try {
        const r = await noWorker({ m, fotos: acervo.fotos, pcm }, sinal, anda);
        return pronto(r.dados, "worker", r.W, r.H);
      } catch (err) {
        sinal.throwIfAborted();
        console.warn("[vídeo] fora da tela", err);
      }
      try {
        const { grava } = await import("./grava");
        const r = await grava({ m, fotos: acervo.fotos, pcm }, { sinal, aoAndar: anda, traduzAac: async () => (await import("@mediabunny/aac-encoder")).registerAacEncoder() });
        return pronto(r.dados, "tela", r.W, r.H);
      } catch (err) {
        sinal.throwIfAborted();
        console.warn("[vídeo] na tela", err);
      }
    }
    const { aoVivo } = await import("./ao-vivo");
    const r = await aoVivo(m, acervo, pcm, sinal, (parte) => aoAndar({ fase: "ao-vivo", parte }));
    return pronto(await r.blob.arrayBuffer(), "ao-vivo", r.W, r.H, r.blob.type);
  } finally {
    caixa.solta();
    void trava?.release().catch(() => undefined);
  }
}

/** O trecho escolhido, já com entrada e saída suaves, do tamanho exato do vídeo. */
async function abreSom(som: Som | null, dura: number): Promise<Pcm | null> {
  if (!som || !podeGravarSom(som)) return null;
  let cheio: AudioBuffer;
  try {
    const r = await fetch(som.fonte === "trilha" ? arquivoDaTrilha(som.id) : await urlDaMidia(som.id));
    if (!r.ok) throw new Error(String(r.status));
    const dados = await r.arrayBuffer();
    const Contexto = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
    // Com funções de retorno: o Safari antigo não devolve promessa aqui.
    cheio = await new Promise((ok, erro) => void new Contexto(2, 1, TAXA).decodeAudioData(dados, ok, erro)?.catch(erro));
  } catch (err) {
    console.warn("[vídeo] som", err);
    throw new ErroVideo("A música não abriu. Confira a internet e tente de novo.");
  }
  const taxa = cheio.sampleRate;
  const total = Math.round(dura * taxa);
  const de = Math.round(som.inicio * taxa);
  const ate = Math.min(cheio.length, Math.round((som.fim || cheio.duration) * taxa), de + total);
  const util = Math.max(0, ate - de);
  const entra = som.inicio > 0.05 ? taxa * 0.25 : 1;
  // Trecho que acaba antes do vídeo, ou vídeo que acaba antes da música: nos dois casos o som se despede.
  const sai = Math.min(util / 2, taxa * 1.4);
  const canais = Array.from({ length: Math.min(2, cheio.numberOfChannels) }, (_, c) => {
    const x = new Float32Array(total);
    x.set(cheio.getChannelData(c).subarray(de, ate));
    for (let i = 0; i < entra && i < util; i++) x[i] *= i / entra;
    for (let i = 0; i < sai; i++) x[util - 1 - i] *= limita(i / sai) ** 1.5;
    return x;
  });
  return { canais, taxa };
}

async function noWorker(p: PedidoGrava, sinal: AbortSignal, aoAndar: (parte: number) => void): Promise<{ dados: ArrayBuffer; W: number; H: number }> {
  if (typeof OffscreenCanvas === "undefined" || !new OffscreenCanvas(1, 1).getContext("2d")) throw new Error("sem OffscreenCanvas");
  const w = new Worker(new URL("./grava.worker.ts", import.meta.url), { type: "module" });
  const fotos = await Promise.all(
    p.fotos.map(async (f) => ({ ...f, img: f.img ? await createImageBitmap(f.img as HTMLCanvasElement) : null, mini: await createImageBitmap(f.mini as HTMLCanvasElement) })),
  );
  let vigia = 0;
  try {
    return await new Promise((ok, erro) => {
      sinal.addEventListener("abort", () => erro(sinal.reason), { once: true });
      // Aparelho que nem responde: não deixa a pessoa olhando 0% para sempre.
      const espera = () => {
        clearTimeout(vigia);
        vigia = window.setTimeout(() => erro(new Error("o gravador não respondeu")), 45_000);
      };
      espera();
      w.onmessage = (e: MessageEvent<RespostaGrava>) => {
        const r = e.data;
        espera();
        if ("parte" in r) aoAndar(r.parte);
        else if ("erro" in r) erro(new Error(r.erro));
        else ok(r);
      };
      w.onerror = (e) => erro(new Error(e.message || "worker"));
      w.postMessage({ ...p, fotos }, fotos.flatMap((f) => (f.img ? [f.img, f.mini] : [f.mini])));
    });
  } finally {
    clearTimeout(vigia);
    w.terminate();
  }
}
