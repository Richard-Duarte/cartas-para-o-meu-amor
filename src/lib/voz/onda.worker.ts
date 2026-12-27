/** Faz as contas do recado fora da tela, para nada travar enquanto a pessoa espera. */
import { paraWav, tratar, type Tratado } from "./onda";

export type PedidoOnda = { canais: Float32Array[]; taxa: number; maxSegundos: number };
export type RespostaOnda = Tratado & { wav: ArrayBuffer };

self.onmessage = (e: MessageEvent<PedidoOnda>) => {
  const { canais, taxa, maxSegundos } = e.data;
  const t = tratar(canais, taxa, maxSegundos);
  const r: RespostaOnda = { ...t, wav: paraWav(t.pcm, taxa) };
  (self as unknown as Worker).postMessage(r, [r.pcm.buffer, r.wav]);
};
