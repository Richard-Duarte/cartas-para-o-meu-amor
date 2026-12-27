/**
 * O conteúdo das fotos e dos áudios no Netlify Blobs, para não encher o Postgres. Só existe com o site rodando na
 * Netlify, que entrega a chave de acesso a cada pedido; fora dela, ou se ele falhar, quem chama fica com o banco.
 */

/** Uma repetição rápida e desiste: o cliente oficial espera 5 s e repete 5 vezes, com a pessoa olhando a tela. */
const depressa: typeof fetch = async (url, init) => {
  for (let vez = 0; vez < 2; vez++) {
    if (vez) await new Promise((r) => setTimeout(r, 300));
    const r = await fetch(url, { ...init, signal: AbortSignal.timeout(4_000) }).catch(() => null);
    if (r && r.status < 500 && r.status !== 429) return r;
  }
  return new Response(null, { status: 424 }); // este código o cliente não repete: vira erro na hora
};

async function loja() {
  const { getStore } = await import("@netlify/blobs");
  try {
    return getStore({ name: "midia", fetch: depressa });
  } catch {
    return null; // fora da Netlify
  }
}

/** `true` = está no Blobs. */
export async function guardarArquivo(id: string, bytes: Uint8Array): Promise<boolean> {
  try {
    const l = await loja();
    if (!l) return false;
    await l.set(id, new Blob([bytes as Uint8Array<ArrayBuffer>]));
    return true;
  } catch (err) {
    console.warn("[midia] o Blobs não guardou; vai para o banco:", err instanceof Error ? err.message.slice(0, 160) : "erro");
    return false;
  }
}

export async function lerArquivo(id: string): Promise<Uint8Array | null> {
  const b = await (await loja())?.get(id, { type: "arrayBuffer" });
  return b ? new Uint8Array(b) : null;
}

export async function apagarArquivos(ids: string[]) {
  if (!ids.length) return;
  const l = await loja();
  const r = await Promise.allSettled(ids.map((id) => l?.delete(id)));
  const falhas = r.filter((x) => x.status === "rejected").length;
  if (falhas) console.warn(`[midia] ${falhas} arquivo(s) sem dono ficaram no Blobs`);
}
