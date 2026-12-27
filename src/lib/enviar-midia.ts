/** Sobe as fotos e os áudios da carta antes do pagamento: a carta só sai com tudo o que ela mostra. */
import { useCallback, useEffect, useRef, useState } from "react";
import { getBearerToken } from "@/lib/auth/client";
import { midiasDaCarta } from "./midia";
import { jaEnviado, lerLocal, marcarEnviado } from "./midia-local";

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function enviarUma(id: string, conta: string) {
  if (await jaEnviado(id, conta)) return;
  const blob = await lerLocal(id);
  // Rascunho aberto em outro aparelho: o arquivo ficou lá.
  if (!blob) throw new Error("Uma foto ou um áudio não está neste aparelho. Volte e escolha de novo.");
  const bearer = getBearerToken();
  for (let vez = 0; ; vez++) {
    let r: Response | null = null;
    try {
      r = await fetch(`/api/midia/${id}`, {
        method: "PUT",
        body: blob,
        headers: { "content-type": "application/octet-stream", ...(bearer ? { authorization: `Bearer ${bearer}` } : {}) },
      });
    } catch {
      /* sem rede agora: tenta de novo */
    }
    if (r?.ok) return marcarEnviado(id, conta);
    if (r && r.status < 500 && r.status !== 429) {
      const erro = ((await r.json().catch(() => null)) as { erro?: string } | null)?.erro;
      throw new Error(erro || "Não deu para enviar uma das fotos.");
    }
    if (vez >= 3) throw new Error("A internet caiu no meio do envio das fotos. Tente de novo.");
    await espera(700 * 2 ** vez);
  }
}

export async function enviarMidias(ids: string[], conta: string, aoAndar?: (feitas: number, total: number) => void) {
  const fila = [...ids];
  let feitas = 0;
  let erro: unknown;
  aoAndar?.(0, ids.length);
  const trabalha = async () => {
    for (let id = fila.shift(); id && !erro; id = fila.shift()) {
      try {
        await enviarUma(id, conta);
        aoAndar?.(++feitas, ids.length);
      } catch (e) {
        erro ??= e;
      }
    }
  };
  await Promise.all([trabalha(), trabalha(), trabalha()]);
  if (erro) throw erro;
}

/** Começa a subir assim que há carta e conta; `garantir` espera terminar (ou tenta de novo). */
export function useEnvioDeMidias(carta: Parameters<typeof midiasDaCarta>[0] | null | undefined, conta: string | undefined) {
  const ids = carta ? midiasDaCarta(carta).map((m) => m.id) : [];
  const chave = conta && ids.length ? `${conta}|${ids.join()}` : "";
  const [estado, setEstado] = useState<{ fase: "nada" | "enviando" | "pronto" | "erro"; feitas: number; total: number; erro?: string }>({ fase: "nada", feitas: 0, total: 0 });
  const corrida = useRef<{ chave: string; p: Promise<void> } | null>(null);

  const garantir = useCallback((): Promise<void> => {
    if (!chave) return Promise.resolve();
    if (corrida.current?.chave === chave) return corrida.current.p;
    const [dono, lista] = chave.split("|");
    const total = lista.split(",").length;
    // Trocaram as fotos no meio: o envio anterior não mexe mais no aviso da tela.
    const vale = () => corrida.current?.chave === chave;
    setEstado({ fase: "enviando", feitas: 0, total });
    const p = enviarMidias(lista.split(","), dono, (feitas) => vale() && setEstado({ fase: "enviando", feitas, total })).then(
      () => void (vale() && setEstado({ fase: "pronto", feitas: total, total })),
      (e: unknown) => {
        const erro = e instanceof Error ? e.message : "Não deu para enviar as fotos.";
        if (vale()) {
          corrida.current = null;
          setEstado((s) => ({ ...s, fase: "erro", erro }));
        }
        throw new Error(erro);
      },
    );
    corrida.current = { chave, p };
    return p;
  }, [chave]);

  useEffect(() => {
    void garantir().catch(() => undefined);
  }, [garantir]);
  return { ...estado, garantir };
}
