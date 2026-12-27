/** Grava o vídeo fora da tela: a pessoa continua vendo o progresso e pode cancelar. */
import { registerAacEncoder } from "@mediabunny/aac-encoder";
import { grava, type PedidoGrava } from "./grava";
import type { Foto } from "./quadro";

export type RespostaGrava = { parte: number } | { dados: ArrayBuffer; W: number; H: number } | { erro: string };
const responde = (r: RespostaGrava, leva: Transferable[] = []) => (self as unknown as Worker).postMessage(r, leva);

self.onmessage = async (e: MessageEvent<PedidoGrava>) => {
  let ultima = 0;
  try {
    const p = e.data;
    const r = await grava(
      { ...p, fotos: p.fotos as Foto[] },
      {
        sinal: new AbortController().signal,
        traduzAac: async () => registerAacEncoder(),
        aoAndar: (parte) => {
          if (parte - ultima < 0.004 && parte < 1) return;
          ultima = parte;
          responde({ parte });
        },
      },
    );
    responde(r, [r.dados]);
  } catch (err) {
    responde({ erro: String(err instanceof Error ? err.message : err) });
  }
};
